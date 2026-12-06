/* Logic05 플립플롭·레지스터·카운터 */
(function (G) {
  'use strict';
  const { V0, V1, VX } = G.L;
  const I = (id, x, y, label, init) => ({ id, type: 'IN', x, y, label: label || id, init: init === undefined ? 0 : init });
  const CK = (id, x, y, label) => ({ id, type: 'CLK', x, y, label: label || id, init: 0 });
  const K = (id, x, y, v) => ({ id, type: 'CONST', x, y, v });
  const O = (id, x, y, label) => ({ id, type: 'OUT', x, y, label: label || id });
  const g = (type, id, x, y, o) => Object.assign({ id, type, x, y }, o || {});
  const T = (text, x, y, cls, anchor) => ({ id: 't' + Math.random().toString(36).slice(2, 8), type: 'TEXT', text, x, y, cls, anchor });

  /* gated D latch(NAND 4개 + NOT) 부품을 만든다. (ox, oy) 기준. d, c = 외부 신호 */
  function dLatch(pre, ox, oy, d, c, dEntryVia, cEntryVia) {
    const parts = [
      g('NAND', pre + 'a1', ox + 120, oy), g('NAND', pre + 'a2', ox + 120, oy + 120),
      g('NOT', pre + 'n', ox + 40, oy + 130),
      g('NAND', pre + 'q', ox + 220, oy + 10, { label: '' }), g('NAND', pre + 'qn', ox + 220, oy + 110)
    ];
    const wires = [
      [d, pre + 'a1.i0', ...(dEntryVia || []), [ox, oy - 10, 'dot']],
      [d, pre + 'n.a', ...(dEntryVia || []), [ox, oy - 10], [ox, oy + 130]],
      [c, pre + 'a1.i1', ...(cEntryVia || []), [ox + 70, oy + 60, 'dot'], [ox + 70, oy + 10]],
      [c, pre + 'a2.i0', ...(cEntryVia || []), [ox + 70, oy + 60], [ox + 70, oy + 110]],
      [pre + 'n.y', pre + 'a2.i1'],
      [pre + 'a1.y', pre + 'q.i0'],
      [pre + 'a2.y', pre + 'qn.i1'],
      [pre + 'q.y', pre + 'qn.i0', [ox + 270, oy + 10, 'dot'], [ox + 270, oy + 50], [ox + 175, oy + 50], [ox + 175, oy + 100]],
      [pre + 'qn.y', pre + 'q.i1', [ox + 280, oy + 110, 'dot'], [ox + 280, oy + 70], [ox + 182, oy + 70], [ox + 182, oy + 20]]
    ];
    return { parts, wires, Q: pre + 'q.y', Qn: pre + 'qn.y' };
  }

  /* ---------------- p4 inverter 되먹임 ---------------- */
  G.addCircuit({
    id: 'c05-p4', settle: false, ch: '05', fig: 'p4', title: 'inverter 되먹임 (발진 / 저장)', page: '필기본 05 p4',
    parts: [
      g('NOT', 'n1', 200, 100, { initOut: { y: V0 } }),
      T('(a) NOT 1개: 값이 계속 바뀜(발진)', 120, 40, 'title'),
      g('NOT', 'n2', 200, 240, { initOut: { y: V0 } }),
      g('NOT', 'n3', 200, 300, { rot: 180, initOut: { y: V1 } }),
      T('(b) NOT 2개: 값은 유지되지만 바꿀 방법이 없음', 120, 200, 'title'),
      T('X', 250, 232), T('Y', 140, 292)
    ],
    wires: [
      ['n1.y', 'n1.a', [245, 100], [245, 60], [155, 60], [155, 100]],
      ['n2.y', 'n3.a', [245, 240], [245, 300]],
      ['n3.y', 'n2.a', [155, 300], [155, 240]]
    ],
    probes: [{ ref: 'n1.y', label: '(a)' }, { ref: 'n2.y', label: 'X' }, { ref: 'n3.y', label: 'Y' }],
    desc: '<p>되먹임 길이 있으면 "값이 머무는 곳"이 생긴다. 하지만 저장소자가 되려면 <b>저장</b>과 <b>원하는 값 설정</b> 두 가지가 다 돼야 한다.</p>',
    tries: ['Enter(안정될 때까지)를 눌러 보세요. (a)는 진동한다고 나옵니다: 게이트 지연마다 0과 1이 바뀝니다.', '(b)는 X=0, Y=1로 변하지 않습니다. 입력 단자가 없어서 다른 값으로 바꿀 수 없습니다.'],
    lecture: '[전사 26] "낫게이트 하나를 되먹임하면 0, 1이 반복돼서 무엇이 저장됐는지 알 수 없다. 두 개를 연결하면 저장은 되는데 설정 기능이 없다."'
  });

  /* ---------------- SR latch (NOR) ---------------- */
  const srRows = (ref, qref) => [
    { c: [0, 0, 0, 0, '유지(hold)'], when: { S: 0, R: 0, [qref]: 0 } },
    { c: [0, 0, 1, 1, '유지(hold)'], when: { S: 0, R: 0, [qref]: 1 } },
    { c: [0, 1, 0, 0, 'reset'], when: { S: 0, R: 1, [qref]: 0 } },
    { c: [0, 1, 1, 0, 'reset'], when: { S: 0, R: 1, [qref]: 1 } },
    { c: [1, 0, 0, 1, 'set'], when: { S: 1, R: 0, [qref]: 0 } },
    { c: [1, 0, 1, 1, 'set'], when: { S: 1, R: 0, [qref]: 1 } },
    { c: [1, 1, 0, '0*', '금지'], when: { S: 1, R: 1, [qref]: 0 } },
    { c: [1, 1, 1, '0*', '금지'], when: { S: 1, R: 1, [qref]: 1 } }
  ];
  G.addCircuit({
    id: 'c05-5.4', settle: false, ch: '05', fig: '5.4', plan: 'p5·5.4', title: 'SR latch (cross-coupled NOR)', page: '필기본 05 p5~7',
    parts: [
      I('S', 100, 90), I('R', 100, 210),
      g('NOR', 'g1', 220, 100, { label: '①', labelAt: [-4, 5] }), g('NOR', 'g2', 220, 200, { label: '②', labelAt: [-4, 5] }),
      O('Po', 340, 100, 'P'), O('Qo', 340, 200, 'Q')
    ],
    wires: [
      ['S', 'g1.i0'], ['R', 'g2.i1'],
      ['g1.y', 'Po'], ['g2.y', 'Qo'],
      ['g1.y', 'g2.i0', [280, 100, 'dot'], [280, 140], [165, 140], [165, 190]],
      ['g2.y', 'g1.i1', [290, 200, 'dot'], [290, 160], [175, 160], [175, 110]]
    ],
    probes: ['S', 'R', { ref: 'g1.y', label: 'P' }, { ref: 'g2.y', label: 'Q' }],
    table: { title: '특성표 (현재 행 강조)', head: ['S', 'R', 'Q(t)', 'Q(t+Δ)', ''], rows: srRows('S', 'g2.y'), note: 'Q⁺ = S + R′Q (단, SR = 0). *S=R=1이면 P=Q=0이 되어 P=Q′ 관계가 깨짐.' },
    desc: '<p>처음에는 P, Q가 무엇인지 모릅니다(X). 강의처럼 게이트 지연 단위로 하나씩 따라가 보세요.</p>',
    tries: [
      'S를 1로 바꾸고 1단계: P가 먼저 0으로 정해짐(②의 다른 입력을 몰라도 NOR는 0). 1단계 더: Q가 1이 됨 → set',
      'S를 0으로 되돌리면 Q=1이 유지됨 (hold)',
      'R=1 → Q가 먼저 0, 그다음 P가 1 → reset',
      'S=R=1로 두고 안정시킨 뒤(P=Q=0), 둘을 <b>동시에</b> 0으로 바꾸고 Enter: 진동이 감지됨 → 그래서 S=R=1은 금지',
      'S=R=1에서 S만 먼저 0으로 내리면? 진동하지 않고 한쪽으로 정해짐 (동시에 바뀔 때만 문제)'
    ],
    lecture: '[전사 26] 노아 게이트 두 개를 크로스커플드로 연결. "S값이 P까지 전달되는 시간 동안 R값도 Q까지 전달된다" — 시간 지연을 따라가며 set/reset/hold를 확인했고, 둘 다 1이 된 다음 동시에 0이 되면 0과 1을 반복하는 진동이 생긴다고 설명.',
    check: '교과서 Fig 5.4는 R이 위 게이트, S가 아래 게이트(Qa, Qb)로 그려져 있음. 강의 슬라이드(p5)의 P·Q 이름을 따랐음.'
  });

  /* ---------------- S'R' latch (NAND) ---------------- */
  G.addCircuit({
    id: 'c05-p9', settle: false, ch: '05', fig: 'p9', title: "S'R' latch (cross-coupled NAND)", page: '필기본 05 p9',
    parts: [
      I('Sn', 100, 90, '~S', 1), I('Rn', 100, 210, '~R', 1),
      g('NAND', 'g1', 220, 100), g('NAND', 'g2', 220, 200),
      O('Qo', 340, 100, 'Q'), O('Qno', 340, 200, '~Q')
    ],
    wires: [
      ['Sn', 'g1.i0'], ['Rn', 'g2.i1'], ['g1.y', 'Qo'], ['g2.y', 'Qno'],
      ['g1.y', 'g2.i0', [280, 100, 'dot'], [280, 140], [165, 140], [165, 190]],
      ['g2.y', 'g1.i1', [290, 200, 'dot'], [290, 160], [175, 160], [175, 110]]
    ],
    probes: [{ ref: 'Sn', label: '~S' }, { ref: 'Rn', label: '~R' }, { ref: 'g1.y', label: 'Q' }, { ref: 'g2.y', label: '~Q' }],
    table: {
      title: '특성표', head: ['~S', '~R', 'Q(t+Δ)', ''], rows: [
        { c: [0, 0, '1*', '금지'], when: { Sn: 0, Rn: 0 } }, { c: [0, 1, 1, 'set'], when: { Sn: 0, Rn: 1 } },
        { c: [1, 0, 0, 'reset'], when: { Sn: 1, Rn: 0 } }, { c: [1, 1, 'Q(t)', '유지'], when: { Sn: 1, Rn: 1 } }]
    },
    tries: ['~S=0 → set (Q=1)', '~R=0 → reset', '둘 다 0으로 안정시킨 뒤 동시에 1로: 진동', 'NOR 버전과 비교: 금지 조합이 00으로 바뀜(active-low)'],
    lecture: '[전사 27] NOR 회로의 버블을 밀어 NAND 두 개로 바꿀 수 있다. S′R′ 래치는 둘 다 0일 때 불안정. 01 set, 10 reset, 11 hold.'
  });

  /* ---------------- gated SR latch ---------------- */
  G.addCircuit({
    id: 'c05-p10', settle: false, ch: '05', fig: 'p10', title: 'gated SR latch (제어 입력 G)', page: '필기본 05 p10 · 교과서 5.5',
    parts: [
      I('S', 60, 80), I('Gi', 60, 150, 'G'), I('R', 60, 220),
      g('AND', 'a1', 160, 90), g('AND', 'a2', 160, 210),
      g('NOR', 'g1', 280, 100), g('NOR', 'g2', 280, 200),
      O('Po', 410, 100, 'P (=~Q)'), O('Qo', 410, 200, 'Q')
    ],
    wires: [
      ['S', 'a1.i0'], ['Gi', 'a1.i1', [100, 150, 'dot'], [100, 100]], ['Gi', 'a2.i0', [100, 150], [100, 200]], ['R', 'a2.i1'],
      ['a1.y', 'g1.i0'], ['a2.y', 'g2.i1'], ['g1.y', 'Po'], ['g2.y', 'Qo'],
      ['g1.y', 'g2.i0', [340, 100, 'dot'], [340, 140], [225, 140], [225, 190]],
      ['g2.y', 'g1.i1', [350, 200, 'dot'], [350, 160], [235, 160], [235, 110]]
    ],
    probes: ['Gi', 'S', 'R', { ref: 'g2.y', label: 'Q' }],
    table: {
      title: '특성표', head: ['G', 'S', 'R', 'Q(t+Δ)'], rows: [
        { c: [0, 'x', 'x', 'Q(t) 유지'], when: { Gi: 0 } },
        { c: [1, 0, 0, 'Q(t) 유지'], when: { Gi: 1, S: 0, R: 0 } }, { c: [1, 0, 1, '0 reset'], when: { Gi: 1, S: 0, R: 1 } },
        { c: [1, 1, 0, '1 set'], when: { Gi: 1, S: 1, R: 0 } }, { c: [1, 1, 1, '금지'], when: { Gi: 1, S: 1, R: 1 } }]
    },
    tries: ['G=0이면 S, R을 아무리 바꿔도 Q가 그대로(문이 닫힘)', 'G=1로 열고 S=1 → set', 'G=1, S=R=1에서 G를 0으로 내리면? (교과서: 이때 불확정)'],
    lecture: '[전사 27] 게이트를 통과시킨다 = 설정하려고 흘려보내는 전하를 G 신호가 막을 수 있다. "문을 열어 준다."',
    check: '교과서 Fig 5.5(a): AND 두 개 + NOR latch. 슬라이드 p10의 표는 G, S, R 순서.'
  });

  /* ---------------- gated D latch ---------------- */
  (function () {
    const L = dLatch('L', 100, 100, 'D', 'Clk');
    G.addCircuit({
      id: 'c05-p11', settle: false, ch: '05', fig: 'p11', title: 'gated D latch (transparent latch)', page: '필기본 05 p11 · 교과서 5.7',
      parts: [I('D', 60, 90), CK('Clk', 60, 160, 'Clk')].concat(L.parts, [O('Qo', 450, 110, 'Q'), O('Qno', 450, 210, '~Q'),
        T('~S', 255, 92), T('~R', 255, 212)]),
      wires: L.wires.concat([[L.Q, 'Qo'], [L.Qn, 'Qno']]),
      probes: ['Clk', 'D', { ref: L.Q, label: 'Q' }],
      half: 8,
      table: {
        title: '특성표', head: ['Clk', 'D', 'Q(t+Δ)'], rows: [
          { c: [0, 'x', 'Q(t) 유지'], when: { Clk: 0 } }, { c: [1, 0, '0'], when: { Clk: 1, D: 0 } }, { c: [1, 1, '1'], when: { Clk: 1, D: 1 } }],
        note: 'Q⁺ = Clk′·Q + Clk·D'
      },
      tries: ['Clk=1로 두고 D를 여러 번 바꿔 보기: Q가 D를 그대로 따라감(유리문)', 'Clk=0으로 닫은 뒤 D를 바꾸면 Q는 유지', '자동 클럭을 켜고 D를 바꾸며 파형 보기: Clk=1인 동안 계속 따라감 → level-sensitive'],
      lecture: '[전사 27] S와 R을 묶어 서로 다른 값만 갖게 → 금지 상태가 없어짐. 트랜스페어런트 = 유리문. G에 클럭을 넣는다.'
    });
  })();

  /* ---------------- master-slave D FF ---------------- */
  (function () {
    const M = dLatch('M', 100, 100, 'D', 'Clock');
    const S = dLatch('S', 420, 120, M.Q, 'nc', [], [[490, 300]]);
    G.addCircuit({
      id: 'c05-5.9', settle: false, ch: '05', fig: '5.9', title: 'master-slave D flip-flop (게이트 수준)', page: '필기본 05 p14~17 · 교과서 5.9',
      parts: [I('D', 60, 90), CK('Clock', 60, 160)].concat(M.parts, S.parts, [
        g('NOT', 'nc', 380, 300),
        O('Qo', 760, 130, 'Q'), O('Qno', 760, 230, '~Q'),
        T('Master', 200, 70, 'title'), T('Slave', 520, 90, 'title'), T('Q_m', 375, 102)
      ]),
      wires: M.wires.concat(S.wires, [
        ['Clock', 'nc.a', [150, 160, 'dot'], [150, 300]],
        [S.Q, 'Qo'], [S.Qn, 'Qno']
      ]),
      probes: ['Clock', 'D', { ref: M.Q, label: 'Q_m' }, { ref: S.Q, label: 'Q = Q_s' }],
      half: 10,
      desc: '<p>gated D latch 두 개. Master는 Clock=1일 때, Slave는 Clock=0일 때(NOT을 거쳐) 문이 열립니다. 문 두 개가 엇갈려 열려서, 밖에서 보면 Q는 <b>하강 에지</b>에서만 바뀝니다.</p>',
      tries: ['자동 클럭(반주기 10)을 켜고, Clock=1인 동안 D를 여러 번 바꿔 보기: Q_m은 따라가지만 Q_s는 그대로', 'Clock이 1→0으로 떨어질 때 Q_m 값이 Q_s로 넘어가는 것을 1단계씩 확인', '처음 Q_m, Q_s는 X: "이전에 무슨 값이 있었는지 모른다"'],
      lecture: '[전사 28] 반도체 공장의 이중문(에어샤워). 앞 문이 열리면 뒤 문이 닫힘. 레치는 level-sensitive, 플립플롭은 edge-sensitive. NOT을 slave 쪽에 넣으면 falling edge, master 쪽에 넣으면 rising edge.'
    });
  })();

  /* ---------------- 5.10 latch vs 에지 FF ---------------- */
  G.addCircuit({
    id: 'c05-5.10', ch: '05', fig: '5.10', title: 'D latch vs 상승 에지 FF vs 하강 에지 FF', page: '필기본 05 p19~20 · 교과서 5.10',
    parts: [
      I('D', 60, 105), CK('Clock', 60, 410),
      g('DLATCH', 'la', 250, 120, { noQn: true }), g('DFF', 'fb', 250, 240, { noQn: true }), g('DFF', 'fc', 250, 360, { neg: true, noQn: true }),
      O('Qa', 340, 105, 'Q_a'), O('Qb', 340, 225, 'Q_b'), O('Qc', 340, 345, 'Q_c'),
      T('gated D latch', 225, 80), T('상승 에지 D FF', 225, 200), T('하강 에지 D FF', 225, 320)
    ],
    wires: [
      ['D', 'la.D'], ['D', 'fb.D', [150, 105, 'dot'], [150, 225]], ['D', 'fc.D', [150, 105], [150, 345, 'dot']],
      ['Clock', 'la.C', [120, 410, 'dot'], [120, 135]], ['Clock', 'fb.C', [120, 410], [120, 255, 'dot']], ['Clock', 'fc.C', [120, 410], [120, 375, 'dot']],
      ['la.Q', 'Qa'], ['fb.Q', 'Qb'], ['fc.Q', 'Qc']
    ],
    probes: ['Clock', 'D', { ref: 'la.Q', label: 'Q_a' }, { ref: 'fb.Q', label: 'Q_b' }, { ref: 'fc.Q', label: 'Q_c' }],
    half: 8, autoClock: { on: true, half: 8 },
    desc: '<p>세 소자는 동작 수준 블록(지연 1)입니다. 같은 D와 Clock을 받습니다.</p>',
    tries: ['자동 클럭이 켜진 상태에서 1단계씩 진행하며, 클럭 반주기 안에서 D를 여러 번 바꿔 보기', 'Q_a: Clock=1인 동안 D를 따라감 / Q_b: 상승 에지 순간의 D만 / Q_c: 하강 에지 순간의 D만', '처음 구간은 셋 다 X(모름)'],
    lecture: '[전사 29] "세 개의 메모리 엘레먼트가 어떻게 다르게 동작하는지를 보여주는 좋은 그림." 앞부분은 무슨 값인지 알 수 없다.'
  });

  /* ---------------- 5.11 NAND 6개 positive-edge DFF ---------------- */
  G.addCircuit({
    id: 'c05-5.11', settle: false, ch: '05', fig: '5.11', title: 'positive-edge D FF (NAND 6개)', page: '필기본 05 p21 · 교과서 5.11',
    parts: [
      I('D', 60, 370), CK('Clock', 60, 230),
      g('NAND', 'g1', 200, 90), g('NAND', 'g2', 200, 180), g('NAND', 'g3', 200, 270, { n: 3 }), g('NAND', 'g4', 200, 360),
      g('NAND', 'g5', 330, 190), g('NAND', 'g6', 330, 260),
      O('Qo', 450, 190, 'Q'), O('Qno', 450, 260, '~Q'),
      T('1', 190, 95), T('2', 190, 185), T('3', 190, 275), T('4', 190, 365), T('5', 320, 195), T('6', 320, 265),
      T('P_3', 232, 82), T('P_1', 262, 172), T('P_2', 262, 262), T('P_4', 232, 352)
    ],
    wires: [
      ['D', 'g4.i1'],
      ['Clock', 'g2.i1', [130, 230, 'dot'], [130, 190]], ['Clock', 'g3.i1', [130, 230], [130, 270]],
      ['g4.y', 'g1.i0', [250, 360], [250, 410], [140, 410, 'dot'], [140, 80]],
      ['g4.y', 'g3.i2', [250, 360], [250, 410], [150, 410, 'dot'], [150, 290]],
      ['g1.y', 'g2.i0', [245, 90], [245, 130], [155, 130], [155, 170]],
      ['g2.y', 'g1.i1', [265, 180, 'dot'], [265, 145], [162, 145], [162, 100]],
      ['g2.y', 'g3.i0', [255, 180, 'dot'], [255, 220], [160, 220], [160, 250]],
      ['g2.y', 'g5.i0'],
      ['g3.y', 'g4.i0', [258, 270, 'dot'], [258, 320], [165, 320], [165, 350]],
      ['g3.y', 'g6.i1'],
      ['g5.y', 'g6.i0', [375, 190, 'dot'], [375, 225], [285, 225], [285, 250]],
      ['g6.y', 'g5.i1', [385, 260, 'dot'], [385, 235], [292, 235], [292, 200]],
      ['g5.y', 'Qo'], ['g6.y', 'Qno']
    ],
    probes: ['Clock', 'D', { ref: 'g2.y', label: 'P_1' }, { ref: 'g3.y', label: 'P_2' }, { ref: 'g5.y', label: 'Q' }],
    half: 8,
    desc: '<p>Clock=0이면 게이트 2, 3의 출력이 1 → 출력 래치(5, 6)는 유지. P3=D, P4=D′가 미리 준비됩니다. Clock이 0→1이 되면 P1=D′, P2=D가 되어 Q=D.</p>',
    tries: ['Clock=0에서 D를 바꾸면 P3, P4만 따라 바뀌고 Q는 그대로', 'Clock 0→1(C키) 후 1단계씩: P1 또는 P2가 바뀌고 Q가 D로 정해짐', 'Clock=1인 동안 D를 바꿔도 Q는 안 바뀜 → 에지에서만 동작'],
    lecture: '[전사 29] 레치 두 개를 붙이면 NAND 8개가 필요한데 이 그림은 6개라 더 경제적이다.',
    check: '교과서 5.4.2: setup time은 D에서 게이트 4, 1을 거쳐 P3까지의 지연, hold time은 게이트 3의 지연.'
  });

  /* ---------------- 5.15 T FF ---------------- */
  G.addCircuit({
    id: 'c05-5.15', ch: '05', fig: '5.15', title: 'T flip-flop', page: '필기본 05 p30~31 · 교과서 5.15',
    parts: [
      I('T', 60, 200), CK('Clock', 60, 300),
      g('NOT', 'nt', 150, 130), g('AND', 'at', 230, 120), g('AND', 'ab', 230, 230), g('OR', 'o', 310, 175),
      g('DFF', 'ff', 400, 190, { init: V0 }),
      O('Qo', 540, 175, 'Q'), O('Qno', 540, 205, '~Q')
    ],
    wires: [
      ['T', 'nt.a', [100, 200, 'dot'], [100, 130]], ['T', 'ab.i0', [100, 200], [100, 220]],
      ['nt.y', 'at.i1'],
      ['ff.Q', 'at.i0', [460, 175, 'dot'], [460, 80], [185, 80], [185, 110]],
      ['ff.Qn', 'ab.i1', [470, 205, 'dot'], [470, 280], [185, 280], [185, 240]],
      ['at.y', 'o.i0'], ['ab.y', 'o.i1'], ['o.y', 'ff.D'],
      ['Clock', 'ff.C', [340, 300], [340, 205]],
      ['ff.Q', 'Qo'], ['ff.Qn', 'Qno']
    ],
    probes: ['Clock', 'T', { ref: 'ff.Q', label: 'Q' }],
    half: 6, autoClock: { on: true, half: 6 },
    table: { title: '특성표', head: ['T', 'Q(t+1)', ''], rows: [{ c: [0, 'Q(t)', '유지'], when: { T: 0 } }, { c: [1, '~Q(t)', 'toggle'], when: { T: 1 } }], note: 'D = T⊕Q (그림은 AND-OR로 같은 식을 구현)' },
    tries: ['T=1로 두고 클럭을 돌리면 상승 에지마다 Q가 뒤집힘', 'T=0이면 유지'],
    lecture: '[전사 29] D 플립플롭에 저장된 값을 XOR을 통해 넣으면, T가 1일 때 컴플리먼트, 0일 때 유지 → T 플립플롭.'
  });

  /* ---------------- 5.16 JK FF ---------------- */
  G.addCircuit({
    id: 'c05-5.16', ch: '05', fig: '5.16', title: 'JK flip-flop', page: '필기본 05 p33~35 · 교과서 5.16',
    parts: [
      I('J', 60, 110), I('K', 60, 240), CK('Clock', 60, 340),
      g('NOT', 'nk', 140, 240), g('AND', 'at', 230, 120), g('AND', 'ab', 230, 250), g('OR', 'o', 310, 175),
      g('DFF', 'ff', 400, 190, { init: V0 }),
      O('Qo', 540, 175, 'Q'), O('Qno', 540, 205, '~Q')
    ],
    wires: [
      ['J', 'at.i0'], ['K', 'nk.a'], ['nk.y', 'ab.i0'],
      ['ff.Qn', 'at.i1', [470, 205, 'dot'], [470, 70], [185, 70], [185, 130]],
      ['ff.Q', 'ab.i1', [460, 175, 'dot'], [460, 300], [185, 300], [185, 260]],
      ['at.y', 'o.i0'], ['ab.y', 'o.i1'], ['o.y', 'ff.D'],
      ['Clock', 'ff.C', [340, 340], [340, 205]],
      ['ff.Q', 'Qo'], ['ff.Qn', 'Qno']
    ],
    probes: ['Clock', 'J', 'K', { ref: 'ff.Q', label: 'Q' }],
    half: 6, autoClock: { on: true, half: 6 },
    table: {
      title: '특성표', head: ['J', 'K', 'Q(t+1)', ''], rows: [
        { c: [0, 0, 'Q(t)', 'hold'], when: { J: 0, K: 0 } }, { c: [0, 1, 0, 'reset'], when: { J: 0, K: 1 } },
        { c: [1, 0, 1, 'set'], when: { J: 1, K: 0 } }, { c: [1, 1, '~Q(t)', 'toggle'], when: { J: 1, K: 1 } }],
      note: 'Q⁺ = JQ′ + K′Q'
    },
    tries: ['J=K=1: 에지마다 toggle (SR에서 금지였던 조합)', 'J=1, K=0 → set / J=0, K=1 → reset'],
    lecture: '[전사 29] JK 레치의 플립플롭 버전. SR에서 허용하지 않던 J=K=1일 때 토글.'
  });

  /* ---------------- 5.17 shift register ---------------- */
  G.addCircuit({
    id: 'c05-5.17', ch: '05', fig: '5.17', title: 'shift register (SISO, 4비트)', page: '필기본 05 p37~38 · 교과서 5.17',
    parts: [
      I('In', 60, 135), CK('Clock', 60, 230),
      g('DFF', 'f1', 200, 150, { init: V0, noQn: true }), g('DFF', 'f2', 330, 150, { init: V0, noQn: true }),
      g('DFF', 'f3', 460, 150, { init: V0, noQn: true }), g('DFF', 'f4', 590, 150, { init: V0, noQn: true }),
      O('Out', 690, 135, 'Out'),
      T('Q_1', 240, 127), T('Q_2', 370, 127), T('Q_3', 500, 127), T('Q_4', 630, 127)
    ],
    wires: [
      ['In', 'f1.D'], ['f1.Q', 'f2.D'], ['f2.Q', 'f3.D'], ['f3.Q', 'f4.D'], ['f4.Q', 'Out'],
      ['Clock', 'f1.C', [140, 230, 'dot'], [140, 165]], ['Clock', 'f2.C', [270, 230, 'dot'], [270, 165]],
      ['Clock', 'f3.C', [400, 230, 'dot'], [400, 165]], ['Clock', 'f4.C', [530, 230], [530, 165]]
    ],
    probes: ['Clock', 'In', { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { ref: 'f3.Q', label: 'Q_3' }, { ref: 'f4.Q', label: 'Q_4 = Out' }],
    half: 6, autoClock: { on: true, half: 6 },
    tries: ['교과서 5.17(b)처럼 In에 1,0,1,1,1,0,0,0을 한 주기씩 넣기 (E키로 한 주기 진행 → 1키로 In 바꾸기)', '네 번 클럭이 지나야 처음 넣은 값이 Out에 나옴'],
    lecture: '[전사 30] 문을 네 번 열어 줘야 4비트가 자리 이동하며 들어감 → serial-in serial-out. 읽으면 사라지므로 출력을 입력으로 되돌리는 2:1 MUX를 달면 유지된다.'
  });

  /* ---------------- 5.19 / 5.20 비동기 카운터 ---------------- */
  function asyncCounter(id, fig, title, page, useQ) {
    const fx = [200, 340, 480];
    const parts = [K('one', 110, 90, 1), CK('Clock', 60, 165)];
    const wires = [];
    fx.forEach((x, i) => {
      parts.push(g('TFF', 'f' + i, x, 150, { init: V0 }));
      parts.push(O('Q' + i, x + 80, 240, 'Q_' + i));
      parts.push(T('2' + ['⁰', '¹', '²'][i], x - 10, 108));
      wires.push(['one', `f${i}.T`, [x - 60, 90, i < 2 ? 'dot' : ''], [x - 60, 135]]);
      wires.push([`f${i}.Q`, 'Q' + i, [x + 52, 135, 'dot'], [x + 52, 240]]);
    });
    wires.push(['Clock', 'f0.C']);
    wires.push([useQ ? 'f0.Q' : 'f0.Qn', 'f1.C', ...(useQ ? [[245, 135], [245, 165]] : [])]);
    wires.push([useQ ? 'f1.Q' : 'f1.Qn', 'f2.C', ...(useQ ? [[385, 135], [385, 165]] : [])]);
    G.addCircuit({
      id, ch: '05', fig, title, page,
      parts, wires,
      probes: ['Clock', { ref: 'f0.Q', label: 'Q_0' }, { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { bits: ['f0.Q', 'f1.Q', 'f2.Q'], label: 'Count' }],
      half: 6, autoClock: { on: true, half: 6 },
      desc: `<p>T=1이라 매 에지마다 뒤집힙니다. 첫 FF만 Clock을 받고, 나머지는 앞 FF의 ${useQ ? 'Q' : 'Q′'}를 클럭으로 받습니다 → 기준(공유 클럭)이 없는 비동기 회로.</p>`,
      tries: useQ ? ['0, 7, 6, 5, … 순서로 셈 (down)'] :
        ['Count 파형에서 3 → 4로 바뀔 때를 1단계씩 보기: 011 → 010 → 000 → 100. 잠깐 틀린 값(2, 0)이 지나감 (ripple)', '각 비트가 바뀌는 시점이 클럭 에지에서 점점 늦어짐'],
      lecture: '[전사 30] 이의 0승 자리는 매 클럭, 1승 자리는 0승 자리가 한 사이클 돌 때 한 번. 세 플립플롭이 동시에 보는 시계가 없다 → 에이싱크로노스.',
      check: '교과서 5.9.1: 상승 에지 T FF, 다음 FF 클럭 = 앞 FF의 Q′(up) / Q(down). 3→4 전환 때 잠깐 010, 000이 나타남.'
    });
  }
  asyncCounter('c05-5.19', '5.19', '3비트 비동기 up-counter', '필기본 05 p44, p46 · 교과서 5.19', false);
  asyncCounter('c05-5.20', '5.20', '3비트 비동기 down-counter', '필기본 05 p45 · 교과서 5.20', true);

  /* ---------------- 5.21 4비트 동기 카운터 ---------------- */
  G.addCircuit({
    id: 'c05-5.21', ch: '05', fig: '5.21', title: '4비트 동기 up-counter', page: '필기본 05 p47~48 · 교과서 5.21',
    parts: [
      K('one', 100, 185, 1), CK('Clock', 60, 260),
      g('TFF', 'f0', 180, 200, { init: V0 }), g('TFF', 'f1', 330, 200, { init: V0 }), g('TFF', 'f2', 530, 200, { init: V0 }), g('TFF', 'f3', 730, 200, { init: V0 }),
      g('AND', 'a1', 440, 150), g('AND', 'a2', 640, 150),
      T('Q_0', 222, 178), T('Q_1', 372, 178), T('Q_2', 572, 178), T('Q_3', 772, 178)
    ],
    wires: [
      ['one', 'f0.T'], ['f0.Q', 'f1.T'],
      ['f0.Q', 'a1.i0', [260, 185, 'dot'], [260, 140]], ['f1.Q', 'a1.i1', [385, 185], [385, 160]],
      ['a1.y', 'f2.T', [485, 150], [485, 185]],
      ['a1.y', 'a2.i0', [485, 150, 'dot'], [485, 120], [595, 120], [595, 140]],
      ['f2.Q', 'a2.i1', [585, 185], [585, 160]],
      ['a2.y', 'f3.T', [685, 150], [685, 185]],
      ['Clock', 'f0.C', [120, 260, 'dot'], [120, 215]], ['Clock', 'f1.C', [280, 260, 'dot'], [280, 215]],
      ['Clock', 'f2.C', [470, 260, 'dot'], [470, 215]], ['Clock', 'f3.C', [670, 260], [670, 215]]
    ],
    probes: ['Clock', { ref: 'f0.Q', label: 'Q_0' }, { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { ref: 'f3.Q', label: 'Q_3' }, { bits: ['f0.Q', 'f1.Q', 'f2.Q', 'f3.Q'], label: 'Count' }],
    half: 6, autoClock: { on: true, half: 6 },
    desc: '<p>모든 FF가 같은 Clock을 받습니다. T0=1, T1=Q0, T2=Q0Q1, T3=Q0Q1Q2 (AND를 이어 붙인 형태).</p>',
    tries: ['5.19 비동기 카운터와 비교: 여기서는 모든 비트가 같은 시점(에지 + 1지연)에 바뀜 → 중간에 틀린 값이 없음', '0→1처럼 안 바뀌어 보이는 비트도 같은 시점에 "0으로 다시 써진다"'],
    lecture: '[전사 30] 이 T 값이 0일 때 유지, 1일 때 토글하니까 그 논리를 T 입력으로 활용. [전사 31] 카운터를 state table과 K-map으로 설계하면 TA=1, TB=A, TC=AB → 이 회로가 나옴.'
  });

  /* ---------------- 5.25 mod-6 동기 리셋 ---------------- */
  G.addCircuit({
    id: 'c05-5.25', ch: '05', fig: '5.25', title: 'modulo-6 카운터 (동기 리셋)', page: '필기본 05 p56 · 교과서 5.25',
    parts: [
      K('one', 190, 150, 1), K('zero', 190, 190, 0), CK('Clock', 60, 250),
      g('COUNTER', 'cnt', 300, 200, { bits: 3, initQ: 0 }),
      g('AND', 'a', 430, 270),
      O('Q0', 520, 170, 'Q_0'), O('Q1', 520, 190, 'Q_1'), O('Q2', 520, 210, 'Q_2')
    ],
    wires: [
      ['one', 'cnt.En'], ['zero', 'cnt.D0', [225, 190, 'dot'], [225, 170]], ['zero', 'cnt.D1'], ['zero', 'cnt.D2', [225, 190], [225, 210]],
      ['cnt.Q0', 'Q0'], ['cnt.Q1', 'Q1'], ['cnt.Q2', 'Q2'],
      ['cnt.Q2', 'a.i0', [380, 210, 'dot'], [380, 260]], ['cnt.Q0', 'a.i1', [370, 170, 'dot'], [370, 280]],
      ['a.y', 'cnt.L', [480, 270], [480, 320], [230, 320], [230, 230]],
      ['Clock', 'cnt.C']
    ],
    probes: ['Clock', { ref: 'cnt.Q0', label: 'Q_0' }, { ref: 'cnt.Q1', label: 'Q_1' }, { ref: 'cnt.Q2', label: 'Q_2' }, { ref: 'a.y', label: 'Load' }, { bits: ['cnt.Q0', 'cnt.Q1', 'cnt.Q2'], label: 'Count' }],
    half: 6, autoClock: { on: true, half: 6 },
    desc: '<p>3비트 카운터 블록(병렬 로드)을 씁니다. 5(101)가 되면 AND가 Load=1을 만들고, <b>다음 클럭 에지</b>에 000이 적재됩니다.</p>',
    tries: ['Count 파형: 0~5가 모두 한 클럭씩 온전히 유지됨', '5.26 비동기 리셋과 나란히 비교'],
    lecture: '[전사 32] 주사위처럼 0~5만 세고 싶을 때. "1,0,1이 되는 걸 엔드 게이트로 묶어 놓은 것, 참 단순하죠." 클럭 기준으로 문이 열리고 닫혀 일사불란하게 바뀜.'
  });

  /* ---------------- 5.26 mod-6 비동기 리셋 ---------------- */
  G.addCircuit({
    id: 'c05-5.26', ch: '05', fig: '5.26', title: 'modulo-6 카운터 (비동기 리셋)', page: '필기본 05 p57 · 교과서 5.26',
    parts: [
      K('one', 100, 185, 1), CK('Clock', 60, 240),
      g('TFF', 'f0', 180, 200, { init: V0, clr: true }), g('TFF', 'f1', 330, 200, { init: V0, clr: true }), g('TFF', 'f2', 520, 200, { init: V0, clr: true }),
      g('AND', 'a', 440, 150), g('NAND', 'nd', 640, 150),
      T('Q_0', 222, 178), T('Q_1', 372, 178), T('Q_2', 562, 178), T('Clear_n', 700, 300)
    ],
    wires: [
      ['one', 'f0.T'], ['f0.Q', 'f1.T'],
      ['f0.Q', 'a.i0', [255, 185, 'dot'], [255, 140]], ['f1.Q', 'a.i1', [385, 185], [385, 160]],
      ['a.y', 'f2.T', [485, 150], [485, 185]],
      ['f2.Q', 'nd.i0', [580, 185], [580, 140]],
      ['f0.Q', 'nd.i1', [255, 185], [255, 110], [595, 110], [595, 160]],
      ['nd.y', 'f0.CLRn', [690, 150], [690, 280], [180, 280]],
      ['nd.y', 'f1.CLRn', [690, 150], [690, 280], [330, 280, 'dot']],
      ['nd.y', 'f2.CLRn', [690, 150, 'dot'], [690, 280], [520, 280, 'dot']],
      ['Clock', 'f0.C', [120, 240, 'dot'], [120, 215]], ['Clock', 'f1.C', [270, 240, 'dot'], [270, 215]], ['Clock', 'f2.C', [460, 240], [460, 215]]
    ],
    probes: ['Clock', { ref: 'f0.Q', label: 'Q_0' }, { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { ref: 'nd.y', label: 'Clear_n' }, { bits: ['f0.Q', 'f1.Q', 'f2.Q'], label: 'Count' }],
    half: 6, autoClock: { on: true, half: 6 },
    desc: '<p>NAND가 Q2·Q0=1(=5)을 보자마자 모든 FF의 Clear_n을 0으로 만듭니다. Clear는 클럭과 상관없이 바로 동작(비동기)하므로 <b>5가 아주 짧게만</b> 나타났다 사라집니다.</p>',
    tries: ['Count 파형에서 5 구간이 몇 단계 동안 있는지 세어 보기 (게이트 지연 2단계 정도)', '그 짧은 5를 클럭 기준으로 보는 다른 회로는 놓친다 → 5.25 동기 리셋이 낫다', '반주기를 바꿔도 5의 길이는 그대로(클럭이 아니라 게이트 지연으로 정해짐)'],
    lecture: '[전사 32] "001이 짧게밖에 없어요. 바로 000으로 바뀌어 버린 거죠." 리셋 신호가 클럭을 같이 보면서 동작하지 않기 때문. 타이밍은 디지털 시스템 설계에서 쫓아가기 어려운 부분.',
    check: '교과서 5.10: 짧게 나타나는 값은 Q2Q1Q0 = 101(5). 전사에서 "001", "110"처럼 들리는 부분은 오인식으로 보임. 필기: "clock을 기준으로 바뀌지 않음".'
  });
})(window);
