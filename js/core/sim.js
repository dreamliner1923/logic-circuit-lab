/* 시뮬레이터: 단위 지연 동기 모델
 * 한 단계(tick)마다 지연 1 부품은 "지금 값"으로 새 출력을 계산해 한꺼번에 반영한다.
 * 지연 0 부품(입력 스위치, 상수, 버스 점)은 즉시 반영한다. */
(function (G) {
  'use strict';
  const { V0, V1, VX, VZ, norm } = G.L;
  const PARTS = G.PARTS;

  function deep(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }

  class Sim {
    constructor(def) {
      this.def = def;
      this.parts = [];
      this.byId = {};
      for (const pd of def.parts) {
        const p = Object.assign({ rot: 0 }, pd);
        const T = PARTS[p.type];
        if (!T) throw new Error('알 수 없는 부품: ' + p.type);
        p.T = T;
        this.parts.push(p); this.byId[p.id] = p;
      }
      // 배선 정규화 + NET 입력 자동 할당 + 게이트 입력 자동 할당
      this.wires = [];
      const autoIdx = {};
      for (const w0 of def.wires || []) {
        const w = Array.isArray(w0) ? { from: w0[0], to: w0[1], via: w0.slice(2) } : Object.assign({ via: [] }, w0);
        w.from = this.resolvePin(w.from, 'out');
        let [tid, tpin] = w.to.split('.');
        const tp = this.byId[tid];
        if (!tp) throw new Error('배선 대상 없음: ' + w.to);
        if (!tpin) {
          if (tp.type === 'NET') { tp.n = (tp.n || 0) + 1; tpin = 'i' + (tp.n - 1); }
          else if (tp.type === 'OUT') tpin = 'a';
          else if (tp.T.kind === 'gate' && /AND|OR|XOR/.test(tp.type)) { autoIdx[tid] = (autoIdx[tid] || 0); tpin = 'i' + autoIdx[tid]++; }
          else if (tp.type === 'NOT' || tp.type === 'BUF') tpin = 'a';
          else throw new Error('핀을 지정해야 함: ' + w.to);
        }
        w.to = tid + '.' + tpin;
        this.wires.push(w);
      }
      // 입력 핀 → 드라이버
      this.driver = {};
      for (const w of this.wires) {
        if (this.driver[w.to] && this.driver[w.to] !== w.from) throw new Error('입력 핀에 드라이버가 둘: ' + w.to);
        this.driver[w.to] = w.from;
      }
      this.delayed = this.parts.filter(p => p.T.delay > 0);
      this.zero = this.parts.filter(p => p.T.delay === 0 && p.T.kind !== 'deco');
      this.reset();
    }

    resolvePin(ref, dir) {
      let [id, pin] = ref.split('.');
      const p = this.byId[id];
      if (!p) throw new Error('부품 없음: ' + ref);
      if (!pin) pin = (p.T.kind === 'block') ? 'Q' : 'y';
      return id + '.' + pin;
    }

    reset() {
      this.t = 0;
      this.out = {};      // 'id.pin' -> 값
      this.st = {};       // id -> 내부 상태
      this.conflict = {};
      for (const p of this.parts) {
        this.st[p.id] = p.T.init ? p.T.init(p) : {};
        // 지연 부품의 출력 초기값: init 지정이 있으면 사용, 없으면 X
        for (const pin of p.T.pins(p)) if (pin.dir === 'out') {
          let v = VX;
          if (p.initOut && p.initOut[pin.name] !== undefined) v = p.initOut[pin.name];
          else if (this.st[p.id].q !== undefined && pin.name === 'Q') v = this.st[p.id].q;
          else if (this.st[p.id].q !== undefined && pin.name === 'Qn') v = G.L.NOT(this.st[p.id].q);
          this.out[p.id + '.' + pin.name] = v;
        }
      }
      if (this.def.autoClock) this.auto = Object.assign({}, this.def.autoClock); else this.auto = null;
      // 입력 순서 재생(그림 6.2처럼 클럭 에지 직후마다 입력 값을 넣는다)
      const seqOn = this.seqState ? this.seqState.on : !!(this.def.seq && this.def.seqOn);
      this.seqState = { on: seqOn, idx: 0, arm: false };
      if (this.def.seq && seqOn) this.applySeq();
      this.settleZero();
      // 플립플롭의 이전 클럭 값을 현재 값으로 맞춰 둔다(시작하자마자 가짜 에지가 생기지 않게)
      for (const p of this.delayed) {
        const st = this.st[p.id];
        if (p.T.pins(p).some(q => q.name === 'C')) st.lastC = norm(this.read(p.id + '.C'));
      }
      this.history = [this.snap()];
      this.hi = 0;
      this.lastChanged = new Set();
      this.computePending();
      // 조합 논리를 미리 안정시켜 둔다(래치처럼 "처음엔 모름"을 보여 줄 회로는 settle:false)
      if (this.def.settle !== false) {
        const auto = this.auto; this.auto = null;
        this.runToStable(80);
        this.auto = auto;
        this.t = 0; this.lastChanged = new Set();
        for (const st of Object.values(this.st)) { delete st.lastDchg; delete st.lastEdge; }
        this.history = [this.snap()]; this.hi = 0;
        this.computePending();
      }
    }

    read(inPin) {
      const d = this.driver[inPin];
      if (!d) return VX;          // 연결 안 된 입력
      const v = this.out[d];
      return v === undefined ? VX : v;
    }
    inpFn(p) { return name => this.read(p.id + '.' + name); }

    settleZero() {
      for (let k = 0; k < 20; k++) {
        let ch = false;
        for (const p of this.zero) {
          const r = p.T.eval(p, this.inpFn(p), this.st[p.id], { t: this.t });
          if (p.type === 'NET') this.conflict[p.id] = !!r.conflict;
          for (const [pin, v] of Object.entries(r.out)) {
            const key = p.id + '.' + pin;
            if (this.out[key] !== v) { this.out[key] = v; ch = true; }
          }
        }
        if (!ch) break;
      }
    }

    evalAll() {
      const res = {};
      for (const p of this.delayed) res[p.id] = p.T.eval(p, this.inpFn(p), this.st[p.id], { t: this.t });
      return res;
    }

    computePending() {
      const res = this.evalAll();
      this.pending = new Set();
      this.pendingPins = new Set();
      for (const p of this.delayed) {
        for (const [pin, v] of Object.entries(res[p.id].out)) {
          if (this.out[p.id + '.' + pin] !== v) { this.pending.add(p.id); this.pendingPins.add(p.id + '.' + pin); }
        }
        // 출력은 그대로인데 클럭/데이터 기억(lastC, lastD)만 바뀌는 경우는 바로 반영한다.
        // (클럭을 1→0으로 내린 뒤 "안정까지"를 눌러도 FF가 0을 기억해야 다음 상승 에지를 놓치지 않는다)
        const r = res[p.id], st = this.st[p.id];
        if (!this.pending.has(p.id) && r.st && st) for (const k of ['lastC', 'lastD', 'lastDchg', 'lastEdge', 'e']) if (k in r.st && r.st[k] !== st[k]) st[k] = r.st[k];
      }
    }

    snap() {
      return { t: this.t, out: Object.assign({}, this.out), st: deep(this.st), auto: deep(this.auto), seq: deep(this.seqState), changed: [...(this.lastChanged || [])] };
    }
    restore(s) {
      this.t = s.t; this.out = Object.assign({}, s.out); this.st = deep(s.st); this.auto = deep(s.auto);
      if (s.seq) this.seqState = deep(s.seq);
      this.lastChanged = new Set(s.changed);
      this.settleZero();
      this.computePending();
    }
    truncateFuture() { if (this.hi < this.history.length - 1) this.history.length = this.hi + 1; }

    /* 한 단계(게이트 지연 1) 진행 */
    step() {
      this.truncateFuture();
      const before = Object.assign({}, this.out);
      const res = this.evalAll();
      for (const p of this.delayed) {
        const r = res[p.id];
        if (r.st) this.st[p.id] = r.st;
        for (const [pin, v] of Object.entries(r.out)) this.out[p.id + '.' + pin] = v;
      }
      this.t++;
      // 클럭 상승 에지 다음 단계에 순서대로 입력 넣기
      if (this.seqState && this.seqState.arm) { this.seqState.arm = false; this.applySeq(); }
      const clkPart = this.parts.find(p => p.T.isClock);
      const clkBefore = clkPart ? this.st[clkPart.id].v : null;
      // 자동 클럭
      if (this.auto && this.auto.on) {
        const half = this.auto.half;
        if (this.t % half === 0) for (const p of this.parts) if (p.T.isClock) {
          const s = this.st[p.id]; s.v = s.v === V1 ? V0 : V1;
        }
      }
      if (clkPart && this.seqState && this.seqState.on && clkBefore === V0 && this.st[clkPart.id].v === V1) this.seqState.arm = true;
      this.settleZero();
      this.lastChanged = new Set(Object.keys(this.out).filter(k => before[k] !== this.out[k]));
      this.computePending();
      this.history.push(this.snap());
      if (this.history.length > 4000) this.history.shift();
      this.hi = this.history.length - 1;
    }

    /* 입력 스위치 값 바꾸기 (현재 시점에서 즉시 반영, 게이트는 다음 단계부터 반응) */
    setInput(id, v) {
      this.truncateFuture();
      const p = this.byId[id];
      if (!p || !p.T.clickable) return;
      const s = this.st[id];
      if (s.v === v) return;
      // 직접 클럭을 올리면 다음 단계에 입력 순서를 넘긴다. 한 단계도 안 가고 다시 내리면(FF가 에지를 못 봄) 취소
      if (p.T.isClock && this.seqState && this.seqState.on) {
        if (s.v === V0 && v === V1) { this.seqState.arm = true; this.seqState.armT = this.t; }
        else if (s.v === V1 && v === V0 && this.seqState.arm && this.seqState.armT === this.t) this.seqState.arm = false;
      }
      s.v = v;
      const before = Object.assign({}, this.out);
      this.settleZero();
      this.lastChanged = new Set(Object.keys(this.out).filter(k => before[k] !== this.out[k]));
      this.computePending();
      this.history[this.hi] = this.snap();
    }
    toggleInput(id) { const s = this.st[id]; if (!s) return; this.setInput(id, s.v === V1 ? V0 : V1); }
    inputValue(id) { const s = this.st[id]; return s ? s.v : undefined; }

    isStable() { return this.pending.size === 0; }

    applySeq() {
      const q = this.def.seq; if (!q) return;
      const i = this.seqState.idx;
      for (const [id, arr] of Object.entries(q)) {
        if (i < arr.length && this.st[id]) this.st[id].v = arr[i];
      }
      this.seqState.idx = i + 1;
    }
    setSeq(on) {
      if (!this.def.seq) return;
      this.seqState = { on, idx: 0, arm: false };
      this.reset();
    }

    // 진동 판정용 상태: 시각 기록(lastDchg, lastEdge)은 계속 커지므로 뺀다
    stateKey() {
      return JSON.stringify([this.out, this.st], (k, v) => (k === 'lastDchg' || k === 'lastEdge') ? undefined : v);
    }

    /* 안정될 때까지 진행. 진동이면 주기를 돌려줌 */
    runToStable(max = 300) {
      const seen = new Map();
      let n = 0;
      const clockOn = this.auto && this.auto.on;
      while (n < max) {
        if (!clockOn && this.isStable()) return { steps: n, stable: true };
        if (clockOn && this.isStable()) {
          // 자동 클럭이면 다음 클럭 변화 직전까지만
          const half = this.auto.half, left = half - (this.t % half);
          for (let i = 0; i < left; i++) this.step();
          return { steps: n + left, stable: true, clock: true };
        }
        if (!clockOn) {
          const k = this.stateKey();
          if (seen.has(k)) return { steps: n, stable: false, period: n - seen.get(k) };
          seen.set(k, n);
        }
        this.step(); n++;
      }
      return { steps: n, stable: false, timeout: true };
    }

    back() { if (this.hi > 0) { this.hi--; this.restore(this.history[this.hi]); return true; } return false; }
    forward() { if (this.hi < this.history.length - 1) { this.hi++; this.restore(this.history[this.hi]); return true; } return false; }
    goto(i) { i = Math.max(0, Math.min(this.history.length - 1, i)); this.hi = i; this.restore(this.history[i]); }

    /* 신호 값 읽기: 'id' 또는 'id.pin'. 입력 핀이면 그 드라이버 값 */
    sig(ref, snapshot) {
      const out = snapshot ? snapshot.out : this.out;
      let [id, pin] = ref.split('.');
      const p = this.byId[id];
      if (!p) return VX;
      if (!pin) pin = p.T.kind === 'block' ? 'Q' : (p.type === 'OUT' ? 'a' : 'y');
      const key = id + '.' + pin;
      if (key in out) return out[key];
      const d = this.driver[key];
      return d ? (out[d] === undefined ? VX : out[d]) : VX;
    }
  }

  G.Sim = Sim;
})(window);
