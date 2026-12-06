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
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 저장 공간 부족 등 */ } }
  load();
  G.Store = {
    get data() { return data; },
    isStar: id => !!data.stars[id],
    toggleStar(id) { if (data.stars[id]) delete data.stars[id]; else data.stars[id] = Date.now(); save(); return !!data.stars[id]; },
    memo: id => data.memos[id] || '',
    setMemo(id, t) { if (t) data.memos[id] = t; else delete data.memos[id]; save(); },
    presets: id => data.presets[id] || [],
    addPreset(id, p) { (data.presets[id] = data.presets[id] || []).push(p); save(); },
    delPreset(id, i) { const a = data.presets[id]; if (a) { a.splice(i, 1); if (!a.length) delete data.presets[id]; save(); } },
    ui: (k, v) => { if (v === undefined) return data.ui[k]; data.ui[k] = v; save(); },
    exportJSON: () => JSON.stringify(data, null, 2),
    importJSON(text, merge) {
      const d = JSON.parse(text);
      if (!merge) { data = d; }
      else {
        Object.assign(data.stars, d.stars || {});
        for (const [k, v] of Object.entries(d.memos || {})) data.memos[k] = data.memos[k] && data.memos[k] !== v ? data.memos[k] + '\n---\n' + v : v;
        for (const [k, v] of Object.entries(d.presets || {})) data.presets[k] = (data.presets[k] || []).concat(v);
      }
      save(); load();
    }
  };
})(window);
