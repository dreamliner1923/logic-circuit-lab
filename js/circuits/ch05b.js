/* Logic05 나머지: JK latch, setup/hold, clear/preset FF, SR FF, 레지스터, parallel-access shift register,
 * enable/clear 카운터, 카운터 설계(T/D), D FF 카운터, parallel load, 2자리 BCD, ring, Johnson, clock skew */
(function (G) {
  'use strict';
  const { V0, V1 } = G.L;
  let tn = 0;
  const I = (id, x, y, label, init) => ({ id, type: 'IN', x, y, label: label || id, init: init === undefined ? 0 : init });
  const CK = (id, x, y, label) => ({ id, type: 'CLK', x, y, label: label || id, init: 0 });
  const K = (id, x, y, v) => ({ id, type: 'CONST', x, y, v });
  const O = (id, x, y, label) => ({ id, type: 'OUT', x, y, label: label || id });
  const g = (type, id, x, y, o) => Object.assign({ id, type, x, y }, o || {});
  const T = (text, x, y, cls, anchor) => ({ id: 't5b' + (tn++), type: 'TEXT', text, x, y, cls, anchor });
  const FR = (id, x, y, w, h, text) => ({ id, type: 'FRAME', x, y, w, h, text });
  const D = p => p.concat(['dot']);
  const bus = (refs, label, fmt) => ({ bits: refs, label, fmt });

  /* ---------------- p8 JK latch ---------------- */
  G.addCircuit({
    id: 'c05-p8', ch: '05', fig: 'p8', title: 'JK latch (금지 상태 없애기)', page: '필기본 05 p8',
    parts: [
      I('J', 40, 80, 'J'), I('K', 40, 270, 'K'),
      g('AND', 'aJ', 180, 90, { initOut: { y: V0 } }), g('AND', 'aK', 180, 260, { initOut: { y: V0 } }),
      g('NOR', 'nT', 300, 100, { initOut: { y: V1 } }), g('NOR', 'nB', 300, 250, { initOut: { y: V0 } }),
      O('Qn', 420, 100, "Q'"), O('Q', 420, 250, 'Q'), T('S', 238, 84, 'hand'), T('R', 238, 254, 'hand')
    ],
    wires: [
      ['J', 'aJ.i0'], ['K', 'aK.i1'], ['aJ.y', 'nT.i0'], ['aK.y', 'nB.i1'],
      ['nT.y', 'aJ.i1', D([360, 100]), [360, 30], [120, 30], [120, 100]],
      ['nB.y', 'aK.i0', D([370, 250]), [370, 320], [120, 320], [120, 250]],
      ['nT.y', 'nB.i0', D([345, 100]), [345, 175], [255, 175], [255, 240]],
      ['nB.y', 'nT.i1', D([355, 250]), [355, 185], [262, 185], [262, 110]],
      ['nT.y', 'Qn'], ['nB.y', 'Q']
    ],
    probes: ['J', 'K', { ref: 'nB.y', label: 'Q' }, { ref: 'nT.y', label: "Q'" }],
    table: {
      title: '특성표 (현재 행 강조)', head: ['J K', '다음 Q', ''],
      rows: [[0, 0, 'Q (유지)', 'hold'], [0, 1, '0', 'reset'], [1, 0, '1', 'set'], [1, 1, "Q' (뒤집기)", 'toggle']].map(r => ({ c: [r[0] + ' ' + r[1], r[2], r[3]], when: { J: r[0], K: r[1] } })),
      note: "Q⁺ = JQ' + K'Q. S = JQ', R = KQ라서 S와 R이 동시에 1이 될 수 없다"
    },
    desc: "<p>SR latch의 S = R = 1(금지)을 없애려고 출력을 입력 AND로 되먹인다: S = J·Q', R = K·Q. 지금 Q가 0이면 J만, 1이면 K만 통한다 → J = K = 1이면 상태를 뒤집는다(toggle).</p>" +
      '<p>하지만 latch는 레벨로 동작하므로 J = K = 1이 유지되는 동안 계속 뒤집힌다(진동). 그래서 실제로는 에지에서만 한 번 뒤집는 JK flip-flop(5.16)을 쓴다. 처음 값은 Q = 0으로 두었다.</p>',
    tries: ['J = 1 → Q = 1(set), 다시 J = 0 → 유지', 'J = K = 1로 두고 Enter: 진동한다고 나옴 — latch에서 toggle의 문제', 'Space로 한 단계씩 보며 Q가 언제 뒤집히는지'],
    lecture: '[전사 27] JK latch: 11이면 toggle. (S=R=1)을 자동으로 막기 위한 장치.'
  });

  /* ---------------- p12 setup time / hold time ---------------- */
  G.addCircuit({
    id: 'c05-p12', ch: '05', fig: 'p12', title: 'setup time / hold time 위반 → metastable', page: '필기본 05 p12, 교과서 5.8',
    parts: [I('D', 60, 135, 'D'), CK('Clock', 60, 165), g('DFF', 'f', 300, 150, { init: V0, tsu: 2, th: 1, meta: 3 }), O('Q', 400, 135, 'Q'),
      T('t_{su} = 2단계: 에지 전 2단계 동안 D가 그대로여야 함', 160, 230, 'hand'), T('t_h = 1단계: 에지 뒤 1단계 동안 D가 그대로여야 함', 160, 252, 'hand'),
      T('어기면 Q = X(metastable) → 3단계 뒤 0이나 1 중 아무거나로', 160, 274, 'hand')],
    wires: [['D', 'f.D'], ['Clock', 'f.C'], ['f.Q', 'Q']],
    probes: ['Clock', 'D', { ref: 'f.Q', label: 'Q' }],
    half: 8,
    table: { title: '규칙', head: ['언제 D를 바꾸나', '결과'], rows: [['에지보다 2단계 이상 전', '정상: Q = D'], ['에지 직전 2단계 안', 'setup 위반 → X'], ['에지 직후 1단계 안', 'hold 위반 → X'], ['그 밖', '영향 없음']].map(r => ({ c: r })) },
    desc: '<p>저장 소자는 D가 바뀐 뒤 회로 안에 퍼질 시간이 필요하다. 클럭 에지 전 t<sub>su</sub> 동안, 에지 뒤 t<sub>h</sub> 동안 D가 안정해야 한다. 어기면 출력이 0도 1도 아닌 metastable 상태에 빠졌다가 예측할 수 없는 값으로 떨어진다.</p>' +
      '<p>여기서는 게이트 지연 단위로 t<sub>su</sub> = 2, t<sub>h</sub> = 1로 정했다(동작 수준 모델).</p>',
    tries: ['D를 바꾸고 바로(Space 없이) Clock을 1로 → Q = X', 'D를 바꾸고 Space 3번 뒤 Clock 1 → 정상', 'Clock을 1로 올리고 바로 D를 바꾸기 → hold 위반'],
    lecture: '[전사 27] setup time, hold time, metastable. D가 회로를 돌아 반영되기까지 delay가 있어서 불안정해질 수 있다.'
  });

  /* ---------------- 5.12 master-slave D FF + clear/preset ---------------- */
  G.addCircuit({
    id: 'c05-5.12', ch: '05', fig: '5.12', title: 'master-slave D FF + Clear_n, Preset_n', page: '필기본 05 p23, 교과서 5.12',
    parts: [
      I('Pre', 40, 30, 'Preset_n', 1), I('D', 40, 100, 'D'), CK('Clock', 40, 250), I('Clr', 40, 330, 'Clear_n', 1),
      g('NOT', 'nd', 120, 160, { initOut: { y: V1 } }), g('NAND', 'm1', 200, 110, { initOut: { y: V1 } }), g('NAND', 'm2', 200, 170, { initOut: { y: V1 } }),
      g('NAND', 'mq', 300, 110, { n: 3, initOut: { y: V0 } }), g('NAND', 'mqn', 300, 190, { n: 3, initOut: { y: V1 } }),
      g('NOT', 'nc', 420, 250, { initOut: { y: V1 } }), g('NAND', 's1', 500, 120, { initOut: { y: V1 } }), g('NAND', 's2', 500, 200, { initOut: { y: V0 } }),
      g('NAND', 'q', 600, 120, { n: 3, initOut: { y: V0 } }), g('NAND', 'qn', 600, 200, { n: 3, initOut: { y: V1 } }),
      O('Q', 720, 120, 'Q'), O('Qn', 720, 200, "Q'"), T('Q_m', 336, 104, 'hand'),
      FR('fm', 150, 70, 220, 160, 'master (Clock = 1일 때 열림)'), FR('fs', 455, 70, 220, 160, 'slave (Clock = 0일 때 열림)')
    ],
    wires: [
      ['D', 'm1.i0'], ['D', 'nd.a', D([90, 100]), [90, 160]], ['nd.y', 'm2.i0'],
      ['Clock', 'm1.i1', D([160, 250]), D([160, 180]), [160, 120]], ['Clock', 'm2.i1', [160, 250], [160, 180]], ['Clock', 'nc.a'],
      ['m1.y', 'mq.i1'], ['m2.y', 'mqn.i1', [245, 170], [245, 190]],
      ['mq.y', 'mqn.i0', D([345, 110]), [345, 145], [255, 145], [255, 170]], ['mqn.y', 'mq.i2', D([355, 190]), [355, 155], [262, 155], [262, 130]],
      ['mq.y', 's1.i0'], ['mqn.y', 's2.i0'], ['nc.y', 's1.i1', [455, 250], D([455, 210]), [455, 130]], ['nc.y', 's2.i1', [455, 250], [455, 210]],
      ['s1.y', 'q.i1'], ['s2.y', 'qn.i1'],
      ['q.y', 'qn.i0', D([645, 120]), [645, 155], [555, 155], [555, 180]], ['qn.y', 'q.i2', D([655, 200]), [655, 165], [562, 165], [562, 140]],
      ['q.y', 'Q'], ['qn.y', 'Qn'],
      ['Pre', 'mq.i0', D([250, 30]), [250, 90]], ['Pre', 'q.i0', [550, 30], [550, 100]],
      ['Clr', 'mqn.i2', D([250, 330]), [250, 210]], ['Clr', 'qn.i2', [548, 330], [548, 220]]
    ],
    probes: ['Clock', 'D', 'Pre', 'Clr', { ref: 'mq.y', label: 'Q_m' }, { ref: 'q.y', label: 'Q' }],
    half: 8,
    table: { title: 'Clear_n, Preset_n (active-low)', head: ['Preset_n', 'Clear_n', 'Q'], rows: [{ c: [1, 1, '클럭대로(D)'], when: { Pre: 1, Clr: 1 } }, { c: [0, 1, '1 (바로)'], when: { Pre: 0, Clr: 1 } }, { c: [1, 0, '0 (바로)'], when: { Pre: 1, Clr: 0 } }, { c: [0, 0, '쓰면 안 됨'], when: { Pre: 0, Clr: 0 } }],
      note: '클럭과 상관없이 바로 바뀜 = 비동기(asynchronous) clear/preset' },
    desc: '<p>5.9의 master-slave D FF에서 교차 연결된 NAND를 3입력으로 바꿔 Preset_n, Clear_n을 넣었다. 둘 다 0일 때 동작(active-low)이고, 클럭을 기다리지 않는다.</p><p>처음 쓰기 전에 Clear_n으로 "깨끗한 그릇"을 만든다. 둘을 동시에 켜면 안 된다.</p>',
    tries: ['Clock을 바꾸지 않은 채 Preset_n = 0 → Q가 바로 1', 'Clear_n = 0 → Q가 바로 0', '둘 다 1로 돌려 놓고 D, Clock으로 보통 동작 확인(Clock 1→0일 때 Q가 바뀜)'],
    lecture: '[전사 29] preset, clear. active-low. 둘 다 켜면 안 된다. 깨끗한 그릇.'
  });

  /* ---------------- 5.13 positive-edge D FF + clear/preset (+ 동기 clear) ---------------- */
  G.addCircuit({
    id: 'c05-5.13', ch: '05', fig: '5.13', title: 'positive-edge D FF + Clear_n, Preset_n (+ 동기 clear)', page: '필기본 05 p24~27, 교과서 5.13',
    parts: [
      I('Pre', 40, 20, 'Preset_n', 1), CK('Clock', 40, 230), I('D', 40, 390, 'D'), I('Clr', 40, 420, 'Clear_n', 1),
      g('NAND', 'g1', 250, 80, { n: 3, initOut: { y: V0 } }), g('NAND', 'g2', 250, 170, { n: 3, initOut: { y: V1 } }),
      g('NAND', 'g3', 250, 280, { n: 3, initOut: { y: V1 } }), g('NAND', 'g4', 250, 370, { n: 3, initOut: { y: V1 } }),
      g('NAND', 'g5', 420, 170, { n: 3, initOut: { y: V0 } }), g('NAND', 'g6', 420, 280, { n: 3, initOut: { y: V1 } }),
      O('Q', 530, 170, 'Q'), O('Qn', 530, 280, "Q'"),
      g('AND', 'sc', 260, 480), g('DFF', 'f2', 380, 495, { init: V0 }), O('Q2', 480, 480, 'Q (동기 clear)'),
      FR('fa', 140, 40, 360, 360, '(a) 회로'), FR('fc', 140, 440, 380, 90, '(c) 동기 clear: D 앞에 AND')
    ],
    wires: [
      ['Pre', 'g1.i0', [190, 20], [190, 60]], ['Pre', 'g5.i0', D([370, 20]), [370, 150]],
      ['g4.y', 'g1.i1', D([330, 370]), [340, 370], [340, 45], [200, 45], [200, 80]],
      ['g2.y', 'g1.i2', D([310, 170]), [310, 110], [210, 110], [210, 100]],
      ['g1.y', 'g2.i0', [295, 80], [295, 125], [205, 125], [205, 150]],
      ['Clr', 'g2.i1', [170, 420], D([170, 370]), [170, 170]], ['Clock', 'g2.i2', [180, 230], [180, 190]],
      ['g2.y', 'g3.i0', [310, 170], [310, 235], [200, 235], [200, 260]], ['Clock', 'g3.i1', D([180, 230]), [180, 280]],
      ['g4.y', 'g3.i2', [330, 370], [330, 312], [210, 312], [210, 300]],
      ['g3.y', 'g4.i0', D([320, 280]), [320, 325], [205, 325], [205, 350]], ['Clr', 'g4.i1', D([170, 420]), [170, 370]], ['D', 'g4.i2'],
      ['g2.y', 'g5.i1'], ['g3.y', 'g6.i1'],
      ['g5.y', 'g6.i0', D([465, 170]), [465, 230], [375, 230], [375, 260]], ['g6.y', 'g5.i2', D([475, 280]), [475, 215], [382, 215], [382, 190]],
      ['Clr', 'g6.i2', [170, 420], [360, 420], [360, 300]], ['g5.y', 'Q'], ['g6.y', 'Qn'],
      ['Clr', 'sc.i0', D([100, 420]), [100, 470]], ['D', 'sc.i1', D([90, 390]), [90, 490]], ['sc.y', 'f2.D'], ['Clock', 'f2.C', D([140, 230]), [140, 510]], ['f2.Q', 'Q2']
    ],
    probes: ['Clock', 'D', 'Pre', 'Clr', { ref: 'g5.y', label: 'Q (비동기)' }, { ref: 'f2.Q', label: 'Q (동기 clear)' }],
    half: 8,
    table: { title: '비동기 vs 동기 clear', head: ['', 'Clear_n = 0이면'], rows: [{ c: ['(a) 비동기', '클럭과 상관없이 바로 Q = 0'] }, { c: ['(c) 동기', '다음 상승 에지에 Q = 0 (D 대신 0이 들어감)'] }], note: '실제로는 에지에 맞춰 지우는 동기 clear를 더 많이 쓴다' },
    desc: '<p>5.11의 NAND 6개짜리 positive-edge D FF에 Preset_n, Clear_n을 넣은 것(그림 5.13a). (c)는 D 앞에 AND만 붙인 동기(synchronous) clear: Clear_n = 0이면 다음 클럭 에지에 0이 저장된다.</p>',
    tries: ['Clear_n = 0: 위 Q는 바로 0, 아래 Q(동기)는 Clock이 0→1이 될 때 0', 'D = 1, Clock 0→1: 두 Q 모두 1', 'Preset_n = 0 → 위 Q가 바로 1'],
    lecture: '[전사 29] 5.12, 5.13 preset·clear, active-low, 둘 다 켜면 안 된다, 깨끗한 그릇.',
    check: '교과서 5.4.3: "it is often preferable to clear the flip-flops on the active edge of the clock" → 그림 5.13c 동기 clear.'
  });

  /* ---------------- p32 SR flip-flop (master-slave) ---------------- */
  G.addCircuit({
    id: 'c05-p32', ch: '05', fig: 'p32', title: 'SR flip-flop (master-slave, 책에는 없음)', page: '필기본 05 p32',
    parts: [
      I('S', 40, 60, 'S'), I('R', 40, 160, 'R'), CK('Clock', 40, 260), g('NOT', 'nc', 120, 220, { initOut: { y: V1 } }),
      g('AND', 'aS1', 200, 70, { initOut: { y: V0 } }), g('AND', 'aR1', 200, 170, { initOut: { y: V0 } }), g('NOR', 'mPn', 300, 80, { initOut: { y: V1 } }), g('NOR', 'mP', 300, 170, { initOut: { y: V0 } }),
      g('AND', 'aS2', 440, 80, { initOut: { y: V0 } }), g('AND', 'aR2', 440, 170, { initOut: { y: V0 } }), g('NOR', 'sQn', 520, 90, { initOut: { y: V1 } }), g('NOR', 'sQ', 520, 170, { initOut: { y: V0 } }),
      O('Q', 640, 170, 'Q'), O('Qn', 640, 90, "Q'"), T('P', 336, 164, 'hand'), T("P'", 336, 74, 'hand'),
      FR('fm', 160, 40, 200, 170, 'Master (Clock = 0)'), FR('fs', 400, 40, 200, 170, 'Slave (Clock = 1)')
    ],
    wires: [
      ['S', 'aS1.i0'], ['R', 'aR1.i0'], ['Clock', 'nc.a', D([80, 260]), [80, 220]],
      ['nc.y', 'aS1.i1', D([155, 220]), D([155, 180]), [155, 80]], ['nc.y', 'aR1.i1', [155, 220], [155, 180]],
      ['aS1.y', 'mPn.i0'], ['aR1.y', 'mP.i1', [250, 170], [250, 180]],
      ['mPn.y', 'mP.i0', D([345, 80]), [345, 120], [255, 120], [255, 160]], ['mP.y', 'mPn.i1', D([355, 170]), [355, 130], [262, 130], [262, 90]],
      ['mP.y', 'aS2.i0', [370, 170], [370, 70]], ['mPn.y', 'aR2.i0', [380, 80], [380, 160]],
      ['Clock', 'aS2.i1', [395, 260], D([395, 180]), [395, 90]], ['Clock', 'aR2.i1', [395, 260], [395, 180]],
      ['aS2.y', 'sQn.i0'], ['aR2.y', 'sQ.i1', [480, 170], [480, 180]],
      ['sQn.y', 'sQ.i0', D([565, 90]), [565, 125], [478, 125], [478, 160]], ['sQ.y', 'sQn.i1', D([575, 170]), [575, 135], [484, 135], [484, 100]],
      ['sQ.y', 'Q'], ['sQn.y', 'Qn']
    ],
    probes: ['Clock', 'S', 'R', { ref: 'mP.y', label: 'P (master)' }, { ref: 'sQ.y', label: 'Q' }],
    half: 8,
    table: { title: '특성표', head: ['S R', '다음 Q'], rows: [[0, 0, 'Q (hold)'], [0, 1, '0 (reset)'], [1, 0, '1 (set)'], [1, 1, '- (unstable)']].map(r => ({ c: [r[0] + ' ' + r[1], r[2]], when: { S: r[0], R: r[1] } })), note: 'Q⁺ = S + R′Q (SR = 0 조건)' },
    desc: '<p>gated SR latch 두 개를 master-slave로 이은 것. Clock = 0 동안 master가 S, R을 받아 두고, Clock이 0→1이 되면 slave가 master 값을 받는다 → 상승 에지에서 한 번만 바뀐다. S = R = 1은 여전히 쓰면 안 된다.</p>',
    tries: ['S = 1로 두고 Clock 0→1 → Q = 1', 'R = 1로 두고 Clock 0→1 → Q = 0', 'Clock = 1인 동안 S, R을 바꿔도 Q는 그대로(master가 닫힘)'],
    lecture: '[전사 29] SR FF은 책에 없다. JK FF는 00 hold, 01 reset, 10 set, 11 toggle.'
  });

  /* ---------------- p36 4비트 레지스터 (PIPO) ---------------- */
  (function () {
    const parts = [CK('Clock', 40, 300)], wires = [];
    for (let k = 0; k < 4; k++) {
      const i = 3 - k, x = 200 + 180 * k;
      parts.push(g('DFF', 'f' + i, x, 200, { init: V0 }), I('d' + i, x - 90, 185, 'D_' + i, [1, 0, 1, 1][i]), O('Q' + i, x + 68, 110, 'Q_' + i));
      wires.push(['d' + i, 'f' + i + '.D'], ['f' + i + '.Q', 'Q' + i, [x + 50, 185], [x + 50, 110]], ['Clock', 'f' + i + '.C', k < 3 ? D([x - 50, 300]) : [x - 50, 300], [x - 50, 215]]);
    }
    parts.push(T('넣기(저장): D_3~D_0 / 꺼내기: Q_3~Q_0 — 4비트가 한꺼번에', 200, 360, 'hand'));
    G.addCircuit({
      id: 'c05-p36', ch: '05', fig: 'p36', title: '4비트 레지스터 (PIPO)', page: '필기본 05 p36',
      parts, wires,
      probes: ['Clock', bus(['d0', 'd1', 'd2', 'd3'], 'D', 'bin'), bus(['f0.Q', 'f1.Q', 'f2.Q', 'f3.Q'], 'Q', 'bin')],
      half: 6,
      desc: '<p>register = 같은 제어선(클럭)을 쓰는 FF 묶음. 한 비트짜리 FF는 정보를 하나만 저장하니 여러 개를 묶는다. 4비트를 한꺼번에 넣고 한꺼번에 꺼낸다(parallel-in parallel-out).</p>',
      tries: ['D를 바꿔도 Clock이 0→1이 될 때까지 Q는 그대로', 'Clock 한 번에 4비트가 동시에 저장되는지'],
      lecture: '[전사 30] 레지스터는 FF 묶음, 제어선 공유, PIPO.'
    });
  })();

  /* ---------------- 5.18 parallel-access shift register ---------------- */
  (function () {
    const parts = [I('SI', 70, 190, 'Serial input', 1), I('SL', 40, 300, 'Shift/Load'), CK('Clock', 40, 330)], wires = [];
    for (let k = 0; k < 4; k++) {
      const i = 3 - k, x = 150 + 210 * k;
      parts.push(g('MUX2', 'm' + i, x, 200), g('DFF', 'f' + i, x + 90, 215, { init: V0 }), I('d' + i, x - 70, 260, 'D_' + i, [1, 0, 1, 1][i]));
      wires.push(['m' + i + '.y', 'f' + i + '.D'], ['d' + i, 'm' + i + '.i1', [x - 38, 260], [x - 38, 210]],
        ['SL', 'm' + i + '.s', k < 3 ? D([x, 300]) : [x, 300]], ['Clock', 'f' + i + '.C', k < 3 ? D([x + 45, 330]) : [x + 45, 330], [x + 45, 230]]);
      if (k === 0) wires.push(['SI', 'm3.i0']);
      if (k < 3) {
        parts.push(O('Q' + i, x + 158, 120, 'Q_' + i));
        wires.push(['f' + i + '.Q', 'Q' + i, D([x + 140, 200]), [x + 140, 120]], ['f' + i + '.Q', 'm' + (i - 1) + '.i0', [x + 165, 200], [x + 165, 190]]);
      } else { parts.push(O('Q0', x + 160, 200, 'Q_0')); wires.push(['f0.Q', 'Q0']); }
    }
    parts.push(T('Shift/Load = 0: 오른쪽으로 shift (MUX 0쪽), 1: D_3~D_0를 한꺼번에 load (MUX 1쪽)', 120, 380, 'hand'));
    G.addCircuit({
      id: 'c05-5.18', ch: '05', fig: '5.18', title: 'parallel-access shift register', page: '필기본 05 p39~41, 교과서 5.18',
      parts, wires,
      probes: ['Clock', 'SL', 'SI', bus(['f0.Q', 'f1.Q', 'f2.Q', 'f3.Q'], 'Q₃Q₂Q₁Q₀', 'bin')],
      half: 6, autoClock: { on: false, half: 6 },
      table: { title: '동작', head: ['Shift/Load', '클럭 에지에'], rows: [{ c: [0, 'Q₃ ← Serial input, Q₂ ← Q₃, Q₁ ← Q₂, Q₀ ← Q₁'], when: { SL: 0 } }, { c: [1, 'Q₃Q₂Q₁Q₀ ← D₃D₂D₁D₀'], when: { SL: 1 } }], note: '병렬 → 직렬 변환(load 후 shift하며 Q₀으로 꺼냄), 직렬 → 병렬 변환(shift로 넣고 Q를 한꺼번에 읽음)' },
      desc: '<p>FF 앞에 2:1 MUX를 두어 shift와 parallel load 중 하나를 고른다. 교과서 기준 Shift/Load = 0이 shift, 1이 load. 읽으면 사라지는 SISO의 단점을 MUX로 보완한다.</p><p>MUX를 4:1로 키우면 기능 4개(왼쪽 shift, 오른쪽 shift, load, 유지)를 고를 수 있다.</p>',
      tries: ['Shift/Load = 1로 두고 Clock 0→1 → Q = D(1011)', 'Shift/Load = 0으로 바꾸고 Clock을 여러 번 → 오른쪽으로 밀리며 Serial input이 들어옴', '자동 클럭을 켜서 계속 shift'],
      lecture: '[전사 30] 5.18 parallel access: MUX와 Shift 신호. 4:1이면 기능 4개(좌/우 shift 등).',
      check: '교과서 5.8: "If Shift/Load = 0, then the circuit operates as a shift register. If Shift/Load = 1, then the parallel input data are loaded."'
    });
  })();

  /* ---------------- 5.22 enable, clear 카운터 ---------------- */
  (function () {
    const parts = [I('En', 40, 185, 'Enable', 1), CK('Clock', 40, 280), I('Clr', 40, 320, 'Clear_n', 1)], wires = [];
    const X = k => 150 + 170 * k;
    for (let k = 0; k < 4; k++) {
      const x = X(k);
      parts.push(g('TFF', 'f' + k, x, 200, { init: V0, clr: true }));
      if (k === 0) wires.push(['En', 'f0.T']);
      else {
        parts.push(g('AND', 'a' + k, x - 75, 185));
        wires.push(['a' + k + '.y', 'f' + k + '.T'], ['f' + (k - 1) + '.Q', 'a' + k + '.i1', [x - 120, 185], [x - 120, 195]]);
        const src = k === 1 ? 'En' : 'a' + (k - 1) + '.y', sx = k === 1 ? X(0) - 50 : X(k - 1) - 40;
        wires.push([src, 'a' + k + '.i0', D([sx, 185]), [sx, 140], [x - 115, 140], [x - 115, 175]]);
      }
      wires.push(['Clock', 'f' + k + '.C', k < 3 ? D([x - 50, 280]) : [x - 50, 280], [x - 50, 215]], ['Clr', 'f' + k + '.CLRn', k < 3 ? D([x, 320]) : [x, 320]]);
      if (k < 3) { parts.push(O('Q' + k, x + 63, 110, 'Q_' + k)); wires.push(['f' + k + '.Q', 'Q' + k, D([x + 45, 185]), [x + 45, 110]]); }
      else { parts.push(O('Q3', x + 90, 185, 'Q_3')); wires.push(['f3.Q', 'Q3']); }
    }
    G.addCircuit({
      id: 'c05-5.22', ch: '05', fig: '5.22', title: 'Enable, Clear 있는 4비트 동기 카운터', page: '필기본 05 p49, 교과서 5.22',
      parts, wires,
      probes: ['Clock', 'En', 'Clr', bus(['f0.Q', 'f1.Q', 'f2.Q', 'f3.Q'], 'count')],
      half: 4, autoClock: { on: true, half: 4 },
      desc: '<p>5.21의 동기 카운터에 Enable(첫 T에 AND 사슬로)과 Clear_n(모든 FF의 비동기 clear)을 더했다. Enable = 0이면 모든 T = 0 → 멈춤(이벤트가 있을 때만 세기). Clear_n = 0이면 바로 0000(영점).</p>',
      tries: ['자동 클럭으로 세다가 Enable = 0 → 멈춤, 다시 1 → 이어서', 'Clear_n = 0 → 바로 0', 'T 입력의 AND 사슬: T_k = Enable·Q_0⋯Q_{k−1}'],
      lecture: '[전사 30] 5.22 enable(이벤트 카운팅), clear(영점 조절).'
    });
  })();

  /* ---------------- p51~53 카운터 설계 (T, D) + 6.71 ---------------- */
  G.addCircuit({
    id: 'c05-p51', ch: '05', fig: 'p51~53', title: '카운터 설계: T FF판과 D FF판 (6.71 포함)', page: '필기본 05 p50~53',
    parts: [
      CK('Clock', 40, 200),
      K('k1', 150, 105, 1), g('TFF', 'tA', 200, 120, { init: V0 }), g('TFF', 'tB', 380, 120, { init: V0 }), g('AND', 'ab', 490, 105), g('TFF', 'tC', 560, 120, { init: V0 }),
      g('DFF', 'dA', 200, 320, { init: V0 }), g('XOR', 'xb', 300, 305), g('DFF', 'dB', 380, 320, { init: V0 }), g('AND', 'ab2', 330, 230), g('XOR', 'xc', 480, 305), g('DFF', 'dC', 560, 320, { init: V0 }),
      T('T_A = 1, T_B = Q_A, T_C = Q_AQ_B', 300, 25, 'hand'), T("D_A = Q_A', D_B = Q_A ⊕ Q_B, D_C = (Q_AQ_B) ⊕ Q_C", 200, 410, 'hand'),
      T('A', 240, 112), T('B', 420, 112), T('C', 600, 112), T('A', 240, 312), T('B', 420, 312), T('C', 600, 312),
      FR('ft', 130, 50, 500, 110, 'T FF로 (p51)'), FR('fd', 130, 225, 500, 165, ''), T('D FF로 (p52) = 6.71 회로', 645, 330, 'title')
    ],
    wires: [
      ['k1', 'tA.T'], ['tA.Q', 'tB.T'], ['tA.Q', 'ab.i0', D([260, 105]), [260, 60], [450, 60], [450, 95]], ['tB.Q', 'ab.i1', [440, 105], [440, 115]], ['ab.y', 'tC.T'],
      ['Clock', 'tA.C', D([155, 200]), [155, 135]], ['Clock', 'tB.C', D([335, 200]), [335, 135]], ['Clock', 'tC.C', D([515, 200]), [515, 135]],
      ['dA.Qn', 'dA.D', [250, 335], [250, 375], [140, 375], [140, 305]],
      ['dA.Q', 'xb.i0', D([258, 305]), [258, 295]], ['dA.Q', 'ab2.i0', [258, 305], D([258, 295]), [258, 220]],
      ['dB.Q', 'xb.i1', D([430, 305]), D([430, 270]), [250, 270], [250, 315]], ['dB.Q', 'ab2.i1', [430, 305], [430, 270], D([290, 270]), [290, 240]],
      ['xb.y', 'dB.D'], ['ab2.y', 'xc.i0', [445, 230], [445, 295]], ['dC.Q', 'xc.i1', D([610, 305]), [610, 360], [440, 360], [440, 315]], ['xc.y', 'dC.D'],
      ['Clock', 'dA.C', [155, 200], [155, 335]], ['Clock', 'dB.C', [335, 200], [335, 335]], ['Clock', 'dC.C', [515, 200], [515, 335]]
    ],
    probes: ['Clock', bus(['tA.Q', 'tB.Q', 'tC.Q'], 'T판 CBA'), bus(['dA.Q', 'dB.Q', 'dC.Q'], 'D판 CBA'), bus(['dC.Q', 'dB.Q', 'dA.Q'], '6.71 z2z1z0')],
    half: 6, autoClock: { on: true, half: 6 },
    table: {
      title: '상태표 (현재 행 강조, D판 기준)', head: ['CBA', '다음', 'T_C T_B T_A', 'D_C D_B D_A'],
      rows: [0, 1, 2, 3, 4, 5, 6, 7].map(v => {
        const n = (v + 1) & 7, b = x => x.toString(2).padStart(3, '0'), t = v ^ n;
        return { c: [b(v), b(n), b(t).split('').join(' '), b(n).split('').join(' ')], when: { 'dC.Q': v >> 2 & 1, 'dB.Q': v >> 1 & 1, 'dA.Q': v & 1 } };
      }),
      note: 'T판: 바뀌는 비트에 1(T = 현재 ⊕ 다음). D판: D = 다음 상태 그대로(한 단계 생략). K-map으로 줄이면 위 식'
    },
    desc: '<p>카운터를 FSM처럼 체계적으로 설계한다: 상태도 → 상태표(현재/다음/FF 입력) → K-map → 회로. 6.7.5절을 앞당겨 본 것.</p>' +
      '<p>T FF판: T<sub>A</sub> = 1, T<sub>B</sub> = A, T<sub>C</sub> = AB → 5.21 동기 카운터와 같아진다. D FF판: D = 다음 상태라 표가 더 간단하다(transparent).</p>' +
      '<p>6.71은 이 D판 회로를 w 펄스로 클럭하고 출력을 z₂z₁z₀ = A B C 순서로 읽은 것 → 0, 4, 2, 6, 1, 5, 3, 7 순서로 보인다(교과서 6.7.5).</p>',
    tries: ['자동 클럭으로 두 판의 CBA 파형이 같은지', 'T판에서 T 값이 1인 비트만 다음 클럭에 바뀌는지', '파형의 "6.71 z2z1z0"이 0, 4, 2, 6, 1, 5, 3, 7로 가는지'],
    lecture: '[전사 31] 카운터를 체계적으로 설계: state diagram → state table → K-map → 회로. T FF면 TA=1, TB=A, TC=AB → 5.21과 같다. D FF면 D = next state, 한 단계 생략.',
    check: '교과서 6.7.5: 6.71의 D2 = y2′, D1 = y1 ⊕ y2, D0 = y0 ⊕ y1y2 (y2 = A, y1 = B, y0 = C로 보면 위 D판과 같은 식).'
  });

  /* ---------------- 5.23, 5.24 D FF 카운터 (+ parallel load) ---------------- */
  function dCounter(id, fig, title, page, load) {
    const parts = [I('En', 40, 75, 'Enable', 1), CK('Clock', 40, 590)], wires = [];
    const xf = load ? 470 : 400, Y = k => 100 + 120 * k;
    if (load) parts.push(I('Ld', 40, 620, 'Load'));
    for (let k = 0; k < 4; k++) {
      const y = Y(k), c = k === 0 ? 'En' : 'a' + k + '.y';
      parts.push(g('XOR', 'x' + k, 300, y - 15), g('AND', 'a' + (k + 1), 300, y + 45), g('DFF', 'f' + k, xf, y, { init: V0 }), O('Q' + k, xf + 120, y - 15, 'Q_' + k));
      // c_k → XOR, AND
      if (k === 0) { wires.push(['En', 'x0.i0', D([240, 75])], ['En', 'a1.i0', [240, 75], [240, 135]]); }
      else {
        const py = Y(k - 1);
        wires.push([c, 'x' + k + '.i0', [345, py + 45], [345, py + 80], [240, py + 80], D([240, y - 25])], [c, 'a' + (k + 1) + '.i0', [345, py + 45], [345, py + 80], [240, py + 80], [240, y + 35]]);
      }
      // Q_k 되먹임
      const qx = xf + 50;
      wires.push(['f' + k + '.Q', 'x' + k + '.i1', D([qx, y - 15]), [qx, y + 65], [258, y + 65], D([258, y + 55]), [258, y - 5]], ['f' + k + '.Q', 'a' + (k + 1) + '.i1', [qx, y - 15], [qx, y + 65], [258, y + 65], [258, y + 55]], ['f' + k + '.Q', 'Q' + k]);
      wires.push(['Clock', 'f' + k + '.C', k > 0 ? D([xf - 45, 590]) : [xf - 45, 590], [xf - 45, y + 15]]);
      if (load) {
        parts.push(g('MUX2', 'm' + k, 390, y - 15), I('d' + k, 160, y + 15, 'D_' + k, [1, 0, 0, 1][k]));
        wires.push(['x' + k + '.y', 'm' + k + '.i0', [345, y - 15], [345, y - 25]], ['d' + k, 'm' + k + '.i1', [352, y + 15], [352, y - 5]], ['m' + k + '.y', 'f' + k + '.D'],
          ['Ld', 'm' + k + '.s', k > 0 ? D([390, 620]) : [390, 620]]);
      } else wires.push(['x' + k + '.y', 'f' + k + '.D']);
    }
    parts.push(O('Z', 420, Y(3) + 140, 'Z (carry)'));
    wires.push(['a4.y', 'Z', [345, Y(3) + 45], [345, Y(3) + 140]]);
    G.addCircuit({
      id, ch: '05', fig, title, page, parts, wires,
      probes: ['Clock', 'En'].concat(load ? ['Ld'] : [], [bus(['f0.Q', 'f1.Q', 'f2.Q', 'f3.Q'], 'count'), { ref: 'a4.y', label: 'Z' }]),
      half: 4, autoClock: { on: true, half: 4 },
      table: { title: '식', head: ['비트', 'D'], rows: [['0', 'Q0 ⊕ Enable'], ['1', 'Q1 ⊕ Q0·Enable'], ['2', 'Q2 ⊕ Q1·Q0·Enable'], ['3', 'Q3 ⊕ Q2·Q1·Q0·Enable']].map(r => ({ c: r })),
        note: load ? 'Load = 0: MUX가 XOR 쪽(세기), Load = 1: D₃~D₀를 저장(영점 맞추기, 이어 세기)' : 'Z = Enable·Q3·Q2·Q1·Q0 = 다음 카운터로 넘기는 carry' },
      desc: load
        ? '<p>5.23 카운터의 각 D 앞에 2:1 MUX를 넣어 parallel load를 더했다. Load = 1이면 다음 에지에 D₃~D₀가 들어가고, 0이면 계속 센다. 0이 아닌 값부터 이어 세거나 0으로 맞출 때 쓴다.</p>'
        : '<p>D FF로 만든 4비트 카운터. 비트 k는 아래 비트가 모두 1일 때만 뒤집힌다 → D<sub>k</sub> = Q<sub>k</sub> ⊕ (Enable·Q₀⋯Q<sub>k−1</sub>). XOR가 "조건부 뒤집기"(T FF 역할)를 한다.</p>',
      tries: load ? ['Load = 1로 두고 클럭 → count = D(1001 = 9)', 'Load = 0 → 9부터 이어서 셈'] : ['자동 클럭으로 0~15 반복, 15에서 Z = 1', 'Enable = 0이면 멈춤'],
      lecture: load ? '[전사 32] 5.24 parallel load: 영점, 이어 세기. Load 0: MUX가 XOR 쪽(일반 카운터 기능), Load 1: MUX가 외부 입력(D) 선택.' : '[전사 32] 5.23 D FF 카운터. D0 = Q0 ⊕ Enable, D1 = Q1 ⊕ Q0·Enable …'
    });
  }
  dCounter('c05-5.23', '5.23', '4비트 카운터 (D FF)', '필기본 05 p54, 교과서 5.23', false);
  dCounter('c05-5.24', '5.24', 'parallel load 카운터', '필기본 05 p55, 교과서 5.24', true);

  /* ---------------- 5.27 2자리 BCD 카운터 ---------------- */
  (function () {
    const parts = [CK('Clock', 40, 560), I('Clear', 40, 320, 'Clear'),
      { id: 'B0', type: 'COUNTER', x: 400, y: 150, bits: 4, initQ: 0 }, { id: 'B1', type: 'COUNTER', x: 400, y: 400, bits: 4, initQ: 0 },
      K('e0', 340, 90, 1), g('AND', 'a0', 530, 250), g('OR', 'o0', 270, 190), g('AND', 'a1', 530, 500, { n: 3 }), g('OR', 'o1', 270, 440),
      T('BCD_0 (일의 자리)', 420, 66, 'title'), T('BCD_1 (십의 자리)', 420, 316, 'title'), T('= 9 검출 (Q_3Q_0)', 500, 222, 'hand')];
    const wires = [['e0', 'B0.En'], ['o0.y', 'B0.L'], ['o1.y', 'B1.L'],
      ['B0.Q0', 'a0.i0', D([470, 110]), [470, 240]], ['B0.Q3', 'a0.i1', D([480, 170]), [480, 260]],
      ['a0.y', 'o0.i1', [575, 250], D([575, 280]), [225, 280], [225, 200]], ['a0.y', 'B1.En', [575, 250], D([575, 300]), [330, 300], [330, 340]],
      ['a0.y', 'a1.i2', [575, 250], [575, 300], [490, 300], [490, 520]],
      ['B1.Q0', 'a1.i0', D([470, 360]), [470, 480]], ['B1.Q3', 'a1.i1', D([480, 420]), [480, 500]],
      ['a1.y', 'o1.i1', [585, 500], [585, 530], [225, 530], [225, 450]],
      ['Clear', 'o0.i0', D([200, 320]), [200, 180]], ['Clear', 'o1.i0', [200, 320], [200, 430]],
      ['Clock', 'B1.C', D([320, 560]), [320, 460]], ['Clock', 'B0.C', [320, 560], [320, 210]]];
    for (let i = 0; i < 4; i++) {
      parts.push(K('z0' + i, 340, 110 + 20 * i, 0), K('z1' + i, 340, 360 + 20 * i, 0));
      wires.push(['z0' + i, 'B0.D' + i], ['z1' + i, 'B1.D' + i]);
    }
    const q0 = [0, 1, 2, 3].map(i => 'B0.Q' + i), q1 = [0, 1, 2, 3].map(i => 'B1.Q' + i);
    parts.push({ id: 'disp', type: 'CALC', x: 680, y: 200, box: [-20, -60, 260, 200], render(sim) {
      const rd = refs => { let v = 0; for (let i = 0; i < 4; i++) { const b = sim.sig(refs[i]); if (b !== 0 && b !== 1) return null; v |= b << i; } return v; };
      const a = rd(q1), b = rd(q0);
      return `<text class="note title" x="0" y="-30">지금 count</text><text class="bigdigit" x="0" y="60">${a === null ? 'X' : a}${b === null ? 'X' : b}</text>`;
    } });
    G.addCircuit({
      id: 'c05-5.27', ch: '05', fig: '5.27', title: '2자리 BCD 카운터 (00 ~ 99)', page: '필기본 05 p58, 교과서 5.27',
      parts, wires,
      probes: ['Clock', 'Clear', bus(q0, 'BCD_0'), bus(q1, 'BCD_1'), { ref: 'a0.y', label: 'BCD_0 = 9' }],
      half: 2, autoClock: { on: true, half: 2 },
      table: { title: '연결', head: ['입력', '일의 자리', '십의 자리'], rows: [['Enable', '언제나 1', '일의 자리 = 9일 때만'], ['Load (0 넣기)', 'Clear + (일의 자리 = 9)', 'Clear + (십의 자리 = 9 AND 일의 자리 = 9)'], ['D', '0000', '0000']].map(r => ({ c: r })),
        note: '교과서 그림은 십의 자리 Load에 "십의 자리 = 9"만 넣는데, 그러면 90 다음이 01이 된다. 여기서는 일의 자리 = 9 조건을 AND로 더해 90 → 91 → … → 99 → 00이 되게 했다' },
      desc: '<p>5.24의 parallel-load 4비트 카운터 두 개로 만든 modulo-100 카운터. 각 자리는 9가 되면 다음 에지에 0을 load한다(Q₃ = Q₀ = 1이면 9). 십의 자리는 일의 자리가 9일 때만 enable된다. Clear(active-high)는 OR로 두 Load에 같이 들어간다.</p>',
      tries: ['자동 클럭으로 09 → 10, 19 → 20 넘어가는 순간 보기', 'Clear = 1 → 다음 에지에 00', '파형 탭에서 BCD₀이 0~9만 도는지'],
      lecture: '[전사 32] 5.27 2자리 BCD 카운터. 9 다음에 reset.',
      check: '교과서 5.10: "the Load input to each stage is equal to 1 when Q3 = Q0 = 1 … the Enable signal for BCD1 low at all times except when BCD0 = 9".'
    });
  })();

  /* ---------------- 5.28 ring counter ---------------- */
  (function () {
    const X = k => 150 + 150 * k, parts = [I('St', 40, 0, 'Start'), g('NOT', 'ns', 110, 0), CK('Clock', 40, 300)], wires = [];
    for (let k = 0; k < 4; k++) {
      const x = X(k);
      parts.push(g('DFF', 'f' + k, x, 150, k === 0 ? { init: V1, pre: true } : { init: V0, clr: true }), O('Q' + k, x + 63, 270, 'Q_' + k));
      if (k > 0) wires.push(['f' + (k - 1) + '.Q', 'f' + k + '.D']);
      wires.push(['f' + k + '.Q', 'Q' + k, D([x + 45, 135]), [x + 45, 270]], ['Clock', 'f' + k + '.C', k < 3 ? D([x - 50, 300]) : [x - 50, 300], [x - 50, 165]]);
      if (k > 0) wires.push(['ns.y', 'f' + k + '.CLRn', [150, 0], [660, 0], [660, 230], k < 3 ? D([x, 230]) : [x, 230]]);
    }
    wires.push(['St', 'ns.a'], ['ns.y', 'f0.PREn', D([150, 0])], ['f3.Q', 'f0.D', [650, 135], [650, 30], [100, 30], [100, 135]]);
    // (b) 2비트 카운터 + 2:4 디코더
    parts.push(I('St2', 40, 560, 'Start'), g('NOT', 'ns2', 110, 560), K('one', 150, 435, 1), g('TFF', 't0', 200, 450, { init: V0, clr: true }), g('TFF', 't1', 380, 450, { init: V0, clr: true }),
      g('DEC', 'dec', 560, 460, { n: 2, en: true }), K('en', 505, 495, 1),
      FR('fa', 90, -30, 590, 330, '(a) n비트 ring counter (D FF, one-hot)'), FR('fb', 90, 400, 590, 180, '(b) 2비트 카운터 + 2:4 디코더'));
    wires.push(['St2', 'ns2.a'], ['one', 't0.T'], ['t0.Q', 't1.T'], ['t0.Q', 'dec.w0', D([260, 435]), [260, 400], [505, 400], [505, 430]], ['t1.Q', 'dec.w1', [440, 435], [440, 450]], ['en', 'dec.En'],
      ['Clock', 't0.C', D([150, 300]), [150, 465]], ['Clock', 't1.C', D([330, 300]), [330, 465]],
      ['ns2.y', 't0.CLRn', D([200, 560])], ['ns2.y', 't1.CLRn', [380, 560]]);
    for (let k = 0; k < 4; k++) { parts.push(O('T' + k, 680, 430 + 20 * k, 'T_' + k)); wires.push(['dec.y' + k, 'T' + k]); }
    G.addCircuit({
      id: 'c05-5.28', ch: '05', fig: '5.28', title: 'ring counter (one-hot, 디코더 버전 포함)', page: '필기본 05 p59~60, 교과서 5.28',
      parts, wires,
      probes: ['Clock', 'St', { ref: 'f0.Q', label: 'Q_0' }, { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { ref: 'f3.Q', label: 'Q_3' }, { ref: 'dec.y0', label: 'T_0 (b)' }, { ref: 'dec.y1', label: 'T_1 (b)' }],
      half: 6, autoClock: { on: true, half: 6 },
      table: { title: '순서', head: ['클럭', 'Q0 Q1 Q2 Q3'], rows: ['1000', '0100', '0010', '0001', '1000 …'].map((s, i) => ({ c: [i, s.split('').join(' ')] })), note: '언제나 FF 하나만 1 → 부서 순서 제어처럼 "지금 누구 차례"를 알려 주는 timing signal' },
      desc: '<p>(a) shift register의 끝을 처음으로 되먹인 것(rotate). Start = 1이면 Q₀만 1(preset), 나머지 0(clear)으로 시작해서 1이 한 칸씩 돈다. n개 FF로 상태 n개.</p><p>(b) 같은 timing signal을 2비트 카운터 + 2:4 디코더로도 만들 수 있다(FF는 2개면 되지만 디코더가 필요).</p>',
      tries: ['자동 클럭으로 1이 Q₀ → Q₁ → Q₂ → Q₃ → Q₀로 도는지', 'Start = 1 → 바로 1000으로 돌아감', '(a)의 Q와 (b)의 T 파형이 같은 모양인지'],
      lecture: '[전사 32] 5.28 ring counter = one-hot, rotate shift. 부서 순서 제어. 카운터 + 디코더 버전.'
    });
  })();

  /* ---------------- 5.29 Johnson counter ---------------- */
  (function () {
    const X = k => 150 + 150 * k, parts = [I('Rst', 40, 260, 'Reset_n', 1), CK('Clock', 40, 300)], wires = [];
    for (let k = 0; k < 4; k++) {
      const x = X(k);
      parts.push(g('DFF', 'f' + k, x, 150, { init: V0, clr: true }), O('Q' + k, x + 63, 80, 'Q_' + k));
      if (k > 0) wires.push(['f' + (k - 1) + '.Q', 'f' + k + '.D']);
      wires.push(['f' + k + '.Q', 'Q' + k, D([x + 45, 135]), [x + 45, 80]], ['Clock', 'f' + k + '.C', k < 3 ? D([x - 50, 300]) : [x - 50, 300], [x - 50, 165]],
        ['Rst', 'f' + k + '.CLRn', k < 3 ? D([x, 260]) : [x, 260]]);
    }
    wires.push(['f3.Qn', 'f0.D', [650, 165], [650, 40], [100, 40], [100, 135]]);
    parts.push(T("마지막 FF의 Q' 를 처음으로 되먹임", 260, 30, 'hand'));
    const seq = ['0000', '1000', '1100', '1110', '1111', '0111', '0011', '0001'], dec = ["A'E'", "AB'", "BC'", "CE'", 'AE', "A'B", "B'C", "C'E"];
    G.addCircuit({
      id: 'c05-5.29', ch: '05', fig: '5.29', title: 'Johnson counter (4비트 → 상태 8개)', page: '필기본 05 p61~62, 교과서 5.29',
      parts, wires,
      probes: ['Clock', 'Rst', { ref: 'f0.Q', label: 'Q_0' }, { ref: 'f1.Q', label: 'Q_1' }, { ref: 'f2.Q', label: 'Q_2' }, { ref: 'f3.Q', label: 'Q_3' }],
      half: 6, autoClock: { on: true, half: 6 },
      table: { title: '순서와 상태 식별용 AND (필기 표, A~E = Q0~Q3)', head: ['순서', 'Q0 Q1 Q2 Q3', 'AND 하나로 식별'],
        rows: seq.map((s, i) => ({ c: [i + 1, s.split('').join(' '), dec[i].replace(/E/g, 'D')], when: { 'f0.Q': +s[0], 'f1.Q': +s[1], 'f2.Q': +s[2], 'f3.Q': +s[3] } })),
        note: '필기 표는 FF 이름이 A, B, C, E(4개). 위 표에서는 넷째를 D로 바꿔 씀. 이웃한 두 비트만 보면 상태를 알 수 있다' },
      desc: '<p>ring counter에서 마지막 FF의 Q가 아니라 <b>Q′</b>을 처음으로 되먹이면 0이 다 채워졌다가 1이 다 채워지는 순서가 된다: 0000 → 1000 → 1100 → 1110 → 1111 → 0111 → … k비트로 2k가지 상태.</p><p>상태를 알아보려면 AND 게이트(2입력)가 하나씩 필요하다.</p>',
      tries: ['자동 클럭으로 8가지 상태를 도는지(표의 현재 행)', 'Reset_n = 0 → 0000'],
      lecture: '[전사 32] 5.29 Johnson counter: k비트로 2k가지, 상태 식별에 AND가 필요.'
    });
  })();

  /* ---------------- 5.68 clock skew ---------------- */
  G.addCircuit({
    id: 'c05-5.68', ch: '05', fig: '5.68', title: 'clock skew: 클럭이 늦게 도착하면', page: '필기본 05 p64, 교과서 5.68',
    parts: [
      I('D', 40, 100, 'D'), CK('Clock', 40, 250),
      g('DFF', 'f1', 200, 115, { init: V0 }), g('BUF', 'lg', 320, 100), g('DFF', 'f2', 450, 115, { init: V0 }),
      g('BUF', 'd1', 250, 200), g('BUF', 'd2', 320, 200), g('BUF', 'd3', 390, 200), g('DFF', 'f3', 450, 330, { init: V0 }),
      O('Q1', 540, 40, 'Q_1'), O('Q2', 540, 100, 'Q_2 (skew 있음)'), O('Q3', 540, 315, 'Q_2 (skew 없음, 비교용)'),
      T('Logic gates (지연 1)', 290, 80, 'hand'), T('Δ_2 = 버퍼 3개 = 지연 3', 260, 235, 'hand'), T('Δ_1 = 0', 120, 150, 'hand')
    ],
    wires: [
      ['D', 'f1.D'], ['f1.Q', 'lg.a'], ['lg.y', 'f2.D'], ['f1.Q', 'Q1', D([260, 100]), [260, 40]],
      ['Clock', 'f1.C', D([140, 250]), [140, 130]], ['Clock', 'd1.a', [140, 250], D([140, 200])], ['d1.y', 'd2.a'], ['d2.y', 'd3.a'], ['d3.y', 'f2.C', [425, 200], [425, 130]],
      ['f2.Q', 'Q2'], ['lg.y', 'f3.D', D([380, 100]), [380, 315]], ['Clock', 'f3.C', [140, 250], [140, 345]], ['f3.Q', 'Q3']
    ],
    probes: ['Clock', 'D', { ref: 'f1.Q', label: 'Q_1' }, { ref: 'lg.y', label: 'Q_2의 D' }, { ref: 'd3.y', label: 'FF2 클럭(늦음)' }, { ref: 'f2.Q', label: 'Q_2 (skew)' }, { ref: 'f3.Q', label: 'Q_2 (정상)' }],
    half: 8,
    desc: '<p>같은 클럭이라도 FF마다 도착 시간이 다르면(Δ₁ ≠ Δ₂) clock skew. 여기서는 둘째 FF의 클럭이 버퍼 3개만큼 늦다.</p>' +
      '<p>첫 FF의 새 값이 논리(지연 1)를 지나 둘째 FF 입력에 도착하는 것(에지 + 2)이 둘째 FF의 클럭(에지 + 3)보다 빠르면, 둘째 FF는 <b>이전 값이 아니라 새 값</b>을 저장한다 → 데이터가 한 클럭에 두 단을 건너뜀. 아래 비교용 FF는 skew가 없어 정상.</p>',
    tries: ['D = 1로 두고 Clock 0→1 후 Space로 한 단계씩: Q₂(skew)는 이번 에지에 벌써 1, 비교용은 0', '한 번 더 Clock: 비교용도 1이 됨 — 정상은 한 클럭 늦어야 함', '파형에서 "FF2 클럭(늦음)"과 "Q₂의 D"가 바뀌는 순서 비교'],
    lecture: '[전사 32] 5.68 clock skew(단어). 각 FF의 클럭 도착 시간이 다르면 클럭 skew. 클럭 신호선 길이 차이 등으로 지연이 다르게 생긴다.'
  });
})(window);
