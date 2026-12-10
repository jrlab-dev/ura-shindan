/* 歯みがき（v1）の純粋な計算。DOM・保存に触れない。Nodeでも再現可能にする。
   ごはんを食べた子は「よごれ」になる。その日のうちに（日付が変わるまでに）みがかないと「むしば」になる。
   歯みがきで落ちるのは よごれだけ。むしばは はいしゃさんで治す（v2・2026-12-08）。儀式の保護者スイッチ（ritual.enabled）が切れている間は何も起きない。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LittleCompanionTeeth = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PET_IDS = ['pet-1', 'pet-2'];
  /* アップの口の中に出す よごれの数（v2）。むしばの穴は数に入れない */
  const SPOTS = 5;
  const phrases = {
    start: 'あーん',
    shine: 'ピカピカ！',
    cured: 'なおった！ ありがとう',
    cavityLeft: 'ここ いたい… はいしゃさんに みてもらおう',
    ache: 'は が いたい…',
    eatAche: 'いたた… もぐ…',
    remind: 'はみがき まだ…',
    giveUp: 'また あとでね',
    /* おやすみを押したとき、まだ みがいていない子がいたら先に歯みがきへ（1つのよごれにつき1回だけ誘う） */
    bedtime: 'ねるまえに はみがき しよう',
    bedtimeDone: 'ピカピカ！ これで ねられるね'
  };
  const pad = value => String(value).padStart(2, '0');
  const toDate = now => now instanceof Date ? now : new Date(now || Date.now());
  const today = now => { const date = toDate(now); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; };
  const stamp = now => toDate(now).toISOString();
  const safeStamp = value => { const text = String(value || '').slice(0, 30); return Number.isFinite(Date.parse(text)) ? text : ''; };
  function defaultEntry() { return { dirtyAt: '', cavity: false, cavityAt: '' }; }
  function defaultTeeth() { return { 'pet-1': defaultEntry(), 'pet-2': defaultEntry(), brushCount: 0, cavityCount: 0, curedCount: 0 }; }
  /* 古い保存・壊れた値から作り直す（pet-life.js の migrateState から呼ぶ） */
  function normalizeTeeth(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const result = defaultTeeth();
    PET_IDS.forEach(id => {
      const entry = source[id] && typeof source[id] === 'object' ? source[id] : {};
      result[id] = { dirtyAt: safeStamp(entry.dirtyAt), cavity: entry.cavity === true, cavityAt: safeStamp(entry.cavityAt) };
    });
    ['brushCount', 'cavityCount', 'curedCount'].forEach(key => { result[key] = Math.max(0, Math.floor(Number(source[key]) || 0)); });
    return result;
  }
  function enabled(data) { return Boolean(data && typeof data === 'object' && !(data.ritual && data.ritual.enabled === false)); }
  function teethOf(data) {
    if (!data || typeof data !== 'object') return null;
    if (!data.teeth || typeof data.teeth !== 'object') data.teeth = defaultTeeth();
    PET_IDS.forEach(id => { if (!data.teeth[id] || typeof data.teeth[id] !== 'object') data.teeth[id] = defaultEntry(); });
    return data.teeth;
  }
  /* ごはんを食べた子をよごれにする。むしばの子も、また食べればよごれが付く（治すときに一緒に落ちる） */
  function markDirty(data, petIds, now) {
    if (!enabled(data)) return [];
    const teeth = teethOf(data);
    const marked = (Array.isArray(petIds) ? petIds : []).filter(id => PET_IDS.includes(id));
    marked.forEach(id => { teeth[id].dirtyAt = stamp(now); });
    return marked;
  }
  /* 開いたとき・1分ごと。よごれのまま日付が変わった子をむしばにする。返り値＝いま むしばになった子 */
  function teethTick(data, now) {
    if (!enabled(data)) return [];
    const teeth = teethOf(data);
    const date = today(now);
    const decayed = [];
    PET_IDS.forEach(id => {
      const entry = teeth[id];
      const at = Date.parse(entry.dirtyAt || '');
      if (!Number.isFinite(at)) return;
      /* 時計が過去へ戻っていたら何もしない（成長・好き嫌いと同じ） */
      if (at > toDate(now).getTime()) return;
      if (today(new Date(at)) >= date) return;
      entry.dirtyAt = '';
      if (!entry.cavity) { entry.cavity = true; entry.cavityAt = stamp(now); teeth.cavityCount += 1; decayed.push(id); }
    });
    return decayed;
  }
  function isDirty(data, petId) { return enabled(data) && PET_IDS.includes(petId) && Boolean(data.teeth && data.teeth[petId] && Number.isFinite(Date.parse(data.teeth[petId].dirtyAt || ''))); }
  function hasCavity(data, petId) { return enabled(data) && PET_IDS.includes(petId) && Boolean(data.teeth && data.teeth[petId] && data.teeth[petId].cavity === true); }
  function needsBrush(data, petId) { return isDirty(data, petId); }
  function needsDoctor(data, petId) { return hasCavity(data, petId); }
  /* みがき終わり。落ちるのは よごれだけ。返り値＝{ done, cavity }（cavity＝むしばが残っている） */
  function brush(data, petId, now) {
    if (!needsBrush(data, petId)) return { done: false, cavity: false };
    const teeth = teethOf(data);
    teeth[petId].dirtyAt = '';
    teeth.brushCount += 1;
    void now;
    return { done: true, cavity: teeth[petId].cavity === true };
  }
  /* はいしゃさんの治療が終わった。むしばだけ治す（よごれは そのまま） */
  function treat(data, petId, now) {
    if (!needsDoctor(data, petId)) return { done: false };
    const teeth = teethOf(data);
    teeth[petId].cavity = false; teeth[petId].cavityAt = '';
    teeth.curedCount += 1;
    void now;
    return { done: true };
  }
  /* 保護者画面の1行 */
  function summary(data, presentIds) {
    const ids = (Array.isArray(presentIds) ? presentIds : PET_IDS).filter(id => PET_IDS.includes(id));
    return ids.map(id => ({ id, state: hasCavity(data, id) ? 'cavity' : isDirty(data, id) ? 'dirty' : 'clean' }));
  }
  return { PET_IDS, SPOTS, phrases, defaultTeeth, normalizeTeeth, markDirty, teethTick, isDirty, hasCavity, needsBrush, needsDoctor, brush, treat, summary };
}));
