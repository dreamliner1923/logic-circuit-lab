/* 회로도 그리기 */
(function (G) {
  'use strict';
  const { VX, VZ, str } = G.L;

  function rotPt(lx, ly, rot) {
    switch (((rot % 360) + 360) % 360) {
      case 90: return [-ly, lx];
      case 180: return [-lx, -ly];
      case 270: return [ly, -lx];
      default: return [lx, ly];
    }
  }
  function pinPos(p, name) {
    const pin = p.T.pins(p).find(q => q.name === name);
    if (!pin) throw new Error(`핀 없음: ${p.id}.${name}`);
    const [rx, ry] = rotPt(pin.lx, pin.ly, p.rot || 0);
    return [p.x + rx, p.y + ry];
  }

  function routeWire(sim, w) {
    const [fid, fpin] = w.from.split('.');
    const [tid, tpin] = w.to.split('.');
    const a = pinPos(sim.byId[fid], fpin);
    const b = pinPos(sim.byId[tid], tpin);
    const vias = (w.via || []).map(v => ({ x: v[0], y: v[1], flag: v[2] }));
    const pts = [{ x: a[0], y: a[1] }, ...vias, { x: b[0], y: b[1] }];
    const out = [[pts[0].x, pts[0].y]];
    const dots = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      if (A.x !== B.x && A.y !== B.y) {
        const last = i === pts.length - 2;
        if (pts.length === 2) { const mx = Math.round((A.x + B.x) / 20) * 10; out.push([mx, A.y], [mx, B.y]); }
        else if ((B.flag && B.flag.includes('v')) || (last && !(A.flag && A.flag.includes('h')))) out.push([A.x, B.y]);
        else out.push([B.x, A.y]);
      }
      out.push([B.x, B.y]);
      if (B.flag && B.flag.includes('dot')) dots.push([B.x, B.y]);
    }
    if (w.dotStart) dots.push([a[0], a[1]]);
    return { pts: out, dots };
  }

  function valClass(v) { return v === 0 ? 'v0' : v === 1 ? 'v1' : v === VZ ? 'vz' : 'vx'; }

  function render(sim, opt) {
    opt = opt || {};
    let wires = '', parts = '', marks = '', vals = '', hits = '';
    const probeSet = new Set(opt.probes || []);
    for (const w of sim.wires) {
      const v = sim.out[w.from];
      const r = routeWire(sim, w);
      const d = 'M' + r.pts.map(p => p.join(',')).join(' L');
      const chg = sim.lastChanged.has(w.from) ? ' chg' : '';
      const pr = probeSet.has(w.from) ? ' probed' : '';
      wires += `<path class="w ${valClass(v)}${chg}${pr}" d="${d}"/>`;
      hits += `<path class="hit" data-net="${w.from}" d="${d}"/>`;
      for (const [x, y] of r.dots) wires += `<circle class="jdot ${valClass(v)}" cx="${x}" cy="${y}" r="3"/>`;
    }
    for (const p of sim.parts) {
      const T = p.T;
      const st = sim.st[p.id];
      let val;
      if (p.type === 'OUT') val = sim.sig(p.id + '.a');
      const pend = sim.pending.has(p.id) ? ' pending' : '';
      const click = T.clickable ? ' clickable' : '';
      const conf = p.type === 'NET' && sim.conflict[p.id] ? ' conflict' : '';
      const rot = p.rot ? ` rotate(${p.rot})` : '';
      const body = T.drawFsm ? T.drawFsm(p, sim) : T.draw(p, st, val);
      parts += `<g class="part ${T.kind}${pend}${click}${conf}" data-part="${p.id}" transform="translate(${p.x},${p.y})${rot}">${body}</g>`;
      if (p.label && T.kind !== 'io' && !p.hideLabel) {
        const [lx, ly] = p.labelAt || [0, -((T.bbox(p)[3]) / 2) - 6];
        parts += `<text class="plabel small" x="${p.x + lx}" y="${p.y + ly}" text-anchor="middle">${G.svgLabel(p.label)}</text>`;
      }
      // 출력 값 표시 + 다음 단계 변화 표시
      if (T.kind !== 'deco' && T.kind !== 'io' && T.kind !== 'net') {
        for (const pin of T.pins(p)) if (pin.dir === 'out') {
          if (p.noVal || (p.noValPins && p.noValPins.includes(pin.name))) continue;
          const key = p.id + '.' + pin.name;
          if (!sim.driverUsed || !sim.driverUsed.has(key)) { /* 연결 안 된 출력도 값은 보여 준다 */ }
          const [x, y] = pinPos(p, pin.name);
          const v = sim.out[key];
          if (opt.showVals) vals += `<text class="pval ${valClass(v)}" x="${x - 1}" y="${y + 14}">${str(v)}</text>`;
          if (sim.pendingPins.has(key)) marks += `<circle class="pendmark" cx="${x}" cy="${y}" r="6"/>`;
        }
      }
    }
    const defs = `<defs><marker id="fhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" class="fheadp"/></marker>` +
      `<marker id="fhead-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 Z" class="fheadp on"/></marker></defs>`;
    return defs + `<g class="wires">${wires}</g><g class="parts">${parts}</g><g class="marks">${marks}</g><g class="vals">${vals}</g><g class="hits">${hits}</g>`;
  }

  function bounds(sim) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const p of sim.parts) {
      const [bx, by, bw, bh] = p.T.bbox(p);
      const c = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].map(([a, b]) => rotPt(a, b, p.rot || 0));
      for (const [a, b] of c) add(p.x + a, p.y + b);
    }
    for (const w of sim.wires) for (const v of w.via || []) add(v[0], v[1]);
    if (!isFinite(x0)) return [0, 0, 400, 300];
    return [x0 - 30, y0 - 30, x1 - x0 + 60, y1 - y0 + 60];
  }

  G.Render = { render, bounds, pinPos };
})(window);
