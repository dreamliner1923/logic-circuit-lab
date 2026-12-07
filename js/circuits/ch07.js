/* Logic07 디지털 시스템: tri-state buffer, 버스, 레지스터 연결, swap 시스템, CPLD, ROM/PAL/PLA */
(function (G) {
  'use strict';
  const { V0, V1 } = G.L;
  let tn = 0;
  const I = (id, x, y, label, init) => ({ id, type: 'IN', x, y, label: label || id, init: init === undefined ? 0 : init });
  const CK = (id, x, y, label) => ({ id, type: 'CLK', x, y, label: label || id, init: 0 });
  const O = (id, x, y, label) => ({ id, type: 'OUT', x, y, label: label || id });
  const g = (type, id, x, y, o) => Object.assign({ id, type, x, y }, o || {});
  const T = (text, x, y, cls, anchor) => ({ id: 't7' + (tn++), type: 'TEXT', text, x, y, cls, anchor });
  const FR = (id, x, y, w, h, text) => ({ id, type: 'FRAME', x, y, w, h, text });
  const C0 = (id, x, y, v) => ({ id, type: 'CONST', x, y, v });
  const XM = (x, y) => T('×', x, y + 5, 'xmark', 'middle');

  /* ---------------- 7.1 tri-state buffer와 변형 ---------------- */
  (function () {
    const rows = [
      ['t1', 90, {}, 'f (기본: e=1이면 통과)'], ['t2', 190, { enLow: true }, 'f (제어 active-low)'],
      ['t3', 290, { inv: true }, 'f (반전 출력)'], ['t4', 390, { inv: true, enLow: true }, 'f (반전 + active-low)']
    ];
    const parts = [I('e', 40, 30), I('w', 40, 70)], wires = [];
    rows.forEach(([id, y, o, lab], i) => {
      parts.push(g('TRI', id, 300, y, o), O('o' + id, 420, y, lab));
      wires.push(['w', id + '.a', [150, 70], [150, y, i < 3 ? 'dot' : undefined].filter(v => v !== undefined)]);
      wires.push(['e', id + '.e', [200, 30], [200, y - 45, 'dot'], [300, y - 45]]);
      wires.push([id + '.y', 'o' + id]);
    });
    parts.push(g('BUF', 'b', 250, 490), g('SWITCH', 'sw', 330, 490), O('osw', 420, 490, 'f (등가 회로 7.1b)'), T('e=1: 닫힘, e=0: 열림(Z)', 290, 530, 'hand'));
    wires.push(['w', 'b.a', [150, 70], [150, 490]], ['b.y', 'sw.a'], ['e', 'sw.e', [200, 30], [200, 445], [330, 445]], ['sw.y', 'osw']);
    G.addCircuit({
      id: 'c07-7.1', ch: '07', fig: '7.1', title: 'tri-state buffer와 변형 4가지', page: '필기본 07 p2~3',
      parts, wires,
      probes: ['w', 'e', { ref: 't1.y', label: 'f 기본' }, { ref: 't2.y', label: 'f active-low' }, { ref: 't3.y', label: 'f 반전' }, { ref: 't4.y', label: 'f 반전+low' }],
      table: {
        title: '진리표 7.1c (기본형, 현재 행 강조)', head: ['e', 'w', 'f'],
        rows: [[0, 0, 'Z'], [0, 1, 'Z'], [1, 0, 0], [1, 1, 1]].map(r => ({ c: r, when: { e: r[0], w: r[1] } })),
        note: 'Z = high impedance(무한 저항, 연결이 끊긴 것). 0, 1, X(don\'t care)와 다른 세 번째 상태'
      },
      desc: '<p><b>tri-state buffer</b>: 입력 w 하나, 출력 f 하나, 제어 입력 e 하나. e=1이면 w가 그대로 f로, e=0이면 출력이 <b>Z</b>(끊김).</p>' +
        '<p>아래 네 가지 변형: 제어가 0일 때 켜지는 것(active-low, 제어 입력에 동그라미), 출력을 뒤집는 것(tri-state 인버터), 둘 다. 맨 아래는 등가 회로: 버퍼 뒤에 e로 여닫는 스위치.</p>' +
        '<p>Z 출력은 회색 점선과 원 안의 Z로 표시된다.</p>',
      tries: ['e=0으로 두고 w를 바꿔 보기: 기본형·반전형 출력은 계속 Z, active-low 두 개만 반응', 'e=1로 바꾸고 Space: 한 단계 뒤 기본형은 w, 반전형은 w′', '스위치 그림이 e에 따라 열리고 닫히는 것 확인'],
      lecture: '[전사 41] 트라이 스테이트 버퍼. 0, 1, 그리고 X(don\'t care) 말고 세 번째 상태 Z, 하이 임피던스다. 제어 시그널이 0일 때는 하이 임피던스가 출력으로 전달되는, 회로를 끊어 놓는. 액티브 로우로 구성할 수도 있다.',
      check: '교과서 7.1 / B.8.10: e=0이면 f=Z. tri-state 출력 두 개가 같은 선에 붙어 동시에 켜지면(서로 다른 값) 전원-접지 단락 → 한 번에 하나만 켠다(7.3에서 확인).'
    });
  })();

  /* ---------------- p4 tri-state로 만든 2:1 MUX ---------------- */
  G.addCircuit({
    id: 'c07-p4', ch: '07', fig: 'p4', title: 'tri-state 두 개로 만든 2:1 MUX', page: '필기본 07 p4',
    parts: [
      I('I0', 40, 20, 'I_0'), I('I1', 40, 50, 'I_1'), I('A', 40, 80, 'A'),
      g('NOT', 'na', 220, 100), g('AND', 'g0', 320, 70), g('AND', 'g1', 320, 140), g('OR', 'or', 410, 105), O('Zg', 500, 105, 'Z (게이트)'),
      g('TRI', 't0', 320, 260, { enLow: true }), g('TRI', 't1', 320, 340), { id: 'n', type: 'NET', x: 380, y: 300 }, O('Zt', 500, 300, 'Z (tri-state)'),
      T('Z = A′I_0 + AI_1', 480, 20, 'hand'), T('A=0이면 위쪽만 켜짐, A=1이면 아래쪽만 켜짐', 230, 395, 'hand'),
      FR('fg', 180, 40, 290, 135, '게이트로 (슬라이드 왼쪽 그림)'), FR('ft', 180, 205, 290, 175, 'tri-state로 (필기 빈칸)')
    ],
    wires: [
      ['I0', 'g0.i0', [120, 20], [120, 60, 'dot']], ['I0', 't0.a', [120, 20], [120, 260]],
      ['I1', 'g1.i0', [140, 50], [140, 130, 'dot']], ['I1', 't1.a', [140, 50], [140, 340]],
      ['A', 'na.a', [160, 80], [160, 100, 'dot']], ['A', 'g1.i1', [160, 80], [160, 150, 'dot']],
      ['A', 't0.e', [160, 80], [160, 225, 'dot'], [320, 225]], ['A', 't1.e', [160, 80], [160, 305], [320, 305]],
      ['na.y', 'g0.i1', [265, 100], [265, 80]], ['g0.y', 'or.i0', [365, 70], [365, 95]], ['g1.y', 'or.i1', [365, 140], [365, 115]], ['or.y', 'Zg'],
      ['t0.y', 'n', [380, 260]], ['t1.y', 'n', [380, 340]], ['n', 'Zt']
    ],
    probes: [{ ref: 'A', label: 'A' }, { ref: 'I0', label: 'I_0' }, { ref: 'I1', label: 'I_1' }, { ref: 't0.y', label: '위 tri-state' }, { ref: 't1.y', label: '아래 tri-state' }, { ref: 'n', label: 'Z (tri-state)' }, { ref: 'or.y', label: 'Z (게이트)' }],
    table: {
      title: '진리표 (현재 행 강조)', head: ['A', '위(I_0)', '아래(I_1)', 'Z'],
      rows: [{ c: [0, 'I0 통과', 'Z', 'I_0'], when: { A: 0 } }, { c: [1, 'Z', 'I1 통과', 'I_1'], when: { A: 1 } }],
      note: '두 출력을 한 선에 묶어도 되는 이유: 언제나 하나는 Z라서 서로 싸우지 않는다'
    },
    desc: '<p>2:1 MUX Z = A′I₀ + AI₁을 AND-OR 대신 tri-state 두 개로 만든다. 위쪽은 제어가 active-low라 A=0일 때 I₀을, 아래쪽은 A=1일 때 I₁을 내보낸다. 두 출력을 그냥 한 점에 묶는다.</p>' +
      '<p>위 게이트 회로와 같은 입력을 받으므로 두 Z가 항상 같은지 비교할 수 있다.</p>',
    tries: ['A를 바꿔 가며 두 Z가 같은지 확인', 'A=0일 때 아래 tri-state 출력이 Z(회색 점선)인 것 확인', 'Space로 단계 진행: 게이트판은 NOT→AND→OR 세 단계, tri-state판은 한 단계'],
    lecture: '[전사 41] 2가 0일 때는 하이 임피던스가 출력으로 전달되는, 회로를 끊어 놓는. 이렇게 아웃풋으로 I1이 연결되는. 트라이 스테이트 버퍼가 쓰이는 데가 많이 있습니다.'
  });

  /* ---------------- 7.2, 7.3 레지스터 두 개 + 2비트 버스 ---------------- */
  (function () {
    const B = { 1: 60, 0: 100 }, NETX = 250;
    const lines = { R1in: 330, R1out: 370, R2in: 410, R2out: 450, Clock: 490 };
    const cells = [['R1', 1, 300, 0], ['R1', 0, 560, 1], ['R2', 1, 840, 1], ['R2', 0, 1100, 0]];
    const parts = [
      I('Extern', 60, 110), I('D1', 60, 150, 'Data_1', 1), I('D0', 60, 230, 'Data_0', 1),
      g('TRI', 'x1', 160, 150), g('TRI', 'x0', 160, 230),
      { id: 'B1', type: 'NET', x: NETX, y: B[1] }, { id: 'B0', type: 'NET', x: NETX, y: B[0] },
      I('R1in', 60, lines.R1in, 'R1_{in}'), I('R1out', 60, lines.R1out, 'R1_{out}'), I('R2in', 60, lines.R2in, 'R2_{in}'), I('R2out', 60, lines.R2out, 'R2_{out}'),
      CK('Clock', 60, lines.Clock),
      T('Bus (2비트)', 1290, 30), T('bit 1', 1290, B[1] + 4, 'hand'), T('bit 0', 1290, B[0] + 4, 'hand'),
      FR('fr1', 245, 180, 520, 130, 'R1'), FR('fr2', 785, 180, 520, 130, 'R2')
    ];
    const wires = [
      ['Extern', 'x1.e', [160, 110]], ['Extern', 'x0.e', [100, 110, 'dot'], [100, 190], [160, 190]],
      ['D1', 'x1.a'], ['D0', 'x0.a'], ['x1.y', 'B1', [200, 150], [200, B[1]]], ['x0.y', 'B0', [215, 230], [215, B[0]]]
    ];
    cells.forEach(([r, b, cx, init], k) => {
      const m = 'm' + r + b, f = 'f' + r + b, t = 't' + r + b, last = k === cells.length - 1;
      const lastOf = (r === 'R1' ? 1 : 3) === k;
      parts.push(g('MUX2', m, cx, 250), g('DFF', f, cx + 90, 265, { init, noQn: true }), g('TRI', t, cx + 170, 250, { eBottom: true }),
        T(r + ' bit ' + b, cx + 60, 210, 'hand'));
      wires.push(
        [m + '.y', f + '.D'], [f + '.Q', t + '.a'],
        [f + '.Q', m + '.i0', [cx + 135, 250, 'dot'], [cx + 135, 200], [cx - 35, 200], [cx - 35, 240]],
        ['B' + b, m + '.i1', [cx - 45, B[b], 'dot'], [cx - 45, 260]],
        [t + '.y', 'B' + b, [cx + 205, 250], [cx + 205, B[b]]],
        [r + 'in', m + '.s', [cx, lines[r + 'in']].concat(lastOf ? [] : ['dot'])],
        [r + 'out', t + '.e', [cx + 170, lines[r + 'out']].concat(lastOf ? [] : ['dot'])],
        ['Clock', f + '.C', [cx + 45, lines.Clock].concat(last ? [] : ['dot']), [cx + 45, 280]]
      );
    });
    G.addCircuit({
      id: 'c07-7.3', ch: '07', fig: '7.3', plan: '7.2, 7.3', title: '레지스터 두 개를 2비트 버스에 연결', page: '필기본 07 p5~6',
      parts, wires,
      probes: ['Clock', 'Extern', { ref: 'R1out', label: 'R1_{out}' }, { ref: 'R2out', label: 'R2_{out}' }, { ref: 'R1in', label: 'R1_{in}' }, { ref: 'R2in', label: 'R2_{in}' },
        { bits: ['B0', 'B1'], label: 'Bus', fmt: 'bin' }, { bits: ['fR10.Q', 'fR11.Q'], label: 'R1', fmt: 'bin' }, { bits: ['fR20.Q', 'fR21.Q'], label: 'R2', fmt: 'bin' }],
      half: 6,
      table: {
        title: '제어 신호의 뜻', head: ['신호', '1일 때'],
        rows: [['R1out / R2out', '그 레지스터 값을 버스에 싣는다(tri-state 열기)'], ['R1in / R2in', '다음 클럭에 버스 값을 저장(MUX가 버스 쪽 선택)'], ['Extern', '바깥 Data를 버스에 싣는다'], ['out 두 개 동시에', '값이 다르면 충돌(빨간 점, X) → 금지']]
          .map(r => ({ c: r }))
      },
      desc: '<p>7.2: 레지스터 k개, 기능 유닛(가산기 등)이 <b>버스</b> 하나를 같이 쓴다. control circuit이 언제 누가 버스에 값을 싣고(R<sub>out</sub>) 누가 가져갈지(R<sub>in</sub>) 정한다.</p>' +
        '<p>7.3은 그 안을 보여 준다. 비트마다 D FF 하나 + 2:1 MUX(R<sub>in</sub>=0이면 자기 값 유지, 1이면 버스 값) + tri-state(R<sub>out</sub>=1일 때만 버스에 연결). 같은 자리 비트는 같은 버스 선에 붙는다.</p>' +
        '<p>처음 값: R1 = 01, R2 = 10, Data = 11.</p>',
      tries: ['R1→R2 복사: R1_out=1, R2_in=1로 두고 클럭 한 주기(E) → R2 = 01', '아무도 버스에 안 실으면 버스 선이 Z(회색 점선)', 'R1_out과 R2_out을 동시에 1로: 값이 다른 비트에서 충돌(빨간 점, X) — tri-state를 하나만 켜야 하는 이유', 'Extern=1, R1_in=1, 클럭 → Data가 R1로'],
      lecture: '[전사 41] 버스에다가 어떤 시그널을 언제 실어 주느냐가 컨트롤 시킷이 해 주는 건데, 이 컨트롤 시그널이 결국 트라이 스테이트 버퍼를 제어해 주는 시그널. 레지스터 2도 동일한 비트가 동일한 버스 비트에 연결되어 있고, R2OUT 시그널로 트라이 스테이트 버퍼 문을 열었다 닫았다 한다.',
      check: '교과서 7.1: 레지스터 출력은 tri-state로 버스에, 입력은 MUX로(Rin=0이면 자기 Q를 다시 저장). 두 tri-state가 동시에 켜지면 단락(B.8.10).'
    });
  })();

  /* ---------------- p7 swap 시스템을 버스 위에서 (6.10 + 6.15 + 7.2) ---------------- */
  (function () {
    const sw = G.CIRCUITS.find(c => c.id === 'c06-6.15');
    const outIds = new Set(sw.parts.filter(p => p.type === 'OUT').map(p => p.id));
    const ctrlParts = sw.parts.filter(p => p.type !== 'OUT' && p.type !== 'FSM').map(p => Object.assign({}, p));
    const fsm = Object.assign({}, sw.parts.find(p => p.type === 'FSM'), { x: 1210, y: 120 });
    const ctrlWires = sw.wires.filter(w => !outIds.has(w[1]));
    const RY = 640, BUSY = 500;
    const regs = [['R1', 300, 1], ['R2', 520, 0], ['R3', 740, 0]];
    const parts = ctrlParts.concat([
      FR('frc', 15, 0, 660, 445, 'Control circuit (그림 6.15 그대로)'),
      { id: 'BUS', type: 'NET', x: 200, y: BUSY }, T('Bus (interconnection network)', 200, BUSY - 10),
      O('Done', 1060, 115), fsm
    ]);
    const wires = ctrlWires.concat([['gD.y', 'Done', [960, 115, 'dot']]]);
    regs.forEach(([r, x, v], k) => {
      parts.push({ id: r, type: 'REG', x, y: RY, bits: 1, initV: v, name: r }, g('TRI', 't' + r, x + 25, 560, { rot: 270, eBottom: true }));
      wires.push(['BUS', r + '.D0', [x - 25, BUSY].concat(k < 2 ? ['dot'] : [])], [r + '.Q0', 't' + r + '.a'], ['t' + r + '.y', 'BUS', [x + 25, BUSY]],
        ['Clock', r + '.C', [60, 820], [x - 57, 820].concat(k < 2 ? ['dot'] : []), [x - 57, 650]]);
    });
    // 제어 신호: gD = R1in·R3out·Done, gC = R1out·R2in, gB = R2out·R3in (6.15와 같음)
    wires.push(
      ['gD.y', 'R1.L', [960, 115], [960, 760], [235, 760], [235, 632]], ['gD.y', 'tR3.e', [960, 115], [960, 560, 'dot']],
      ['gC.y', 'tR1.e', [980, 230], [980, 780], [360, 780], [360, 560]], ['gC.y', 'R2.L', [980, 230], [980, 780], [455, 780, 'dot'], [455, 632]],
      ['gB.y', 'tR2.e', [1000, 330], [1000, 800], [580, 800], [580, 560]], ['gB.y', 'R3.L', [1000, 330], [1000, 800], [675, 800, 'dot'], [675, 632]]
    );
    parts.push(T('R1_{in}', 238, 750, 'hand'), T('R1_{out}', 364, 770, 'hand'), T('R2_{in}', 458, 770, 'hand'), T('R2_{out}', 584, 790, 'hand'), T('R3_{in}', 678, 790, 'hand'), T('R3_{out}', 900, 552, 'hand'));
    G.addCircuit({
      id: 'c07-p7', ch: '07', fig: 'p7', title: 'swap 시스템을 버스 위에서 (6.10 + 7.2)', page: '필기본 07 p7',
      parts, wires,
      probes: ['Clock', 'w', { ref: 'BUS', label: 'Bus' }, { ref: 'R1.Q0', label: 'R1' }, { ref: 'R2.Q0', label: 'R2' }, { ref: 'R3.Q0', label: 'R3' }, { ref: 'gD.y', label: 'Done' },
        { bits: ['f1.Q', 'f2.Q'], label: '상태', names: { 0: 'A', 1: 'B', 2: 'C', 3: 'D' } }],
      half: 6, autoClock: { on: true, half: 6 }, seq: sw.seq, seqOn: true, seqLabel: 'w를 한 클럭 동안만 1로 두 번 넣기(swap 두 번)',
      table: {
        title: '상태마다 버스에서 일어나는 일 (현재 행 강조)', head: ['상태', '켜지는 신호', '버스 위 이동'],
        rows: [['A', '없음', '-'], ['B', 'R2out, R3in', 'R2 → R3'], ['C', 'R1out, R2in', 'R1 → R2'], ['D', 'R3out, R1in, Done', 'R3 → R1']]
          .map((r, i) => ({ c: r, when: { 'f2.Q': i >> 1 & 1, 'f1.Q': i & 1 } }))
      },
      desc: '<p>06-1에서 만든 swap 제어회로(6.15)를 실제 레지스터와 버스에 연결한 것. 그림 6.10의 "Interconnection network"가 버스 + tri-state다.</p>' +
        '<p>한 상태에서 버스에 값을 싣는 레지스터는 언제나 하나뿐이다(R<sub>out</sub> 하나만 1). 처음 값 R1 = 1, R2 = 0 → swap 뒤 R1 = 0, R2 = 1. (1비트 레지스터로 줄여서 그림)</p>',
      tries: ['자동 입력이 켜진 채 1주기씩: B에서 R2→R3, C에서 R1→R2, D에서 R3→R1', '버스 선 색을 보며 매 상태 누가 버스에 값을 싣는지 확인', 'w가 두 번째로 들어오면 다시 맞바뀌어 처음 값으로'],
      lecture: '[전사 41] 예를 들어 R1 값이 오퍼런드 하나로 전달이 되고 … 그 결과 값이 버스를 타고 R2로 들어간다. 이렇게 시나리오를 전개할 때 공통적으로 사용되는 게 버스. 트라이 스테이트 버퍼를 제어하는 컨트롤 로직 안에는 알비터, 디코더, 카운터 같은 로직들이 들어간다.'
    });
  })();

  /* ---------------- 6.30, 6.31 CPLD로 구현한 FSM(그림 6.3) ---------------- */
  (function () {
    const vf = G.CH06A.vehicleFsm(1010, 150, ['f2.Q', 'f1.Q']);
    G.addCircuit({
      id: 'c07-6.30', ch: '07', fig: '6.30', plan: '6.30, 6.31', title: 'CPLD로 구현한 FSM (그림 6.3 차량 속도 제어)', page: '필기본 07 p9~10',
      parts: [
        I('w', 40, 40), CK('Clock', 40, 470),
        g('NOT', 'ny1', 200, 85, { rot: 90 }), g('NOT', 'ny2', 240, 85, { rot: 90 }),
        g('AND', 'P1', 330, 170, { n: 3 }), g('AND', 'P2', 330, 330), g('AND', 'P3', 330, 390),
        g('OR', 'OR1', 420, 180), C0('c01', 375, 190, 0), g('OR', 'OR2', 420, 360),
        g('XOR', 'X1', 500, 190), C0('c02', 455, 200, 0), g('XOR', 'X2', 500, 370), C0('c05', 455, 380, 0),
        g('DFF', 'f1', 590, 205, { init: V0, noQn: true }), g('DFF', 'f2', 590, 385, { init: V0, noQn: true }),
        g('MUX2', 'm1', 690, 200), C0('c03', 675, 250, 1), g('MUX2', 'm2', 690, 380), C0('c06', 675, 430, 1),
        g('TRI', 't1', 770, 200), C0('c04', 755, 160, 1), g('TRI', 't2', 770, 380), C0('c07', 755, 340, 1),
        O('py1', 850, 200, 'y_1 (핀)'), O('z', 850, 380, 'z (핀)'),
        XM(140, 150), XM(200, 170), XM(240, 190), XM(140, 320), XM(180, 340), XM(140, 380), XM(220, 400),
        T('Interconnection wires: w, y_1, y_1′, y_2, y_2′', 120, -14), T('w', 136, 30, 'hand'), T('y_1', 174, 14, 'hand'), T('y_2', 214, -4, 'hand'),
        FR('pal', 280, 120, 185, 310, 'PAL-like block'), FR('mc1', 462, 130, 345, 135, 'macrocell (y_1)'), FR('mc2', 462, 310, 345, 135, 'macrocell (y_2)'),
        T('0 = 극성 그대로', 470, 230, 'hand'), T('1 = FF 출력 선택', 630, 272, 'hand'), T('1 = 핀으로 내보냄', 700, 150, 'hand'),
        T('× = 프로그램으로 연결한 곳', 290, 455, 'hand'),
        vf
      ],
      wires: [
        ['w', 'P1.i0', [140, 40], [140, 150, 'dot']], ['w', 'P2.i0', [140, 40], [140, 320, 'dot']], ['w', 'P3.i0', [140, 40], [140, 380]],
        ['m1.y', 'ny1.a', [730, 200, 'dot'], [730, 20], [200, 20]], ['m1.y', 'P2.i1', [730, 200], [730, 20], [200, 20, 'dot'], [180, 20], [180, 340]],
        ['m2.y', 'ny2.a', [735, 380, 'dot'], [735, 0], [240, 0]], ['m2.y', 'P3.i1', [735, 380], [735, 0], [240, 0, 'dot'], [220, 0], [220, 400]],
        ['ny1.y', 'P1.i1', [200, 170]], ['ny2.y', 'P1.i2', [240, 190]],
        ['P1.y', 'OR1.i0'], ['c01', 'OR1.i1'], ['OR1.y', 'X1.i0'], ['c02', 'X1.i1'], ['X1.y', 'f1.D'],
        ['X1.y', 'm1.i0', [540, 190, 'dot'], [540, 150], [655, 150], [655, 190]], ['f1.Q', 'm1.i1', [645, 190], [645, 210]], ['c03', 'm1.s', [690, 250]],
        ['m1.y', 't1.a'], ['c04', 't1.e', [770, 160]], ['t1.y', 'py1'],
        ['P2.y', 'OR2.i0', [375, 330], [375, 350]], ['P3.y', 'OR2.i1', [375, 390], [375, 370]], ['OR2.y', 'X2.i0'], ['c05', 'X2.i1'], ['X2.y', 'f2.D'],
        ['X2.y', 'm2.i0', [540, 370, 'dot'], [540, 330], [655, 330], [655, 370]], ['f2.Q', 'm2.i1', [645, 370], [645, 390]], ['c06', 'm2.s', [690, 430]],
        ['m2.y', 't2.a'], ['c07', 't2.e', [770, 340]], ['t2.y', 'z'],
        ['Clock', 'f2.C', [545, 470, 'dot'], [545, 400]], ['Clock', 'f1.C', [545, 470], [545, 220]]
      ],
      probes: ['Clock', 'w', { ref: 'f1.Q', label: 'y_1' }, { ref: 'f2.Q', label: 'y_2' }, { ref: 't2.y', label: 'z (핀)' }, { bits: ['f1.Q', 'f2.Q'], label: '상태', names: { 0: 'A', 1: 'B', 2: 'C', 3: '?' } }],
      half: 6, autoClock: { on: true, half: 6 }, seq: { w: G.CH06A.W02 }, seqOn: true, seqLabel: '그림 6.2의 w 순서로 자동 입력',
      table: G.CH06A.vehicleTable('f2.Q', 'f1.Q'),
      desc: '<p>06-1의 차량 속도 제어 FSM(그림 6.3)을 CPLD 안에 넣은 모습. Y₁ = w·y₁′·y₂′, Y₂ = w·y₁ + w·y₂, z = y₂.</p>' +
        '<p><b>PAL-like block</b>: AND-OR 2단. 입력선(w, 피드백 y)마다 true/complement 두 줄이 있고, ×로 표시한 곳만 AND 입력에 연결(프로그램). OR 쪽 연결은 고정.</p>' +
        '<p><b>macrocell</b>: XOR(한쪽 입력 0이면 그대로, 1이면 반전 → 출력 극성 선택), D FF, FF를 쓸지 건너뛸지 고르는 MUX(여기선 1 = FF 사용 → 순차회로), 핀으로 내보낼지 정하는 tri-state. MUX 출력은 다시 interconnection으로 피드백.</p>' +
        '<p>6.31: 이 회로를 44핀 CPLD 칩(EPM7032 계열)에 넣으면 Resetn·w·Clock·z가 칩 핀에 배치된다(그림만, 동작은 같음). 교과서 그림에는 Resetn도 있지만 여기서는 처음 상태 A에서 시작하는 것으로 줄였다.</p>',
      tries: ['자동 입력 켠 채 1주기씩: z(핀)가 06-1의 6.8과 같이 t5, t8, t9에서 1', '× 표시를 따라가며 각 AND가 어떤 리터럴을 받는지 식과 맞춰 보기', 'macrocell의 상수(0, 1)가 어떤 선택을 하는지 확인'],
      lecture: '[전사 41] 6.30은 베리로그로 설계한 다음 칩으로 만들기 전에 프로토타입으로 만들어 볼 수 있는 칩, CPLD. 엔드 게이트의 여섯 개 입력이 트루폼과 컴플리먼트 폼. 컴플렉스하다는 건 플립플롭을 쓸 건지, 트라이스테이트 버퍼를 연결할 건지, 익스클루시브 오아로 극성을 정할 건지를 추가로 설정할 수 있다는 것.',
      check: '교과서 6.4(Fig 6.30): Y1 = w y1′ y2′, Y2 = w y1 + w y2(6.7 식). z는 y2를 tri-state로 핀에 내보냄.'
    });
  })();

  /* ---------------- p11 ROM / PAL / PLA ---------------- */
  (function () {
    // f1 = x1x2 + x1x3′ + x1′x2′x3, f2 = x1x2 + x1′x2′x3 + x1x3 (부록 B.6 PLA 예)
    const f1 = (a, b, c) => (a & b) | (a & (1 - c)) | ((1 - a) & (1 - b) & c);
    const f2 = (a, b, c) => (a & b) | ((1 - a) & (1 - b) & c) | (a & c);
    const mt = [0, 1, 2, 3, 4, 5, 6, 7];
    const bits = m => [m >> 2 & 1, m >> 1 & 1, m & 1];
    const ROM = { n: 3, names: ['x_1', 'x_2', 'x_3'], andFixed: true, terms: mt.map(m => bits(m).map((v, i) => 2 * i + (v ? 0 : 1))),
      outs: [mt.filter(m => f1(...bits(m))), mt.filter(m => f2(...bits(m)))] };
    const PAL = { n: 3, names: ROM.names, orFixed: true, terms: [[0, 2], [0, 5], [1, 3, 4], [0, 2], [1, 3, 4], [0, 4]], outs: [[0, 1, 2], [3, 4, 5]] };
    const PLA = { n: 3, names: ROM.names, terms: [[0, 2], [0, 5], [1, 3, 4], [0, 4]], outs: [[0, 1, 2], [0, 2, 3]] };
    const blocks = [['rom', 'ROM: AND 고정 + OR 프로그램', ROM, 150], ['pal', 'PAL: AND 프로그램 + OR 고정', PAL, 520], ['pla', 'PLA: AND·OR 둘 다 프로그램', PLA, 890]];
    const Y = 200, lines = [60, 90, 120];
    const parts = [I('x1', 40, lines[0], 'x_1'), I('x2', 40, lines[1], 'x_2'), I('x3', 40, lines[2], 'x_3')], wires = [];
    blocks.forEach(([id, name, def, x], k) => {
      parts.push(Object.assign({ id, type: 'PLD', x, y: Y, name, noVal: true }, def));
      const orX = m => 20 + 24 * 6 + 14 + 54 + 34 * m, orY = 40 + 22 * def.terms.length + 26;
      parts.push(O(id + 'f1', x + orX(0) + 18, Y + orY + 70, 'f_1'), O(id + 'f2', x + orX(1) + 18, Y + orY + 100, 'f_2'));
      wires.push([id + '.f0', id + 'f1'], [id + '.f1', id + 'f2']);
      for (let i = 0; i < 3; i++) wires.push(['x' + (i + 1), id + '.x' + i, [x + 20 + 48 * i, lines[i]].concat(k < 2 ? ['dot'] : [])]);
    });
    G.addCircuit({
      id: 'c07-p11', ch: '07', fig: 'p11', title: 'ROM / PAL / PLA (같은 함수 f1, f2를 세 방식으로)', page: '필기본 07 p11',
      parts, wires,
      probes: ['x1', 'x2', 'x3', { ref: 'rom.f0', label: 'f1 ROM' }, { ref: 'pal.f0', label: 'f1 PAL' }, { ref: 'pla.f0', label: 'f1 PLA' }, { ref: 'rom.f1', label: 'f2 ROM' }, { ref: 'pla.f1', label: 'f2 PLA' }],
      table: {
        title: '진리표 (현재 행 강조)', head: ['x1 x2 x3', 'f1', 'f2'],
        rows: mt.map(m => { const [a, b, c] = bits(m); return { c: [`${a} ${b} ${c}`, f1(a, b, c), f2(a, b, c)], when: { x1: a, x2: b, x3: c } }; }),
        note: 'f1 = x1x2 + x1x3′ + x1′x2′x3, f2 = x1x2 + x1′x2′x3 + x1x3'
      },
      desc: '<p><b>PLD</b>: AND 배열과 OR 배열로 나뉜 칩. 2단 SOP를 프로그램으로 만든다. 연결은 퓨즈처럼 필요 없는 곳을 끊어서(과전류로 녹여서) 만든다.</p>' +
        '<p><b>ROM</b>: AND 고정(●) = 진리표의 모든 행(minterm 8개)이 이미 있고, OR만 프로그램(×). <b>PAL</b>: AND 프로그램, OR 고정 → 출력마다 쓸 수 있는 곱항이 정해져 있어서, 두 출력이 같이 쓰는 x1x2, x1′x2′x3도 따로 두 번 만들어야 한다. <b>PLA</b>: 둘 다 프로그램 → 곱항을 출력끼리 나눠 쓸 수 있어 곱항 4개면 된다.</p>' +
        '<p>세 블록 모두 같은 f1, f2를 내므로 출력이 항상 같다. 굵은 빨간 가로선 = 지금 1인 곱항.</p>',
      tries: ['x를 바꾸며 어느 곱항(P1, P2 …)이 1이 되는지 세 배열에서 비교', 'ROM은 언제나 곱항이 정확히 하나만 1(minterm)', 'PAL에서 같은 곱항이 두 번 나오는 것, PLA에서는 P1과 P3을 두 출력이 함께 쓰는 것 확인'],
      lecture: '[전사 41] 롬 개념은 오아 어레이를 프로그래머블하게 만든 것. 끊어 놓는다는 얘기가 과전류를 흘려서 열이 발생하면 녹아 버리는 것. 진리표의 모든 행이 들어가 있는 ROM 컨셉에 비해서 진리표의 일부만 집어넣었다.',
      check: '⚠ 전사에서는 "ROM이 제일 유연하고 PLA가 제일 유연성이 떨어진다"고 들림. 교과서 B.6은 PLA가 AND·OR 둘 다 프로그램이라 PAL보다 유연하다고 함(PAL은 OR이 고정이라 덜 유연하지만 더 빠르고 싸다). ROM은 진리표 전체를 담아 어떤 함수든 되지만 입력이 늘면 크기가 2ⁿ으로 커진다. 시험에서는 교과서 기준으로 쓸 것.'
    });
  })();
})(window);
