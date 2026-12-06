/* 값 표현: 0, 1, X(=2, 모름), Z(=3, high impedance) */
(function (G) {
  'use strict';
  const V0 = 0, V1 = 1, VX = 2, VZ = 3;

  // 게이트 입력에서 Z는 떠 있는 입력이므로 X로 본다
  const norm = v => (v === VZ ? VX : v);

  function AND(vs) {
    let x = false;
    for (const r of vs) { const v = norm(r); if (v === V0) return V0; if (v === VX) x = true; }
    return x ? VX : V1;
  }
  function OR(vs) {
    let x = false;
    for (const r of vs) { const v = norm(r); if (v === V1) return V1; if (v === VX) x = true; }
    return x ? VX : V0;
  }
  function NOT(v) { v = norm(v); return v === VX ? VX : (v === V0 ? V1 : V0); }
  function XOR(vs) {
    let p = 0;
    for (const r of vs) { const v = norm(r); if (v === VX) return VX; p ^= v; }
    return p;
  }
  // 여러 드라이버가 한 선(버스)에 물릴 때
  function RESOLVE(vs) {
    let h0 = false, h1 = false, hx = false, any = false;
    for (const v of vs) {
      if (v === VZ) continue;
      any = true;
      if (v === V0) h0 = true; else if (v === V1) h1 = true; else hx = true;
    }
    if (!any) return { v: VZ, conflict: false };
    const conflict = h0 && h1;               // 0과 1을 동시에 내보내는 드라이버가 있을 때만 충돌
    const v = conflict || hx ? VX : (h1 ? V1 : V0);
    return { v, conflict };
  }
  const str = v => (v === V0 ? '0' : v === V1 ? '1' : v === VX ? 'X' : 'Z');

  G.L = { V0, V1, VX, VZ, AND, OR, NOT, XOR, RESOLVE, norm, str };
})(window);
