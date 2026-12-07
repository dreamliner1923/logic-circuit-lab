/* Logic06-2 순차회로: 전가산기, 직렬 가산기(Mealy/Moore), 상태 최소화, 입력 있는 카운터(D/JK), arbiter, ASM chart */
(function (G) {
  'use strict';
  const { V0, V1 } = G.L;
  let tn = 0;
  const I = (id, x, y, label, init) => ({ id, type: 'IN', x, y, label: label || id, init: init === undefined ? 0 : init });
  const CK = (id, x, y, label) => ({ id, type: 'CLK', x, y, label: label || id, init: 0 });
  const O = (id, x, y, label) => ({ id, type: 'OUT', x, y, label: label || id });
  const g = (type, id, x, y, o) => Object.assign({ id, type, x, y }, o || {});
  const T = (text, x, y, cls, anchor) => ({ id: 't6b' + (tn++), type: 'TEXT', text, x, y, cls, anchor });
  const FR = (id, x, y, w, h, text) => ({ id, type: 'FRAME', x, y, w, h, text });
  const A6 = G.CH06A;
  const AB = ['A.Q', 'B.Q'];          // 직렬 가산기 입력 a, b

  /* ---------------- p3 전가산기 (게이트) ---------------- */
  G.addCircuit({
    id: 'c06-p3', ch: '06-2', fig: 'p3', title: '전가산기 (full adder) 게이트 회로', page: '필기본 06-2 p3',
    parts: [
      I('x', 50, 20, 'X'), I('y', 50, 60, 'Y'), I('c', 50, 100, 'C_{in}'),
      g('AND', 'a1', 300, 130), g('AND', 'a2', 300, 200), g('AND', 'a3', 300, 270), g('OR', 'o', 400, 200, { n: 3 }),
      g('XOR', 'x3', 300, 370, { n: 3 }), O('co', 490, 200, 'C_{out}'), O('s', 490, 370, 'Sum'),
      T('C_{out} = XY + XC_{in} + YC_{in}', 360, 120, 'hand'), T('Sum = X ⊕ Y ⊕ C_{in}', 360, 330, 'hand')
    ],
    wires: [
      ['x', 'a1.i0', [140, 20], [140, 120, 'dot']], ['x', 'a2.i0', [140, 20], [140, 190, 'dot']], ['x', 'x3.i0', [140, 20], [140, 350]],
      ['y', 'a1.i1', [160, 60], [160, 140, 'dot']], ['y', 'a3.i0', [160, 60], [160, 260, 'dot']], ['y', 'x3.i1', [160, 60], [160, 370]],
      ['c', 'a2.i1', [180, 100], [180, 210, 'dot']], ['c', 'a3.i1', [180, 100], [180, 280, 'dot']], ['c', 'x3.i2', [180, 100], [180, 390]],
      ['a1.y', 'o.i0', [350, 130], [350, 180]], ['a2.y', 'o.i1'], ['a3.y', 'o.i2', [350, 270], [350, 220]],
      ['o.y', 'co'], ['x3.y', 's']
    ],
    probes: [{ ref: 'x', label: 'X' }, { ref: 'y', label: 'Y' }, { ref: 'c', label: 'C_{in}' }, { ref: 'o.y', label: 'C_{out}' }, { ref: 'x3.y', label: 'Sum' }],
    table: {
      title: '진리표 (현재 행 강조)', head: ['X Y C_in', 'C_out', 'Sum'],
      rows: [0, 1, 2, 3, 4, 5, 6, 7].map(k => {
        const x = k >> 2 & 1, y = k >> 1 & 1, c = k & 1, n = x + y + c;
        return { c: [`${x} ${y} ${c}`, n >> 1, n & 1], when: { x, y, c } };
      }),
      note: 'C_out = 1이 되는 건 입력 중 1이 두 개 이상일 때(다수결)'
    },
    desc: '<p>한 비트 세 개(X, Y, C<sub>in</sub>)를 더해 두 비트(C<sub>out</sub>, Sum)를 낸다. 논리적으로는 1비트 입력 셋·2비트 출력 하나, 물리적으로는 입력 셋·출력 둘.</p>' +
      '<p>n비트 덧셈은 두 가지로 확장한다. <b>ripple carry adder</b>: 전가산기 n개를 공간적으로 이어 C<sub>out</sub>을 다음 자리 C<sub>in</sub>에 연결. <b>직렬 가산기</b>: 전가산기 1개 + D FF로 C<sub>out</sub>을 저장해 다음 클럭의 C<sub>in</sub>으로 씀(시간적으로 반복, 6.43).</p>',
    tries: ['C_in만 바꾸고 Space로 한 단계씩: Sum은 XOR 하나만 거쳐 1단계 뒤, C_out은 AND → OR 두 단계 뒤에 바뀜', '진리표 행을 하나씩 넣어 보며 C_out이 다수결인지 확인'],
    lecture: '[전사 38] 시리얼 애더는 시간에서의 확장, 프레더(ripple)는 공간에서의 확장. 캐리아웃을 다음 상위 비트의 캐리인에 공간적으로 연결하는 대신, 시리얼 애더는 이걸 시간적으로 연결시키는 것.'
  });

  /* ---------------- 직렬 가산기 공통: 시프트 레지스터 A, B (6.39) ---------------- */
  const AV = 6, BV = 7;          // A = 0110(6), B = 0111(7) → Sum = 1101(13)
  function regsAB() {
    const parts = [
      { id: 'A', type: 'SHREG', x: 300, y: 140, bits: 4, load: true, initV: AV, bitName: 'a' },
      { id: 'B', type: 'SHREG', x: 300, y: 330, bits: 4, load: true, initV: BV, bitName: 'b' },
      I('Load', 60, 140, 'Load', 0), CK('Clock', 60, 460), I('Resetn', 60, 500, 'Resetn', 1),
      T('시프트 레지스터 A', 180, 26), T('시프트 레지스터 B', 180, 216), T('a', 452, 132, 'hand'), T('b', 452, 322, 'hand')
    ];
    const wires = [
      ['Load', 'A.L'], ['Load', 'B.L', [110, 140, 'dot'], [110, 330]],
      ['Clock', 'A.C', [130, 460], [130, 158]], ['Clock', 'B.C', [130, 460], [130, 348, 'dot']]
    ];
    for (const [r, v, y] of [['a', AV, 60], ['b', BV, 250]]) for (let i = 3; i >= 0; i--) {
      const dx = 216 + 56 * (3 - i), R = r.toUpperCase();
      parts.push(I(r + i, dx - 20, y, R + '_' + i, (v >> i) & 1));
      wires.push([r + i, R + '.D' + i]);
    }
    return { parts, wires };
  }
  const regProbes = [{ bits: ['S.b0', 'S.b1', 'S.b2', 'S.b3'], label: 'Sum', fmt: 'bin' }];
  const regTries = 'A, B를 바꾸려면 위쪽 A_i, B_i 입력을 고르고 Load=1로 두고 클럭 한 번 → Load=0';

  /* ---------------- 6.39~6.43 직렬 가산기 (Mealy) ---------------- */
  (function () {
    const R = regsAB();
    G.addCircuit({
      id: 'c06-6.43', ch: '06-2', fig: '6.43', plan: '6.39~6.43', title: '직렬 가산기 (Mealy)', page: '필기본 06-2 p4~7',
      parts: R.parts.concat([
        FR('frm', 495, 170, 175, 250, 'Adder FSM (6.43)'),
        g('FA', 'fa', 560, 240), g('DFF', 'f', 580, 350, { init: V0, clr: true, noQn: true }),
        O('s', 760, 220), { id: 'S', type: 'SHREG', x: 860, y: 330, bits: 4, sin: true, bitName: 's' },
        T('시프트 레지스터 Sum', 740, 284), T('Y', 628, 252, 'hand'), T('y', 650, 327, 'hand'),
        {
          id: 'fsm', type: 'FSM', x: 560, y: 680, bits: ['f.Q'], title: '상태도 (6.40): 라벨 = ab/s', titleAt: [-80, -100], noteAt: [-80, 70], showCode: false,
          states: [{ n: 'G', code: '0', out: 'carry 0', x: 0, y: 0 }, { n: 'H', code: '1', out: 'carry 1', x: 220, y: 0 }],
          arcs: [
            { f: 'G', t: 'H', label: '11/0', when: { 'A.Q': 1, 'B.Q': 1 }, bend: -0.2, lo: [0, -6] },
            { f: 'G', t: 'G', label: '00/0, 01/1, 10/1', when: {}, need: AB, loop: 'top' },
            { f: 'H', t: 'G', label: '00/1', when: { 'A.Q': 0, 'B.Q': 0 }, bend: -0.2, lo: [0, 14] },
            { f: 'H', t: 'H', label: '01/0, 10/0, 11/1', when: {}, need: AB, loop: 'top' }
          ], reset: 'G', resetDir: [-1, 0]
        }
      ]),
      wires: R.wires.concat([
        ['A.Q', 'fa.a', [480, 140], [480, 220]], ['B.Q', 'fa.b', [490, 330], [490, 240]],
        ['fa.co', 'f.D', [620, 260], [620, 300], [530, 300], [530, 335]],
        ['f.Q', 'fa.ci', [645, 335], [645, 190], [505, 190], [505, 260]],
        ['fa.s', 's'], ['fa.s', 'S.Sin', [700, 220, 'dot'], [700, 315]],
        ['Clock', 'f.C', [525, 460, 'dot'], [525, 365]], ['Clock', 'S.C', [710, 460], [710, 348]],
        ['Resetn', 'f.CLRn', [580, 500]]
      ]),
      probes: ['Clock', { ref: 'A.Q', label: 'a' }, { ref: 'B.Q', label: 'b' }, { ref: 'f.Q', label: 'y (carry)' }, { ref: 'fa.s', label: 's' }].concat(regProbes),
      half: 6, autoClock: { on: true, half: 6 },
      table: {
        title: '상태 할당표 (6.42) (현재 행 강조)', head: ['y', 'ab=00', '01', '10', '11'],
        rows: [{ c: ['0 (G)', '0/0', '0/1', '0/1', '1/0'], when: { 'f.Q': 0 } }, { c: ['1 (H)', '0/1', '1/0', '1/0', '1/1'], when: { 'f.Q': 1 } }],
        note: '칸 = 다음 상태 Y / 출력 s. Y = ab + ay + by (= carry-out), s = a ⊕ b ⊕ y (= sum)'
      },
      desc: '<p>A와 B를 아래 자리부터 한 비트씩 시프트 레지스터에서 꺼내 더한다. 상태 = 지난 자리에서 올라온 carry(G: 0, H: 1). 출력 s가 지금 입력 a, b에 바로 달려 있으니 Mealy.</p>' +
        '<p>처음 값: A = 0110(6), B = 0111(7). 클럭 4번이면 Sum = 1101(13). <b>클럭 1번 = 1비트 덧셈 → n비트면 클럭 n번.</b></p>',
      tries: ['1주기(E)씩 4번: 레지스터 칸이 오른쪽으로 밀리며 Sum이 채워지는 것 확인', '상태도의 주황 화살표 = 지금 a, b로 다음 클럭에 갈 곳. 11이면 G→H(carry 발생)', regTries, '시작 전에 Resetn을 0→1로 해서 carry FF를 0으로 지우는 것이 교과서 순서'],
      lecture: '[전사 38] 입력이 2개(a, b)라서 상태마다 화살표가 4개. 라벨은 ab/s. 캐리아웃·캐리인은 공간을 펼쳤을 때 다른 위치의 신호지만, 시간축으로 옮겨 보면 같은 신호가 시간축에서 달라지는 것. 초벌로 그리고 정리해서 직접 그려 볼 것.',
      check: '교과서 6.5: Y = ab + ay + by, s = a ⊕ b ⊕ y → 전가산기의 carry-out, sum과 같음. FF는 Reset으로 지운 뒤 시작.'
    });
  })();

  /* ---------------- 6.44~6.47 직렬 가산기 (Moore) ---------------- */
  (function () {
    const R = regsAB();
    const ab = (a, b) => ({ 'A.Q': a, 'B.Q': b });
    G.addCircuit({
      id: 'c06-6.47', ch: '06-2', fig: '6.47', plan: '6.44~6.47', title: '직렬 가산기 (Moore)', page: '필기본 06-2 p8~10',
      parts: R.parts.concat([
        FR('frm', 495, 170, 285, 250, 'Adder FSM (6.47, Moore)'),
        g('FA', 'fa', 560, 240), g('DFF', 'fc', 580, 350, { init: V0, clr: true, noQn: true }), g('DFF', 'fs', 720, 235, { init: V0, clr: true, noQn: true }),
        O('s', 880, 220), { id: 'S', type: 'SHREG', x: 980, y: 330, bits: 4, sin: true, bitName: 's' },
        T('시프트 레지스터 Sum', 860, 284), T('Y_1', 655, 212, 'hand'), T('Y_2', 628, 252, 'hand'), T('y_2', 650, 327, 'hand'), T('y_1 = s', 760, 212, 'hand'),
        {
          id: 'fsm', type: 'FSM', x: 560, y: 650, bits: ['fc.Q', 'fs.Q'], title: '상태도 (6.44): 라벨 = ab', titleAt: [-120, -90], noteAt: [-120, 250],
          states: [{ n: 'G_0', code: '00', out: 's=0', x: 0, y: 0 }, { n: 'G_1', code: '01', out: 's=1', x: 0, y: 170 },
            { n: 'H_0', code: '10', out: 's=0', x: 240, y: 0 }, { n: 'H_1', code: '11', out: 's=1', x: 240, y: 170 }],
          arcs: [
            { f: 'G_0', t: 'H_0', label: '11', when: ab(1, 1), lo: [0, -6] }, { f: 'G_0', t: 'G_0', label: '00', when: ab(0, 0), loop: 'left' },
            { f: 'G_0', t: 'G_1', label: '01, 10', when: {}, need: AB, bend: 0.15, lo: [-26, 0] },
            { f: 'G_1', t: 'H_0', label: '11', when: ab(1, 1), bend: -0.08, lo: [-10, 12] }, { f: 'G_1', t: 'G_0', label: '00', when: ab(0, 0), bend: 0.15, lo: [14, 0] },
            { f: 'G_1', t: 'G_1', label: '01, 10', when: {}, need: AB, loop: 'left' },
            { f: 'H_0', t: 'G_1', label: '00', when: ab(0, 0), bend: -0.08, lo: [10, -8] }, { f: 'H_0', t: 'H_1', label: '11', when: ab(1, 1), bend: 0.15, lo: [-14, 0] },
            { f: 'H_0', t: 'H_0', label: '01, 10', when: {}, need: AB, loop: 'right' },
            { f: 'H_1', t: 'G_1', label: '00', when: ab(0, 0), lo: [0, 16] }, { f: 'H_1', t: 'H_1', label: '11', when: ab(1, 1), loop: 'right' },
            { f: 'H_1', t: 'H_0', label: '01, 10', when: {}, need: AB, bend: 0.15, lo: [26, 0] }
          ], reset: 'G_0', resetDir: [-0.7, -0.7]
        }
      ]),
      wires: R.wires.concat([
        ['A.Q', 'fa.a', [480, 140], [480, 220]], ['B.Q', 'fa.b', [490, 330], [490, 240]],
        ['fa.co', 'fc.D', [620, 260], [620, 300], [530, 300], [530, 335]],
        ['fc.Q', 'fa.ci', [645, 335], [645, 190], [505, 190], [505, 260]],
        ['fa.s', 'fs.D'], ['fs.Q', 's'], ['fs.Q', 'S.Sin', [820, 220, 'dot'], [820, 315]],
        ['Clock', 'fc.C', [525, 460, 'dot'], [525, 365]], ['Clock', 'fs.C', [670, 460, 'dot'], [670, 250]], ['Clock', 'S.C', [840, 460], [840, 348]],
        ['Resetn', 'fc.CLRn', [580, 500, 'dot']], ['Resetn', 'fs.CLRn', [720, 500], [720, 283]]
      ]),
      probes: ['Clock', { ref: 'A.Q', label: 'a' }, { ref: 'B.Q', label: 'b' }, { ref: 'fc.Q', label: 'y_2 (carry)' }, { ref: 'fs.Q', label: 's = y_1' },
        { bits: ['fs.Q', 'fc.Q'], label: '상태', names: { 0: 'G0', 1: 'G1', 2: 'H0', 3: 'H1' } }].concat(regProbes),
      half: 6, autoClock: { on: true, half: 6 },
      table: {
        title: '상태 할당표 (6.46) (현재 행 강조)', head: ['', 'y2y1', 'ab=00', '01', '10', '11', 's'],
        rows: [['G0', '00', '00', '01', '01', '10', 0], ['G1', '01', '00', '01', '01', '10', 1], ['H0', '10', '01', '10', '10', '11', 0], ['H1', '11', '01', '10', '10', '11', 1]]
          .map(r => ({ c: r, when: { 'fc.Q': +r[1][0], 'fs.Q': +r[1][1] } })),
        note: 'Y₁ = a ⊕ b ⊕ y₂ (sum), Y₂ = ab + ay₂ + by₂ (carry), s = y₁'
      },
      desc: '<p>Moore는 출력이 상태에만 달려야 하므로, Mealy의 G와 H를 각각 sum 0/1로 나눠 상태 4개(G0, G1, H0, H1)가 된다. 상태 = (carry, sum) 조합.</p>' +
        '<p>회로는 6.43과 거의 같고, s가 FF(y₁)를 한 번 더 거친다 → <b>s가 한 클럭 늦게</b> 나온다. 그래서 4비트 덧셈인데 Sum을 다 채우려면 클럭 5번(첫 번째로 밀려 들어가는 값은 의미 없음).</p>',
      tries: ['Mealy(6.43)와 같은 A, B로 1주기씩 진행: s 파형이 한 클럭 늦은지 비교', '클럭 5번 뒤 Sum = 1101인지 확인', '상태도에서 각 상태의 원 안 s 값이 그 상태 동안의 출력'],
      lecture: '[전사 38] 무어 머신으로 바꾸면 G0, G1, H0, H1. 캐리와 섬의 조합으로 상태를 나눈다. 아웃풋이 플립플롭을 하나 더 거쳐서 나오기 때문에 한 클럭 늦다.',
      check: '교과서 6.5: Y1 = a⊕b⊕y2, Y2 = ab + ay2 + by2, s = y1. "the output signal s is passed through an extra flip-flop and thus delayed by one clock cycle".'
    });
  })();

  /* ---------------- 6.51 → 6.52 상태 최소화 (분할) ---------------- */
  G.addCircuit({
    id: 'c06-6.52', ch: '06-2', fig: '6.52', plan: '6.51, 6.52', title: '상태 최소화: partitioning (Ex 6.6)', page: '필기본 06-2 p13~16',
    settle: false,
    parts: [{
      id: 'mm', type: 'MINIM', x: 40, y: 60, title: '상태표 6.51 (칸 색 = 지금 분할에서 속한 블록)',
      head: ['현재', 'w=0 다음', 'w=1 다음', 'z'],
      rows: [['A', 'B', 'C', '1'], ['B', 'D', 'F', '1'], ['C', 'F', 'E', '0'], ['D', 'B', 'G', '1'], ['E', 'F', 'C', '0'], ['F', 'E', 'D', '0'], ['G', 'F', 'G', '0']],
      steps: [
        { P: [['A', 'B', 'C', 'D', 'E', 'F', 'G']], c: [0], why: 'P1: 처음에는 모든 상태가 equivalent하다고 보고 한 블록으로 묶는다. (Space = 다음 단계)' },
        { P: [['A', 'B', 'D'], ['C', 'E', 'F', 'G']], c: [3, 2], why: 'P2: 출력 z로 나눈다. z=1인 A, B, D / z=0인 C, E, F, G' },
        { P: [['A', 'B', 'D'], ['C', 'E', 'G'], ['F']], c: [3, 2, 1], mark: ['F'], why: 'P3: (CEFG)의 1-successor는 E, C, D, G. F만 D(ABD 블록)로 감 → F를 떼어 냄. 0-successor는 모두 같은 블록' },
        { P: [['A', 'D'], ['B'], ['C', 'E', 'G'], ['F']], c: [3, 0, 2, 1], mark: ['B'], why: 'P4: (ABD)의 1-successor는 C, F, G. B만 F 블록으로 감 → B를 떼어 냄' },
        {
          P: [['A', 'D'], ['B'], ['C', 'E', 'G'], ['F']], c: [3, 0, 2, 1], why: 'P5 = P4: (AD)는 B,B / C,G, (CEG)는 F,F,F / E,C,G로 같은 블록 → 더 안 나뉨. 상태 7개 → 4개',
          result: { title: '최소화된 상태표 (6.52): D→A, E·G→C로 바꿔 씀', rows: [['A', 'B', 'C', '1'], ['B', 'A', 'F', '1'], ['C', 'F', 'C', '0'], ['F', 'C', 'A', '0']] }
        }
      ]
    }],
    wires: [],
    probes: [],
    desc: '<p><b>equivalent</b>: 두 상태가 모든 입력에 대해 같은 출력을 내고, 다음 상태도 서로 equivalent하면 둘은 같은 상태다.</p>' +
      '<p>partitioning: 처음엔 전부 한 블록 → 출력으로 나눔 → 각 블록 안에서 0-successor, 1-successor가 같은 블록에 가는지 보고, 다른 곳으로 가는 상태를 떼어 냄 → 더 안 나뉠 때까지 반복.</p>' +
      '<p>상태 수가 줄면 FF 수가 계단식으로 줄 수 있고(8개 → 3비트, 4개 → 2비트), FF 수가 같아도 안 쓰는 코드가 늘어 don\'t care가 많아진다.</p>',
    tries: ['Space로 한 단계씩: 빨간 테두리가 이번에 떨어져 나가는 상태', '←로 되돌려서 왜 그 상태가 떨어지는지 표의 색으로 확인', 'Enter = 끝까지(더 안 나뉠 때 멈춤)'],
    lecture: '[전사 39] 시작 단계에서는 모든 스테이트가 equivalent하다고 생각한다. 차이점이 발견될 때마다 partitioning. 노란 거 A, B, D가 한 덩어리, 초록색 C, E, F, G가 다른 한 덩어리 — P1으로 묶여 있는 한 덩어리일 수 없다.',
    check: '교과서 6.6 Example 6.5: P1 = (ABCDEFG), P2 = (ABD)(CEFG), P3 = (ABD)(CEG)(F), P4 = (AD)(B)(CEG)(F), P5 = P4.'
  });

  /* ---------------- 입력 있는 mod-8 카운터 공통 ---------------- */
  function cntFsm(x, y, bits) {
    const R = 150, loops = ['top', 'right', 'right', 'right', 'bottom', 'left', 'left', 'left'];
    const states = 'ABCDEFGH'.split('').map((n, k) => {
      const a = (-90 + 45 * k) * Math.PI / 180;
      return { n, code: k.toString(2).padStart(3, '0'), out: k.toString(2).padStart(3, '0'), x: Math.round(R * Math.cos(a)), y: Math.round(R * Math.sin(a)) };
    });
    const arcs = [];
    states.forEach((s, k) => {
      const t = states[(k + 1) % 8], m = (-90 + 45 * k + 22.5) * Math.PI / 180;
      arcs.push({ f: s.n, t: t.n, label: 'w=1', when: { w: 1 }, lo: [Math.round(18 * Math.cos(m)), Math.round(18 * Math.sin(m)) + 4] });
      arcs.push({ f: s.n, t: s.n, label: '0', when: { w: 0 }, loop: loops[k] });
    });
    return { id: 'fsm', type: 'FSM', x, y, bits, title: '상태도 (6.60): 원 안 = count, 고리 = w=0', titleAt: [-170, -255], noteAt: [-170, 275], showCode: false, states, arcs, reset: 'A', resetDir: [0, 1] };
  }
  const cntProbes = (f0, f1, f2) => ['Clock', 'w', { ref: f0, label: 'y_0' }, { ref: f1, label: 'y_1' }, { ref: f2, label: 'y_2' }, { bits: [f0, f1, f2], label: 'count' }];
  const cntSeq = { w: [1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1] };
  const cntSeqLabel = 'w = 1,1,0,1,1,1,0,0,1,1,1,1,1 순서로 자동 입력';

  /* ---------------- 6.60~6.64 카운터 (D FF) ---------------- */
  (function () {
    const cols = { nw: 130, w: 150, y0: 170, ny0: 190, y1: 210, ny1: 230, y2: 250, ny2: 270 };
    // 신호 → [출발 핀, 꺾는 x, 윗길 y]
    const src = { w: ['w', null, null], nw: ['nw.y', null, null], y0: ['f0.Q', 575, 10], ny0: ['f0.Qn', 585, 0], y1: ['f1.Q', 595, -10], ny1: ['f1.Qn', 605, -20], y2: ['f2.Q', 615, -30], ny2: ['f2.Qn', 625, -40] };
    const uses = {
      w: [['x0.i0', 95], ['g1c.i0', 325], ['g2d.i0', 565]], nw: [['g1a.i0', 215], ['g2a.i0', 405]],
      y0: [['x0.i1', 115], ['g1c.i1', 345], ['g2d.i1', 585]], ny0: [['g1b.i1', 295], ['g2b.i0', 460]],
      y1: [['g1a.i1', 235], ['g1b.i0', 275], ['g2d.i2', 605]], ny1: [['g1c.i2', 365], ['g2c.i0', 505]],
      y2: [['g2a.i1', 425], ['g2b.i1', 480], ['g2c.i1', 525]], ny2: [['g2d.i3', 625]]
    };
    const wires = [];
    for (const [k, list] of Object.entries(uses)) {
      const [from, xr, ly] = src[k], x = cols[k];
      list.forEach(([to, ty], i) => {
        const tap = [x, ty]; if (i < list.length - 1) tap.push('dot');
        if (k === 'w') wires.push([from, to, [x, 30], tap]);
        else if (k === 'nw') wires.push([from, to, [x, 90], tap]);
        else { const fy = { y0: 105, ny0: 135, y1: 285, ny1: 315, y2: 495, ny2: 525 }[k]; wires.push([from, to, [xr, fy], [xr, ly], [x, ly], tap]); }
      });
    }
    G.addCircuit({
      id: 'c06-6.64', ch: '06-2', fig: '6.64', plan: '6.60~6.64', title: '입력 w가 있는 mod-8 카운터 (D FF)', page: '필기본 06-2 p17~21',
      parts: [
        I('w', 30, 30, 'w', 1), g('NOT', 'nw', 95, 90), CK('Clock', 30, 680), I('Resetn', 30, 720, 'Resetn', 1),
        g('XOR', 'x0', 330, 105), g('AND', 'g1a', 330, 225), g('AND', 'g1b', 330, 285), g('AND', 'g1c', 330, 345, { n: 3 }), g('OR', 'o1', 430, 285, { n: 3 }),
        g('AND', 'g2a', 330, 415), g('AND', 'g2b', 330, 470), g('AND', 'g2c', 330, 515), g('AND', 'g2d', 330, 595, { n: 4 }), g('OR', 'o2', 430, 495, { n: 4 }),
        g('DFF', 'f0', 520, 120, { init: V0, clr: true }), g('DFF', 'f1', 520, 300, { init: V0, clr: true }), g('DFF', 'f2', 520, 510, { init: V0, clr: true }),
        T('w′', 126, 82, 'hand'), T('D_0', 462, 97), T('D_1', 462, 277), T('D_2', 462, 487), T('y_0', 560, 97), T('y_1', 560, 277), T('y_2', 560, 487),
        cntFsm(900, 330, ['f2.Q', 'f1.Q', 'f0.Q'])
      ],
      wires: wires.concat([
        ['w', 'nw.a', [70, 30, 'dot']],
        ['x0.y', 'f0.D'], ['g1a.y', 'o1.i0', [380, 225], [380, 265]], ['g1b.y', 'o1.i1'], ['g1c.y', 'o1.i2', [380, 345], [380, 305]], ['o1.y', 'f1.D'],
        ['g2a.y', 'o2.i0', [380, 415], [380, 465]], ['g2b.y', 'o2.i1', [390, 470], [390, 485]], ['g2c.y', 'o2.i2', [390, 515], [390, 505]], ['g2d.y', 'o2.i3', [380, 595], [380, 525]], ['o2.y', 'f2.D'],
        ['Clock', 'f2.C', [470, 680], [470, 525, 'dot']], ['Clock', 'f1.C', [470, 680], [470, 315, 'dot']], ['Clock', 'f0.C', [470, 680], [470, 135]],
        ['Resetn', 'f2.CLRn', [520, 720, 'dot']], ['Resetn', 'f1.CLRn', [650, 720], [650, 360, 'dot'], [520, 360]], ['Resetn', 'f0.CLRn', [650, 720], [650, 180], [520, 180]]
      ]),
      probes: cntProbes('f0.Q', 'f1.Q', 'f2.Q'),
      half: 8, autoClock: { on: true, half: 8 }, seq: cntSeq, seqOn: false, seqLabel: cntSeqLabel,
      table: {
        title: '상태 할당표 (6.62) (현재 행 강조)', head: ['', 'y2y1y0', 'w=0', 'w=1', 'count'],
        rows: [0, 1, 2, 3, 4, 5, 6, 7].map(k => {
          const b = n => n.toString(2).padStart(3, '0');
          return { c: ['ABCDEFGH'[k], b(k), b(k), b((k + 1) % 8), k], when: { 'f2.Q': k >> 2 & 1, 'f1.Q': k >> 1 & 1, 'f0.Q': k & 1 } };
        }),
        note: 'K-map(6.63): D₀ = w ⊕ y₀, D₁ = w′y₁ + y₁y₀′ + wy₀y₁′, D₂ = w′y₂ + y₀′y₂ + y₁′y₂ + wy₀y₁y₂′'
      },
      desc: '<p>스펙: 0, 1, …, 7, 0 순서로 센다. 입력 w가 0이면 그대로, 1이면 클럭마다 1 증가. 출력 = 상태(count)라서 Moore.</p>' +
        '<p>설계 순서는 06-1과 같다: 상태도(6.60) → 상태표(6.61) → 할당(6.62) → K-map(6.63, 입력 4개라 4변수) → 회로(6.64). D FF는 입력식 = 다음 상태식.</p>',
      tries: ['w=1로 두고 1주기(E)씩: 000 → 001 → … → 111 → 000', 'w=0이면 클럭이 와도 그대로(상태도의 고리)', 'D₂ 식의 OR 입력 4개 중 어느 AND가 1인지 보면서 y₂가 언제 바뀌는지 확인', '"자동 입력"을 켜고 w가 바뀌는 순서 따라가기'],
      lecture: '[전사 40] 앞의 카운터와 다른 건 인풋이 있다는 것. 4 variable K-map을 그리면 된다(입력 부분에 변수 4개). D flip-flop을 썼기 때문에 상대적으로 간단.',
      check: '교과서 6.7.1~6.7.3: D0 = w⊕y0 등 식이 6.63과 같은지. 이 회로를 더 큰 카운터로 늘리는 방법은 식만 봐서는 분명하지 않다 → JK(6.67, 6.68)'
    });
  })();

  /* ---------------- 6.65~6.68 카운터 (JK FF) ---------------- */
  const jk = (a, b) => a === 0 ? (b === 0 ? '0d' : '1d') : (b === 1 ? 'd0' : 'd1');
  const jkTable = {
    title: '여기표 (6.65) (현재 행 강조)', head: ['y2y1y0', 'w=0: J2K2 J1K1 J0K0', 'w=1: 다음', 'w=1: J2K2 J1K1 J0K0'],
    rows: [0, 1, 2, 3, 4, 5, 6, 7].map(k => {
      const n = (k + 1) % 8, bit = (v, i) => v >> i & 1, b = v => v.toString(2).padStart(3, '0');
      const ex = (from, to) => [2, 1, 0].map(i => jk(bit(from, i), bit(to, i))).join(' ');
      return { c: [b(k), ex(k, k), b(n), ex(k, n)], when: { 'f2.Q': k >> 2 & 1, 'f1.Q': k >> 1 & 1, 'f0.Q': k & 1 } };
    }),
    note: 'JK 여기표: 0→0 (0,d), 0→1 (1,d), 1→1 (d,0), 1→0 (d,1). d가 많아서 식이 J0 = K0 = w, J1 = K1 = wy0, J2 = K2 = wy0y1로 아주 간단해짐'
  };
  function jkCounter(id, fig, plan, title, page, factored) {
    const f2y = factored ? 500 : 490;
    const parts = [
      I('w', 40, 100, 'w', 1), CK('Clock', 40, 600), I('Resetn', 40, 640, 'Resetn', 1),
      g('JKFF', 'f0', 300, 120, { init: V0, clr: true }), g('AND', 'a1', 400, 280), g('JKFF', 'f1', 480, 300, { init: V0, clr: true }),
      factored ? g('AND', 'a2', 580, 480) : g('AND', 'a2', 580, 470, { n: 3 }), g('JKFF', 'f2', 680, f2y, { init: V0, clr: true }),
      T('y_0', 340, 92), T('y_1', 520, 272), T('y_2', 720, f2y - 28),
      T(factored ? 'J_2 = K_2 = J_1·y_1 (AND를 이어 씀)' : 'J_2 = K_2 = w·y_0·y_1', 520, factored ? 440 : 420, 'hand'),
      cntFsm(980, 320, ['f2.Q', 'f1.Q', 'f0.Q'])
    ];
    const wires = [
      ['w', 'f0.J'], ['w', 'f0.K', [240, 100, 'dot'], [240, 140]],
      ['w', 'a1.i0', [200, 100, 'dot'], [200, 270, factored ? undefined : 'dot'].filter(v => v !== undefined)],
      ['f0.Q', 'a1.i1', [355, 100], [355, 290, factored ? undefined : 'dot'].filter(v => v !== undefined)],
      ['a1.y', 'f1.J'], ['a1.y', 'f1.K', [437, 280, 'dot'], [437, 320, factored ? 'dot' : undefined].filter(v => v !== undefined)],
      ['a2.y', 'f2.J'], ['a2.y', 'f2.K', [627, f2y - 20, 'dot'], [627, f2y + 20]],
      ['Clock', 'f0.C', [250, 600, 'dot'], [250, 120]], ['Clock', 'f1.C', [420, 600, 'dot'], [420, 300]], ['Clock', 'f2.C', [620, 600], [620, f2y]],
      ['Resetn', 'f0.CLRn', [300, 640, 'dot']], ['Resetn', 'f1.CLRn', [480, 640, 'dot']], ['Resetn', 'f2.CLRn', [680, 640]]
    ];
    if (factored) wires.push(['a1.y', 'a2.i0', [437, 280], [437, 470]], ['f1.Q', 'a2.i1', [530, 280], [530, 490]]);
    else wires.push(['w', 'a2.i0', [200, 100], [200, 450]], ['f0.Q', 'a2.i1', [355, 100], [355, 470]], ['f1.Q', 'a2.i2', [530, 280], [530, 490]]);
    G.addCircuit({
      id, ch: '06-2', fig, plan, title, page, parts, wires,
      probes: cntProbes('f0.Q', 'f1.Q', 'f2.Q'),
      half: 8, autoClock: { on: true, half: 8 }, seq: cntSeq, seqOn: false, seqLabel: cntSeqLabel,
      table: jkTable,
      desc: factored
        ? '<p>6.67과 같은 회로를 인수분해한 꼴: J₂ = K₂ = (w·y₀)·y₁ = J₁·y₁. 1의 자리 단의 AND 출력이 J₁, K₁으로 가는 동시에 다음 단 AND에도 쓰인다. 첫 단을 빼면 모든 단이 같은 모양 → 몇 비트든 늘리기 쉽다.</p><p>J와 K를 묶으면 T FF와 같아서 5.21(동기 카운터)과 같은 구조.</p>'
        : '<p>상태도·상태표는 D 버전(6.64)과 같고, FF 입력만 다르다. JK는 비트마다 입력이 2개(J, K)라 여기표(6.65)에 열이 늘어나지만, don\'t care(d)가 많아 식은 오히려 간단해진다.</p><p>J₀ = K₀ = w, J₁ = K₁ = w·y₀, J₂ = K₂ = w·y₀·y₁</p>',
      tries: ['D 버전(6.64)과 같은 w 순서를 넣고 count 파형이 같은지 비교', '여기표의 현재 행에서 J, K 값을 읽고 다음 클럭에 각 비트가 유지/토글되는지 확인', factored ? '단계(Space)로 보면 J₂는 AND 두 개를 거쳐서 2단계 걸림(6.67은 1단계)' : 'AND 게이트가 3입력 하나뿐인 것과 6.64의 게이트 수를 비교'],
      lecture: factored
        ? '[전사 40] 6.68 그림은 동일한 회로. JK flip-flop의 입력이 1승 자리 JK의 입력으로 들어가는 동시에 2승 자리의 로직에도 사용되고 있다. 앞의 6.67은 다 따로 그렸다.'
        : '[전사 40] JK flip-flop은 입력이 2개씩이라 1비트당 2개의 input. D flip-flop을 사용한 것에 비해 돈케어 처리가 많이 돼서 input equation이 단순해졌다. JK를 썼기 때문에 입력으로 들어가는 combinational circuit이 매우 간단.',
      check: '교과서 6.7.4: J0 = K0 = w, J1 = K1 = wy0, J2 = K2 = wy0y1. 6.68: Jn = Kn = Jn−1·yn−1.'
    });
  }
  jkCounter('c06-6.67', '6.67', '6.65~6.68', '입력 w가 있는 카운터 (JK FF)', '필기본 06-2 p22~24', false);
  jkCounter('c06-6.68', '6.68', '', '같은 JK 카운터, 인수분해한 꼴', '필기본 06-2 p24', true);

  /* ---------------- 6.72 arbiter ---------------- */
  G.addCircuit({
    id: 'c06-6.72', ch: '06-2', fig: '6.72', title: 'arbiter (중재 회로, 우선순위 1 > 2 > 3)', page: '필기본 06-2 p25~27',
    parts: [
      I('r1', 40, 100, 'r_1'), I('r2', 40, 250, 'r_2'), I('r3', 40, 400, 'r_3'), CK('Clock', 40, 700),
      g('NOT', 'nr1', 130, 130), g('NOT', 'nr2', 130, 280),
      g('AND', 'A1', 260, 170), g('AND', 'A2', 260, 320, { n: 3 }),
      g('OR', 'O1', 370, 95), g('OR', 'O2', 370, 245), g('OR', 'O3', 370, 395),
      g('AND', 'G1', 460, 85), g('AND', 'G2', 460, 235), g('AND', 'G3', 460, 385), g('NOR', 'N', 460, 625, { n: 3 }),
      g('DFF', 'f1', 620, 100, { init: V0, noQn: true }), g('DFF', 'f2', 620, 250, { init: V0, noQn: true }), g('DFF', 'f3', 620, 400, { init: V0, noQn: true }),
      g('DFF', 'fI', 620, 640, { init: V1, noQn: true }),
      O('g1', 740, 85, 'g_1'), O('g2', 740, 235, 'g_2'), O('g3', 740, 385, 'g_3'),
      T('Idle', 180, 742, 'hand'),
      T('gnt1', 660, 62), T('gnt2', 660, 212), T('gnt3', 660, 362), T('Idle (처음 1)', 600, 600),
      {
        id: 'fsm', type: 'FSM', x: 900, y: 260, bits: ['fI.Q', 'f1.Q', 'f2.Q', 'f3.Q'], title: '상태도 (6.72): 라벨 = r1 r2 r3', titleAt: [-100, -60], noteAt: [-100, 340], showCode: false,
        states: [{ n: 'Idle', code: '1000', x: 0, y: 130 }, { n: 'gnt1', code: '0100', out: 'g1=1', x: 230, y: 0 },
          { n: 'gnt2', code: '0010', out: 'g2=1', x: 230, y: 130 }, { n: 'gnt3', code: '0001', out: 'g3=1', x: 230, y: 260 }],
        arcs: [
          { f: 'Idle', t: 'Idle', label: '000', when: { r1: 0, r2: 0, r3: 0 }, loop: 'left' },
          { f: 'Idle', t: 'gnt1', label: '1xx', when: { r1: 1 }, bend: -0.12, lo: [-14, -4] },
          { f: 'Idle', t: 'gnt2', label: '01x', when: { r1: 0, r2: 1 }, bend: -0.12, lo: [0, -6] },
          { f: 'Idle', t: 'gnt3', label: '001', when: { r1: 0, r2: 0, r3: 1 }, bend: 0.12, lo: [-14, 12] },
          { f: 'gnt1', t: 'gnt1', label: '1xx', when: { r1: 1 }, loop: 'right' }, { f: 'gnt1', t: 'Idle', label: '0xx', when: { r1: 0 }, bend: -0.12, lo: [12, 12] },
          { f: 'gnt2', t: 'gnt2', label: 'x1x', when: { r2: 1 }, loop: 'right' }, { f: 'gnt2', t: 'Idle', label: 'x0x', when: { r2: 0 }, bend: -0.12, lo: [0, 14] },
          { f: 'gnt3', t: 'gnt3', label: 'xx1', when: { r3: 1 }, loop: 'right' }, { f: 'gnt3', t: 'Idle', label: 'xx0', when: { r3: 0 }, bend: 0.12, lo: [14, -2] }
        ], reset: 'Idle', resetDir: [0, -1]
      }
    ],
    wires: [
      ['r1', 'G1.i0', [80, 100, 'dot'], [80, 40], [420, 40], [420, 75]], ['r1', 'nr1', [80, 100], [80, 130]],
      ['r2', 'G2.i0', [80, 250, 'dot'], [80, 200], [420, 200], [420, 225]], ['r2', 'nr2', [80, 250], [80, 280]],
      ['r3', 'G3.i0', [80, 400], [80, 360], [420, 360], [420, 375]],
      ['nr1.y', 'A1.i1', [200, 130], [200, 180, 'dot']], ['nr1.y', 'A2.i1', [200, 130], [200, 320]], ['nr2.y', 'A2.i2', [215, 280], [215, 340]],
      ['fI.Q', 'O1.i0', [680, 625], [680, 720], [180, 720], [180, 85]], ['fI.Q', 'A1.i0', [680, 625], [680, 720], [180, 720], [180, 160, 'dot']],
      ['fI.Q', 'A2.i0', [680, 625], [680, 720], [180, 720], [180, 300, 'dot']],
      ['A1.y', 'O2.i0', [310, 170], [310, 235]], ['A2.y', 'O3.i0', [310, 320], [310, 385]],
      ['O1.y', 'G1.i1'], ['O2.y', 'G2.i1'], ['O3.y', 'G3.i1'],
      ['G1.y', 'f1.D'], ['G2.y', 'f2.D'], ['G3.y', 'f3.D'], ['N.y', 'fI.D'],
      ['G1.y', 'N.i0', [510, 85, 'dot'], [510, 560], [420, 560], [420, 605]],
      ['G2.y', 'N.i1', [520, 235, 'dot'], [520, 570], [410, 570], [410, 625]],
      ['G3.y', 'N.i2', [530, 385, 'dot'], [530, 580], [400, 580], [400, 645]],
      ['f1.Q', 'O1.i1', [670, 85, 'dot'], [670, 140], [330, 140], [330, 105]],
      ['f2.Q', 'O2.i1', [670, 235, 'dot'], [670, 290], [330, 290], [330, 255]],
      ['f3.Q', 'O3.i1', [670, 385, 'dot'], [670, 440], [330, 440], [330, 405]],
      ['f1.Q', 'g1'], ['f2.Q', 'g2'], ['f3.Q', 'g3'],
      ['Clock', 'fI.C', [565, 700], [565, 655, 'dot']], ['Clock', 'f3.C', [565, 700], [565, 415, 'dot']], ['Clock', 'f2.C', [565, 700], [565, 265, 'dot']], ['Clock', 'f1.C', [565, 700], [565, 115]]
    ],
    probes: ['Clock', { ref: 'r1', label: 'r_1' }, { ref: 'r2', label: 'r_2' }, { ref: 'r3', label: 'r_3' }, { ref: 'f1.Q', label: 'g_1' }, { ref: 'f2.Q', label: 'g_2' }, { ref: 'f3.Q', label: 'g_3' }],
    half: 6, autoClock: { on: true, half: 6 },
    seq: { r1: [0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0], r2: [0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0], r3: [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0] }, seqOn: true,
    seqLabel: 'r1r2r3 = 000, 011, 111, 101, 101, 001, 001, 111, 110, 110, 000 순서로 자동 입력',
    table: {
      title: '상태별 동작 (현재 행 강조)', head: ['상태', '출력', '머무는 조건', '나가는 조건'],
      rows: [
        { c: ['Idle', '없음', '000', '1xx→gnt1, 01x→gnt2, 001→gnt3'], when: { 'fI.Q': 1 } },
        { c: ['gnt1', 'g1=1', 'r1=1 (1xx)', 'r1=0 → Idle'], when: { 'f1.Q': 1 } },
        { c: ['gnt2', 'g2=1', 'r2=1 (x1x)', 'r2=0 → Idle'], when: { 'f2.Q': 1 } },
        { c: ['gnt3', 'g3=1', 'r3=1 (xx1)', 'r3=0 → Idle'], when: { 'f3.Q': 1 } }
      ],
      note: '회로는 one-hot(6.20 방식)으로 직접 만든 것: gnt1⁺ = r1(Idle + gnt1), gnt2⁺ = r2(Idle·r1′ + gnt2), gnt3⁺ = r3(Idle·r1′r2′ + gnt3), Idle⁺ = 셋 다 0일 때'
    },
    desc: '<p>장치 여러 개가 자원 하나를 나눠 쓸 때, 요청(request) r을 받아 한 장치에만 허가(grant) g를 준다. 동시에 요청하면 우선순위 1 > 2 > 3. <b>쓰는 중이면 우선순위가 더 높은 장치가 요청해도 유지</b>, 다 쓰면(r=0) Idle로 돌아간다. 출력이 상태에만 달린 Moore.</p>' +
      '<p>입력이 3개라 상태마다 전이가 8가지인데, x(상관없음)로 묶어서 화살표 수가 줄어 있다. 교과서는 상태도와 Verilog만 주므로, 이 회로는 상태도를 one-hot으로 옮겨 직접 만든 것.</p>',
    tries: ['자동 입력을 켠 채 1주기씩: 011 → gnt2, 다음에 111이어도 gnt2 유지(쓰는 중)', 'r2를 0으로 내리면 Idle을 거쳐야 다음 장치가 받음(바로 넘어가지 않음)', '직접 r1~r3을 바꿔 보며 상태도 주황 화살표 따라가기'],
    lecture: '[전사 40] 디바이스 1이 리퀘스트를 했을 때는 다른 디바이스들이 리퀘스트를 했든 안 했든 우선순위가 제일 높기 때문에 디바이스 1한테 그랜트. 그랜트를 받았기 때문에 얘가 쓰고 있는 동안에는 우선순위가 더 높은 디바이스 1이 리퀘스트를 보내도 어쩔 수 없다. 아무도 리퀘스트를 안 보내면 Idle에 계속 있는다.',
    check: '교과서 6.8: Idle에서 1xx → gnt1, 01x → gnt2, 001 → gnt3, 000 → Idle. gnt1은 r1=1이면 유지, 0xx면 Idle.'
  });

  /* ---------------- 6.81~6.83 ASM chart ---------------- */
  // 6.82: 그림 6.3(차량 속도 제어)과 같은 FSM
  (function () {
    const V = A6.vehicleParts(0, 0, 'm');
    const vf = A6.vehicleFsm(0, 0, ['mf2.Q', 'mf1.Q']);
    G.addCircuit({
      id: 'c06-6.82', ch: '06-2', fig: '6.82', plan: '6.81~6.83', title: 'ASM chart (Moore, 그림 6.3과 같은 FSM)', page: '필기본 06-2 p28~30',
      parts: [I('w', 40, 200), CK('Clock', 40, 380)].concat(V.parts, [
        O('z', 580, 115),
        {
          id: 'asm', type: 'ASM', x: 820, y: 120, bits: ['mf2.Q', 'mf1.Q'], title: 'ASM chart (6.82)', titleAt: [-150, -80], noteAt: [-150, 430],
          states: [{ n: 'A', code: '00', x: 0, y: 0 }, { n: 'B', code: '01', x: 0, y: 150 }, { n: 'C', code: '10', out: 'z', x: 0, y: 300 }],
          decs: [{ x: 0, y: 75, cond: 'w' }, { x: 0, y: 225, cond: 'w' }, { x: 0, y: 375, cond: 'w' }],
          links: [
            { pts: [[0, -55], [0, -18]] },
            { pts: [[0, 18], [0, 53]], st: 'A' }, { pts: [[-34, 75], [-90, 75], [-90, -6], [-45, -6]], st: 'A', when: { w: 0 } }, { pts: [[0, 97], [0, 132]], st: 'A', when: { w: 1 } },
            { pts: [[0, 168], [0, 203]], st: 'B' }, { pts: [[-34, 225], [-110, 225], [-110, 0], [-45, 0]], st: 'B', when: { w: 0 } }, { pts: [[0, 247], [0, 282]], st: 'B', when: { w: 1 } },
            { pts: [[0, 318], [0, 353]], st: 'C' }, { pts: [[-34, 375], [-130, 375], [-130, 6], [-45, 6]], st: 'C', when: { w: 0 } },
            { pts: [[34, 375], [90, 375], [90, 300], [45, 300]], st: 'C', when: { w: 1 } }
          ],
          labels: [[-44, 69, '0'], [9, 118, '1'], [-44, 219, '0'], [9, 268, '1'], [-44, 369, '0'], [44, 369, '1'], [0, -60, 'Reset']],
          arcs: vf.arcs
        }
      ]),
      wires: V.wires.concat([
        ['w', 'ma2.i1', [150, 200, 'dot'], [150, 125]], ['w', 'ma1.i1', [150, 200], [150, 285]], ['mf2.Q', 'z'],
        ['Clock', 'mf2.C', [365, 380, 'dot'], [365, 145]], ['Clock', 'mf1.C', [365, 380], [365, 315]]
      ]),
      probes: ['Clock', 'w', { ref: 'mf2.Q', label: 'z' }, { bits: ['mf1.Q', 'mf2.Q'], label: '상태', names: { 0: 'A', 1: 'B', 2: 'C', 3: '?' } }],
      half: 6, autoClock: { on: true, half: 6 }, seq: { w: A6.W02 }, seqOn: true, seqLabel: '그림 6.2의 w 순서로 자동 입력',
      table: A6.vehicleTable('mf2.Q', 'mf1.Q'),
      desc: '<p>ASM(algorithmic state machine) chart는 상태도를 순서도처럼 그린 것. 세 가지 상자:</p>' +
        '<p><b>state box</b>(직사각형): 상태 하나. 안에 적힌 출력 = 그 상태에서 1(Moore 출력). <b>decision box</b>(마름모): 입력 조건을 보고 참(1)/거짓(0)으로 갈라짐. <b>conditional output box</b>(타원): 조건이 맞을 때만 1인 출력(Mealy 출력, 6.83).</p>' +
        '<p>이 차트는 그림 6.3 상태도와 같은 FSM이다. 회로도 6.8과 같다.</p>',
      tries: ['1주기(E)씩: 노란 상자 = 지금 상태, 주황 선 = 지금 w로 다음 클럭에 갈 길', 'C 상자에만 z가 적혀 있음 → C에서만 z=1', '상태도(06-1의 6.8)와 화살표를 하나씩 맞대 보기'],
      lecture: '[전사 40] 노드가 아니고 스테이트 박스라고 해서 사각형 안에 아웃풋 시그널 혹은 액션을 기술. 디시전 박스는 마름모꼴로 컨디션이 참일 때와 거짓일 때 분기. 컨디셔널 아웃풋 박스는 타원형으로 밀리 머신에서의 아웃풋. 스테이트 박스는 무어 머신에서의 아웃풋에 해당.',
      check: '교과서 6.10: Figure 6.82 = Figure 6.3의 FSM, Figure 6.83 = Figure 6.23(Mealy)의 FSM.'
    });
  })();

  // 6.83: 그림 6.23(Mealy)과 같은 FSM
  (function () {
    const mf = A6.mealyFsm(0, 0, 'f.Q');
    G.addCircuit({
      id: 'c06-6.83', ch: '06-2', fig: '6.83', title: 'ASM chart (Mealy, 조건 출력 상자)', page: '필기본 06-2 p30',
      parts: [
        I('w', 60, 135), CK('Clock', 60, 210),
        g('DFF', 'f', 300, 150, { init: V0 }), g('AND', 'az', 420, 90), O('z', 500, 90), T('y', 342, 128),
        {
          id: 'asm', type: 'ASM', x: 720, y: 100, bits: ['f.Q'], title: 'ASM chart (6.83)', titleAt: [-150, -80], noteAt: [-150, 390],
          states: [{ n: 'A', code: '0', x: 0, y: 0 }, { n: 'B', code: '1', x: 0, y: 150 }],
          decs: [{ x: 0, y: 75, cond: 'w' }, { x: 0, y: 225, cond: 'w' }],
          couts: [{ x: 0, y: 295, out: 'z', st: 'B', when: { w: 1 } }],
          links: [
            { pts: [[0, -55], [0, -18]] },
            { pts: [[0, 18], [0, 53]], st: 'A' }, { pts: [[-34, 75], [-90, 75], [-90, -6], [-45, -6]], st: 'A', when: { w: 0 } }, { pts: [[0, 97], [0, 132]], st: 'A', when: { w: 1 } },
            { pts: [[0, 168], [0, 203]], st: 'B' }, { pts: [[-34, 225], [-110, 225], [-110, 6], [-45, 6]], st: 'B', when: { w: 0 } },
            { pts: [[0, 247], [0, 279]], st: 'B', when: { w: 1 } }, { pts: [[0, 311], [0, 340], [90, 340], [90, 150], [45, 150]], st: 'B', when: { w: 1 } }
          ],
          labels: [[-44, 69, '0'], [9, 118, '1'], [-44, 219, '0'], [9, 266, '1'], [0, -60, 'Reset']],
          arcs: mf.arcs
        }
      ],
      wires: [
        ['w', 'f.D'], ['w', 'az.i0', [180, 135, 'dot'], [180, 80]], ['f.Q', 'az.i1', [360, 135, 'dot'], [360, 100]], ['az.y', 'z'],
        ['Clock', 'f.C', [240, 210], [240, 165]]
      ],
      probes: ['Clock', 'w', { ref: 'f.Q', label: 'y' }, { ref: 'az.y', label: 'z' }],
      half: 6, autoClock: { on: true, half: 6 }, seq: { w: A6.W02 }, seqOn: true, seqLabel: '그림 6.22의 w 순서로 자동 입력',
      table: {
        title: '상태 할당표 (6.25)', head: ['y', 'w=0: Y / z', 'w=1: Y / z'],
        rows: [{ c: ['0 (A)', '0 / 0', '1 / 0'], when: { 'f.Q': 0 } }, { c: ['1 (B)', '0 / 0', '1 / 1'], when: { 'f.Q': 1 } }],
        note: 'z = w·y: B 상태이고 w=1일 때만 → 조건 출력 상자(타원)'
      },
      desc: '<p>그림 6.23 Mealy FSM의 ASM chart. z는 상태 B이면서 w=1일 때만 1이라 state box 안이 아니라 w 판단 뒤의 <b>타원(conditional output box)</b>에 적는다. 나머지 경우 z=0은 따로 적지 않는다.</p>',
      tries: ['B 상태에서 자동 클럭을 끄고 w를 0↔1로 바꿔 보기: 타원이 바로 켜졌다 꺼짐 = Mealy 출력', '6.82(Moore)는 출력이 상자 안, 6.83(Mealy)은 타원 안인 것 비교'],
      lecture: '[전사 40] 컨디셔널 아웃풋 박스라고 해서 타원형으로, 이 경우는 밀리 머신에서의 아웃풋. 아웃풋이 1이 되는 이 스테이트를 표현하기 위한 컨디셔널 아웃풋 박스를 여기에 기술한 것.'
    });
  })();
})(window);
