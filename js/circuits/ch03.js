/* Logic03-2 산술회로: 가감산기·overflow, RCA vs CLA, 계층 CLA, 곱셈기, 부호 있는 곱셈, IEEE 754, excess-M, BCD 가산기, Gray·Excess-3 */
(function (G) {
  'use strict';
  const { V0, V1 } = G.L;
  let tn = 0;
  const I = (id, x, y, label, init) => ({ id, type: 'IN', x, y, label: label || id, init: init === undefined ? 0 : init });
  const O = (id, x, y, label) => ({ id, type: 'OUT', x, y, label: label || id });
  const g = (type, id, x, y, o) => Object.assign({ id, type, x, y }, o || {});
  const T = (text, x, y, cls, anchor) => ({ id: 't3' + (tn++), type: 'TEXT', text, x, y, cls, anchor });
  const FR = (id, x, y, w, h, text) => ({ id, type: 'FRAME', x, y, w, h, text });
  const D = arr => arr.concat(['dot']);

  /* ---------- 계산 보기 도우미 ---------- */
  // refs: 아래 비트부터. 하나라도 0/1이 아니면 null
  const num = (sim, refs) => { let v = 0; for (let i = 0; i < refs.length; i++) { const b = sim.sig(refs[i]); if (b !== V0 && b !== V1) return null; v |= b << i; } return v; };
  const bin = (v, n) => (v >>> 0).toString(2).padStart(n, '0').slice(-n);
  const sgn = (v, n) => (v & (1 << (n - 1))) ? v - (1 << n) : v;
  // 비트 문자열을 오른쪽 끝(xr)에 맞춰 한 글자씩(칸 너비 cw) 그린다. cls(i) = 글자별 클래스
  function bits(xr, y, s, cls, cw) {
    cw = cw || 13; let o = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[s.length - 1 - i];
      o += `<text class="mtxt ${typeof cls === 'function' ? cls(i, c) : (cls || '')}" x="${xr - i * cw}" y="${y}" text-anchor="middle">${c}</text>`;
    }
    return o;
  }
  const txt = (x, y, s, cls, anchor, label) => `<text class="${cls || 'mtxt'}" x="${x}" y="${y}"${anchor ? ` text-anchor="${anchor}"` : ''}>${label ? label(s) : s}</text>`;
  const calc = (id, x, y, box, render) => ({ id, type: 'CALC', x, y, box, render });

  /* ---------------- 3.12 4비트 가감산기 + overflow ---------------- */
  (function () {
    const X = i => 760 - 150 * i, Y = 320;
    const parts = [], wires = [];
    for (let i = 3; i >= 0; i--) parts.push(I('x' + i, X(i) - 5, 120, 'x_' + i, [1, 1, 1, 0][i]));
    for (let i = 3; i >= 0; i--) parts.push(I('y' + i, X(i) - 25, 170, 'y_' + i, [0, 1, 0, 0][i]));
    parts.push(I('AS', 40, 190, 'Add/Sub'));
    for (let i = 0; i < 4; i++) {
      const x = X(i);
      parts.push(g('XOR', 'xr' + i, x - 15, 230, { rot: 90 }), g('FA', 'fa' + i, x, Y, Object.assign({ arr: true }, i === 0 ? {} : {})), O('s' + i, x + 18, 420, 's_' + i));
      wires.push(['x' + i, 'fa' + i + '.a', [x + 15, 120]], ['y' + i, 'xr' + i + '.i0', [x - 5, 170]],
        ['AS', 'xr' + i + '.i1', (i === 3 ? [x - 25, 190] : D([x - 25, 190]))], ['xr' + i + '.y', 'fa' + i + '.b'], ['fa' + i + '.s', 's' + i]);
      if (i > 0) wires.push(['fa' + (i - 1) + '.co', 'fa' + i + '.ci']);
    }
    wires.push(['AS', 'fa0.ci', [X(0) + 60, 190], [X(0) + 60, 330]]);
    parts.push(g('XOR', 'ov', 150, 480, { rot: 180 }), O('c4', X(3) - 52, 400, 'c_4'), O('V', 118, 540, 'Overflow'),
      T('c_3', X(2) - 70, 322, 'hand'), T('c_4', X(3) - 60, 322, 'hand'), T('Add/Sub = 0: 더하기, 1: 빼기 (y를 뒤집고 c_0 = 1)', 300, 560, 'hand'),
      T('V = c_4 ⊕ c_3', 60, 470, 'hand'));
    wires.push(['fa3.co', 'c4', [X(3) - 70, 330]], ['fa2.co', 'ov.i1', D([X(2) - 60, 330]), [X(2) - 60, 470]], ['fa3.co', 'ov.i0', D([X(3) - 70, 330]), [X(3) - 70, 490]],
      ['ov.y', 'V', [100, 480]]);
    const xs = ['x0', 'x1', 'x2', 'x3'], ys = ['y0', 'y1', 'y2', 'y3'], ss = ['fa0.s', 'fa1.s', 'fa2.s', 'fa3.s'];
    G.addCircuit({
      id: 'c03-3.12', ch: '03-2', fig: '3.12', title: '4비트 가감산기 + overflow', page: '03-1 슬라이드, 전사 19',
      parts, wires,
      probes: ['AS', { bits: xs, label: 'X', fmt: 'bin' }, { bits: ys, label: 'Y', fmt: 'bin' }, { ref: 'fa0.co', label: 'c_1' }, { ref: 'fa1.co', label: 'c_2' }, { ref: 'fa2.co', label: 'c_3' }, { ref: 'fa3.co', label: 'c_4' },
        { bits: ss, label: 'S', fmt: 'bin' }, { ref: 'ov.y', label: 'Overflow' }],
      table: {
        title: 'overflow 판정', head: ['경우', 'overflow?'],
        rows: [['양수 + 양수 → 결과 음수', '있음 (예: 7 + 2)'], ['음수 + 음수 → 결과 양수', '있음 (예: −7 − 2)'], ['부호가 다른 두 수의 덧셈', '절대 없음'], ['unsigned', '최상위 carry c₄ = 1이면 넘침']].map(r => ({ c: r })),
        note: 'signed(2의 보수): 부호 비트로 들어가는 carry c₃와 나가는 carry c₄가 다르면 overflow → V = c₄ ⊕ c₃'
      },
      extra: calc('cx', 880, 120, [0, -20, 330, 210], (sim, label) => {
        const x = num(sim, xs), y = num(sim, ys), as = sim.sig('AS'), s = num(sim, ss), v = sim.sig('ov.y');
        if (x === null || y === null || s === null || (as !== 0 && as !== 1)) return txt(0, 0, '값이 아직 정해지지 않음', 'fnote');
        const yy = as ? ((~y) & 15) : y;
        let o = txt(0, 0, as ? '빼기: X − Y = X + Y′ + 1' : '더하기: X + Y', 'note title');
        o += txt(0, 30, `X = ${bin(x, 4)} (${sgn(x, 4)})`) + txt(0, 54, `${as ? 'Y′ + 1' : 'Y'} = ${bin(yy, 4)}${as ? ' + 1' : ''}  (${as ? -sgn(y, 4) : sgn(y, 4)})`);
        o += txt(0, 78, `S = ${bin(s, 4)} → 부호 있는 값 ${sgn(s, 4)}`);
        const real = as ? sgn(x, 4) - sgn(y, 4) : sgn(x, 4) + sgn(y, 4);
        o += txt(0, 108, `참값 ${real}: ${real > 7 || real < -8 ? '4비트(−8 ~ 7) 밖 → overflow' : '범위 안'}`, 'fnote');
        o += txt(0, 132, `회로의 V = ${G.L.str(v)}`, 'fnote');
        return o;
      }),
      desc: '<p>4비트 2의 보수 가감산기. Add/Sub = 1이면 XOR가 y를 모두 뒤집고 c₀ = 1이 들어가서 X + Y′ + 1 = X − Y가 된다. 더하는 회로 하나로 빼기까지 한다.</p>' +
        '<p>ripple carry라서 carry가 오른쪽(아래 자리)에서 왼쪽으로 한 단씩 전달된다. Space로 단계를 넘기며 carry가 한 칸씩 가는 것을 보면 비트가 많아질수록 느려지는 이유가 보인다.</p>',
      tries: ['처음 값 X = 0111(7), Y = 0010(2), 더하기 → S = 1001, V = 1 (양수+양수가 음수로)', 'Add/Sub = 1로 바꿔 7 − 2 = 5 확인(V = 0)', 'X = 1001(−7), Y = 0010, 빼기 → −9는 범위 밖, V = 1', '입력을 바꾸고 Space로 c₁ → c₂ → c₃ → c₄가 차례로 바뀌는 것 확인'],
      lecture: '[전사 19] signed에서 overflow는 부호 비트로 들어가는 carry와 나가는 carry가 다를 때. 부호가 다르면 덧셈에서 overflow는 없다. 가장 오래 걸리는 길(critical path)이 회로 속도를 정한다 — 숙제를 혼자 빨리 해도 의미가 없다.',
      check: '교과서 3.3.3, 3.3.5: overflow = c_n ⊕ c_{n−1}. 가감산기는 XOR로 y를 조건부 반전하고 Add/Sub를 c0에 넣는다(그림 3.12).'
    });
  })();

  /* ---------------- 3.14 RCA 두 단 / 3.15 CLA 두 단 ---------------- */
  // 공통: 입력과 0번째 자리(g0, p0, c1 = g0 + p0c0, s0)
  function stage0() {
    return {
      parts: [
        I('x1', 30, 20, 'x_1', 1), I('y1', 30, 56, 'y_1', 0), I('x0', 30, 92, 'x_0', 1), I('y0', 30, 128, 'y_0', 0), I('c0', 700, 660, 'c_0', 0),
        g('AND', 'g0', 540, 200), g('OR', 'p0', 540, 260), g('AND', 'a0', 640, 300), g('OR', 'o0', 720, 260), g('XOR', 's0', 620, 420, { n: 3 }),
        g('AND', 'g1', 160, 200), g('OR', 'p1', 160, 260),
        O('S0', 720, 420, 's_0'), T('g_0', 572, 192, 'hand'), T('p_0', 572, 252, 'hand'), T('g_1', 192, 192, 'hand'), T('p_1', 192, 252, 'hand'), T('c_1', 752, 252, 'hand'),
        T('Stage 0', 600, 160, 'title'), T('Stage 1', 150, 160, 'title')
      ],
      wires: [
        ['x0', 'g0.i0', [460, 92], D([460, 190])], ['x0', 'p0.i0', [460, 92], D([460, 250])], ['x0', 's0.i0', [460, 92], [460, 400]],
        ['y0', 'g0.i1', [480, 128], D([480, 210])], ['y0', 'p0.i1', [480, 128], D([480, 270])], ['y0', 's0.i1', [480, 128], [480, 420]],
        ['x1', 'g1.i0', [80, 20], D([80, 190])], ['x1', 'p1.i0', [80, 20], D([80, 250])],
        ['y1', 'g1.i1', [100, 56], D([100, 210])], ['y1', 'p1.i1', [100, 56], D([100, 270])],
        ['p0.y', 'a0.i0', [590, 260], [590, 290]], ['c0', 'a0.i1', [780, 660], [780, 310]],
        ['g0.y', 'o0.i0', [675, 200], [675, 250]], ['a0.y', 'o0.i1', [685, 300], [685, 270]],
        ['c0', 's0.i2', [780, 660], D([780, 470]), [580, 470], [580, 440]], ['s0.y', 'S0']
      ]
    };
  }
  const addProbes = ['x0', 'y0', 'x1', 'y1', 'c0', { ref: 'o0.y', label: 'c_1' }, { ref: 'o1.y', label: 'c_2' }, { ref: 's0.y', label: 's_0' }, { ref: 's1.y', label: 's_1' }];
  (function () {
    const S = stage0();
    G.addCircuit({
      id: 'c03-3.14', ch: '03-2', fig: '3.14', title: 'ripple-carry adder 두 단 (g, p로 쓴 꼴)', page: '필기본 03-2 p2~3',
      parts: S.parts.concat([
        g('AND', 'a1', 260, 300), g('OR', 'o1', 340, 260), g('XOR', 's1', 240, 420, { n: 3 }), O('S1', 330, 420, 's_1'), O('C2', 420, 260, 'c_2'),
        T('c_2는 c_1을 기다려야 함 (게이트 2개 더)', 120, 520, 'hand')
      ]),
      wires: S.wires.concat([
        ['p1.y', 'a1.i0', [210, 260], [210, 290]], ['o0.y', 'a1.i1', [765, 260], D([765, 340]), [220, 340], [220, 310]],
        ['g1.y', 'o1.i0', [295, 200], [295, 250]], ['a1.y', 'o1.i1', [305, 300], [305, 270]], ['o1.y', 'C2'],
        ['x1', 's1.i0', [80, 20], [80, 400]], ['y1', 's1.i1', [100, 56], [100, 420]], ['o0.y', 's1.i2', [765, 260], [765, 490], [200, 490], [200, 440]], ['s1.y', 'S1']
      ]),
      probes: addProbes,
      table: {
        title: '언제 정해지나 (x, y를 바꾼 뒤 게이트 지연 수, 가장 늦는 경우)', head: ['신호', '식', '지연'],
        rows: [['g_i, p_i', 'x_iy_i, x_i + y_i', '1'], ['c_1', 'g_0 + p_0c_0', '3'], ['c_2', 'g_1 + p_1c_1', '5'], ['s_1', 'x_1 ⊕ y_1 ⊕ c_1', '4']].map(r => ({ c: r })),
        note: 'n비트면 c_n은 2n + 1 단계 → 비트 수에 비례해서 느려짐(32비트면 65)'
      },
      desc: '<p>c<sub>i+1</sub> = x<sub>i</sub>y<sub>i</sub> + (x<sub>i</sub> + y<sub>i</sub>)c<sub>i</sub> = g<sub>i</sub> + p<sub>i</sub>c<sub>i</sub>. g(generate) = 이 자리에서 carry가 생김, p(propagate) = 아래에서 온 carry를 넘겨줌. p는 XOR로 써도 되고 OR로 써도 된다(그림은 OR).</p>' +
        '<p>Stage 1이 c₂를 만들려면 Stage 0의 c₁이 나올 때까지 기다려야 한다. 이게 ripple carry adder의 critical path.</p>',
      tries: ['x₀ = 1, x₁ = 1인 채로 c₀를 0→1로 바꾸고 Space로 세기: c₁은 2단계, c₂는 4단계 뒤에 바뀜', '3.15(CLA)에서 같은 입력으로 c₂가 몇 단계 걸리는지 비교', '파형에서 c₁, c₂가 바뀌는 시점 차이 보기'],
      lecture: '[전사 20] 리플 캐리 애더의 문제는 비트 수가 늘수록 시간이 늘어나는 것. c2를 계산하기 위해 c1 계산을 기다려야 한다. 순서: 입력 → P, G → 캐리 → 섬.',
      check: '교과서 3.4.1: ripple-carry adder 지연 = 2n + 1 게이트 지연(n비트). 그림 3.14는 식 3.3(c_{i+1} = g_i + p_i c_i)대로 그린 것.'
    });
  })();
  (function () {
    const S = stage0();
    G.addCircuit({
      id: 'c03-3.15', ch: '03-2', fig: '3.15', title: 'carry-lookahead adder 두 단', page: '필기본 03-2 p4~5',
      parts: S.parts.concat([
        g('AND', 'q1', 260, 310), g('AND', 'q2', 260, 400, { n: 3 }), g('OR', 'o1', 350, 320, { n: 3 }), g('XOR', 's1', 240, 580, { n: 3 }),
        O('S1', 330, 580, 's_1'), O('C2', 420, 320, 'c_2'),
        T('c_2 = g_1 + p_1g_0 + p_1p_0c_0', 240, 700, 'hand'), T('c_1을 기다리지 않음 → c_1, c_2가 같은 때 나옴', 240, 720, 'hand')
      ]),
      wires: S.wires.concat([
        ['p1.y', 'q1.i0', [205, 260], D([205, 300])], ['p1.y', 'q2.i0', [205, 260], [205, 380]],
        ['g0.y', 'q1.i1', D([580, 200]), [580, 500], [215, 500], [215, 320]],
        ['p0.y', 'q2.i1', D([590, 260]), [596, 260], [596, 515], [220, 515], [220, 400]],
        ['c0', 'q2.i2', [226, 660], [226, 420]],
        ['g1.y', 'o1.i0', [300, 200], [300, 300]], ['q1.y', 'o1.i1', [306, 310], [306, 320]], ['q2.y', 'o1.i2', [314, 400], [314, 340]], ['o1.y', 'C2'],
        ['x1', 's1.i0', [80, 20], [80, 560]], ['y1', 's1.i1', [100, 56], [100, 580]], ['o0.y', 's1.i2', [765, 260], [765, 620], [200, 620], [200, 600]], ['s1.y', 'S1']
      ]),
      probes: addProbes,
      table: {
        title: '언제 정해지나 (x, y를 바꾼 뒤 게이트 지연 수, 가장 늦는 경우)', head: ['신호', '식', '지연'],
        rows: [['g_i, p_i', 'x_iy_i, x_i + y_i', '1'], ['c_1', 'g_0 + p_0c_0', '3'], ['c_2', 'g_1 + p_1g_0 + p_1p_0c_0', '3'], ['s_i', 'x_i ⊕ y_i ⊕ c_i', '4']].map(r => ({ c: r })),
        note: '모든 carry가 AND-OR 두 단으로 동시에 → g,p 1 + carry 2 + 합 1 = 4단계(비트 수와 상관없음). 대신 비트가 늘수록 AND 입력 수(fan-in)와 게이트 수가 늘어남'
      },
      desc: '<p>c₂ = g₁ + p₁c₁에 c₁ = g₀ + p₀c₀를 넣어 펼치면 c₂ = g₁ + p₁g₀ + p₁p₀c₀. c₂가 c₁을 기다리지 않고 입력의 g, p만으로 바로 계산된다.</p>' +
        '<p>속도는 빨라지지만 하드웨어가 늘어난다(속도 vs 하드웨어 복잡도 trade-off). 비트가 많으면 AND 입력 수가 너무 커져서(fan-in 한계 7~8) 3.16, 3.17처럼 블록으로 나눈다.</p>',
      tries: ['3.14와 같은 입력(x₀ = 1, x₁ = 1)에서 c₀를 0→1: c₁, c₂가 둘 다 2단계 뒤에 바뀜', 'x, y를 바꾸면 c₂가 3단계(g,p 1 + AND 1 + OR 1)', '파형에서 c₁과 c₂가 같은 시점에 바뀌는 것 확인'],
      lecture: '[전사 20] 앞 페이지와 달리 c2 계산을 위해 c1 계산을 기다릴 필요가 없다. c1, c2 계산에 걸리는 시간이 같아진다. 연산은 빨라지지만 하드웨어는 더 복잡해진다. 알고리즘을 하드웨어로 옮긴 것이 회로.',
      check: '교과서 3.4.1: CLA 지연 = g,p 1 + carry 2 + sum 1 = 4 게이트 지연(n과 무관). 그림 3.15.'
    });
  })();

  /* ---------------- 3.16 블록 사이 ripple / 3.17 second-level lookahead ---------------- */
  (function () {
    const X = i => 820 - 200 * i, parts = [], wires = [];
    for (let i = 0; i < 4; i++) {
      const x = X(i), cin = i === 0 ? 'c0' : 'o' + (i - 1) + '.y';
      parts.push(I('G' + i, x - 90, 150, 'G_' + i, i === 1 ? 1 : 0), I('P' + i, x - 10, 200, 'P_' + i, 1),
        g('AND', 'a' + i, x, 300, { rot: 180 }), g('OR', 'o' + i, x - 80, 260, { rot: 180 }), O('C' + i, x - 122, 400, 'c_{' + (8 * (i + 1)) + '}'),
        FR('fb' + i, x - 150, 120, 205, 225, 'Block ' + i + ' (8비트)'));
      wires.push(['G' + i, 'o' + i + '.i1', [x - 50, 150]], ['P' + i, 'a' + i + '.i1', [x + 30, 200]], ['a' + i + '.y', 'o' + i + '.i0', [x - 40, 300], [x - 40, 270]]);
      if (i < 3) wires.push(['o' + i + '.y', 'a' + (i + 1) + '.i0', [x - 140, 260], D([x - 140, 310])], ['o' + i + '.y', 'C' + i, [x - 140, 260], [x - 140, 400]]);
      else wires.push(['o' + i + '.y', 'C' + i, [x - 140, 260], [x - 140, 400]]);
      if (i === 0) wires.push(['c0', 'a0.i0', [870, 360], [870, 310]]);
    }
    parts.push(I('c0', 840, 360, 'c_0'), T('블록 안: G_i, P_i는 8비트 CLA가 만든 블록 generate/propagate', 200, 450, 'hand'), T('c_{8(i+1)} = G_i + P_i·c_{8i} → 블록마다 2단계씩 기다림', 200, 472, 'hand'));
    G.addCircuit({
      id: 'c03-3.16', ch: '03-2', fig: '3.16', title: '계층 CLA: 블록 사이는 ripple', page: '필기본 03-2 p6',
      parts, wires,
      probes: ['c0', 'G0', 'P0', 'G1', 'P1', { ref: 'o0.y', label: 'c_8' }, { ref: 'o1.y', label: 'c_{16}' }, { ref: 'o2.y', label: 'c_{24}' }, { ref: 'o3.y', label: 'c_{32}' }],
      table: { title: '지연 (c_0을 바꾼 뒤)', head: ['carry', '지연'], rows: [['c_8', '2'], ['c_16', '4'], ['c_24', '6'], ['c_32', '8']].map(r => ({ c: r })), note: '블록 안은 lookahead지만 블록 사이 carry는 ripple' },
      desc: '<p>32비트를 8비트 CLA 블록 4개로 나눈다. 블록 안에서는 lookahead로 빠르지만, 블록끼리는 carry를 차례로 넘긴다(ripple).</p>' +
        '<p>블록 i의 generate G<sub>i</sub> = 블록 안에서 carry가 생김, propagate P<sub>i</sub> = 블록 전체가 carry를 넘김(P = p₇p₆…p₀). 여기서는 G, P를 직접 입력으로 고른다.</p>',
      tries: ['P를 모두 1, G를 모두 0으로 두고 c₀를 0→1: c₈ → c₁₆ → c₂₄ → c₃₂가 2단계씩 늦게 켜짐', '3.17과 같은 입력으로 c₃₂가 몇 단계 걸리는지 비교', 'G₁ = 1이면 c₁₆은 c₀과 상관없이 1'],
      lecture: '[전사 20] fan-in에 한계가 있어서(7~8) 블록으로 나눈다. 블록 안은 lookahead, 블록 사이는 ripple carry.',
      check: '교과서 3.4.1: 그림 3.16. 블록 사이가 ripple이라 블록 수에 비례하는 지연이 남는다.'
    });
  })();
  (function () {
    const sig = ['c0', 'P0', 'G0', 'P1', 'G1', 'P2', 'G2', 'P3', 'G3'], col = k => 100 + 26 * k, inY = k => 20 + 34 * k;
    const parts = sig.map((s, k) => I(s, 30, inY(k), s === 'c0' ? 'c_0' : s[0] + '_' + s[1], s[0] === 'P' ? 1 : 0));
    const wires = [], uses = {};
    const use = (s, to, y) => { (uses[s] = uses[s] || []).push([to, y]); };
    let y = 360;
    for (let j = 0; j < 4; j++) {
      const terms = [];
      for (let k = j - 1; k >= -1; k--) { const t = []; for (let m = j; m > k; m--) t.push('P' + m); t.push(k >= 0 ? 'G' + k : 'c0'); terms.push(t); }
      const yTop = y, n = terms.length + 1;
      terms.forEach((t, ti) => {
        const h = Math.max(40, 20 * t.length), yc = y + h / 2, id = 'A' + j + ti;
        parts.push(g('AND', id, 450, yc, { n: t.length }));
        t.forEach((s, si) => use(s, id + '.i' + si, yc + (si - (t.length - 1) / 2) * 20));
        wires.push([id + '.y', 'O' + j + '.i' + (ti + 1), [520 + 12 * ti, yc], [520 + 12 * ti, yTop - 10 + 20 * (ti + 1)]]);
        y += h + 14;
      });
      const oy = yTop - 10 + 10 * (n - 1);
      parts.push(g('OR', 'O' + j, 620, oy, { n }), O('C' + j, 700, oy, 'c_{' + 8 * (j + 1) + '}'));
      use('G' + j, 'O' + j + '.i0', yTop - 10);
      wires.push(['O' + j, 'C' + j]);
      y += 36;
    }
    for (const [s, list] of Object.entries(uses)) {
      const k = sig.indexOf(s); list.sort((a, b) => a[1] - b[1]);
      list.forEach(([to, ty], i) => wires.push([s, to, [col(k), inY(k)], i < list.length - 1 ? D([col(k), ty]) : [col(k), ty]]));
    }
    parts.push(FR('sl', 400, 330, 340, y - 340, 'Second-level lookahead'), T('모든 c가 AND-OR 두 단(2단계)으로 동시에', 420, y + 10, 'hand'));
    G.addCircuit({
      id: 'c03-3.17', ch: '03-2', fig: '3.17', title: '계층 CLA: second-level lookahead', page: '필기본 03-2 p7~8',
      parts, wires,
      probes: ['c0', 'G0', 'P0', 'G1', 'P1', { ref: 'O0.y', label: 'c_8' }, { ref: 'O1.y', label: 'c_{16}' }, { ref: 'O2.y', label: 'c_{24}' }, { ref: 'O3.y', label: 'c_{32}' }],
      table: { title: '식 (블록 G, P로)', head: ['carry', '식'], rows: [['c_8', 'G0 + P0c0'], ['c_16', 'G1 + P1G0 + P1P0c0'], ['c_24', 'G2 + P2G1 + P2P1G0 + P2P1P0c0'], ['c_32', 'G3 + P3G2 + … + P3P2P1P0c0']].map(r => ({ c: r })),
        note: '32비트 계층 CLA 전체 지연 8단계(교과서) vs RCA 65단계' },
      desc: '<p>3.16의 블록 사이 ripple을 없애려고, 블록의 G, P를 한 번 더 lookahead한다(second level). c₈, c₁₆, c₂₄, c₃₂가 모두 같은 때 나온다.</p>' +
        '<p>3.15에서 비트의 g, p로 carry를 펼친 것과 똑같은 식을 블록 단위로 한 번 더 쓴 것.</p>',
      tries: ['P를 모두 1, G를 모두 0으로 두고 c₀를 0→1: 네 carry가 2단계 뒤에 한꺼번에 켜짐(3.16은 8단계)', '어느 AND가 c₃₂를 1로 만드는지 따라가 보기'],
      lecture: '[전사 20] second-level lookahead로 c8, c16, c24, c32가 동시에 계산된다. 속도와 하드웨어 복잡도의 trade-off.',
      check: '교과서 3.4.1: 그림 3.17, 32비트 계층 CLA 지연 = 8 게이트 지연(블록 G,P 3 + second level 2 + 블록 안 carry 2 + sum 1), RCA는 65.'
    });
  })();

  /* ---------------- 3.35 4×4 곱셈기 (+ 3.34 손 계산) ---------------- */
  // 곱셈 손 계산 표(3.34, 3.36): 부분곱을 하나씩 더해 간다
  function mulTable(sim, mRefs, qRefs, signed, label) {
    const n = mRefs.length, W = 2 * n, mask = (1 << W) - 1;
    const m = num(sim, mRefs), q = num(sim, qRefs);
    if (m === null || q === null) return txt(0, 0, '값이 아직 정해지지 않음', 'fnote');
    const M = signed ? sgn(m, n) : m, Q = signed ? sgn(q, n) : q;
    const xr = 170 + 13 * W;
    let o = txt(0, 0, signed ? '부호 있는 곱셈 (2의 보수, 부호 확장)' : '부호 없는 곱셈', 'note title'), y = 30;
    o += txt(0, y, `M = ${M}`, 'mhead') + bits(xr, y, bin(m, n), '') ; y += 22;
    o += txt(0, y, `Q = ${Q}`, 'mhead') + bits(xr, y, bin(q, n), '') + txt(xr - 13 * n - 6, y, '×', 'mtxt', 'end'); y += 10;
    o += `<line class="stub" x1="${xr - 13 * W}" y1="${y}" x2="${xr + 8}" y2="${y}"/>`; y += 22;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const qi = (q >> i) & 1, last = signed && i === n - 1;
      let term = qi ? (signed ? M : m) * (1 << i) : 0;
      if (last) term = -term;              // Q가 음수면 부호 비트 자리는 빼기
      const tb = bin(term & mask, W);
      o += txt(0, y, `${last ? '−' : '+'} q_${i}=${qi} → ${qi ? (last ? 'M을 빼기' : 'M×2^' + i) : '0'}`, 'mhead', null, label);
      o += bits(xr, y, tb, (k, c) => k < i ? 'cdim' : (signed && k >= n + i && qi) ? 'csx' : ''); y += 22;
      sum = (sum + term) & mask;
      o += txt(0, y, `부분곱 ${i}`, 'mhead') + bits(xr, y, bin(sum, W), 'cb'); y += 26;
    }
    const P = signed ? sgn(sum, W) : sum;
    o += `<line class="stub" x1="${xr - 13 * W}" y1="${y - 18}" x2="${xr + 8}" y2="${y - 18}"/>`;
    o += txt(0, y, `P = ${P}`, 'note title') + txt(xr + 18, y, `(${M} × ${Q} = ${M * Q})`, 'fnote');
    if (signed) o += txt(0, y + 26, '주황 = 부호 확장 비트(음수는 1, 양수는 0으로 채움)', 'fnote');
    o += txt(0, y + (signed ? 48 : 26), '사람은 한꺼번에 더하지만 기계는 두 개씩 차례로 더한다', 'fnote');
    return o;
  }
  (function () {
    const Y = i => 200 + 210 * i, X = (i, j) => 900 - 110 * j - 95 * (i - 1);
    const top = i => i === 0 ? 50 : Y(i) - 160, ly = (i, k) => top(i) + 10 * k;   // k = 0..3: m3..m0, 4: q
    const trX = j => 40 + 14 * (3 - j);
    const parts = [], wires = [];
    for (let j = 3; j >= 0; j--) parts.push(I('m' + j, -30, -100 + 30 * (3 - j), 'm_' + j, [0, 1, 1, 1][j]));
    for (let i = 0; i < 4; i++) parts.push(I('q' + i, -30, ly(i, 4), 'q_' + i, [1, 1, 0, 1][i]));
    const andAt = (id, x, y, i, j, last) => {
      parts.push(g('AND', id, x, y, { rot: 90 }));
      const k = 3 - j;
      wires.push(['m' + j, id + '.i0', [trX(j), -100 + 30 * (3 - j)], i < 3 ? D([trX(j), ly(i, k)]) : [trX(j), ly(i, k)], [x + 10, ly(i, k)]]);
      wires.push(['q' + i, id + '.i1', last ? [x - 10, ly(i, 4)] : D([x - 10, ly(i, 4)])]);
    };
    for (let k = 0; k < 4; k++) andAt('A0' + k, 995 - 110 * k, 140, 0, k, k === 0);
    for (let i = 1; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = X(i, j), y = Y(i), zero = [];
      if (j === 0) zero.push('ci'); if (i === 1 && j === 3) zero.push('b');
      parts.push(g('FA', 'F' + i + j, x, y, { arr: true, zero }));
      andAt('A' + i + j, x + 15, y - 65, i, j, j === 0);
      wires.push(['A' + i + j + '.y', 'F' + i + j + '.a']);
      if (j > 0) wires.push(['F' + i + (j - 1) + '.co', 'F' + i + j + '.ci']);
      if (i === 1 && j < 3) wires.push(['A0' + (j + 1) + '.y', 'F1' + j + '.b']);
      if (i > 1 && j < 3) wires.push(['F' + (i - 1) + (j + 1) + '.s', 'F' + i + j + '.b']);
      if (i > 1 && j === 3) wires.push(['F' + (i - 1) + '3.co', 'F' + i + '3.b', [X(i - 1, 3) - 110, Y(i - 1) + 10]]);
    }
    const outs = [['A00.y', 995], ['F10.s', X(1, 0)], ['F20.s', X(2, 0)], ['F30.s', X(3, 0)], ['F31.s', X(3, 1)], ['F32.s', X(3, 2)], ['F33.s', X(3, 3)]];
    outs.forEach(([src, x], k) => { parts.push(O('P' + k, x + 18, 990, 'p_' + k)); wires.push([src, 'P' + k]); });
    parts.push(O('P7', 318, 990, 'p_7')); wires.push(['F33.co', 'P7', [300, Y(3) + 10]]);
    parts.push(T('Multiplicand M', -40, -120, 'title'), T('Multiplier Q', -40, ly(0, 4) - 14, 'hand'));
    const mR = ['m0', 'm1', 'm2', 'm3'], qR = ['q0', 'q1', 'q2', 'q3'], pR = ['A00.y', 'F10.s', 'F20.s', 'F30.s', 'F31.s', 'F32.s', 'F33.s', 'F33.co'];
    parts.push(calc('mt', 1080, 40, [0, -20, 420, 330], (sim, label) => mulTable(sim, mR, qR, false, label)));
    G.addCircuit({
      id: 'c03-3.35', ch: '03-2', fig: '3.35', title: '4×4 곱셈기 (AND + 전가산기 배열)', page: '필기본 03-2 p9~12',
      parts, wires,
      probes: [{ bits: mR, label: 'M' }, { bits: qR, label: 'Q' }, { bits: pR, label: 'P' }, { bits: pR, label: 'P (2진)', fmt: 'bin' }],
      table: { title: '부분곱 = M을 shift한 것 또는 0', head: ['행', '더하는 것'], rows: [['맨 위 AND 4개', 'm_j·q_0 (부분곱 0)'], ['FA 1행', '+ m_j·q_1 (한 칸 왼쪽)'], ['FA 2행', '+ m_j·q_2'], ['FA 3행', '+ m_j·q_3 → p_3~p_7']].map(r => ({ c: r })), note: 'm_j·q_i = AND 게이트 하나. q_i = 1이면 M, 0이면 0' },
      desc: '<p>4비트 × 4비트 → 8비트 곱. 부분곱(partial product)은 M을 왼쪽으로 shift한 것 또는 0이고, 그건 AND 게이트로 만든다(m<sub>j</sub>·q<sub>i</sub>). FA 한 줄이 부분곱 하나를 더한다 = ripple carry adder를 줄마다 하나씩 쓴 것.</p>' +
        '<p>처음 값: M = 1110(14), Q = 1011(11) → P = 10011010(154), 교과서 그림 3.34와 같은 예. 오른쪽 표는 지금 입력으로 계산한 손 계산(3.34 b).</p>',
      tries: ['Enter(안정까지)를 누르고 P = 10011010(154) 확인', 'q₀을 바꾸고 Space로 한 단계씩: 변화가 대각선으로 FA를 따라 내려가는 것', '오른쪽 표에서 q_i = 0인 줄은 0을 더하는 것 확인'],
      lecture: '[전사 21] multiplicand M, multiplier Q, product P. 부분곱은 M을 shift한 값 또는 0. 사람은 한꺼번에 더하지만 기계는 두 개씩 하나씩 더한다. ripple carry adder처럼 손 계산을 그대로 옮긴 것.',
      check: '교과서 3.6.1: 그림 3.34(14 × 11 = 154), 그림 3.35 4×4 곱셈기 회로.'
    });
  })();

  /* ---------------- 3.34, 3.36 곱셈 과정 (부호 없음 / 부호 있음) ---------------- */
  (function () {
    const parts = [];
    for (let j = 4; j >= 0; j--) parts.push(I('m' + j, 60, 40 + 34 * (4 - j), 'm_' + j, (0b10010 >> j) & 1));
    for (let j = 4; j >= 0; j--) parts.push(I('q' + j, 60, 230 + 34 * (4 - j), 'q_' + j, (0b01011 >> j) & 1));
    parts.push(I('sg', 60, 420, '부호 있음', 1), T('M (5비트)', 10, 20, 'title'), T('Q (5비트)', 10, 210, 'title'));
    const mR = [0, 1, 2, 3, 4].map(j => 'm' + j), qR = [0, 1, 2, 3, 4].map(j => 'q' + j);
    parts.push(calc('mt', 200, 40, [0, -20, 520, 400], (sim, label) => mulTable(sim, mR, qR, sim.sig('sg') === V1, label)));
    G.addCircuit({
      id: 'c03-3.36', ch: '03-2', fig: '3.36', plan: '3.34, 3.36', title: '곱셈 과정: 부호 없음 / 부호 있음(부호 확장)', page: '필기본 03-2 p13',
      parts, wires: [], probes: [{ bits: mR, label: 'M' }, { bits: qR, label: 'Q' }],
      desc: '<p>입력을 고르면 오른쪽에 손 계산이 바로 나온다(회로가 아니라 계산 보기). 처음 값은 그림 3.36(b): M = 10010(−14), Q = 01011(+11) → −154.</p>' +
        '<p>부호 있는 곱셈은 부분곱을 더하기 전에 <b>부호 확장</b>한다: 음수는 왼쪽을 1로, 양수는 0으로 채운다(−3: 101 → 11101). 부호 없는 수는 언제나 0을 붙인다. Q가 음수면 마지막(부호 비트) 자리는 M을 더하는 대신 뺀다.</p>',
      tries: ['"부호 있음"을 0으로 바꾸면 같은 비트를 부호 없는 수(18 × 11)로 계산', 'M을 양수(01110)로 바꾸면 부호 확장 비트가 0 — 부호 없는 곱셈과 계산이 같음(그림 3.36 a)', 'Q를 음수로 바꿔 마지막 줄이 빼기가 되는 것 확인'],
      lecture: '[전사 21] 부호가 있는 경우에는 부호 확장. −3을 3비트로 쓰면 101, 5비트로 늘리면 11101. 부호 없는 수는 0을 붙인다.',
      check: '교과서 3.6.2: 그림 3.36. 양의 multiplier의 경우를 보여 주고, 음의 multiplier는 마지막 단계에서 빼거나 둘 다 보수를 취해 처리한다고 설명.'
    });
  })();

  /* ---------------- 3.37 IEEE 754 ---------------- */
  (function () {
    const parts = [I('S', 60, 40, 'S')];
    for (let k = 7; k >= 0; k--) parts.push(I('e' + k, 60, 90 + 32 * (7 - k), 'E_' + k, (130 >> k) & 1));
    for (let k = 22; k >= 19; k--) parts.push(I('m' + k, 60, 370 + 32 * (22 - k), 'M_{' + k + '}', k === 21 ? 1 : 0));
    parts.push(T('지수 E (8비트)', 10, 74, 'title'), T('가수 M 앞 4비트 (나머지 19비트는 0)', 10, 354, 'title'));
    const eR = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'e' + k), mR = [19, 20, 21, 22].map(k => 'm' + k);
    parts.push(calc('ieee', 290, 40, [0, -20, 700, 470], (sim, label) => {
      const S = sim.sig('S'), E = num(sim, eR), m4 = num(sim, mR);
      if ((S !== 0 && S !== 1) || E === null || m4 === null) return txt(0, 0, '값이 아직 정해지지 않음', 'fnote');
      const cw = 19, x0 = 0, y0 = 30;
      let o = txt(0, 0, 'single precision (32비트)', 'note title');
      const cells = [[S, 'cs']].concat(bin(E, 8).split('').map(c => [+c, 'ce'])).concat(bin(m4, 4).split('').map(c => [+c, 'cm'])).concat(Array(19).fill([0, 'cm dim']));
      cells.forEach(([v, c], i) => { o += `<rect class="bitcell ${c}" x="${x0 + i * cw}" y="${y0}" width="${cw}" height="26"/>` + `<text class="mtxt${c.includes('dim') ? ' cdim' : ''}" x="${x0 + i * cw + cw / 2}" y="${y0 + 18}" text-anchor="middle">${v}</text>`; });
      o += txt(x0 + cw / 2, y0 + 44, 'S', 'mhead', 'middle') + txt(x0 + cw * 5, y0 + 44, 'E: 8비트 excess-127', 'mhead', 'middle') + txt(x0 + cw * 20.5, y0 + 44, 'M: 23비트 (가수)', 'mhead', 'middle');
      const M = m4 / 16, allE0 = E === 0, allE1 = E === 255;
      let kind, val;
      if (allE0 && m4 === 0) { kind = '0 (E가 모두 0, M = 0)'; val = S ? '−0' : '0'; }
      else if (allE0) { kind = 'denormalized (E가 모두 0, M ≠ 0): 숨은 1 없이 0.M × 2^(−126)'; val = (S ? '−' : '') + M + ' × 2^(−126)'; }
      else if (allE1 && m4 === 0) { kind = '∞ (E가 모두 1, M = 0)'; val = S ? '−∞' : '+∞'; }
      else if (allE1) { kind = 'NaN (E가 모두 1, M ≠ 0): 숫자가 아님'; val = 'NaN'; }
      else { kind = 'normalized: 값 = (−1)^S × 2^(E−127) × 1.M'; const v = (S ? -1 : 1) * Math.pow(2, E - 127) * (1 + M); val = String(Math.abs(v) < 1e-6 || Math.abs(v) > 1e9 ? v.toExponential(4) : +v.toPrecision(8)); }
      let y = y0 + 84;
      o += txt(0, y, `S = ${S} → ${S ? '음수' : '양수'}`); y += 26;
      o += txt(0, y, `E = ${bin(E, 8)}₂ = ${E}` + (!allE0 && !allE1 ? ` → 실제 지수 E − 127 = ${E - 127}` : '')); y += 26;
      o += txt(0, y, `M = ${bin(m4, 4)}000…₂ → ${allE0 ? '0.M' : '1.M'} = ${allE0 ? M : 1 + M}`); y += 30;
      o += txt(0, y, kind, 'fnote'); y += 26;
      o += txt(0, y, `값 = ${val}`, 'note title'); y += 40;
      o += txt(0, y, 'double precision (64비트): S 1 + E 11비트(excess-1023) + M 52비트', 'fnote'); y += 22;
      o += txt(0, y, '정규화: 맨 앞 비트가 언제나 1이 되게 맞추고(1.M), 그 1은 저장하지 않는다(hidden 1)', 'fnote'); y += 22;
      o += txt(0, y, 'excess-127: 지수 e를 e + 127로 저장. E = 0과 255는 특수값용이라 보통 수의 지수는 −126 ~ 127', 'fnote');
      return o;
    }));
    G.addCircuit({
      id: 'c03-3.37', ch: '03-2', fig: '3.37', title: 'IEEE 754 부동소수점 (비트 편집기)', page: '필기본 03-2 p15~19',
      parts, wires: [], probes: ['S'],
      table: { title: '특수값 (필기 약속)', head: ['E', 'M', '뜻'], rows: [['0과 255가 아님', '아무거나', 'normalized'], ['모두 0', '≠ 0', 'denormalized'], ['모두 0', '0', '0'], ['모두 1', '≠ 0', 'NaN'], ['모두 1', '0', '∞']].map(r => ({ c: r })),
        note: '교과서 3.7.2에는 E = 0 → 0, E = 255 → ∞만 나온다. denormalized와 NaN은 수업에서 설명한 것' },
      desc: '<p>왼쪽 비트를 바꾸면 32비트 칸과 값이 바로 바뀐다(계산 보기). 처음 값: S = 0, E = 10000010(130), M = 0100… → 1.25 × 2³ = 10.</p>' +
        '<p>고정소수점(fixed point)은 소수점 위치가 정해져 있고, 부동소수점(floating point)은 지수로 소수점을 옮긴다. 1234.567 = 0.1234567 × 10⁴처럼 2진수로 1.M × 2^E.</p>',
      tries: ['E를 모두 1로: M = 0이면 ∞, M ≠ 0이면 NaN', 'E를 모두 0으로: M ≠ 0이면 denormalized(숨은 1 없음)', 'E = 01111111(127)이면 실제 지수 0 → 값 = 1.M'],
      lecture: '[전사 22] IEEE 754 single은 S 1, E 8, M 23비트, excess-127. double은 E 11비트, excess-1023. 정규화해서 맨 앞 1은 저장하지 않는다. 부동소수점의 단점: 표현하지 못하는 수가 있다.',
      check: '교과서 3.7.2: 그림 3.37. 값 = (−1)^S × 2^(E−127) × 1.M. E = 0 → 0, E = 255 → ∞.'
    });
  })();

  /* ---------------- p15~16 excess-M 원형 ---------------- */
  (function () {
    const parts = [];
    for (let k = 3; k >= 0; k--) parts.push(I('b' + k, 60, 60 + 40 * (3 - k), 'b_' + k, k === 0 ? 1 : 0));
    const bR = ['b0', 'b1', 'b2', 'b3'];
    parts.push(calc('cir', 420, 300, [-340, -300, 940, 600], (sim) => {
      const v = num(sim, bR);
      const R = 190;
      let o = `<circle class="fnode" cx="0" cy="0" r="${R}"/>`;
      for (let u = 0; u < 16; u++) {
        const a = (-90 + 22.5 * u) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), on = u === v;
        o += `<line class="stub" x1="${R * c}" y1="${R * s}" x2="${(R - 10) * c}" y2="${(R - 10) * s}"/>`;
        o += `<text class="mtxt${on ? ' now' : ''}" x="${(R + 34) * c}" y="${(R + 34) * s + 5}" text-anchor="middle">${bin(u, 4)}</text>`;
        o += `<text class="mtxt cb1" x="${(R - 30) * c}" y="${(R - 30) * s + 5}" text-anchor="middle">${sgn(u, 4)}</text>`;
        o += `<text class="mtxt cb0" x="${(R - 70) * c}" y="${(R - 70) * s + 5}" text-anchor="middle">${u - 8}</text>`;
        if (on) o += `<circle class="hlring" cx="${(R + 34) * c}" cy="${(R + 34) * s}" r="24"/>`;
      }
      o += txt(0, -12, '바깥: 코드', 'mhead', 'middle') + txt(0, 8, '빨강: 2의 보수', 'mhead', 'middle') + txt(0, 28, '파랑: excess-8', 'mhead', 'middle');
      if (v !== null) {
        o += txt(260, -260, `지금 코드 ${bin(v, 4)}`, 'note title');
        o += txt(260, -232, `unsigned ${v}`) + txt(260, -208, `2의 보수 ${sgn(v, 4)}`) + txt(260, -184, `excess-8 ${v - 8}`) + txt(260, -160, `excess-7 ${v - 7}`);
      }
      o += txt(260, -110, 'excess-M = 2의 보수 원을 반 바퀴 돌린 것', 'fnote');
      o += txt(260, -88, '→ 맨 앞 비트가 1이면 양수(부호가 반대)', 'fnote');
      o += txt(260, -66, '→ 코드 크기 순서 = 값 크기 순서(비교가 쉬움)', 'fnote');
      o += txt(260, -30, '8비트로 늘리면 excess-128 또는 excess-127', 'fnote');
      o += txt(260, -8, 'IEEE는 excess-127: 지수 0이 01111111', 'fnote');
      o += txt(260, 14, '11비트(double)면 excess-1023 = 2^10 − 1', 'fnote');
      return o;
    }));
    G.addCircuit({
      id: 'c03-xs', ch: '03-2', fig: 'p15~16', title: 'excess-M (bias) 원형 그림', page: '필기본 03-2 p15~16',
      parts, wires: [], probes: [{ bits: bR, label: '코드', fmt: 'bin' }],
      table: { title: '4비트 코드 하나의 세 가지 읽기', head: ['코드', '2의 보수', 'excess-8', 'excess-7'],
        rows: [0, 1, 7, 8, 9, 15].map(u => ({ c: [bin(u, 4), sgn(u, 4), u - 8, u - 7], when: { b3: u >> 3 & 1, b2: u >> 2 & 1, b1: u >> 1 & 1, b0: u & 1 } })) },
      desc: '<p>같은 4비트 코드를 2의 보수로 읽을 때와 excess-8(코드 − 8)로 읽을 때를 원 위에 같이 놓았다. 교수님 슬라이드의 8비트 원(excess-128, excess-127)을 4비트로 줄인 것.</p>',
      tries: ['b를 바꿔 원 위 강조 위치 따라가기', '0000은 2의 보수로 0, excess-8로 −8 → 가장 작은 수', '코드를 하나씩 올리면 excess 값은 항상 1씩 커짐(2의 보수는 0111 → 1000에서 뚝 떨어짐)'],
      lecture: '[전사 22] excess-M은 지수(exponent)를 표현하는 고정 기법. 2의 보수 원형을 돌린 것. excess-127이냐 128이냐, 1023이 나오는 이유.'
    });
  })();

  /* ---------------- 3.38~3.41 BCD 덧셈과 BCD 가산기 ---------------- */
  (function () {
    const X = j => 700 - 110 * j, parts = [], wires = [];
    const xv = 7, yv = 5;
    for (let j = 3; j >= 0; j--) parts.push(I('x' + j, X(j) - 5, 160, 'x_' + j, (xv >> j) & 1));
    for (let j = 3; j >= 0; j--) parts.push(I('y' + j, X(j) - 35, 210, 'y_' + j, (yv >> j) & 1));
    parts.push(I('cin', 770, 250, 'c_{in}'));
    for (let j = 0; j < 4; j++) {
      parts.push(g('FA', 'F' + j, X(j), 300, { arr: true }), T('z_' + j, X(j) + 6, 352, 'hand'));
      wires.push(['x' + j, 'F' + j + '.a'], ['y' + j, 'F' + j + '.b']);
      if (j > 0) wires.push(['F' + (j - 1) + '.co', 'F' + j + '.ci']);
    }
    wires.push(['cin', 'F0.ci', [790, 250], [790, 310]]);
    parts.push(
      g('AND', 'd1', 240, 400, { rot: 180 }), g('AND', 'd2', 240, 470, { rot: 180 }), g('OR', 'dor', 140, 440, { rot: 180, n: 3 }),
      g('FA', 'H1', 590, 560, { arr: true, zero: ['ci'] }), g('FA', 'H2', 480, 560, { arr: true }), g('XOR', 'h3', 380, 640, { rot: 90 }),
      O('Cout', 98, 720, 'c_{out}'), O('S3', 398, 720, 's_3'), O('S2', 498, 720, 's_2'), O('S1', 608, 720, 's_1'), O('S0', 718, 720, 's_0'),
      T('Four-bit adder', 400, 255, 'title'), T('Two-bit adder (+0110의 가운데 두 비트)', 430, 615, 'hand'), T('Adjust = z_4 + z_3z_2 + z_3z_1', 20, 380, 'hand'), T('z_4', 300, 302, 'hand'),
      FR('fd', 95, 365, 195, 140, 'sum > 9 검출')
    );
    wires.push(
      ['F3.s', 'd1.i1', D([370, 390])], ['F3.s', 'd2.i1', D([370, 460])], ['F3.s', 'h3.i1'],
      ['F2.s', 'd1.i0', D([480, 410])], ['F2.s', 'H2.a', [480, 510], [495, 510]],
      ['F1.s', 'd2.i0', D([590, 480])], ['F1.s', 'H1.a', [590, 510], [605, 510]],
      ['F3.co', 'dor.i2', [190, 310], [190, 420]], ['d1.y', 'dor.i1', [198, 400], [198, 440]], ['d2.y', 'dor.i0', [204, 470], [204, 460]],
      ['dor.y', 'H2.b', D([80, 440]), D([80, 500]), D([465, 500])], ['dor.y', 'H1.b', [80, 440], [80, 500], [575, 500]], ['dor.y', 'Cout', [80, 440]],
      ['H1.co', 'H2.ci'], ['H2.co', 'h3.i0', [390, 570]],
      ['F0.s', 'S0'], ['H1.s', 'S1'], ['H2.s', 'S2'], ['h3.y', 'S3']
    );
    const xR = [0, 1, 2, 3].map(j => 'x' + j), yR = [0, 1, 2, 3].map(j => 'y' + j), zR = ['F0.s', 'F1.s', 'F2.s', 'F3.s', 'F3.co'], sR = ['F0.s', 'H1.s', 'H2.s', 'h3.y'];
    parts.push(calc('bt', 850, 120, [0, -20, 360, 330], (sim, label) => {
      const x = num(sim, xR), y = num(sim, yR), c = sim.sig('cin'), z = num(sim, zR), s = num(sim, sR), adj = sim.sig('dor.y');
      if (x === null || y === null || z === null || s === null || (c !== 0 && c !== 1)) return txt(0, 0, '값이 아직 정해지지 않음(Enter로 안정)', 'fnote');
      const xr = 210;
      let o = txt(0, 0, 'BCD 한 자리 덧셈 (3.38)', 'note title');
      o += txt(0, 30, `X = ${x}${x > 9 ? ' (BCD 아님!)' : ''}`, 'mhead') + bits(xr, 30, bin(x, 4), '');
      o += txt(0, 54, `Y = ${y}${y > 9 ? ' (BCD 아님!)' : ''}${c ? ', c_in = 1' : ''}`, 'mhead', null, label) + bits(xr, 54, bin(y, 4), '') + txt(xr - 60, 54, '+', 'mtxt', 'end');
      o += `<line class="stub" x1="${xr - 70}" y1="64" x2="${xr + 8}" y2="64"/>`;
      o += txt(0, 84, `Z = ${z}`, 'mhead') + bits(xr, 84, bin(z, 5), '');
      o += txt(0, 112, z > 9 ? 'Z > 9 → 6을 더해 고침(BCD에 없는 6개 코드 건너뛰기)' : 'Z ≤ 9 → 그대로', 'fnote');
      if (z > 9) o += txt(0, 136, '+ 6', 'mhead') + bits(xr, 136, '0110', 'csx');
      o += `<line class="stub" x1="${xr - 70}" y1="146" x2="${xr + 8}" y2="146"/>`;
      o += txt(0, 168, `결과: carry ${G.L.str(adj)}, S = ${s}`, 'mhead') + bits(xr, 168, String(adj) + bin(s, 4), (k) => k === 4 ? 'csx' : '');
      o += txt(0, 198, `십진수로 ${adj}${s} (= ${x} + ${y}${c ? ' + 1' : ''})`, 'note title');
      return o;
    }));
    G.addCircuit({
      id: 'c03-3.41', ch: '03-2', fig: '3.41', plan: '3.38~3.41', title: 'BCD 덧셈과 한 자리 BCD 가산기', page: '필기본 03-2 p20~24',
      parts, wires,
      probes: [{ bits: xR, label: 'X' }, { bits: yR, label: 'Y' }, { bits: zR, label: 'Z' }, { ref: 'dor.y', label: 'Adjust = c_{out}' }, { bits: sR, label: 'S' }],
      table: { title: 'BCD (표 3.3)', head: ['십진', 'BCD 8421'], rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => ({ c: [d, bin(d, 4)] })).concat([{ c: ['쓰지 않음', '1010 ~ 1111'] }]),
        note: '4비트로 16가지를 만들 수 있지만 10가지만 씀 → 9를 넘으면 쓰지 않는 6개를 건너뛰도록 6을 더함' },
      desc: '<p>BCD(binary coded decimal): 십진수 한 자리를 4비트로. 두 자리를 더해 Z가 9보다 크면 BCD에 없는 코드(또는 carry)이므로 6(0110)을 더해 고치고 carry를 1로 낸다.</p>' +
        '<p>3.39 블록도: 4비트 가산기 → "sum > 9 검출" → MUX로 6 또는 0 → 4비트 가산기. 3.41 회로는 검출을 Adjust = z₄ + z₃z₂ + z₃z₁로 하고, 6 = 0110의 가운데 두 비트만 더하면 되므로 2비트 가산기 + XOR로 줄였다.</p>' +
        '<p>처음 값: 7 + 5 = 12 → 1100 > 9 → +0110 → carry 1, S = 0010 (그림 3.38 첫 예).</p>',
      tries: ['8 + 9: Z = 10001 → z₄ = 1이라 Adjust → S = 0111, carry 1 (그림 3.38 둘째 예)', '4 + 5 = 9는 고치지 않음', 'X를 10 이상으로 넣으면 BCD 입력이 아님 — 결과가 맞지 않는 것 확인', 'Space로 단계 진행: 4비트 가산기 → 검출 → 2비트 가산기 순서로 퍼지는 것'],
      lecture: '[전사 22] BCD는 8421 코드, 6개는 쓰지 않는다. 9를 넘으면 +6. 위 4비트 가산기에서 안 더한 6을 더해 준다.',
      check: '교과서 3.5: 그림 3.38(7+5, 8+9), 3.39 블록도, 3.41 회로. Adjust = carry + z3(z2 + z1).'
    });
  })();

  /* ---------------- p25~26 Excess-3, Gray code ---------------- */
  (function () {
    const parts = [I('b3', 40, 20, 'b_3'), I('b2', 40, 50, 'b_2'), I('b1', 40, 80, 'b_1', 1), I('b0', 40, 110, 'b_0', 1),
      g('XOR', 'x2', 300, 160), g('XOR', 'x1', 300, 230), g('XOR', 'x0', 300, 300),
      O('G3', 400, 20, 'g_3'), O('G2', 400, 160, 'g_2'), O('G1', 400, 230, 'g_1'), O('G0', 400, 300, 'g_0'),
      T('이진수 → Gray: g_3 = b_3, g_i = b_{i+1} ⊕ b_i', 120, 360, 'hand')];
    const wires = [['b3', 'G3', D([120, 20])], ['b3', 'x2.i0', [120, 20], [120, 150]], ['b2', 'x2.i1', [140, 50], D([140, 170])], ['b2', 'x1.i0', [140, 50], [140, 220]],
      ['b1', 'x1.i1', [160, 80], D([160, 240])], ['b1', 'x0.i0', [160, 80], [160, 290]], ['b0', 'x0.i1', [180, 110], [180, 310]],
      ['x2.y', 'G2'], ['x1.y', 'G1'], ['x0.y', 'G0']];
    const bR = ['b0', 'b1', 'b2', 'b3'], gR = ['x0.y', 'x1.y', 'x2.y', 'b3'];
    parts.push(calc('gc', 500, 40, [0, -20, 420, 340], (sim, label) => {
      const b = num(sim, bR);
      if (b === null) return txt(0, 0, '값이 아직 정해지지 않음', 'fnote');
      const gray = v => v ^ (v >> 1), n = (b + 1) & 15;
      let o = txt(0, 0, `지금 ${b} → 다음 수 ${n}로 갈 때 바뀌는 비트`, 'note title');
      const diff = (a, c) => (k) => ((a ^ c) >> k) & 1 ? 'csx' : '';
      o += txt(0, 34, '이진수', 'mhead') + bits(170, 34, bin(b, 4), '') + txt(190, 34, '→', 'mhead') + bits(270, 34, bin(n, 4), diff(b, n)) + txt(290, 34, `${[...bin(b ^ n, 4)].filter(c => c === '1').length}비트`, 'fnote');
      o += txt(0, 62, 'Gray', 'mhead') + bits(170, 62, bin(gray(b), 4), '') + txt(190, 62, '→', 'mhead') + bits(270, 62, bin(gray(n), 4), diff(gray(b), gray(n))) + txt(290, 62, '1비트', 'fnote');
      o += txt(0, 92, 'Gray code는 이웃한 수끼리 언제나 한 비트만 다르다', 'fnote');
      o += txt(0, 112, '(K-map의 칸 순서 00, 01, 11, 10과 같음. 바뀌는 비트가 적어 전력도 적게 씀)', 'fnote');
      if (b <= 9) {
        const e = b + 3, comp = (~e) & 15;
        o += txt(0, 156, `Excess-3: ${b} → ${bin(e, 4)} (= ${b} + 3)`, 'note title');
        o += txt(0, 182, `비트를 모두 뒤집으면 ${bin(comp, 4)} = ${9 - b}의 Excess-3`, 'mtxt');
        o += txt(0, 204, '→ 9의 보수가 비트 반전으로 바로 나옴(self-complementing)', 'fnote');
      } else o += txt(0, 156, 'Excess-3는 십진 한 자리(0~9)용 — 지금 입력은 10 이상', 'fnote');
      return o;
    }));
    const gray = v => v ^ (v >> 1);
    G.addCircuit({
      id: 'c03-gray', ch: '03-2', fig: 'p25~26', title: 'Excess-3 코드와 Gray code', page: '필기본 03-2 p25~26',
      parts, wires,
      probes: [{ bits: bR, label: '이진수', fmt: 'bin' }, { bits: gR, label: 'Gray', fmt: 'bin' }],
      table: { title: 'Gray code (현재 행 강조)', head: ['십진', '이진수', 'Gray', 'Excess-3'],
        rows: Array.from({ length: 16 }, (_, d) => ({ c: [d, bin(d, 4), bin(gray(d), 4), d <= 9 ? bin(d + 3, 4) : '-'], when: { b3: d >> 3 & 1, b2: d >> 2 & 1, b1: d >> 1 & 1, b0: d & 1 } })) },
      desc: '<p><b>Excess-3</b>: 십진 한 자리를 (값 + 3)의 4비트로. 비트를 모두 뒤집으면 9의 보수가 된다(self-complementing).</p><p><b>Gray code</b>: 한 칸 옆의 수와 언제나 한 비트만 다르다. 왼쪽 회로는 이진수를 Gray로 바꾸는 XOR 3개.</p>',
      tries: ['b를 0000부터 하나씩 올리며 오른쪽 "바뀌는 비트" 비교: 이진수는 0111 → 1000에서 4비트, Gray는 늘 1비트', '표의 Gray 열을 K-map 칸 순서와 비교'],
      lecture: '[전사 22] Gray code는 한 비트씩만 바뀌도록 설계. K-map 순서. Excess-3.'
    });
  })();

  // 3.12의 계산 보기(extra)를 parts에 넣는다
  for (const c of G.CIRCUITS) if (c.ch === '03-2' && c.extra) { c.parts.push(c.extra); delete c.extra; }
})(window);
