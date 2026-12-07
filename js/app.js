/* 화면 */
(function (G) {
  'use strict';
  const { V0, V1, VX, VZ, str } = G.L;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = G.PARTS._esc;

  let def = null, sim = null, probes = [], vb = null, wavePx = G.Store.ui('wavePx') || 16;
  let statusMsg = '';

  /* ---------- 목록 ---------- */
  function planKey(ch, fig) { return ch + '|' + fig; }
  function buildList() {
    const q = $('#search').value.trim().toLowerCase();
    const only = $('#onlyStar').checked;
    const done = new Set(G.CIRCUITS.map(c => planKey(c.ch, c.plan || c.fig)));
    let h = '';
    for (const ch of G.CHAPTERS) {
      const items = [];
      for (const c of G.CIRCUITS.filter(c => c.ch === ch.id)) {
        const text = (c.fig + ' ' + c.title).toLowerCase();
        if (q && !text.includes(q)) continue;
        if (only && !G.Store.isStar(c.id)) continue;
        items.push(`<button class="citem${def && def.id === c.id ? ' cur' : ''}" data-id="${c.id}"><span class="fig">${esc(c.fig)}</span>${esc(c.title)}${G.Store.isStar(c.id) ? '<span class="star">★</span>' : ''}${G.Store.memo(c.id) ? '<span class="hasmemo" title="메모 있음">✎</span>' : ''}</button>`);
      }
      if (!only) for (const [pc, fig, name] of G.PLANNED.filter(p => p[0] === ch.id)) {
        if (done.has(planKey(pc, fig))) continue;
        if (q && !(fig + ' ' + name).toLowerCase().includes(q)) continue;
        items.push(`<div class="citem todo" title="아직 만들지 않음"><span class="fig">${esc(fig)}</span>${esc(name)}<span class="soon">준비 중</span></div>`);
      }
      if (items.length) h += `<div class="chap"><div class="chtitle">${esc(ch.title)}</div>${items.join('')}</div>`;
    }
    $('#clist').innerHTML = h || '<p class="empty">없음</p>';
  }

  /* ---------- 회로 불러오기 ---------- */
  const memoTimer = { t: null, pending: null };
  function flushMemo() {
    clearTimeout(memoTimer.t);
    const p = memoTimer.pending; memoTimer.pending = null;
    if (p) { if (!G.Store.setMemo(p.id, p.text)) toast('메모 저장 실패: 브라우저 저장 공간을 확인하세요'); buildList(); }
  }
  function load(id, keepView) {
    flushMemo();
    const d = G.CIRCUITS.find(c => c.id === id) || G.CIRCUITS[0];
    def = d;
    try { sim = new G.Sim(d); }
    catch (e) { toast('회로 정의 오류: ' + e.message); console.error(e); return; }
    probes = (d.probes || []).map(p => typeof p === 'string' ? { ref: p, label: p } : Object.assign({}, p));
    // 'S'와 'S.y'처럼 같은 선을 가리키는 이름을 하나로 맞춘다
    for (const p of probes) if (p.ref) p.ref = sim.resolvePin(p.ref, 'out');
    G.Store.ui('last', d.id);
    if (location.hash !== '#' + d.id) history.replaceState(null, '', '#' + d.id);
    $('#ctitle').innerHTML = `<span class="fig">${esc(d.fig)}</span> ${esc(d.title)} <span class="pg">${esc(d.page || '')}</span>`;
    $('#starBtn').classList.toggle('on', G.Store.isStar(d.id));
    $('#starBtn').textContent = G.Store.isStar(d.id) ? '북마크됨' : '북마크';
    const hasClk = sim.parts.some(p => p.T.isClock);
    $('#clockGrp').style.display = hasClk ? '' : 'none';
    if (hasClk) {
      if (!sim.auto) sim.auto = { on: false, half: d.half || 6 };
      $('#autoClk').checked = !!sim.auto.on;
      $('#halfIn').value = sim.auto.half;
      sim.history[0] = sim.snap();
    }
    $('#memo').value = G.Store.memo(d.id);
    const hasFsm = sim.parts.some(p => p.T.diagram);
    $('#viewSel').style.display = hasFsm ? '' : 'none';
    viewMode = hasFsm && document.body.classList.contains('narrow') ? 'circ' : 'all';
    $$('#viewSel button').forEach(b => b.classList.toggle('on', b.dataset.view === viewMode));
    statusMsg = '';
    buildInfo(); buildList(); renderPresets();
    if (!keepView) fit();
    renderAll();
    closeSide();
  }

  function buildInfo() {
    let h = '';
    if (def.desc) h += `<div class="desc">${def.desc}</div>`;
    if (def.tries && def.tries.length) h += `<h4>해 볼 것</h4><ol class="tries">${def.tries.map(t => `<li>${t}</li>`).join('')}</ol>`;
    if (def.lecture) h += `<h4>강의에서</h4><div class="lect">${def.lecture}</div>`;
    if (def.check) h += `<h4>교과서로 확인</h4><div class="check">${def.check}</div>`;
    $('#info').innerHTML = h || '<p class="empty">설명 없음</p>';
  }

  /* ---------- 그리기 ---------- */
  function renderAll() {
    const svg = $('#canvas');
    svg.innerHTML = G.Render.render(sim, { showVals: $('#showVals').checked, probes: probes.map(p => p.ref) });
    applyVB();
    $('#tval').textContent = sim.t;
    const st = $('#status');
    let s = statusMsg;
    if (!s) s = sim.isStable() ? '안정 상태' : `다음 단계에 바뀌는 게이트 ${sim.pending.size}개`;
    if (Object.values(sim.conflict).some(Boolean)) s += '. 버스 충돌!';
    if (sim.hi < sim.history.length - 1) s += `. 과거 시점 보는 중 (${sim.history.length - 1 - sim.hi}단계 앞이 있음)`;
    st.textContent = s;
    st.className = 'status' + (statusMsg.startsWith('진동') ? ' warn' : '');
    renderInputs(); renderTable(); renderWave();
    $('#backBtn').disabled = sim.hi === 0;
  }

  function inputParts() { return sim.parts.filter(p => p.T.clickable); }
  function renderInputs() {
    const ins = inputParts();
    let h = '';
    ins.forEach((p, i) => {
      const v = sim.inputValue(p.id);
      h += `<div class="inrow"><span class="key">${i < 9 ? i + 1 : ''}</span><span class="nm">${G.svgLabel ? labelHTML(p.label || p.id) : esc(p.label || p.id)}${p.T.isClock ? ' <small>클럭</small>' : ''}</span>` +
        `<button class="bit${v === V0 ? ' on' : ''}" data-in="${p.id}" data-v="0">0</button><button class="bit${v === V1 ? ' on' : ''}" data-in="${p.id}" data-v="1">1</button></div>`;
    });
    if (def.seq) {
      const on = sim.seqState && sim.seqState.on;
      h += `<label class="seqrow"><input type="checkbox" id="seqChk"${on ? ' checked' : ''}> ${esc(def.seqLabel || '정해진 순서로 입력 자동')}</label>`;
      if (on) h += `<p class="tnote">클럭 상승 에지 바로 다음 단계에 다음 값이 들어갑니다. 켜고 끄면 처음부터 다시 시작합니다.</p>`;
    }
    $('#inputs').innerHTML = h || '<p class="empty">입력 없음 (초기값만으로 동작)</p>';
  }
  function labelHTML(s) {
    // SVG 라벨 표기(~Q, Q_0)를 HTML로
    return esc(s).replace(/~(.)/g, '<span class="ovl">$1</span>').replace(/_\{([^}]*)\}|_(.)/g, (m, a, b) => `<sub>${a || b}</sub>`);
  }

  function renderTable() {
    const tb = def.table;
    if (!tb) { $('#tableBox').innerHTML = ''; return; }
    let h = `<h3>${esc(tb.title || '표')}</h3><table class="tt"><tr>${tb.head.map(x => `<th>${labelHTML(x)}</th>`).join('')}</tr>`;
    for (const r of tb.rows) {
      let hit = !!r.when;
      if (r.when) for (const [k, v] of Object.entries(r.when)) if (sim.sig(k) !== v) { hit = false; break; }
      h += `<tr class="${hit ? 'hit' : ''}">${r.c.map(x => `<td>${labelHTML(String(x))}</td>`).join('')}</tr>`;
    }
    h += '</table>';
    if (tb.note) h += `<p class="tnote">${tb.note}</p>`;
    $('#tableBox').innerHTML = h;
  }

  let lastWave = null;
  function renderWave() {
    const clockRef = def.waveClock || (sim.parts.find(p => p.T.isClock) || {}).id;
    const wrap = $('#waveScroll');
    const narrow = document.body.classList.contains('narrow');
    if (narrow) {
      // 휴대폰: 가로 스크롤 없이, 현재 시점까지의 최근 구간을 화면 폭에 맞춰 그린다 + 이름 옆에 현재 값
      const px = Math.max(14, wavePx);
      const n = Math.max(8, Math.floor((wrap.clientWidth - G.Wave.LABW - 30) / px));
      const from = Math.max(0, sim.hi - n + 2);
      lastWave = G.Wave.render(sim, probes, { px, clock: clockRef, minTicks: n, from, now: true });
      wrap.innerHTML = lastWave.svg;
      const sl = $('#scrub');
      sl.max = sim.history.length - 1; sl.value = sim.hi;
      $('#scrubT').textContent = `t = ${sim.history[sim.hi].t}`;
      return;
    }
    const minTicks = Math.ceil((wrap.clientWidth - G.Wave.LABW) / wavePx) || 40;
    lastWave = G.Wave.render(sim, probes, { px: wavePx, clock: clockRef, minTicks });
    wrap.innerHTML = lastWave.svg;
    // 커서가 보이도록 스크롤
    const cx = lastWave.LABW + (sim.hi + 1) * wavePx;
    if (cx > wrap.scrollLeft + wrap.clientWidth - 30 || cx < wrap.scrollLeft + lastWave.LABW) wrap.scrollLeft = Math.max(0, cx - wrap.clientWidth + 80);
  }

  /* ---------- 보기(확대/이동) ---------- */
  function applyVB() {
    const svg = $('#canvas');
    if (!vb) return;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  }
  // 보기 범위: 'all' 전체, 'circ' 회로만, 'fsm' 상태도만
  let viewMode = 'all';
  function regionBounds(mode) {
    const fsm = sim.parts.filter(p => p.T.diagram);
    if (mode === 'all' || !fsm.length) return G.Render.bounds(sim);
    if (mode === 'fsm') {
      // 상태도·ASM 차트가 여러 개면 모두 들어가게
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of fsm) {
        const [bx, by, bw, bh] = p.T.bbox(p);
        x0 = Math.min(x0, p.x + bx); y0 = Math.min(y0, p.y + by); x1 = Math.max(x1, p.x + bx + bw); y1 = Math.max(y1, p.y + by + bh);
      }
      return [x0 - 50, y0 - 20, x1 - x0 + 100, y1 - y0 + 50];
    }
    // 회로만: 상태도 부품을 뺀 경계
    const keep = sim.parts; sim.parts = keep.filter(p => !p.T.diagram);
    const b = G.Render.bounds(sim); sim.parts = keep; return b;
  }
  function setView(mode) {
    viewMode = mode;
    $$('#viewSel button').forEach(b => b.classList.toggle('on', b.dataset.view === mode));
    fit();
  }
  function fit() {
    const [x, y, w, h] = regionBounds(viewMode);
    const el = $('#canvasWrap');
    const W = el.clientWidth || 800, H = el.clientHeight || 500;
    const sc = Math.max(w / W, h / H);
    const vw = W * sc, vh = H * sc;
    vb = { x: x - (vw - w) / 2, y: y - (vh - h) / 2, w: vw, h: vh };
    applyVB();
  }
  function zoom(f, cx, cy) {
    if (!vb) return;
    if (cx === undefined) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; }
    vb = { x: cx - (cx - vb.x) * f, y: cy - (cy - vb.y) * f, w: vb.w * f, h: vb.h * f };
    applyVB();
  }
  function toSvg(clientX, clientY) {
    const r = $('#canvas').getBoundingClientRect();
    return [vb.x + (clientX - r.left) / r.width * vb.w, vb.y + (clientY - r.top) / r.height * vb.h];
  }

  /* ---------- 동작 ---------- */
  function doStep(n = 1) { for (let i = 0; i < n; i++) sim.step(); statusMsg = ''; renderAll(); }
  function doRun() {
    const r = sim.runToStable();
    if (r.stable) statusMsg = r.clock ? `안정 (${r.steps}단계). 다음 클럭 변화 직전까지 진행` : `안정 (${r.steps}단계 걸림)`;
    else if (r.period) statusMsg = `진동: ${r.period}단계마다 같은 상태가 반복됨 — 안정되지 않음`;
    else statusMsg = `${r.steps}단계 안에 안정되지 않음`;
    renderAll();
  }
  function doBack() { if (sim.back()) { statusMsg = ''; renderAll(); } }
  function doFwd() { if (sim.forward()) { statusMsg = ''; renderAll(); } }
  function doReset() {
    const auto = sim.auto ? Object.assign({}, sim.auto) : null;
    sim.reset(); if (auto) { sim.auto = auto; sim.history[0] = sim.snap(); }
    statusMsg = ''; renderAll();
  }
  function clockPart() { return sim.parts.find(p => p.T.isClock); }
  function toggleClock() { const c = clockPart(); if (c) { sim.toggleInput(c.id); statusMsg = ''; renderAll(); } }
  function setAuto(on) {
    if (!clockPart()) return;
    sim.auto = sim.auto || { half: +$('#halfIn').value || 6 };
    sim.auto.on = on; $('#autoClk').checked = on;
    sim.history[sim.hi] = sim.snap();
    statusMsg = on ? `자동 클럭: ${sim.auto.half}단계마다 클럭이 바뀜` : '자동 클럭 끔 (C로 직접 바꾸기)';
    renderAll();
  }
  function doPeriod() {
    const c = clockPart(); if (!c) return;
    if (sim.auto && sim.auto.on) { for (let i = 0; i < 2 * sim.auto.half; i++) sim.step(); statusMsg = '클럭 한 주기 진행'; }
    else {
      sim.toggleInput(c.id); sim.runToStable(); sim.toggleInput(c.id); const r = sim.runToStable();
      statusMsg = r.stable ? '클럭 0→1→0 한 번, 각각 안정될 때까지 진행' : '클럭 한 번 넣었지만 안정되지 않음';
    }
    renderAll();
  }
  function setInputIdx(i) {
    const p = inputParts()[i]; if (!p) return;
    sim.toggleInput(p.id); statusMsg = ''; renderAll();
  }

  /* ---------- 저장한 상태 ---------- */
  function renderPresets() {
    const ps = G.Store.presets(def.id);
    $('#presets').innerHTML = ps.length ? ps.map((p, i) =>
      `<div class="preset"><button class="pload" data-i="${i}">${esc(p.name)}</button><span class="pmeta">${Object.entries(p.inputs).map(([k, v]) => esc(k) + '=' + str(v)).join(' ')}, t=${p.t}</span><button class="pdel" data-i="${i}" title="삭제">삭제</button></div>`).join('')
      : '<p class="empty">저장한 상태 없음</p>';
  }
  function addPreset() {
    const name = $('#presetName').value.trim() || `상태 ${G.Store.presets(def.id).length + 1}`;
    // 입력 조작 기록을 그대로 저장: 각 시점의 입력값
    const timeline = sim.history.slice(0, sim.hi + 1).map(s => {
      const o = {}; for (const p of inputParts()) o[p.id] = s.st[p.id].v; return o;
    });
    const inputs = timeline[timeline.length - 1];
    const ok = G.Store.addPreset(def.id, { name, inputs, t: sim.t, timeline, auto: sim.auto, at: Date.now() });
    $('#presetName').value = '';
    renderPresets(); buildList(); toast(ok ? '저장했습니다' : '저장 실패: 브라우저 저장 공간이 부족합니다');
  }
  function loadPreset(i) {
    const p = G.Store.presets(def.id)[i]; if (!p) return;
    sim.reset();
    if (p.auto) sim.auto = Object.assign({}, p.auto);
    const tl = p.timeline || [p.inputs];
    // 첫 시점 입력 적용 후, 기록된 대로 한 단계씩 다시 진행
    for (const [k, v] of Object.entries(tl[0])) sim.setInput(k, v);
    for (let i = 1; i < tl.length; i++) {
      sim.step();
      for (const [k, v] of Object.entries(tl[i])) if (sim.inputValue(k) !== v) sim.setInput(k, v);
    }
    statusMsg = `저장한 상태 "${p.name}" 불러옴`;
    if (sim.auto) { $('#autoClk').checked = !!sim.auto.on; $('#halfIn').value = sim.auto.half; }
    renderAll();
  }

  /* ---------- 토스트, 창 ---------- */
  let toastT;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
  function openSide() { document.body.classList.add('sideopen'); }
  function closeSide() { document.body.classList.remove('sideopen'); }
  function modal(id, on) { $(id).classList.toggle('hidden', !on); }

  /* ---------- 이벤트 ---------- */
  function bind() {
    $('#clist').addEventListener('click', e => { const b = e.target.closest('.citem[data-id]'); if (b) load(b.dataset.id); });
    $('#search').addEventListener('input', buildList);
    $('#onlyStar').addEventListener('change', buildList);
    $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('sideopen'));
    $('#starBtn').addEventListener('click', () => { const on = G.Store.toggleStar(def.id); $('#starBtn').classList.toggle('on', on); $('#starBtn').textContent = on ? '북마크됨' : '북마크'; buildList(); toast(on ? '북마크했습니다' : '북마크를 뺐습니다'); });
    $('#helpBtn').addEventListener('click', () => modal('#help', true));
    $('#dataBtn').addEventListener('click', () => modal('#dataDlg', true));
    $$('.modal .close').forEach(b => b.addEventListener('click', () => b.closest('.modal').classList.add('hidden')));
    $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.classList.add('hidden'); }));
    $('#stepBtn').addEventListener('click', () => doStep());
    $('#runBtn').addEventListener('click', doRun);
    $('#backBtn').addEventListener('click', doBack);
    $('#resetBtn').addEventListener('click', doReset);
    $('#clkToggle').addEventListener('click', toggleClock);
    $('#autoClk').addEventListener('change', e => setAuto(e.target.checked));
    $('#halfIn').addEventListener('change', e => { const v = Math.max(2, Math.min(40, +e.target.value || 6)); e.target.value = v; if (sim.auto) { sim.auto.half = v; sim.history[sim.hi] = sim.snap(); } });
    $('#periodBtn').addEventListener('click', doPeriod);
    $('#zin').addEventListener('click', () => zoom(0.8));
    $('#zout').addEventListener('click', () => zoom(1.25));
    $('#zfit').addEventListener('click', fit);
    $('#viewSel').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) setView(b.dataset.view); });
    $('#showVals').addEventListener('change', renderAll);
    $('#wzin').addEventListener('click', () => { wavePx = Math.min(60, wavePx + 4); G.Store.ui('wavePx', wavePx); renderWave(); });
    $('#wzout').addEventListener('click', () => { wavePx = Math.max(4, wavePx - 4); G.Store.ui('wavePx', wavePx); renderWave(); });
    $('#inputs').addEventListener('change', e => {
      if (e.target.id !== 'seqChk') return;
      const auto = sim.auto ? Object.assign({}, sim.auto) : null;
      sim.setSeq(e.target.checked);
      if (auto) { sim.auto = auto; sim.history[0] = sim.snap(); }
      statusMsg = e.target.checked ? '자동 입력 켬: 처음부터 다시 시작' : '자동 입력 끔: 처음부터 다시 시작';
      renderAll();
    });
    $('#inputs').addEventListener('click', e => {
      const b = e.target.closest('.bit'); if (!b) return;
      sim.setInput(b.dataset.in, +b.dataset.v); statusMsg = ''; renderAll();
    });
    // 메모 자동 저장
    $('#memo').addEventListener('input', () => {
      const id = def.id, text = $('#memo').value;
      clearTimeout(memoTimer.t); memoTimer.pending = { id, text };
      memoTimer.t = setTimeout(flushMemo, 400);
    });
    $('#presetAdd').addEventListener('click', addPreset);
    $('#presetName').addEventListener('keydown', e => { if (e.key === 'Enter') addPreset(); });
    $('#presets').addEventListener('click', e => {
      const l = e.target.closest('.pload'), d = e.target.closest('.pdel');
      if (l) loadPreset(+l.dataset.i);
      if (d && confirm('이 저장 상태를 지울까요?')) { G.Store.delPreset(def.id, +d.dataset.i); renderPresets(); }
    });
    // 백업
    $('#expBtn').addEventListener('click', () => {
      const blob = new Blob([G.Store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `logic-lab-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $('#impFile').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(t => {
        flushMemo();
        G.Store.importJSON(t, true);
        $('#memo').value = G.Store.memo(def.id);
        $('#starBtn').classList.toggle('on', G.Store.isStar(def.id));
        $('#starBtn').textContent = G.Store.isStar(def.id) ? '북마크됨' : '북마크';
        buildList(); renderPresets(); toast('가져와서 합쳤습니다');
      }).catch(err => toast('가져오기 실패: ' + err.message));
      e.target.value = '';
    });
    // 탭(좁은 화면)
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) setTab(b.dataset.tab); });
    // 파형 클릭: 시점 이동 / 파형 제거
    $('#waveScroll').addEventListener('click', e => {
      const del = e.target.closest('.wdel');
      if (del) { probes.splice(+del.dataset.probe, 1); renderAll(); return; }
      if (!e.target.closest('[data-wave]')) return;
      const svg = $('#waveScroll .wplot svg'), r = svg.getBoundingClientRect();
      const x = (e.clientX - r.left) * (svg.viewBox.baseVal.width / r.width);
      const i = lastWave.from + Math.floor((x - lastWave.LABW) / lastWave.px);
      if (i >= 0 && i < sim.history.length) { sim.goto(i); statusMsg = ''; renderAll(); }
    });
    $('#scrub').addEventListener('input', e => { sim.goto(+e.target.value); statusMsg = ''; renderAll(); });
    bindCanvas();
    bindKeys();
    window.addEventListener('resize', () => { layoutMode(); renderWave(); });
    window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && (!def || id !== def.id)) load(id); });
  }

  function setTab(t) {
    document.body.dataset.tab = t;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    if (t === 'wave') renderWave();
  }
  function layoutMode() {
    const narrow = window.matchMedia('(max-width: 900px)').matches;
    document.body.classList.toggle('narrow', narrow);
    if (narrow && !document.body.dataset.tab) setTab('inputs');
  }

  function bindCanvas() {
    const svg = $('#canvas');
    const pts = new Map();
    let start = null, pinch = null, moved = false;
    svg.addEventListener('pointerdown', e => {
      svg.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      moved = false;
      if (pts.size === 1) start = { x: e.clientX, y: e.clientY, vb: Object.assign({}, vb), target: e.target };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), vb: Object.assign({}, vb), c: toSvg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
      }
    });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const r = svg.getBoundingClientRect();
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const f = pinch.d / d;
        const [cx, cy] = pinch.c;
        vb = { x: cx - (cx - pinch.vb.x) * f, y: cy - (cy - pinch.vb.y) * f, w: pinch.vb.w * f, h: pinch.vb.h * f };
        applyVB(); moved = true; return;
      }
      if (start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
        if (moved) {
          vb = Object.assign({}, start.vb, { x: start.vb.x - dx / r.width * start.vb.w, y: start.vb.y - dy / r.height * start.vb.h });
          applyVB();
        }
      }
    });
    const end = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0 && start && !moved) {
        const t = start.target;
        const part = t.closest && t.closest('.part.clickable');
        const net = t.closest && t.closest('[data-net]');
        if (part) { sim.toggleInput(part.dataset.part); statusMsg = ''; renderAll(); }
        else if (net) toggleProbe(net.dataset.net);
      }
      if (pts.size === 0) start = null;
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 0) start = null; });
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const [cx, cy] = toSvg(e.clientX, e.clientY);
      zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, cx, cy);
    }, { passive: false });
  }

  function toggleProbe(ref) {
    const i = probes.findIndex(p => p.ref === ref);
    if (i >= 0) { probes.splice(i, 1); toast('파형에서 뺐습니다'); }
    else {
      const [id, pin] = ref.split('.');
      const p = sim.byId[id];
      let label = p.label || id;
      if (p.T.kind === 'block' && pin !== 'Q') label += '.' + pin;
      probes.push({ ref, label, removable: true });
      toast(`파형에 추가: ${label}`);
      if (document.body.classList.contains('narrow')) setTab('wave');
    }
    renderAll();
  }

  function bindKeys() {
    document.addEventListener('keydown', e => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'select' || (tag === 'input' && e.target.type !== 'checkbox')) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (tag === 'input' && (e.key === ' ' || e.key === 'Enter')) return;  // 체크박스는 Space로 켜고 끄기
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      let handled = true;
      if (k === ' ' || (k === 'ArrowRight' && !e.shiftKey) || k === '.') doStep();
      else if (k === 'ArrowRight' && e.shiftKey) doFwd();
      else if (k === 'Enter') doRun();
      else if (k === 'ArrowLeft' || k === 'Backspace' || k === ',') doBack();
      else if (/^[1-9]$/.test(k)) setInputIdx(+k - 1);
      else if (k === 'c' || k === 'C') toggleClock();
      else if (k === 'a' || k === 'A') setAuto(!(sim.auto && sim.auto.on));
      else if (k === 'e' || k === 'E') doPeriod();
      else if (k === 'r' || k === 'R') doReset();
      else if (k === 'f' || k === 'F') fit();
      else if (k === '+' || k === '=') zoom(0.8);
      else if (k === '-' || k === '_') zoom(1.25);
      else if (k === ']') $('#wzin').click();
      else if (k === '[') $('#wzout').click();
      else if (k === 'v' || k === 'V') { $('#showVals').checked = !$('#showVals').checked; renderAll(); }
      else if (k === 'w' || k === 'W') { document.body.classList.toggle('bigwave'); setTimeout(() => { renderWave(); }, 50); }
      else if (k === 'b' || k === 'B') $('#starBtn').click();
      else if (k === 'm' || k === 'M') { if (document.body.classList.contains('narrow')) setTab('memo'); $('#memo').focus(); }
      else if (k === 'l' || k === 'L') document.body.classList.toggle('sideopen');
      else if (k === '/') { openSide(); $('#search').focus(); }
      else if (k === 'PageDown' || k === 'PageUp') {
        const i = G.CIRCUITS.findIndex(c => c.id === def.id);
        const j = (i + (k === 'PageDown' ? 1 : -1) + G.CIRCUITS.length) % G.CIRCUITS.length;
        load(G.CIRCUITS[j].id);
      }
      else if (k === '?') modal('#help', true);
      else if (k === 'Escape') { $$('.modal').forEach(m => m.classList.add('hidden')); closeSide(); }
      else handled = false;
      if (handled) e.preventDefault();
    });
  }

  /* ---------- 시작 ---------- */
  function start() {
    document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('.modal')) b.blur(); });
    layoutMode();
    bind();
    const want = location.hash.slice(1) || G.Store.ui('last');
    load(G.CIRCUITS.some(c => c.id === want) ? want : G.CIRCUITS[0].id);
  }
  G.App = { get sim() { return sim; }, load };
  document.addEventListener('DOMContentLoaded', start);
})(window);
