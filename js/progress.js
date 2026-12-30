(function () {
  "use strict";

  /* 存档键保持 v1：新增分组缺省为空，旧存档无需迁移。
     ordeals / chapters：已读时间戳；stars：难次→1-3 星；wrong：难次→错题次数（旧错题本）；
     miss：题目稳定 id→错误次数；badges / dex：字符串 id→获得时间；
     stats：功德等计数；meta.resetAt：上次重置闯关的时间，此前的阅读记录不再触发图鉴解锁；
     meta.lastN / lastChapter / lastScroll / lastVariant：继续取经、继续阅读与简繁版本。 */
  const key = "xiyou-map-progress-v1";
  const TIME_GROUPS = { ordeals: 81, chapters: 100 };
  const NUM_GROUPS = { stars: 81, wrong: 81 };
  const ID_GROUPS = ["badges", "dex"];
  const STAT_KEYS = ["merit", "bestStreak", "marches", "answered", "correct"];

  function empty() {
    return { ordeals: {}, chapters: {}, stars: {}, wrong: {}, miss: {}, badges: {}, dex: {}, stats: {}, meta: {} };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "{}");
      const data = empty();
      for (const [g, limit] of Object.entries(TIME_GROUPS)) data[g] = readEntries(raw?.[g], limit);
      for (const [g, limit] of Object.entries(NUM_GROUPS)) data[g] = readEntries(raw?.[g], limit);
      for (const g of ID_GROUPS) data[g] = readIds(raw?.[g]);
      data.miss = readMiss(raw?.miss);
      data.stats = readStats(raw?.stats);
      data.stars = Object.fromEntries(Object.entries(data.stars).filter(([, v]) => Number.isInteger(v) && v >= 1 && v <= 3));
      data.wrong = Object.fromEntries(Object.entries(data.wrong).filter(([, v]) => Number.isInteger(v) && v >= 1 && v <= 999));
      data.meta = readMeta(raw?.meta);
      return data;
    } catch (_) {
      return empty();
    }
  }

  function readEntries(entries, limit) {
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) return {};
    return Object.fromEntries(Object.entries(entries).filter(([k, time]) =>
      String(Number(k)) === k && Number.isInteger(Number(k)) &&
      Number(k) >= 1 && Number(k) <= limit && Number.isFinite(time) && time > 0
    ));
  }

  function readIds(entries) {
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) return {};
    return Object.fromEntries(Object.entries(entries).filter(([k, t]) =>
      /^[a-z0-9_-]{1,40}$/i.test(k) && Number.isFinite(t) && t > 0
    ));
  }

  function readMiss(entries) {
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) return {};
    return Object.fromEntries(Object.entries(entries).filter(([k, v]) =>
      /^\d{1,2}:[a-z0-9:_-]{1,72}$/i.test(k) && Number.isInteger(v) && v >= 1 && v <= 999
    ));
  }

  function readStats(stats) {
    const out = {};
    if (!stats || typeof stats !== "object" || Array.isArray(stats)) return out;
    for (const k of STAT_KEYS) {
      const v = stats[k];
      if (Number.isFinite(v) && v >= 0 && v < 1e9) out[k] = Math.floor(v);
    }
    return out;
  }

  function readMeta(meta) {
    const out = {};
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) return out;
    const resetAt = meta.resetAt;
    if (Number.isFinite(resetAt) && resetAt > 0) out.resetAt = resetAt;
    const lastN = meta.lastN;
    if (Number.isInteger(lastN) && lastN >= 1 && lastN <= 81) out.lastN = lastN;
    const lastChapter = meta.lastChapter;
    if (Number.isInteger(lastChapter) && lastChapter >= 1 && lastChapter <= 100) out.lastChapter = lastChapter;
    const lastScroll = meta.lastScroll;
    if (Number.isFinite(lastScroll) && lastScroll >= 0 && lastScroll < 1e7) out.lastScroll = Math.floor(lastScroll);
    if (meta.lastVariant === "s" || meta.lastVariant === "t") out.lastVariant = meta.lastVariant;
    return out;
  }

  function save(data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (_) {}
  }

  function set(group, n, read) {
    const data = load();
    const entries = data[group];
    if (!entries) return data;
    const mark = read ?? !entries[n];
    if (mark) {
      /* 重置闯关之后再次标记已读，必须刷新时间戳，否则旧记录仍早于 resetAt，图鉴无法重新解锁。 */
      const since = group === "ordeals" ? (data.meta.resetAt || 0) : 0;
      if (!entries[n] || entries[n] <= since) entries[n] = Date.now();
    } else {
      delete entries[n];
    }
    save(data);
    return data;
  }

  /* 写入数值或标记：stars 取历史最高；wrong / miss 为 null 时移除；badges / dex 只记首次时间。 */
  function put(group, k, value) {
    const data = load();
    const entries = data[group];
    if (!entries) return data;
    if (group === "stars") {
      const v = Math.max(entries[k] || 0, Math.min(3, Math.max(0, Math.floor(value))));
      if (v > 0) entries[k] = v;
    } else if (group === "wrong" || group === "miss") {
      if (value == null || value <= 0) delete entries[k];
      else entries[k] = Math.floor(value);
    } else {
      entries[k] ||= Date.now();
    }
    save(data);
    return data;
  }

  function addStat(name, delta) {
    if (!STAT_KEYS.includes(name)) return load();
    const data = load();
    data.stats[name] = Math.max(0, (data.stats[name] || 0) + Math.floor(delta));
    save(data);
    return data;
  }

  function setStatMax(name, value) {
    if (!STAT_KEYS.includes(name)) return load();
    const data = load();
    data.stats[name] = Math.max(data.stats[name] || 0, Math.floor(value));
    save(data);
    return data;
  }

  function remember(patch) {
    const data = load();
    if (!patch || typeof patch !== "object") return data;
    if (patch.lastN != null) {
      const n = Math.floor(patch.lastN);
      if (n >= 1 && n <= 81) data.meta.lastN = n;
    }
    if (patch.lastChapter != null) {
      const c = Math.floor(patch.lastChapter);
      if (c >= 1 && c <= 100) data.meta.lastChapter = c;
    }
    if (patch.lastScroll != null) {
      const s = Math.floor(patch.lastScroll);
      if (s >= 0 && s < 1e7) data.meta.lastScroll = s;
    }
    if (patch.lastVariant === "s" || patch.lastVariant === "t") data.meta.lastVariant = patch.lastVariant;
    save(data);
    return data;
  }

  /* 「清空已读」只清阅读记录，闯关与图鉴进度保留。 */
  function clear() {
    const data = load();
    data.ordeals = {};
    data.chapters = {};
    save(data);
    return data;
  }

  /* 只清闯关与图鉴，保留阅读记录。 */
  function resetGame() {
    const data = load();
    const fresh = empty();
    fresh.ordeals = data.ordeals;
    fresh.chapters = data.chapters;
    fresh.meta.resetAt = Date.now();
    if (data.meta.lastN) fresh.meta.lastN = data.meta.lastN;
    if (data.meta.lastChapter) fresh.meta.lastChapter = data.meta.lastChapter;
    if (data.meta.lastScroll) fresh.meta.lastScroll = data.meta.lastScroll;
    if (data.meta.lastVariant) fresh.meta.lastVariant = data.meta.lastVariant;
    save(fresh);
    return fresh;
  }

  window.XIYOU_PROGRESS = { load, set, put, addStat, setStatMax, remember, clear, resetGame };
})();
