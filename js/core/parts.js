/* 부품 정의: 핀 위치(회전 전 로컬 좌표), 그림(SVG), 동작(eval)
 * 좌표 단위는 px, 격자 10. 게이트는 중심 (0,0) 기준, 오른쪽을 향함. */
(function (G) {
  'use strict';
  const { V0, V1, VX, VZ, AND, OR, NOT, XOR, RESOLVE, norm } = G.L;
  const P = {};

  // HTML 특수문자 바꾸기. 큰따옴표 문자는 코드에 직접 쓰지 않고 문자 코드(34)로 만든다(업로드 도구가 따옴표를 바꿔 버리는 문제 회피)
  const DQ = String.fromCharCode(34);
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', [DQ]: '&quot;' };
  const ESC_RE = new RegExp('[&<>' + DQ + ']', 'g');
  const esc = s => String(s).replace(ESC_RE, c => ESC_MAP[c]);
  // 라벨 표기: Q' → 윗줄, _n → 첨자. 간단 표기법: "~Q" = Q bar, "Q_0" = Q 아래첨자 0
  function label(s) {
    s = String(s);
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === '~' && i + 1 < s.length) { out += `<tspan text-decoration="overline">${esc(s[i + 1])}</tspan>`; i += 2; continue; }
      if (c === '_' && i + 1 < s.length) {
        let j = i + 1, sub = '';
        if (s[j] === '{') { j++; while (j < s.length && s[j] !== '}') sub += s[j++]; j++; } else { sub = s[j]; j++; }
        out += `<tspan class="sub" dy="4">${esc(sub)}</tspan><tspan dy="-4">​</tspan>`; i = j; continue;
      }
      out += esc(c); i++;
    }
    return out;
  }
  G.svgLabel = label;

  const gateH = n => Math.max(40, 20 * n);
  const inY = (i, n) => (i - (n - 1) / 2) * 20;

  /* ---------- 게이트 ---------- */
  function gateType(kind, fn, bubble) {
    return {
      kind: 'gate', delay: 1,
      pins(p) {
        const n = p.n || 2, a = [];
        for (let i = 0; i < n; i++) a.push({ name: 'i' + i, lx: -30, ly: inY(i, n), dir: 'in' });
        a.push({ name: 'y', lx: 30, ly: 0, dir: 'out' });
        return a;
      },
      bbox(p) { const h = gateH(p.n || 2); return [-30, -h / 2, 60, h]; },
      draw(p) {
        const n = p.n || 2, h = gateH(n), hh = h / 2;
        let s = '';
        const stubEnd = (kind === 'or' || kind === 'xor') ? -12 : -20;
        for (let i = 0; i < n; i++) { const y = inY(i, n); s += `<line class="stub" x1="-30" y1="${y}" x2="${stubEnd}" y2="${y}"/>`; }
        if (kind === 'and') s += `<path class="body" d="M-20,${-hh} L0,${-hh} A20,${hh} 0 0 1 0,${hh} L-20,${hh} Z"/>`;
        else {
          s += `<path class="body" d="M-20,${-hh} Q5,${-hh} 20,0 Q5,${hh} -20,${hh} Q-8,0 -20,${-hh} Z"/>`;
          if (kind === 'xor') s += `<path class="body nofill" d="M-26,${-hh} Q-14,0 -26,${hh}"/>`;
        }
        if (bubble) s += `<circle class="body" cx="24" cy="0" r="4"/><line class="stub" x1="28" y1="0" x2="30" y2="0"/>`;
        else s += `<line class="stub" x1="20" y1="0" x2="30" y2="0"/>`;
        return s;
      },
      eval(p, inp) {
        const n = p.n || 2, vs = [];
        for (let i = 0; i < n; i++) vs.push(inp('i' + i));
        let v = fn(vs);
        if (bubble) v = NOT(v);
        return { out: { y: v } };
      }
    };
  }
  P.AND = gateType('and', AND, false);
  P.NAND = gateType('and', AND, true);
  P.OR = gateType('or', OR, false);
  P.NOR = gateType('or', OR, true);
  P.XOR = gateType('xor', XOR, false);
  P.XNOR = gateType('xor', XOR, true);

  function bufType(inv) {
    return {
      kind: 'gate', delay: 1,
      pins() { return [{ name: 'a', lx: -25, ly: 0, dir: 'in' }, { name: 'y', lx: 25, ly: 0, dir: 'out' }]; },
      bbox() { return [-25, -15, 50, 30]; },
      draw() {
        let s = `<line class="stub" x1="-25" y1="0" x2="-15" y2="0"/><path class="body" d="M-15,-14 L13,0 L-15,14 Z"/>`;
        s += inv ? `<circle class="body" cx="17" cy="0" r="4"/><line class="stub" x1="21" y1="0" x2="25" y2="0"/>`
          : `<line class="stub" x1="13" y1="0" x2="25" y2="0"/>`;
        return s;
      },
      eval(p, inp) { const a = inp('a'); return { out: { y: inv ? NOT(a) : norm(a) } }; }
    };
  }
  P.NOT = bufType(true);
  P.BUF = bufType(false);

  /* tri-state: a 입력, e 제어. inv = 출력 반전, enLow = 제어가 0일 때 켜짐 */
  P.TRI = {
    kind: 'gate', delay: 1,
    pins(p) { return [{ name: 'a', lx: -25, ly: 0, dir: 'in' }, { name: 'e', lx: 0, ly: p.eBottom ? 25 : -25, dir: 'in' }, { name: 'y', lx: 25, ly: 0, dir: 'out' }]; },
    bbox() { return [-25, -25, 50, 50]; },
    draw(p) {
      const ey = p.eBottom ? 1 : -1;
      let s = `<line class="stub" x1="-25" y1="0" x2="-15" y2="0"/><path class="body" d="M-15,-14 L13,0 L-15,14 Z"/>`;
      s += p.enLow ? `<line class="stub" x1="0" y1="${25 * ey}" x2="0" y2="${15 * ey}"/><circle class="body" cx="0" cy="${11 * ey}" r="4"/>`
        : `<line class="stub" x1="0" y1="${25 * ey}" x2="0" y2="${7 * ey}"/>`;
      s += p.inv ? `<circle class="body" cx="17" cy="0" r="4"/><line class="stub" x1="21" y1="0" x2="25" y2="0"/>`
        : `<line class="stub" x1="13" y1="0" x2="25" y2="0"/>`;
      return s;
    },
    eval(p, inp) {
      let e = norm(inp('e')); if (p.enLow && e !== VX) e = e ? V0 : V1;
      const a = inp('a');
      if (e === V0) return { out: { y: VZ } };
      if (e === VX) return { out: { y: VX } };
      return { out: { y: p.inv ? NOT(a) : norm(a) } };
    }
  };

  /* ---------- 입출력 ---------- */
  P.IN = {
    kind: 'io', delay: 0, clickable: true,
    pins() { return [{ name: 'y', lx: 20, ly: 0, dir: 'out' }]; },
    bbox(p) { return [-40 - (p.label ? 8 * String(p.label).length : 0), -12, 60 + (p.label ? 8 * String(p.label).length : 0), 24]; },
    init(p) { return { v: p.init === undefined ? V0 : p.init }; },
    draw(p, st) {
      const v = st ? st.v : V0;
      return `<rect class="inhit" x="-24" y="-20" width="48" height="40"/>` +
        `<rect class="inbox v${v}" x="-14" y="-11" width="28" height="22" rx="3"/>` +
        `<text class="inval" x="0" y="5" text-anchor="middle">${G.L.str(v)}</text>` +
        `<line class="stub" x1="14" y1="0" x2="20" y2="0"/>` +
        (p.label ? `<text class="plabel" x="-19" y="5" text-anchor="end">${label(p.label)}</text>` : '');
    },
    eval(p, inp, st) { return { out: { y: st.v }, st }; }
  };
  P.CLK = Object.assign({}, P.IN, {
    isClock: true,
    draw(p, st) {
      const v = st ? st.v : V0;
      return `<rect class="inhit" x="-24" y="-20" width="48" height="40"/>` +
        `<rect class="inbox clk v${v}" x="-14" y="-11" width="28" height="22" rx="3"/>` +
        `<path class="clkglyph" d="M-9,4 h4 v-8 h6 v8 h4"/>` +
        `<line class="stub" x1="14" y1="0" x2="20" y2="0"/>` +
        (p.label ? `<text class="plabel" x="-19" y="5" text-anchor="end">${label(p.label)}</text>` : '');
    }
  });
  P.CONST = {
    kind: 'io', delay: 0,
    pins() { return [{ name: 'y', lx: 10, ly: 0, dir: 'out' }]; },
    bbox() { return [-12, -10, 22, 20]; },
    draw(p) { return `<text class="plabel" x="0" y="5" text-anchor="end">${p.v ? '1' : '0'}</text><line class="stub" x1="2" y1="0" x2="10" y2="0"/>`; },
    eval(p) { return { out: { y: p.v ? V1 : V0 } }; }
  };
  P.OUT = {
    kind: 'io', delay: 0,
    pins() { return [{ name: 'a', lx: -18, ly: 0, dir: 'in' }]; },
    bbox(p) { return [-18, -12, 36 + (p.label ? 9 * String(p.label).length : 0), 24]; },
    draw(p, st, val) {
      return `<line class="stub" x1="-18" y1="0" x2="-9" y2="0"/><circle class="led v${val === undefined ? 0 : val}" cx="0" cy="0" r="9"/>` +
        (val === VX || val === VZ ? `<text class="ledtxt" x="0" y="4" text-anchor="middle">${G.L.str(val)}</text>` : '') +
        (p.label ? `<text class="plabel" x="14" y="5">${label(p.label)}</text>` : '');
    },
    eval() { return { out: {} }; }
  };
  /* 버스 등 여러 드라이버가 만나는 점. 입력 핀은 연결 순서대로 자동 생성 */
  P.NET = {
    kind: 'net', delay: 0,
    pins(p) { const a = [{ name: 'y', lx: 0, ly: 0, dir: 'out' }]; for (let i = 0; i < (p.n || 0); i++) a.push({ name: 'i' + i, lx: 0, ly: 0, dir: 'in' }); return a; },
    bbox() { return [-4, -4, 8, 8]; },
    draw() { return `<circle class="dot" cx="0" cy="0" r="3"/>`; },
    eval(p, inp) { const vs = []; for (let i = 0; i < (p.n || 0); i++) vs.push(inp('i' + i)); const r = RESOLVE(vs); return { out: { y: r.v }, conflict: r.conflict }; }
  };
  P.TEXT = {
    kind: 'deco', delay: 0, pins() { return []; }, bbox(p) { return [0, -12, 8 * String(p.text).length, 16]; },
    draw(p) { return `<text class="note ${p.cls || ''}" x="0" y="0" text-anchor="${p.anchor || 'start'}">${label(p.text)}</text>`; },
    eval() { return { out: {} }; }
  };
  P.FRAME = {
    kind: 'deco', delay: 0, pins() { return []; }, bbox(p) { return [0, 0, p.w, p.h]; },
    draw(p) { return `<rect class="frame" x="0" y="0" width="${p.w}" height="${p.h}"/>` + (p.text ? `<text class="note" x="6" y="-5">${label(p.text)}</text>` : ''); },
    eval() { return { out: {} }; }
  };

  /* ---------- 상태도(그리기 전용) ----------
   * states: [{n, code, out, x, y}], arcs: [{f, t, label, when, bend, loop}], bits: 상태 비트(코드 문자열의 왼쪽부터) */
  P.FSM = {
    kind: 'deco', delay: 0,
    pins() { return []; },
    bbox(p) {
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
      for (const s of p.states) { x0 = Math.min(x0, s.x - 60); y0 = Math.min(y0, s.y - 70); x1 = Math.max(x1, s.x + 60); y1 = Math.max(y1, s.y + 70); }
      // 제목과 아래 설명 글도 경계 안에 넣는다(상태도만 보기에서 잘리지 않게)
      if (p.titleAt) { x0 = Math.min(x0, p.titleAt[0]); y0 = Math.min(y0, p.titleAt[1] - 10); }
      if (p.noteAt) { x0 = Math.min(x0, p.noteAt[0]); y1 = Math.max(y1, p.noteAt[1] + 10); }
      return [x0, y0 - 20, x1 - x0, y1 - y0 + 20];
    },
    draw() { return ''; },
    eval() { return { out: {} }; },
    // 현재 상태 코드(모르면 null)
    current(p, sim) {
      let code = '';
      for (const b of p.bits) { const v = sim.sig(b); if (v !== V0 && v !== V1) return null; code += v; }
      return p.states.find(s => s.code === code) || { n: '?', code };
    },
    nextArc(p, sim, cur) {
      if (!cur) return null;
      // need: 이 신호들이 0/1로 정해졌을 때만 이 화살표를 고른다(나머지 경우를 묶은 화살표가 X에서 잘못 켜지지 않게)
      const known = k => { const v = sim.sig(k); return v === V0 || v === V1; };
      return p.arcs.find(a => a.f === cur.n && (a.need || []).every(known) && Object.entries(a.when || {}).every(([k, v]) => {
        const sv = sim.sig(k);
        return Array.isArray(v) ? v.includes(sv) : sv === v;
      })) || null;
    },
    drawFsm(p, sim) {
      const R = p.r || 26;
      const S = {}; for (const s of p.states) S[s.n] = s;
      const cur = this.current(p, sim), nx = this.nextArc(p, sim, cur);
      let s = '';
      if (p.title) s += `<text class="note title" x="${p.titleAt ? p.titleAt[0] : 0}" y="${p.titleAt ? p.titleAt[1] : -10}">${label(p.title)}</text>`;
      for (const a of p.arcs) {
        const A = S[a.f], B = S[a.t], on = nx === a;
        let d, lx, ly;
        if (a.f === a.t) {
          const dir = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[a.loop || 'top'];
          const px = -dir[1], py = dir[0];
          const sx = A.x + dir[0] * R + px * 10, sy = A.y + dir[1] * R + py * 10;
          const ex = A.x + dir[0] * R - px * 10, ey = A.y + dir[1] * R - py * 10;
          const c1x = A.x + dir[0] * (R + 42) + px * 26, c1y = A.y + dir[1] * (R + 42) + py * 26;
          const c2x = A.x + dir[0] * (R + 42) - px * 26, c2y = A.y + dir[1] * (R + 42) - py * 26;
          d = `M${sx},${sy} C${c1x},${c1y} ${c2x},${c2y} ${ex},${ey}`;
          lx = A.x + dir[0] * (R + 48); ly = A.y + dir[1] * (R + 48) + (dir[1] === 0 ? 4 : dir[1] > 0 ? 10 : -2);
        } else {
          const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
          const bend = a.bend === undefined ? 0 : a.bend;
          const mx = (A.x + B.x) / 2 - uy * bend * L, my = (A.y + B.y) / 2 + ux * bend * L;
          // 원 테두리에서 시작·끝
          const a1 = Math.atan2(my - A.y, mx - A.x), a2 = Math.atan2(my - B.y, mx - B.x);
          const sx = A.x + R * Math.cos(a1), sy = A.y + R * Math.sin(a1), ex = B.x + R * Math.cos(a2), ey = B.y + R * Math.sin(a2);
          d = `M${sx},${sy} Q${mx},${my} ${ex},${ey}`;
          lx = (sx + 2 * mx + ex) / 4 + (a.lo ? a.lo[0] : 0); ly = (sy + 2 * my + ey) / 4 + (a.lo ? a.lo[1] : 0);
        }
        s += `<path class="farc${on ? ' next' : ''}" d="${d}" marker-end="url(#${on ? 'fhead-on' : 'fhead'})"/>`;
        s += `<text class="flabel${on ? ' next' : ''}" x="${lx}" y="${ly}" text-anchor="middle">${label(a.label)}</text>`;
      }
      if (p.reset) {
        const A = S[p.reset], dir = p.resetDir || [0, -1];
        const sx = A.x + dir[0] * (R + 34), sy = A.y + dir[1] * (R + 34), ex = A.x + dir[0] * R, ey = A.y + dir[1] * R;
        s += `<path class="farc" d="M${sx},${sy} L${ex},${ey}" marker-end="url(#fhead)"/><text class="flabel" x="${sx + (dir[0] ? dir[0] * 4 : 0)}" y="${sy - 4}" text-anchor="${dir[0] < 0 ? 'end' : 'middle'}">Reset</text>`;
      }
      for (const st of p.states) {
        const here = cur && cur.n === st.n, tgt = nx && nx.t === st.n;
        s += `<circle class="fnode${here ? ' cur' : ''}${tgt && !here ? ' tgt' : ''}" cx="${st.x}" cy="${st.y}" r="${R}"/>`;
        s += `<text class="fname" x="${st.x}" y="${st.y + (st.out !== undefined ? -2 : 5)}" text-anchor="middle">${label(st.n)}</text>`;
        if (st.out !== undefined) s += `<text class="fout" x="${st.x}" y="${st.y + 14}" text-anchor="middle">${label(st.out)}</text>`;
        if (p.showCode !== false) {
          // 위에서 들어오는 Reset 화살표와 겹치지 않게 코드 글자를 오른쪽으로 비킨다
          const rd = p.resetDir || [0, -1], dodge = p.reset === st.n && rd[0] === 0 && rd[1] < 0;
          s += `<text class="fcode" x="${st.x + (dodge ? 6 : 0)}" y="${st.y - R - 5}" text-anchor="${dodge ? 'start' : 'middle'}">${st.code}</text>`;
        }
      }
      const note = cur ? `현재 상태 ${cur.n}` + (nx ? `, 다음 클럭에 ${nx.t}로` : '') : '현재 상태: 아직 모름(X)';
      s += `<text class="fnote" x="${p.noteAt ? p.noteAt[0] : 0}" y="${p.noteAt ? p.noteAt[1] : -30}">${note}</text>`;
      return s;
    }
  };

  /* ---------- 블록(동작 수준) ---------- */
  // 블록 공통: 직사각형, 핀 목록 [{name, side:'L'|'R'|'T'|'B', at(위치 px), dir, text, clk, bubble}]
  function box(spec) {
    return Object.assign({
      kind: 'block', delay: 1,
      pins(p) {
        const w = this.w(p), h = this.h(p);
        return this.pinSpec(p).map(q => {
          const o = { name: q.name, dir: q.dir };
          const ext = q.bubble ? 18 : 10;
          if (q.side === 'L') { o.lx = -w / 2 - ext; o.ly = -h / 2 + q.at; }
          if (q.side === 'R') { o.lx = w / 2 + ext; o.ly = -h / 2 + q.at; }
          if (q.side === 'T') { o.lx = -w / 2 + q.at; o.ly = -h / 2 - ext; }
          if (q.side === 'B') { o.lx = -w / 2 + q.at; o.ly = h / 2 + ext; }
          return o;
        });
      },
      bbox(p) { const w = this.w(p), h = this.h(p); return [-w / 2 - 20, -h / 2 - 20, w + 40, h + 40]; },
      draw(p) {
        const w = this.w(p), h = this.h(p), L = -w / 2, T = -h / 2;
        let s = `<rect class="body" x="${L}" y="${T}" width="${w}" height="${h}"/>`;
        for (const q of this.pinSpec(p)) {
          const ext = q.bubble ? 18 : 10;
          let x1, y1, x2, y2, tx, ty, anc = 'start', bx, by;
          if (q.side === 'L') { x1 = L - ext; x2 = L; y1 = y2 = T + q.at; tx = L + (q.clk ? 12 : 4); ty = y1 + 4; bx = L - 4; by = y1; }
          if (q.side === 'R') { x1 = L + w; x2 = L + w + ext; y1 = y2 = T + q.at; tx = L + w - 4; ty = y1 + 4; anc = 'end'; bx = L + w + 4; by = y1; }
          if (q.side === 'T') { y1 = T - ext; y2 = T; x1 = x2 = L + q.at; tx = x1; ty = T + 12; anc = 'middle'; bx = x1; by = T - 4; }
          if (q.side === 'B') { y1 = T + h; y2 = T + h + ext; x1 = x2 = L + q.at; tx = x1; ty = T + h - 4; anc = 'middle'; bx = x1; by = T + h + 4; }
          if (q.bubble) {
            if (q.side === 'L') { s += `<line class="stub" x1="${x1}" y1="${y1}" x2="${L - 8}" y2="${y1}"/>`; }
            else if (q.side === 'R') { s += `<line class="stub" x1="${L + w + 8}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }
            else if (q.side === 'T') { s += `<line class="stub" x1="${x1}" y1="${y1}" x2="${x1}" y2="${T - 8}"/>`; }
            else { s += `<line class="stub" x1="${x1}" y1="${T + h + 8}" x2="${x2}" y2="${y2}"/>`; }
            s += `<circle class="body" cx="${bx}" cy="${by}" r="4"/>`;
          } else s += `<line class="stub" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
          if (q.clk) s += `<path class="body nofill" d="M${L},${y1 - 6} L${L + 8},${y1} L${L},${y1 + 6}"/>`;
          if (q.text !== '') s += `<text class="pinlabel" x="${tx}" y="${ty}" text-anchor="${anc}">${label(q.text !== undefined ? q.text : q.name)}</text>`;
        }
        if (this.title) { const t = this.title(p); if (t) s += `<text class="blocktitle" x="0" y="${T + h / 2 + 4}" text-anchor="middle">${label(t)}</text>`; }
        return s;
      }
    }, spec);
  }

  // 입력 둘 중 X가 있으면 0/1을 모두 넣어 보고, 결과가 하나로 같을 때만 그 값
  function either(a, b, f) {
    const as = a === VX ? [V0, V1] : [a], bs = b === VX ? [V0, V1] : [b];
    const r = new Set(); for (const x of as) for (const y of bs) r.add(f(x, y));
    return r.size === 1 ? [...r][0] : VX;
  }
  // 플립플롭 공통 동작
  function ffCommon(p, inp, st, ctx, nextQ) {
    const t = ctx.t;
    st = Object.assign({}, st);
    const c = norm(inp('C'));
    const pos = !p.neg;
    let edge = false;
    if (st.lastC !== undefined) edge = pos ? (st.lastC === V0 && c === V1) : (st.lastC === V1 && c === V0);
    // 데이터 변화 시점 기록(setup/hold 판정용)
    const dsig = p.dataPins ? p.dataPins.map(n => norm(inp(n))).join('') : '';
    if (st.lastD !== undefined && dsig !== st.lastD) st.lastDchg = t;
    let q = st.q;
    if (st.meta > 0) { st.meta--; if (st.meta === 0) q = ((t * 2654435761) >>> 16) & 1; }
    if (edge) {
      let nq = nextQ(q);
      if (p.tsu && st.lastDchg !== undefined && t - st.lastDchg < p.tsu) { nq = VX; st.meta = p.meta || 3; }
      q = nq; st.lastEdge = t;
    } else if (p.th && st.lastEdge !== undefined && st.lastDchg === t && t - st.lastEdge < p.th) {
      q = VX; st.meta = p.meta || 3;
    }
    // 비동기 clear/preset (active-low)
    const hasClr = p.clr, hasPre = p.pre;
    const clr = hasClr ? norm(inp('CLRn')) : V1, pre = hasPre ? norm(inp('PREn')) : V1;
    // X인 제어 입력은 0과 1 두 경우를 모두 따져서, 결과가 같을 때만 값을 정한다
    const outcome = (cl, pr) => (cl === V0 && pr === V0) ? VX : cl === V0 ? V0 : pr === V0 ? V1 : q;
    const cs = clr === VX ? [V0, V1] : [clr], ps = pre === VX ? [V0, V1] : [pre];
    const res = new Set(); for (const a of cs) for (const b of ps) res.add(outcome(a, b));
    const nq = res.size === 1 ? [...res][0] : VX;
    if (nq !== q || clr === V0 || pre === V0) st.meta = 0;
    q = nq;
    st.q = q; st.lastC = c; st.lastD = dsig;
    return { out: { Q: q, Qn: NOT(q) }, st };
  }

  function ffBox(cfg) {
    return box({
      w: () => 50, h: () => 60,
      init(p) { return { q: p.init === undefined ? VX : p.init }; },
      pinSpec(p) {
        const a = cfg.ins(p).slice();
        a.push({ name: 'Q', side: 'R', at: 15, dir: 'out' });
        if (!p.noQn) a.push({ name: 'Qn', side: 'R', at: 45, dir: 'out', text: '~Q' });
        if (p.clr) a.push({ name: 'CLRn', side: 'B', at: 25, dir: 'in', text: '', bubble: true });
        if (p.pre) a.push({ name: 'PREn', side: 'T', at: 25, dir: 'in', text: '', bubble: true });
        return a;
      },
      title: () => '',
      eval(p, inp, st, ctx) {
        const pp = Object.assign({ dataPins: cfg.data }, p);
        return ffCommon(pp, inp, st, ctx, q => cfg.next(inp, q));
      }
    });
  }
  const clkPin = p => ({ name: 'C', side: 'L', at: 45, dir: 'in', clk: true, text: '', bubble: !!p.neg });
  P.DFF = ffBox({ data: ['D'], ins: p => [{ name: 'D', side: 'L', at: 15, dir: 'in' }, clkPin(p)], next: inp => norm(inp('D')) });
  P.TFF = ffBox({ data: ['T'], ins: p => [{ name: 'T', side: 'L', at: 15, dir: 'in' }, clkPin(p)],
    next: (inp, q) => { const t = norm(inp('T')); if (t === VX || q === VX) return t === V0 ? q : VX; return t ? NOT(q) : q; } });
  P.JKFF = box(Object.assign({}, ffBox({ data: ['J', 'K'], ins: () => [], next: () => 0 }), {
    h: () => 70,
    pinSpec(p) {
      const a = [{ name: 'J', side: 'L', at: 15, dir: 'in' }, { name: 'C', side: 'L', at: 35, dir: 'in', clk: true, text: '', bubble: !!p.neg }, { name: 'K', side: 'L', at: 55, dir: 'in' },
        { name: 'Q', side: 'R', at: 15, dir: 'out' }];
      if (!p.noQn) a.push({ name: 'Qn', side: 'R', at: 55, dir: 'out', text: '~Q' });
      if (p.clr) a.push({ name: 'CLRn', side: 'B', at: 25, dir: 'in', text: '', bubble: true });
      if (p.pre) a.push({ name: 'PREn', side: 'T', at: 25, dir: 'in', text: '', bubble: true });
      return a;
    },
    eval(p, inp, st, ctx) {
      const pp = Object.assign({ dataPins: ['J', 'K'] }, p);
      return ffCommon(pp, inp, st, ctx, q => {
        const j = norm(inp('J')), k = norm(inp('K'));
        return either(j, k, (a, b) => (!a && !b) ? q : (!a && b) ? V0 : (a && !b) ? V1 : NOT(q));
      });
    }
  }));
  P.SRFF = box(Object.assign({}, P.JKFF, {
    pinSpec(p) { return P.JKFF.pinSpec(p).map(q => q.name === 'J' ? Object.assign({}, q, { name: 'S' }) : q.name === 'K' ? Object.assign({}, q, { name: 'R' }) : q); },
    eval(p, inp, st, ctx) {
      const pp = Object.assign({ dataPins: ['S', 'R'] }, p);
      return ffCommon(pp, inp, st, ctx, q => {
        const s = norm(inp('S')), r = norm(inp('R'));
        return either(s, r, (a, b) => (!a && !b) ? q : (!a && b) ? V0 : (a && !b) ? V1 : VX);
      });
    }
  }));
  // 동작 수준 gated D latch (5.10 비교용)
  P.DLATCH = box({
    w: () => 50, h: () => 60,
    init(p) { return { q: p.init === undefined ? VX : p.init }; },
    pinSpec(p) {
      const a = [{ name: 'D', side: 'L', at: 15, dir: 'in' }, { name: 'C', side: 'L', at: 45, dir: 'in', text: 'Clk' }, { name: 'Q', side: 'R', at: 15, dir: 'out' }];
      if (!p.noQn) a.push({ name: 'Qn', side: 'R', at: 45, dir: 'out', text: '~Q' });
      return a;
    },
    eval(p, inp, st) {
      st = Object.assign({}, st);
      const c = norm(inp('C')), d = norm(inp('D'));
      if (c === V1) st.q = d; else if (c === VX && st.q !== d) st.q = VX;
      return { out: { Q: st.q, Qn: NOT(st.q) }, st };
    }
  });

  /* n비트 카운터 블록(병렬 로드, enable): 5.25, 5.27용 */
  P.COUNTER = box({
    w: () => 70, h: p => 30 + 20 * (p.bits || 3) + 40,
    init(p) { return { q: p.initQ === undefined ? 0 : p.initQ, x: p.initQ === undefined }; },
    pinSpec(p) {
      const n = p.bits || 3, a = [{ name: 'En', side: 'L', at: 15, dir: 'in', text: 'Enable' }];
      for (let i = 0; i < n; i++) a.push({ name: 'D' + i, side: 'L', at: 35 + 20 * i, dir: 'in', text: 'D_' + i });
      a.push({ name: 'L', side: 'L', at: 35 + 20 * n, dir: 'in', text: 'Load' });
      a.push({ name: 'C', side: 'L', at: 55 + 20 * n, dir: 'in', clk: true, text: '' });
      for (let i = 0; i < n; i++) a.push({ name: 'Q' + i, side: 'R', at: 35 + 20 * i, dir: 'out', text: 'Q_' + i });
      return a;
    },
    eval(p, inp, st, ctx) {
      st = Object.assign({}, st);
      const n = p.bits || 3, c = norm(inp('C'));
      if (st.lastC === V0 && c === V1) {
        const ld = norm(inp('L')), en = norm(inp('En'));
        if (ld === V1) {
          let q = 0, x = false; for (let i = 0; i < n; i++) { const d = norm(inp('D' + i)); if (d === VX) x = true; else q |= d << i; }
          st.q = q; st.x = x;
        } else if (ld === VX) st.x = true;
        else if (en === V1 && !st.x) st.q = (st.q + 1) % (1 << n);
        else if (en === VX) st.x = true;
      }
      st.lastC = c;
      const out = {}; for (let i = 0; i < n; i++) out['Q' + i] = st.x ? VX : ((st.q >> i) & 1);
      return { out, st };
    }
  });

  /* ---------- 06-2용 블록 ---------- */
  // 전가산기 블록(6.43, 6.47): a, b, ci → s, co
  // arr: 교과서 배열 그림 모양(3.35, 3.41). a, b 위, c_in 오른쪽, c_out 왼쪽, s 아래 → 오른쪽이 아래 자리
  // zero: 0으로 묶어 핀을 없앨 입력 목록(예: ['ci'])
  P.FA = box({
    w: () => 60, h: p => p.arr ? 50 : 70,
    pinSpec(p) {
      const z = p.zero || [];
      const a = p.arr
        ? [{ name: 'b', side: 'T', at: 15, dir: 'in' }, { name: 'a', side: 'T', at: 45, dir: 'in' }, { name: 'ci', side: 'R', at: 35, dir: 'in', text: '' },
          { name: 'co', side: 'L', at: 35, dir: 'out', text: '' }, { name: 's', side: 'B', at: 30, dir: 'out', text: '' }]
        : [{ name: 'a', side: 'L', at: 15, dir: 'in' }, { name: 'b', side: 'L', at: 35, dir: 'in' }, { name: 'ci', side: 'L', at: 55, dir: 'in', text: 'c_{in}' },
          { name: 's', side: 'R', at: 15, dir: 'out' }, { name: 'co', side: 'R', at: 55, dir: 'out', text: 'c_{out}' }];
      return a.filter(q => !z.includes(q.name));
    },
    title: () => 'FA',
    eval(p, inp) {
      const z = p.zero || [], get = n => z.includes(n) ? V0 : inp(n);
      const a = get('a'), b = get('b'), c = get('ci');
      return { out: { s: XOR([a, b, c]), co: OR([AND([a, b]), AND([a, c]), AND([b, c])]) } };
    }
  });

  (function () {
    const base = P.FA.draw;
    P.FA.draw = function (p, st, val) {
      let s = base.call(this, p, st, val);
      if (p.arr) for (const n of p.zero || []) {
        if (n === 'ci') s += `<text class="pinlabel" x="36" y="14">0</text>`;
        if (n === 'b') s += `<text class="pinlabel" x="-15" y="-29" text-anchor="middle">0</text>`;
      }
      return s;
    };
  })();

  /* 계산 보기(그리기 전용): 회로 정의의 render(sim, label, esc)가 SVG 문자열을 돌려준다. 손 계산 표, IEEE 비트 칸 등 */
  P.CALC = {
    kind: 'deco', delay: 0,
    pins() { return []; },
    bbox(p) { return p.box || [0, 0, 300, 200]; },
    draw() { return ''; },
    eval() { return { out: {} }; },
    drawFsm(p, sim) { return p.render(sim, label, esc); }
  };

  // n비트 시프트 레지스터(오른쪽으로 밀기, 6.39). 안의 칸에 지금 내용을 보여 준다.
  // 핀: Load(p.load), D0.. (위쪽, p.load일 때), Sin(p.sin), C, 오른쪽 Q = 맨 아래 비트(직렬 출력). 숨은 출력 b0..(n-1)은 파형용
  const SHC = 56;
  P.SHREG = box({
    w: p => SHC * (p.bits || 4) + 16, h: () => 60,
    init(p) { const n = p.bits || 4, v = p.initV || 0; return { b: Array.from({ length: n }, (_, i) => (v >> i) & 1) }; },
    pinSpec(p) {
      const n = p.bits || 4, a = [];
      if (p.load) for (let i = 0; i < n; i++) a.push({ name: 'D' + i, side: 'T', at: 8 + SHC * (n - 1 - i) + SHC / 2, dir: 'in', text: '' });
      if (p.sin) a.push({ name: 'Sin', side: 'L', at: 15, dir: 'in', text: '' });
      if (p.load) a.push({ name: 'L', side: 'L', at: 30, dir: 'in', text: '' });
      a.push({ name: 'C', side: 'L', at: 48, dir: 'in', clk: true, text: '' });
      a.push({ name: 'Q', side: 'R', at: 30, dir: 'out', text: '' });
      return a;
    },
    eval(p, inp, st) {
      st = Object.assign({}, st, { b: st.b.slice() });
      const n = p.bits || 4, c = norm(inp('C'));
      if (st.lastC === V0 && c === V1) {
        const ld = p.load ? norm(inp('L')) : V0;
        if (ld === V1) for (let i = 0; i < n; i++) st.b[i] = norm(inp('D' + i));
        else if (ld === VX) st.b = st.b.map(() => VX);
        else { for (let i = 0; i < n - 1; i++) st.b[i] = st.b[i + 1]; st.b[n - 1] = p.sin ? norm(inp('Sin')) : V0; }
      }
      st.lastC = c;
      const out = { Q: st.b[0] };
      for (let i = 0; i < n; i++) out['b' + i] = st.b[i];
      return { out, st };
    }
  });
  (function () {
    const base = P.SHREG.draw;
    P.SHREG.draw = function (p, st) {
      const n = p.bits || 4, w = this.w(p), L = -w / 2;
      let s = base.call(this, p);
      for (let k = 0; k < n; k++) {
        const i = n - 1 - k, x = L + 8 + SHC * k, v = st && st.b ? st.b[i] : VX;
        if (k) s += `<line class="stub" x1="${x}" y1="-18" x2="${x}" y2="18"/>`;
        s += `<text class="regbit b${v === V0 ? 0 : v === V1 ? 1 : 'x'}" x="${x + SHC / 2}" y="6" text-anchor="middle">${G.L.str(v)}</text>`;
        s += `<text class="pinlabel" x="${x + SHC / 2}" y="26" text-anchor="middle">${label((p.bitName || 'b') + '_' + i)}</text>`;
      }
      return s;
    };
  })();

  /* ---------- ASM chart(그리기 전용, 6.81~6.83) ----------
   * states: [{n, code, x, y, out}] 상태 상자, decs: [{x, y, cond}] 판단 상자, couts: [{x, y, out, st, when}] 조건 출력 상자
   * links: [{pts:[[x,y],...], st, when, arrow}] 선. st 상태에 있고 when이 맞으면 강조. arcs: 다음 상태 계산용(FSM과 같은 형식) */
  const matchWhen = (sim, when) => Object.entries(when || {}).every(([k, v]) => {
    const sv = sim.sig(k);
    return Array.isArray(v) ? v.includes(sv) : sv === v;
  });
  P.FSM.diagram = true;
  P.ASM = {
    kind: 'deco', delay: 0, diagram: true,
    pins() { return []; },
    bbox(p) {
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
      const pts = [].concat(p.states, p.decs || [], p.couts || []).map(e => [e.x, e.y]);
      for (const l of p.links) for (const q of l.pts) pts.push(q);
      for (const [x, y] of pts) { x0 = Math.min(x0, x - 70); y0 = Math.min(y0, y - 40); x1 = Math.max(x1, x + 70); y1 = Math.max(y1, y + 40); }
      if (p.titleAt) { x0 = Math.min(x0, p.titleAt[0]); y0 = Math.min(y0, p.titleAt[1] - 10); }
      if (p.noteAt) { x0 = Math.min(x0, p.noteAt[0]); y1 = Math.max(y1, p.noteAt[1] + 10); }
      return [x0, y0 - 30, x1 - x0, y1 - y0 + 50];
    },
    draw() { return ''; },
    eval() { return { out: {} }; },
    current(p, sim) { return P.FSM.current(p, sim); },
    nextArc(p, sim, cur) { return P.FSM.nextArc(p, sim, cur); },
    drawFsm(p, sim) {
      const cur = this.current(p, sim), nx = this.nextArc(p, sim, cur);
      const live = e => cur && e.st === cur.n && matchWhen(sim, e.when);
      let s = '';
      if (p.title) s += `<text class="note title" x="${p.titleAt ? p.titleAt[0] : 0}" y="${p.titleAt ? p.titleAt[1] : -10}">${label(p.title)}</text>`;
      for (const l of p.links) {
        const on = live(l);
        s += `<path class="farc${on ? ' next' : ''}" d="M${l.pts.map(q => q[0] + ',' + q[1]).join(' L')}"${l.arrow === false ? '' : ` marker-end="url(#${on ? 'fhead-on' : 'fhead'})"`}/>`;
      }
      for (const t of p.labels || []) s += `<text class="flabel" x="${t[0]}" y="${t[1]}" text-anchor="middle">${label(t[2])}</text>`;
      for (const st of p.states) {
        const here = cur && cur.n === st.n, tgt = nx && nx.t === st.n && !here;
        s += `<rect class="fnode${here ? ' cur' : ''}${tgt ? ' tgt' : ''}" x="${st.x - 45}" y="${st.y - 18}" width="90" height="36"/>`;
        s += `<text class="fname" x="${st.x - 52}" y="${st.y - 22}" text-anchor="end">${label(st.n)}</text>`;
        if (st.out) s += `<text class="fout" x="${st.x}" y="${st.y + 5}" text-anchor="middle">${label(st.out)}</text>`;
        if (p.showCode !== false) s += `<text class="fcode" x="${st.x + 52}" y="${st.y - 22}">${st.code}</text>`;
      }
      for (const d of p.decs || []) {
        s += `<path class="fnode" d="M${d.x - 34},${d.y} L${d.x},${d.y - 22} L${d.x + 34},${d.y} L${d.x},${d.y + 22} Z"/>`;
        s += `<text class="fout" x="${d.x}" y="${d.y + 5}" text-anchor="middle">${label(d.cond)}</text>`;
      }
      for (const c of p.couts || []) {
        s += `<rect class="fnode${live(c) ? ' cur' : ''}" x="${c.x - 36}" y="${c.y - 16}" width="72" height="32" rx="16"/>`;
        s += `<text class="fout" x="${c.x}" y="${c.y + 5}" text-anchor="middle">${label(c.out)}</text>`;
      }
      const note = cur ? `현재 상태 ${cur.n}` + (nx ? `, 다음 클럭에 ${nx.t}로` : '') : '현재 상태: 아직 모름(X)';
      s += `<text class="fnote" x="${p.noteAt ? p.noteAt[0] : 0}" y="${p.noteAt ? p.noteAt[1] : -30}">${note}</text>`;
      return s;
    }
  };

  /* ---------- 상태 최소화 분할 단계(6.51 → 6.52) ----------
   * Space(1단계)마다 분할을 한 번 더 나눈다. 더 안 나뉘면 안정 상태 */
  P.MINIM = {
    kind: 'deco', delay: 1,
    pins() { return []; },
    bbox(p) { return [-10, -40, 760, 120 + 26 * p.rows.length + 40 * p.steps.length]; },
    init() { return { k: 0 }; },
    eval(p, inp, st) { const k = Math.min(st.k + 1, p.steps.length - 1); return { out: { k }, st: { k } }; },
    draw(p, st) {
      const k = st ? st.k : 0, step = p.steps[k];
      const blk = {}; step.P.forEach((g, i) => { const ci = step.c ? step.c[i] : i; for (const c of g) blk[c] = ci; });
      const cols = [0, 70, 150, 230, 300], RH = 26;
      let s = `<text class="note title" x="0" y="-18">${label(p.title)}</text>`;
      p.head.forEach((h, j) => { s += `<text class="mhead" x="${cols[j] + 30}" y="8" text-anchor="middle">${label(h)}</text>`; });
      p.rows.forEach((r, i) => {
        const y = 16 + i * RH;
        r.forEach((c, j) => {
          const g = j < 3 && blk[c] !== undefined ? ' pg' + (blk[c] % 4) : '';
          const bad = step.mark && step.mark.includes(r[0]) && j === 0 ? ' bad' : '';
          s += `<rect class="mcell${g}${bad}" x="${cols[j]}" y="${y}" width="60" height="${RH - 4}" rx="3"/>`;
          s += `<text class="mtxt" x="${cols[j] + 30}" y="${y + 16}" text-anchor="middle">${label(c)}</text>`;
        });
      });
      const X = 380;
      p.steps.forEach((q, i) => {
        if (i > k) return;
        const y = 16 + i * 44, now = i === k;
        let x = X + 40;
        s += `<text class="mtxt${now ? ' now' : ''}" x="${X}" y="${y + 16}">${label('P_' + (i + 1))} =</text>`;
        q.P.forEach((g, j) => {
          const w = 16 + 12 * g.length;
          s += `<rect class="mcell pg${(q.c ? q.c[j] : j) % 4}" x="${x}" y="${y}" width="${w}" height="22" rx="3"/><text class="mtxt" x="${x + w / 2}" y="${y + 16}" text-anchor="middle">(${g.join('')})</text>`;
          x += w + 6;
        });
      });
      const ny = 16 + Math.max(p.rows.length * RH, (k + 1) * 44) + 18;
      s += `<text class="fnote" x="0" y="${ny}">${label(step.why)}</text>`;
      if (step.result) {
        const ry = ny + 22;
        s += `<text class="note title" x="0" y="${ry + 14}">${label(step.result.title)}</text>`;
        step.result.rows.forEach((r, i) => r.forEach((c, j) => {
          s += `<rect class="mcell" x="${cols[j]}" y="${ry + 24 + i * RH}" width="60" height="${RH - 4}" rx="3"/><text class="mtxt" x="${cols[j] + 30}" y="${ry + 40 + i * RH}" text-anchor="middle">${label(c)}</text>`;
        }));
      }
      return s;
    }
  };

  /* ---------- 07용 부품 ---------- */
  // tri-state의 등가 회로(7.1b): e=1이면 스위치가 닫혀 a가 그대로, e=0이면 열려서 Z
  P.SWITCH = {
    kind: 'gate', delay: 1,
    pins() { return [{ name: 'a', lx: -25, ly: 0, dir: 'in' }, { name: 'e', lx: 0, ly: -25, dir: 'in' }, { name: 'y', lx: 25, ly: 0, dir: 'out' }]; },
    bbox() { return [-25, -25, 50, 40]; },
    init() { return { e: VX }; },
    draw(p, st) {
      const e = st ? st.e : VX;
      let s = `<line class="stub" x1="-25" y1="0" x2="-12" y2="0"/><circle class="body" cx="-10" cy="0" r="2.5"/><circle class="body" cx="12" cy="0" r="2.5"/><line class="stub" x1="14" y1="0" x2="25" y2="0"/>`;
      s += e === V1 ? `<line class="stub sw" x1="-8" y1="0" x2="10" y2="0"/>` : `<line class="stub sw" x1="-8" y1="0" x2="8" y2="-12"/>`;
      s += `<line class="stub" x1="0" y1="-25" x2="0" y2="-12" stroke-dasharray="2 2"/>`;
      return s;
    },
    eval(p, inp) {
      const e = norm(inp('e')), a = inp('a');
      return { out: { y: e === V1 ? norm(a) : e === V0 ? VZ : VX }, st: { e } };
    }
  };

  // 2:1 MUX (사다리꼴). s=0 → i0, s=1 → i1
  P.MUX2 = {
    kind: 'gate', delay: 1,
    pins() { return [{ name: 'i0', lx: -25, ly: -10, dir: 'in' }, { name: 'i1', lx: -25, ly: 10, dir: 'in' }, { name: 's', lx: 0, ly: 30, dir: 'in' }, { name: 'y', lx: 25, ly: 0, dir: 'out' }]; },
    bbox() { return [-25, -25, 50, 55]; },
    draw() {
      return `<line class="stub" x1="-25" y1="-10" x2="-12" y2="-10"/><line class="stub" x1="-25" y1="10" x2="-12" y2="10"/>` +
        `<path class="body" d="M-12,-24 L12,-12 L12,12 L-12,24 Z"/><line class="stub" x1="12" y1="0" x2="25" y2="0"/><line class="stub" x1="0" y1="18" x2="0" y2="30"/>` +
        `<text class="pinlabel" x="-9" y="-6">0</text><text class="pinlabel" x="-9" y="14">1</text>`;
    },
    eval(p, inp) {
      const s = norm(inp('s')), a = norm(inp('i0')), b = norm(inp('i1'));
      return { out: { y: s === V0 ? a : s === V1 ? b : (a === b && a !== VX ? a : VX) } };
    }
  };

  // n비트 레지스터(7.2의 R 상자): 클럭 에지에 L=1이면 D를 저장. 위쪽 핀 D(왼쪽)·Q(오른쪽), 왼쪽 L, C
  P.REG = box({
    w: p => 80 * (p.bits || 1), h: () => 44,
    init(p) { const n = p.bits || 1, v = p.initV || 0; return { b: Array.from({ length: n }, (_, i) => (v >> i) & 1) }; },
    pinSpec(p) {
      const n = p.bits || 1, a = [];
      for (let i = 0; i < n; i++) {
        const k = n - 1 - i;
        a.push({ name: 'D' + i, side: 'T', at: 80 * k + 15, dir: 'in', text: n > 1 ? 'D_' + i : 'D' });
        a.push({ name: 'Q' + i, side: 'T', at: 80 * k + 65, dir: 'out', text: n > 1 ? 'Q_' + i : 'Q' });
      }
      a.push({ name: 'L', side: 'L', at: 14, dir: 'in', text: '' }, { name: 'C', side: 'L', at: 32, dir: 'in', clk: true, text: '' });
      return a;
    },
    eval(p, inp, st) {
      st = Object.assign({}, st, { b: st.b.slice() });
      const n = p.bits || 1, c = norm(inp('C'));
      if (st.lastC === V0 && c === V1) {
        const ld = norm(inp('L'));
        if (ld === V1) for (let i = 0; i < n; i++) st.b[i] = norm(inp('D' + i));
        else if (ld === VX) st.b = st.b.map(() => VX);
      }
      st.lastC = c;
      const out = {}; for (let i = 0; i < n; i++) out['Q' + i] = st.b[i];
      return { out, st };
    }
  });
  (function () {
    const base = P.REG.draw;
    P.REG.draw = function (p, st) {
      const n = p.bits || 1, L = -40 * n;
      let s = base.call(this, p);
      for (let k = 0; k < n; k++) {
        const i = n - 1 - k, v = st && st.b ? st.b[i] : VX;
        s += `<text class="regbit b${v === V0 ? 0 : v === V1 ? 1 : 'x'}" x="${L + 80 * k + 40}" y="14" text-anchor="middle">${G.L.str(v)}</text>`;
      }
      if (p.name) s += `<text class="blocktitle" x="0" y="38" text-anchor="middle">${label(p.name)}</text>`;
      return s;
    };
  })();

  /* 프로그래머블 배열(ROM / PAL / PLA, 부록 B.6). 위에서 입력, 아래로 출력.
   * terms: 곱항마다 리터럴 번호 목록(2i = x_i, 2i+1 = x_i′), outs: 출력마다 곱항 번호 목록
   * andFixed / orFixed: 고정된 쪽은 점(●), 프로그램한 쪽은 ×로 그린다 */
  const PL = { c: 24, r: 22, top: 40 };
  const pldGeom = p => {
    const n = p.n, K = p.terms.length, M = p.outs.length;
    const colX = j => 20 + PL.c * j, andX = 20 + PL.c * 2 * n + 14, orX = m => andX + 54 + 34 * m;
    const rowY = k => PL.top + PL.r * k, orY = PL.top + PL.r * K + 26;
    return { n, K, M, colX, andX, orX, rowY, orY, W: orX(M - 1) + 30 };
  };
  P.PLD = {
    kind: 'block', delay: 1,
    pins(p) {
      const g = pldGeom(p), a = [];
      for (let i = 0; i < g.n; i++) a.push({ name: 'x' + i, lx: g.colX(2 * i), ly: -10, dir: 'in' });
      for (let m = 0; m < g.M; m++) a.push({ name: 'f' + m, lx: g.orX(m), ly: g.orY + 40, dir: 'out' });
      return a;
    },
    bbox(p) { const g = pldGeom(p); return [-10, -30, g.W + 20, g.orY + 80]; },
    init() { return {}; },
    eval(p, inp) {
      const g = pldGeom(p), lit = [];
      for (let i = 0; i < g.n; i++) { const v = norm(inp('x' + i)); lit.push(v, NOT(v)); }
      const prod = p.terms.map(t => t.length ? AND(t.map(j => lit[j])) : V0);
      const o = p.outs.map(s => s.length ? OR(s.map(k => prod[k])) : V0);
      const out = {}; o.forEach((v, m) => { out['f' + m] = v; });
      return { out, st: { lit, prod, o } };
    },
    draw(p, st) {
      const g = pldGeom(p), vc = v => v === V0 ? 'v0' : v === V1 ? 'v1' : 'vx';
      const lit = st && st.lit || [], prod = st && st.prod || [], o = st && st.o || [];
      const yEnd = g.rowY(g.K - 1) + 10;
      let s = `<rect class="pldbg" x="0" y="${PL.top - 16}" width="${g.andX + 26}" height="${yEnd - PL.top + 26}"/>` +
        `<rect class="pldbg" x="${g.andX + 34}" y="${PL.top - 16}" width="${g.W - g.andX - 34}" height="${yEnd - PL.top + 26}"/>`;
      s += `<text class="mhead" x="${(g.andX + 26) / 2}" y="${yEnd + 24}" text-anchor="middle">AND 배열 (${p.andFixed ? '고정' : '프로그램'})</text>`;
      s += `<text class="mhead" x="${(g.andX + 34 + g.W) / 2}" y="${PL.top - 22}" text-anchor="middle">OR 배열 (${p.orFixed ? '고정' : '프로그램'})</text>`;
      if (p.name) s += `<text class="note title" x="0" y="-16">${label(p.name)}</text>`;
      // 입력 버퍼와 세로 리터럴 선
      for (let i = 0; i < g.n; i++) {
        const xt = g.colX(2 * i), xc = g.colX(2 * i + 1);
        s += `<path class="w ${vc(lit[2 * i])}" d="M${xt},-10 L${xt},${yEnd}"/>`;
        s += `<path class="w ${vc(lit[2 * i + 1])}" d="M${xt},4 L${xc},4 L${xc},${yEnd}"/><circle class="body" cx="${xc}" cy="12" r="3"/>`;
        s += `<text class="pinlabel" x="${xt - 3}" y="${PL.top - 20}" text-anchor="end">${label(p.names[i])}</text>`;
        s += `<text class="pinlabel" x="${xc + 3}" y="${PL.top - 20}">${label('~' + p.names[i])}</text>`;
      }
      // 곱항(가로) + AND 기호
      p.terms.forEach((t, k) => {
        const y = g.rowY(k), c = vc(prod[k]);
        s += `<path class="w ${c}" d="M${g.colX(0) - 6},${y} L${g.andX - 8},${y}"/>`;
        s += `<path class="body" d="M${g.andX - 8},${y - 7} L${g.andX},${y - 7} A7,7 0 0 1 ${g.andX},${y + 7} L${g.andX - 8},${y + 7} Z"/>`;
        s += `<path class="w ${c}" d="M${g.andX + 7},${y} L${g.orX(g.M - 1) + 8},${y}"/>`;
        s += `<text class="mhead" x="${g.andX + 12}" y="${y - 3}">P${k + 1}</text>`;
        for (const j of t) {
          const x = g.colX(j);
          s += p.andFixed ? `<circle class="fxdot" cx="${x}" cy="${y}" r="3.5"/>` : `<text class="xmark" x="${x}" y="${y + 5}" text-anchor="middle">×</text>`;
        }
      });
      // OR 세로선 + OR 기호
      p.outs.forEach((sl, m) => {
        const x = g.orX(m), c = vc(o[m]);
        s += `<path class="w ${c}" d="M${x},${PL.top - 8} L${x},${g.orY - 8}"/>`;
        s += `<path class="body" d="M${x - 9},${g.orY - 8} Q${x},${g.orY - 2} ${x + 9},${g.orY - 8} Q${x + 8},${g.orY + 6} ${x},${g.orY + 14} Q${x - 8},${g.orY + 6} ${x - 9},${g.orY - 8} Z"/>`;
        s += `<path class="w ${c}" d="M${x},${g.orY + 14} L${x},${g.orY + 40}"/>`;
        for (const k of sl) {
          const y = g.rowY(k);
          s += p.orFixed ? `<circle class="fxdot" cx="${x}" cy="${y}" r="3.5"/>` : `<text class="xmark" x="${x}" y="${y + 5}" text-anchor="middle">×</text>`;
        }
      });
      return s;
    }
  };

  /* ---------- 04용 블록 ---------- */
  // 같은 값이면 그 값, 아니면 X (선택 신호가 X일 때)
  const agree = vs => vs.every(v => v === vs[0]) && (vs[0] === V0 || vs[0] === V1) ? vs[0] : VX;
  // 2^n:1 MUX 블록(사다리꼴). sel = 선택 비트 수, pitch = 입력 간격. 선택 핀 아래쪽: 왼쪽부터 s_{n-1} … s_0
  P.MUXB = box({
    w: () => 50, h: p => (p.pitch || 20) * (1 << (p.sel || 2)) + 20,
    pinSpec(p) {
      const n = p.sel || 2, N = 1 << n, pt = p.pitch || 20, a = [];
      for (let k = 0; k < N; k++) a.push({ name: 'i' + k, side: 'L', at: 10 + pt / 2 + pt * k, dir: 'in', text: k.toString(2).padStart(n, '0') });
      for (let j = 0; j < n; j++) a.push({ name: 's' + (n - 1 - j), side: 'B', at: 25 + (j - (n - 1) / 2) * 14, dir: 'in', text: '' });
      a.push({ name: 'y', side: 'R', at: this.h(p) / 2, dir: 'out', text: '' });
      return a;
    },
    eval(p, inp) {
      const n = p.sel || 2, N = 1 << n;
      let cand = [];
      for (let k = 0; k < N; k++) {
        let ok = true;
        for (let j = 0; j < n; j++) { const s = norm(inp('s' + j)); if (s !== VX && s !== ((k >> j) & 1)) { ok = false; break; } }
        if (ok) cand.push(norm(inp('i' + k)));
      }
      return { out: { y: cand.length === 1 ? cand[0] : agree(cand) } };
    }
  });
  (function () {
    const base = P.MUXB.draw;
    P.MUXB.draw = function (p) {
      const w = this.w(p), h = this.h(p), L = -w / 2, T = -h / 2, n = p.sel || 2;
      let s = base.call(this, p).replace(/<rect class="body"[^>]*\/>/, `<path class="body" d="M${L},${T} L${L + w},${T + 12} L${L + w},${T + h - 12} L${L},${T + h} Z"/>`);
      for (let j = 0; j < n; j++) s += `<text class="pinlabel" x="${L + 25 + (j - (n - 1) / 2) * 14}" y="${-T + 24}" text-anchor="middle">${label('s_' + (n - 1 - j))}</text>`;
      return s;
    };
  })();

  // n:2^n 디코더 블록. en이면 En 핀(0이면 모든 출력 0)
  P.DEC = box({
    w: () => 60, h: p => 20 * (1 << (p.n || 2)) + 20,
    pinSpec(p) {
      const n = p.n || 2, N = 1 << n, a = [];
      for (let j = 0; j < n; j++) a.push({ name: 'w' + j, side: 'L', at: 20 + 20 * j, dir: 'in', text: p.wl ? p.wl[j] : 'w_' + j });
      if (p.en) a.push({ name: 'En', side: 'L', at: this.h(p) - 15, dir: 'in', text: 'En' });
      for (let k = 0; k < N; k++) a.push({ name: 'y' + k, side: 'R', at: 20 + 20 * k, dir: 'out', text: 'y_' + k });
      return a;
    },
    eval(p, inp) {
      const n = p.n || 2, N = 1 << n, en = p.en ? norm(inp('En')) : V1, out = {};
      // 주소 비트 중 X가 있으면: 아는 비트와 어긋나는 출력은 확실히 0, 들어맞을 수 있는 출력만 X
      const w = []; for (let j = 0; j < n; j++) w.push(norm(inp('w' + j)));
      for (let k = 0; k < N; k++) {
        let fit = true, sure = true;
        for (let j = 0; j < n; j++) { if (w[j] === VX) sure = false; else if (w[j] !== ((k >> j) & 1)) fit = false; }
        out['y' + k] = en === V0 || !fit ? V0 : (sure && en === V1) ? V1 : VX;
      }
      return { out };
    }
  });

  // 16진수 → 7세그먼트 코드 변환기(그림 4.21의 진리표를 그대로). 출력 a~g
  const SEG7 = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011', '1110111', '0011111', '1001110', '0111101', '1001111', '1000111'];
  P.HEX7 = box({
    w: () => 70, h: () => 200,
    pinSpec() {
      const a = [];
      for (let j = 0; j < 4; j++) a.push({ name: 'w' + j, side: 'L', at: 40 + 40 * j, dir: 'in', text: 'w_' + j });
      'abcdefg'.split('').forEach((c, k) => a.push({ name: c, side: 'R', at: 25 + 25 * k, dir: 'out' }));
      return a;
    },
    eval(p, inp) {
      // X인 입력 비트는 0과 1을 모두 넣어 보고, 세그먼트 값이 모두 같을 때만 그 값
      const w = []; for (let j = 0; j < 4; j++) w.push(norm(inp('w' + j)));
      const cand = [];
      for (let v = 0; v < 16; v++) if (w.every((b, j) => b === VX || b === ((v >> j) & 1))) cand.push(v);
      const out = {};
      'abcdefg'.split('').forEach((c, k) => { out[c] = agree(cand.map(v => +SEG7[v][k])); });
      return { out };
    }
  });
  G.SEG7 = SEG7;

  P._esc = esc;
  G.PARTS = P;
})(window);
