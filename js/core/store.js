/* 북마크·메모·저장한 입력 상태 (이 기기의 브라우저에 저장) */
(function (G) {
  'use strict';
  const KEY = 'logicLab.v1';
  let data;
  function load() {
    try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
    data.stars = data.stars || {}; data.memos = data.memos || {}; data.presets = data.presets || {}; data.ui = data.ui || {};
    data.marks = data.marks || []; // 시점 북마크
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }
  const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
  const badKey = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
  // 가져온 파일에서 형식이 맞는 항목만 남긴다
  function clean(d) {
    const out = { stars: {}, memos: {}, presets: {} };
    if (!isObj(d)) throw new Error('백업 파일 형식이 아닙니다');
    if (isObj(d.stars)) for (const [k, v] of Object.entries(d.stars)) if (!badKey(k)) out.stars[k] = typeof v === 'number' ? v : Date.now();
    if (isObj(d.memos)) for (const [k, v] of Object.entries(d.memos)) if (!badKey(k) && typeof v === 'string') out.memos[k] = v.slice(0, 20000);
    if (isObj(d.presets)) for (const [k, arr] of Object.entries(d.presets)) {
      if (badKey(k) || !Array.isArray(arr)) continue;
      const ok = arr.filter(p => isObj(p) && typeof p.name === 'string' && isObj(p.inputs) &&
        Object.values(p.inputs).every(v => v === 0 || v === 1) &&
        (p.timeline === undefined || (Array.isArray(p.timeline) && p.timeline.every(isObj))))
        .map(p => ({ name: p.name.slice(0, 80), inputs: p.inputs, t: +p.t || 0, timeline: p.timeline, auto: isObj(p.auto) ? { on: !!p.auto.on, half: Math.max(2, Math.min(40, +p.auto.half || 6)) } : undefined, at: +p.at || Date.now() }));
      if (ok.length) out.presets[k] = ok;
    }
    return out;
  }
  load();
  G.Store = {
    get data() { return data; },
    isStar: id => !!data.stars[id],
    toggleStar(id) { if (data.stars[id]) delete data.stars[id]; else data.stars[id] = Date.now(); save(); return !!data.stars[id]; },
    memo: id => data.memos[id] || '',
    setMemo(id, t) { if (t) data.memos[id] = t; else delete data.memos[id]; return save(); },
    presets: id => data.presets[id] || [],
    addPreset(id, p) { (data.presets[id] = data.presets[id] || []).push(p); return save(); },
    delPreset(id, i) { const a = data.presets[id]; if (a) { a.splice(i, 1); if (!a.length) delete data.presets[id]; save(); } },
    ui: (k, v) => { if (v === undefined) return data.ui[k]; data.ui[k] = v; save(); },
    exportJSON: () => JSON.stringify(data, null, 2),
    importJSON(text, merge) {
      const d = clean(JSON.parse(text));
      if (!merge) { data = Object.assign({ ui: data.ui, marks: [] }, d); }
      else {
        Object.assign(data.stars, d.stars || {});
        for (const [k, v] of Object.entries(d.memos || {})) data.memos[k] = data.memos[k] && data.memos[k] !== v ? data.memos[k] + '\n---\n' + v : v;
        for (const [k, v] of Object.entries(d.presets || {})) data.presets[k] = (data.presets[k] || []).concat(v);
      }
      save(); load();
    }
  };
})(window);
