/* 타이밍 다이어그램 */
(function (G) {
  'use strict';
  const { V0, V1, VX, VZ } = G.L;
  const LABW = 86, ROWH = 34, TOP = 22;

  function valueAt(sim, probe, snap) {
    if (probe.bits) {
      let n = 0;
      for (let i = 0; i < probe.bits.length; i++) {
        const v = sim.sig(probe.bits[i], snap);
        if (v === VX || v === VZ) return null;
        n |= v << i;
      }
      return n;
    }
    return sim.sig(probe.ref, snap);
  }
  function fmt(probe, n) {
    if (n === null) return 'X';
    if (probe.names) return probe.names[n] !== undefined ? probe.names[n] : String(n);
    if (probe.fmt === 'bin') return n.toString(2).padStart(probe.bits.length, '0');
    if (probe.fmt === 'hex') return n.toString(16).toUpperCase();
    return String(n);
  }

  /* opt.from: 그리기 시작할 기록 위치(휴대폰은 최근 구간만), opt.now: 이름 옆에 현재 값 표시 */
  function render(sim, probes, opt) {
    const H = sim.history, N = H.length;
    const px = opt.px || 16;
    const LW = opt.now ? LABW + 30 : LABW;
    const from = Math.max(0, Math.min(opt.from || 0, Math.max(0, N - 1)));
    const span = Math.max(N - from, opt.minTicks || 40);
    const X = i => LW + (i - from) * px;
    const width = LW + span * px + (opt.from !== undefined ? 0 : 20);
    const height = TOP + probes.length * ROWH + 8;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" class="wavesvg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
    // 시간축
    s += `<g class="axis">`;
    for (let i = from; i < from + span; i++) {
      if (i % 5 === 0) s += `<line x1="${X(i)}" y1="${TOP - 6}" x2="${X(i)}" y2="${height - 4}" class="grid"/><text x="${X(i) + 2}" y="${TOP - 9}">${H[i] ? H[i].t : ''}</text>`;
    }
    s += `</g>`;
    // 클럭 상승 에지 세로선
    if (opt.clock) {
      for (let i = Math.max(1, from); i < N; i++) {
        const a = sim.sig(opt.clock, H[i - 1]), b = sim.sig(opt.clock, H[i]);
        if (a === V0 && b === V1) s += `<line class="edge" x1="${X(i)}" y1="${TOP}" x2="${X(i)}" y2="${height - 4}"/>`;
      }
    }
    probes.forEach((pr, r) => {
      const y0 = TOP + r * ROWH, hi = y0 + 6, lo = y0 + ROWH - 8, mid = (hi + lo) / 2;
      // 값이 같은 구간으로 묶기
      const segs = [];
      let cur, start = from;
      for (let i = from; i < N; i++) {
        const v = valueAt(sim, pr, H[i]);
        if (i === from) { cur = v; continue; }
        if (v !== cur) { segs.push([start, i, cur]); cur = v; start = i; }
      }
      if (N > from) segs.push([start, N, cur]);
      if (pr.bits) {
        for (const [a, b, v] of segs) {
          const x0 = X(a), x1 = X(b);
          const k = Math.min(3, (x1 - x0) / 2);
          if (v === null) s += `<rect class="wx" x="${x0}" y="${hi}" width="${x1 - x0}" height="${lo - hi}"/>`;
          else s += `<path class="wbus" d="M${x0},${mid} L${x0 + k},${hi} L${x1 - k},${hi} L${x1},${mid} L${x1 - k},${lo} L${x0 + k},${lo} Z"/>`;
          if (x1 - x0 > 9) s += `<text class="wbusval" x="${(x0 + x1) / 2}" y="${mid + 4}" text-anchor="middle">${fmt(pr, v)}</text>`;
        }
      } else {
        let d = '', prevY = null;
        for (const [a, b, v] of segs) {
          const x0 = X(a), x1 = X(b);
          if (v === VX) { s += `<rect class="wx" x="${x0}" y="${hi}" width="${x1 - x0}" height="${lo - hi}"/>`; prevY = null; continue; }
          if (v === VZ) { s += `<line class="wz" x1="${x0}" y1="${mid}" x2="${x1}" y2="${mid}"/>`; prevY = null; continue; }
          const y = v === V1 ? hi : lo;
          if (prevY === null) d += `M${x0},${y} `; else d += `L${x0},${prevY} L${x0},${y} `;
          d += `L${x1},${y} `;
          prevY = y;
        }
        if (d) s += `<path class="wline" d="${d}"/>`;
      }
      s += `<line class="rowsep" x1="0" y1="${y0 + ROWH}" x2="${width}" y2="${y0 + ROWH}"/>`;
    });
    // 현재 시점 커서
    const cx = X(sim.hi) + px / 2;
    s += `<line class="cursor" x1="${cx}" y1="${TOP - 4}" x2="${cx}" y2="${height - 2}"/>`;
    s += `<rect class="clickarea" x="${LW}" y="0" width="${width - LW}" height="${height}" data-wave="1"/>`;
    s += `</svg>`;
    // 신호 이름 칸: 가로로 넘겨도 왼쪽에 고정. opt.now면 커서 시점의 값도 함께
    let lab = `<svg xmlns="http://www.w3.org/2000/svg" class="wavesvg" width="${LW}" height="${height}">`;
    probes.forEach((pr, r) => {
      const y0 = TOP + r * ROWH, mid = (y0 + 6 + y0 + ROWH - 8) / 2;
      const nameX = opt.now ? LW - 36 : LW - 8;
      lab += `<text class="wlabel" x="${nameX}" y="${mid + 4}" text-anchor="end">${G.svgLabel(pr.label || pr.ref)}</text>`;
      if (opt.now) {
        const v = valueAt(sim, pr, H[sim.hi]);
        const cls = pr.bits ? (v === null ? 'vx' : '') : (v === V1 ? 'v1' : v === V0 ? 'v0' : 'vx');
        const txt = pr.bits ? fmt(pr, v) : G.L.str(v);
        lab += `<text class="wnow ${cls}" x="${LW - 10}" y="${mid + 4}" text-anchor="end">${txt}</text>`;
      }
      if (pr.removable) lab += `<text class="wdel" data-probe="${r}" x="6" y="${mid + 5}">×</text>`;
      lab += `<line class="rowsep" x1="0" y1="${y0 + ROWH}" x2="${LW}" y2="${y0 + ROWH}"/>`;
    });
    lab += `</svg>`;
    return { svg: `<div class="wrow"><div class="wlabels">${lab}</div><div class="wplot" style="margin-left:-${LW}px">${s}</div></div>`, width, LABW: LW, px, from };
  }

  G.Wave = { render, LABW };
})(window);
