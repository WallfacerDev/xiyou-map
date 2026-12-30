/* 闯关：本难挑战 / 取经长征 / 错题本，成就徽章与提示。
   只通过 window.XIYOU_APP 与导航交互，进度存在 XIYOU_PROGRESS。 */
(function () {
  "use strict";

  const app = window.XIYOU_APP;
  const quiz = window.XIYOU_QUIZ;
  const progress = window.XIYOU_PROGRESS;
  const guide = window.XIYOU_GUIDE;
  const dexData = window.XIYOU_BESTIARY;
  if (!app || !quiz || !progress) return;

  const steps = app.steps;
  const journey = app.journey;
  const MAX_LIVES = 3;
  const MARCH_LEN = 10;
  const BOSS = {
    20: "三打白骨精",
    31: "圣婴大王",
    34: "车迟斗法",
    46: "真假美猴王",
    48: "借扇斗牛魔王",
    62: "狮驼岭三魔",
    78: "天竺假公主"
  };
  const OPT_KEYS = ["A", "B", "C", "D", "E"];
  const LOCK_MS = 450; /* 换题 / 作答后短暂锁定，防止连点、长按或手滑 */
  const MARCH_BONUS_TIMES = 3; /* 长征通关奖励功德只发前几次，防止刷分 */

  const overlay = document.getElementById("quest-overlay");
  const toastStack = document.getElementById("toast-stack");
  const body = document.getElementById("quest-body");
  const hud = {
    root: document.getElementById("hud"),
    merit: document.getElementById("hud-merit"),
    stars: document.getElementById("hud-stars"),
    dex: document.getElementById("hud-dex")
  };
  const detailStars = document.getElementById("detail-stars");

  let S = null; // 当前一局
  let returnFocus = null;
  let historyPushed = false; /* 闯关浮层占一条历史记录，系统返回键 / 浏览器后退只关浮层 */
  let panelActive = false;

  /* —— 成就 —— */
  const examNs = steps.map((s) => s.n).filter((n) => {
    const m = guide && guide.stops && guide.stops[n];
    return m && m.examTag === "高频";
  });
  const clearedCount = (d, min) => Object.values(d.stars).filter((v) => v >= (min || 1)).length;
  const has = (d, ns, min) => ns.every((n) => (d.stars[n] || 0) >= (min || 1));
  const BADGES = [
    { id: "first", mark: "启", name: "初出长安", desc: "通关任意一难", test: (d) => clearedCount(d) >= 1 },
    { id: "wuxing", mark: "山", name: "五行山下", desc: "两界山收悟空获得 2 星以上", test: (d) => has(d, [8], 2) },
    { id: "disciples", mark: "徒", name: "师徒齐聚", desc: "通关收悟空、白龙马、八戒、沙僧四难", test: (d) => has(d, [8, 9, 12, 16]) },
    { id: "baigu", mark: "骨", name: "火眼金睛", desc: "三打白骨精（第20难）拿到 3 星", test: (d) => has(d, [20], 3) },
    { id: "honghai", mark: "婴", name: "圣婴降服", desc: "请圣降妖（第31难）获得 2 星以上", test: (d) => has(d, [31], 2) },
    { id: "huoyan", mark: "焰", name: "过火焰山", desc: "通关火焰山三难（第47—49难）", test: (d) => has(d, [47, 48, 49]) },
    { id: "lion", mark: "狮", name: "智取狮驼", desc: "通关狮驼岭三难（第61—63难）", test: (d) => has(d, [61, 62, 63]) },
    { id: "lingshan", mark: "灵", name: "灵山在望", desc: "通关凌云渡脱胎（第80难）", test: (d) => has(d, [80]) },
    { id: "ten", mark: "十", name: "十难初成", desc: "通关 10 难", test: (d) => clearedCount(d) >= 10 },
    { id: "half", mark: "半", name: "半程英豪", desc: "通关 40 难", test: (d) => clearedCount(d) >= 40 },
    { id: "all", mark: "归", name: "九九归真", desc: "通关全部 81 难", test: (d) => clearedCount(d) >= 81 },
    { id: "stars20", mark: "星", name: "满天星斗", desc: "20 难拿到 3 星", test: (d) => clearedCount(d, 3) >= 20 },
    { id: "streak5", mark: "连", name: "连中五元", desc: "一局内连续答对 5 题", test: (d) => (d.stats.bestStreak || 0) >= 5 },
    { id: "march", mark: "征", name: "长征首役", desc: "完成一次取经长征", test: (d) => (d.stats.marches || 0) >= 1 },
    { id: "exam", mark: "考", name: "考点全勤", desc: "通关所有「高频」考点关隘", test: (d) => examNs.length > 0 && has(d, examNs) },
    { id: "scholar", mark: "读", name: "手不释卷", desc: "已读 30 难", test: (d) => Object.keys(d.ordeals).length >= 30 },
    { id: "hundred", mark: "百", name: "百发百中", desc: "累计答对 100 题", test: (d) => (d.stats.correct || 0) >= 100 },
    { id: "merit", mark: "德", name: "功德圆满", desc: "累计功德 1000", test: (d) => (d.stats.merit || 0) >= 1000 },
    { id: "dex20", mark: "识", name: "初识百怪", desc: "图鉴收集 20 项", test: (d) => Object.keys(d.dex).length >= 20 },
    { id: "dexall", mark: "鉴", name: "万象俱收", desc: "图鉴全部收齐", test: (d) => dexData && Object.keys(d.dex).length >= dexData.items.length }
  ];

  /* —— 小工具 —— */
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const stepOf = (n) => steps.find((s) => s.n === n);
  const starStr = (v) => "★".repeat(v) + "☆".repeat(3 - v);

  function toast(opts) {
    if (!toastStack) return;
    const el = document.createElement("div");
    el.className = `toast is-${opts.kind || "info"}`;
    el.innerHTML = `${opts.mark ? `<span class="toast-seal" aria-hidden="true">${esc(opts.mark)}</span>` : ""}<div class="toast-text"><b>${esc(opts.title)}</b>${opts.text ? `<span>${esc(opts.text)}</span>` : ""}</div>`;
    toastStack.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-in"));
    const life = opts.life || 3800;
    setTimeout(() => {
      el.classList.remove("is-in");
      el.classList.add("is-out");
      setTimeout(() => el.remove(), 400);
    }, life);
    while (toastStack.children.length > 4) toastStack.firstElementChild.remove();
  }

  function checkBadges() {
    let data = progress.load();
    const fresh = BADGES.filter((b) => !data.badges[b.id] && b.test(data));
    fresh.forEach((b, k) => {
      data = progress.put("badges", b.id, 1);
      data = progress.addStat("merit", 30);
      setTimeout(() => toast({ kind: "badge", mark: b.mark, title: `获得徽章「${b.name}」`, text: `${b.desc} · 功德 +30`, life: 4600 }), k * 500);
    });
    if (fresh.length) refreshAll();
    return fresh;
  }

  /* —— 全局刷新：顶栏、关卡图、地图针脚、本难星级 —— */
  function refreshAll() {
    const d = progress.load();
    const starSum = Object.values(d.stars).reduce((a, b) => a + b, 0);
    if (hud.merit) hud.merit.textContent = String(d.stats.merit || 0);
    if (hud.stars) hud.stars.textContent = String(starSum);
    const dexTotal = dexData ? dexData.items.length : 0;
    if (hud.dex) hud.dex.textContent = `${Object.keys(d.dex).length}/${dexTotal}`;
    if (hud.root) {
      hud.root.setAttribute("aria-label", `闯关与收集进度：功德 ${d.stats.merit || 0}，星 ${starSum}，图鉴 ${Object.keys(d.dex).length}/${dexTotal}。点击打开闯关`);
    }
    app.pinEls().forEach((g, i) => {
      const v = d.stars[steps[i].n] || 0;
      g.classList.toggle("is-cleared", v > 0);
      g.classList.toggle("is-gold", v >= 3);
    });
    refreshDetailStars(d);
    if (panelActive) renderPanel(d);
    if (window.XIYOU_APP && window.XIYOU_APP.refreshProgress) window.XIYOU_APP.refreshProgress();
  }

  function refreshDetailStars(d) {
    const n = steps[app.getIndex()].n;
    const v = (d || progress.load()).stars[n] || 0;
    if (detailStars) {
      detailStars.textContent = starStr(v);
      detailStars.classList.toggle("has-star", v > 0);
    }
    const btn = document.getElementById("btn-quest-stop");
    if (btn) btn.dataset.questN = String(n);
  }

  /* —— 右栏「闯关」 —— */
  function renderPanel(d) {
    if (!body) return;
    d = d || progress.load();
    const starSum = Object.values(d.stars).reduce((a, b) => a + b, 0);
    const cleared = clearedCount(d);
    const missIds = Object.keys(d.miss || {});
    const wrongList = Object.keys(d.wrong);
    const reviewHint = missIds.length
      ? `${missIds.length} 题待复习${wrongList.length ? ` · ${wrongList.length} 难按难复习` : ""}`
      : wrongList.length
        ? `${wrongList.length} 难待复习`
        : "暂无错题 · 随机速答";
    const curN = steps[app.getIndex()].n;
    const phaseBlocks = journey.phases
      .map((p) => {
        const cells = [];
        for (let i = p.from; i <= p.to; i++) {
          const n = steps[i].n;
          const v = d.stars[n] || 0;
          const cls = `qcell${v ? ` s${v}` : ""}${BOSS[n] ? " is-boss" : ""}${n === curN ? " is-cur" : ""}`;
          cells.push(`<button type="button" class="${cls}" data-n="${n}" title="第${n}难 ${esc(steps[i].name)}${BOSS[n] ? " · Boss：" + BOSS[n] : ""} ${starStr(v)}" aria-label="第${n}难 ${esc(steps[i].name)}，${v}星">${n}</button>`);
        }
        return `<div class="qphase"><span class="qphase-name" style="--c:${p.color}">${p.label}</span><div class="qgrid">${cells.join("")}</div></div>`;
      })
      .join("");
    const badges = BADGES.map((b) => {
      const got = d.badges[b.id];
      return `<li class="badge${got ? " is-got" : ""}" title="${esc(b.desc)}"><span class="badge-seal">${got ? b.mark : "？"}</span><b>${got ? b.name : "未解锁"}</b><small>${esc(b.desc)}</small></li>`;
    }).join("");
    const gotCount = BADGES.filter((b) => d.badges[b.id]).length;
    body.innerHTML = `
      <section class="quest-hero">
        <div class="qh-stats">
          <div><b>${d.stats.merit || 0}</b><span>功德</span></div>
          <div><b>${starSum}<small>/243</small></b><span>星数</span></div>
          <div><b>${cleared}<small>/81</small></b><span>通关</span></div>
          <div><b>${d.stats.bestStreak || 0}</b><span>最高连对</span></div>
        </div>
        <div class="qh-actions">
          <button type="button" class="q-btn is-primary" data-act="stop">闯本难<small>第${curN}难 · ${esc(steps[app.getIndex()].name)}</small></button>
          <button type="button" class="q-btn" data-act="march">取经长征<small>从本难起连闯 ${MARCH_LEN} 难</small></button>
          <button type="button" class="q-btn" data-act="review">错题本<small>${reviewHint}</small></button>
        </div>
      </section>
      <h3 class="q-h">关卡图 <small>点数字去该难，金色为三星，红框为 Boss</small></h3>
      ${phaseBlocks}
      <h3 class="q-h">成就徽章 <small>${gotCount}/${BADGES.length}</small></h3>
      <ul class="badge-grid">${badges}</ul>
      <p class="q-foot"><button type="button" class="text-btn" data-act="reset">重置闯关与图鉴进度</button><span>阅读记录不受影响</span></p>`;
  }

  /* —— 一局游戏 —— */
  function buildStop(n) {
    const items = quiz.pick(n, 3).map((q) => ({ n, q, boss: BOSS[n] || "" }));
    return { mode: "stop", title: `闯本难 · 第${n}难`, items, lives: 0, boss: BOSS[n] || "" };
  }

  function buildMarch() {
    const from = Math.max(0, Math.min(app.getIndex(), steps.length - MARCH_LEN));
    const items = [];
    for (let i = from; i < Math.min(steps.length, from + MARCH_LEN); i++) {
      const n = steps[i].n;
      const count = BOSS[n] ? 3 : 1;
      quiz.pick(n, count).forEach((q) => items.push({ n, q, boss: BOSS[n] || "" }));
    }
    return { mode: "march", title: "取经长征", items, lives: MAX_LIVES, stopsDone: 0, stopsCleared: 0 };
  }

  function shuffleInPlace(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function buildReview() {
    const d = progress.load();
    const missIds = Object.keys(d.miss || {});
    if (missIds.length && quiz.byId) {
      const items = [];
      shuffleInPlace(missIds).forEach((id) => {
        if (items.length >= 6) return;
        const q = quiz.byId(id);
        if (!q) return;
        const n = Number(String(id).split(":")[0]);
        items.push({ n, q, missId: id });
      });
      if (items.length) return { mode: "review", title: "错题本", items, lives: 0 };
    }
    let ns = Object.keys(d.wrong).map(Number);
    let label = "错题本";
    if (!ns.length) {
      ns = steps.filter((s) => (d.stars[s.n] || d.ordeals[s.n]) || s.n <= steps[app.getIndex()].n).map((s) => s.n);
      label = "随机速答";
    }
    const pool = [];
    ns.forEach((n) => quiz.bank[n].forEach((_, k) => pool.push([n, k])));
    shuffleInPlace(pool);
    const items = [];
    const seen = new Set();
    for (const [n, k] of pool) {
      if (seen.has(n)) continue;
      seen.add(n);
      const q = quiz.get ? quiz.get(n, k) : quiz.pick(n, 1)[0];
      if (q) items.push({ n, q });
      if (items.length >= 6) break;
    }
    return { mode: "review", title: label, items, lives: 0 };
  }

  function startPractice(title, items) {
    if (!items || !items.length) return;
    if (app.isPlaying()) app.stopPlaying();
    beginRound({ mode: "practice", title: title || "练习", items, lives: 0 });
  }

  function beginRound(base) {
    const here = steps[app.getIndex()];
    S = Object.assign(base, {
      i: 0,
      streak: 0,
      best: 0,
      right: 0,
      merit: 0,
      answered: false,
      stopRight: {},
      stopTotal: {},
      stopStars: {},
      perfectStops: 0,
      lockUntil: performance.now() + LOCK_MS,
      returnN: here ? here.n : null
    });
    if (!returnFocus) returnFocus = document.activeElement;
    document.body.classList.add("quest-open");
    const shell = document.getElementById("atlas-shell");
    if (shell) shell.inert = true;
    if (!historyPushed) {
      history.pushState({ ...history.state, xiyouQuest: true }, "");
      historyPushed = true;
    }
    overlay.classList.remove("is-hidden");
    syncMap();
    renderQuestion();
  }

  function start(mode, n) {
    if (!quiz.pick) return;
    if (app.isPlaying()) app.stopPlaying();
    const base = mode === "march" ? buildMarch() : mode === "review" ? buildReview() : buildStop(n || steps[app.getIndex()].n);
    if (!base.items.length) return;
    beginRound(base);
  }

  function close(afterClose) {
    const restoreN = S && (S.mode === "practice" || S.mode === "review") ? S.returnN : null;
    S = null;
    overlay.classList.add("is-hidden");
    overlay.innerHTML = "";
    document.body.classList.remove("quest-open");
    const shell = document.getElementById("atlas-shell");
    if (shell) shell.inert = false;
    refreshAll();
    if (returnFocus && returnFocus.focus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    const shouldBack = historyPushed && history.state?.xiyouQuest;
    historyPushed = false;
    if (restoreN) {
      const cur = steps[app.getIndex()];
      if (!cur || cur.n !== restoreN) app.goToN(restoreN, { fly: true });
      if (progress.remember) progress.remember({ lastN: restoreN });
    }
    if (shouldBack) {
      // 阅读器必须等闯关历史项弹出后，才能压入自己的历史项。
      if (afterClose) window.addEventListener("popstate", afterClose, { once: true });
      history.back();
    } else {
      afterClose?.();
    }
  }

  window.addEventListener("popstate", () => {
    if (!S) return;
    historyPushed = false;
    close();
  });

  function syncMap() {
    const it = S.items[S.i];
    if (it && steps[app.getIndex()].n !== it.n) app.goToN(it.n, { fly: true });
    /* 练习 / 错题复习会跟题跳图，但不能改写「继续取经」的难次。 */
    if ((S.mode === "practice" || S.mode === "review") && S.returnN && progress.remember) {
      progress.remember({ lastN: S.returnN });
    }
  }

  function livesHtml() {
    if (!S.lives && S.mode !== "march") return "";
    let h = "";
    for (let k = 0; k < MAX_LIVES; k++) h += `<i class="${k < S.lives ? "" : "is-lost"}">♥</i>`;
    return `<span class="quest-lives" aria-label="金箍棒 ${S.lives} 条命">${h}</span>`;
  }

  function renderQuestion() {
    const it = S.items[S.i];
    const step = stepOf(it.n);
    const total = S.items.length;
    const pct = Math.round((S.i / total) * 100);
    const bossTag = it.boss ? `<span class="boss-tag">Boss · ${esc(it.boss)}</span>` : "";
    const streak = S.streak >= 2 ? `<span class="streak-tag">连对 ${S.streak}</span>` : "";
    overlay.innerHTML = `
      <div class="quest-card${it.boss ? " is-boss" : ""}" role="document">
        <header class="quest-head">
          <span class="quest-mode">${esc(S.title)}</span>
          ${livesHtml()}
          <span class="quest-merit" title="本局功德">☸ ${S.merit}</span>
          <button type="button" class="quest-close" data-qa="close" aria-label="退出闯关">×</button>
        </header>
        <div class="quest-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${S.i}"><i style="width:${pct}%"></i></div>
        <p class="quest-kicker">第${it.n}难${it.q.hideName ? "" : ` · ${esc(step.name)}`} · 第 ${S.i + 1} / ${total} 题 ${bossTag}${streak}</p>
        ${S.mode === "review" || S.mode === "practice" ? `<p class="quest-point">${S.mode === "practice" ? "练习" : "复习"} · ${esc((quiz.typeLabel && quiz.typeLabel[it.q.type]) || "原题")}</p>` : ""}
        <h3 id="quest-title" class="quest-q">${esc(it.q.q).replace(/\n/g, "<br>")}</h3>
        <ul class="quest-opts">
          ${it.q.opts.map((o, k) => `<li><button type="button" class="opt" data-k="${k}"><span class="opt-key">${OPT_KEYS[k]}</span><span class="opt-text">${esc(o)}</span></button></li>`).join("")}
        </ul>
        <div class="quest-feedback" aria-live="polite"></div>
      </div>`;
    S.answered = false;
    S.lockUntil = performance.now() + LOCK_MS;
    const first = overlay.querySelector(".opt");
    if (first) first.focus({ preventScroll: true });
  }

  function isLastOfStop(i) {
    const nx = S.items[i + 1];
    return !nx || nx.n !== S.items[i].n;
  }

  function answer(k) {
    if (!S || S.answered || performance.now() < S.lockUntil) return;
    const it = S.items[S.i];
    const ok = k === it.q.ans;
    S.answered = true;
    S.lockUntil = performance.now() + LOCK_MS;
    progress.addStat("answered", 1);
    if (ok) progress.addStat("correct", 1);
    if (ok) {
      S.right += 1;
      S.streak += 1;
      S.best = Math.max(S.best, S.streak);
      progress.setStatMax("bestStreak", S.best);
      S.stopRight[it.n] = (S.stopRight[it.n] || 0) + 1;
    } else {
      S.streak = 0;
      const d = progress.load();
      if (it.q.id) progress.put("miss", it.q.id, (d.miss[it.q.id] || 0) + 1);
      else progress.put("wrong", it.n, (d.wrong[it.n] || 0) + 1);
      if (S.mode === "march") S.lives = Math.max(0, S.lives - (it.boss ? 0 : 1));
    }
    S.stopTotal[it.n] = (S.stopTotal[it.n] || 0) + 1;
    if (ok && S.mode === "review") {
      const d = progress.load();
      if (it.missId) {
        progress.put("miss", it.missId, null);
      } else if (d.wrong[it.n]) {
        const left = (d.wrong[it.n] || 0) - 1;
        progress.put("wrong", it.n, left > 0 ? left : null);
      }
    }

    let stopNote = "";
    if (isLastOfStop(S.i)) stopNote = settleStop(it);

    overlay.querySelectorAll(".opt").forEach((b) => {
      const idx = Number(b.dataset.k);
      b.disabled = true;
      if (idx === it.q.ans) b.classList.add("is-right");
      else if (idx === k) b.classList.add("is-wrong");
    });
    const card = overlay.querySelector(".quest-card");
    card.classList.add(ok ? "flash-right" : "flash-wrong");
    setTimeout(() => card.classList.remove("flash-right", "flash-wrong"), 700);

    const last = S.i >= S.items.length - 1;
    const dead = S.mode === "march" && S.lives <= 0;
    const nextLabel = last || dead ? "查看结果" : "下一题";
    const chapter = it.q.chapter;
    overlay.querySelector(".quest-feedback").innerHTML = `
      <p class="fb-head ${ok ? "is-right" : "is-wrong"}">${ok ? (S.streak >= 3 ? `答对了 · 连对 ${S.streak}` : "答对了") : "再想想"}</p>
      <p class="fb-why">${esc(it.q.why)}</p>
      ${stopNote}
      <div class="fb-links">
        <button type="button" class="q-btn" data-qa="guide" data-n="${it.n}">看本难导读</button>
        ${chapter ? `<button type="button" class="q-btn" data-qa="read" data-ch="${chapter}">读第${chapter}回</button>` : ""}
      </div>
      <button type="button" class="q-btn is-primary fb-next" data-qa="next">${nextLabel}</button>`;
    overlay.querySelector(".fb-next").focus({ preventScroll: true });
    if (S.mode === "march") {
      const lv = overlay.querySelector(".quest-lives");
      if (lv) lv.outerHTML = livesHtml();
    }
    refreshHudOnly();
  }

  function refreshHudOnly() {
    const d = progress.load();
    if (hud.merit) hud.merit.textContent = String(d.stats.merit || 0);
  }

  /* 一难答完：按答对数结算星级 */
  function settleStop(it) {
    const n = it.n;
    const total = S.stopTotal[n] || 0;
    const right = S.stopRight[n] || 0;
    let stars = 0;
    if (S.mode === "march" && total === 1) stars = right ? 1 : 0;
    else stars = Math.min(3, right);
    const bossFailed = !!it.boss && right < 2;
    if (bossFailed) stars = 0;
    S.stopStars[n] = stars;
    /* 功德只奖励「星级提升」：第一次过关最多 20/40/60，首次三星另 +20；重玩已有星级不再加。 */
    let gain = 0;
    let old = 0;
    if (S.mode !== "review" && S.mode !== "practice") {
      old = progress.load().stars[n] || 0;
      if (stars > old) {
        gain = (stars - old) * 20 + (stars === 3 ? 20 : 0);
        progress.put("stars", n, stars);
        progress.addStat("merit", gain);
        S.merit += gain;
      }
      if (stars > 0 && window.XIYOU_DEX) window.XIYOU_DEX.sync(true);
    }
    const gainNote = gain ? ` · 功德 +${gain}` : old > 0 && S.mode !== "review" && S.mode !== "practice" && stars > 0 ? " · 已有记录，重玩不加功德" : "";
    let note = "";
    if (S.mode === "march") {
      S.stopsDone += 1;
      if (bossFailed) S.lives = Math.max(0, S.lives - 1);
      if (!bossFailed && stars > 0) S.stopsCleared += 1;
      note = bossFailed
        ? `<p class="fb-stop is-bad">Boss 未破，少一条命。</p>`
        : stars > 0 ? `<p class="fb-stop">第${n}难通过 ${starStr(stars)}${gainNote}</p>` : "";
    } else if (S.mode === "stop") {
      if (bossFailed) note = `<p class="fb-stop is-bad">Boss 未破，需答对 2 题才算过关。</p>`;
      else if (right === total && total > 0) {
        S.perfectStops += 1;
        note = `<p class="fb-stop">全对 ${starStr(stars)}${gainNote}</p>`;
      } else if (stars > 0) note = `<p class="fb-stop">${starStr(stars)}${gainNote}</p>`;
    }
    return note;
  }

  function next() {
    if (!S || !S.answered || performance.now() < S.lockUntil) return;
    const last = S.i >= S.items.length - 1;
    const dead = S.mode === "march" && S.lives <= 0;
    if (last || dead) {
      finish(dead);
      return;
    }
    S.i += 1;
    syncMap();
    renderQuestion();
  }

  function finish(dead) {
    let headline = "";
    let sub = "";
    let starsHtml = "";
    let primary = "";
    const answered = S.items.slice(0, S.i + 1);
    if (S.mode === "stop") {
      const n = S.items[0].n;
      const v = S.stopStars[n] || 0;
      starsHtml = `<div class="res-stars" aria-label="${v} 星">${[0, 1, 2].map((k) => `<i class="${k < v ? "is-on" : ""}" style="--d:${k * 0.25}s">★</i>`).join("")}</div>`;
      headline = v === 3 ? "三星通关" : v > 0 ? "过关" : "再接再厉";
      sub = v === 3 ? "本难吃透了。" : "回到本难导读，对照「知识点」「难点」再来一次。";
      const hasNext = n < steps.length;
      primary = `<button type="button" class="q-btn is-primary" data-qa="again">再闯一次</button>${hasNext ? `<button type="button" class="q-btn" data-qa="nextstop" data-n="${n + 1}">闯下一难</button>` : ""}`;
    } else if (S.mode === "march") {
      const doneAll = !dead && S.stopsDone >= new Set(S.items.map((x) => x.n)).size;
      if (doneAll) {
        const before = progress.load().stats.marches || 0;
        progress.addStat("marches", 1);
        if (before < MARCH_BONUS_TIMES) {
          progress.addStat("merit", 30);
          S.merit += 30;
        }
      }
      headline = doneAll ? "长征告捷" : "金箍棒折了";
      sub = doneAll ? `连闯 ${S.stopsDone} 难，通过 ${S.stopsCleared} 难。` : `闯到第 ${S.items[Math.min(S.i, S.items.length - 1)].n} 难，通过 ${S.stopsCleared} 难；错题已收入错题本。`;
      starsHtml = `<div class="res-lives">${livesHtml() || ""}</div>`;
      primary = `<button type="button" class="q-btn is-primary" data-qa="march">再来一程</button>`;
    } else if (S.mode === "practice") {
      headline = `答对 ${S.right} / ${answered.length}`;
      sub = "练习不计星级和功德，可回导读或原文对照。";
      primary = `<button type="button" class="q-btn is-primary" data-qa="close">回到复习</button>`;
    } else {
      headline = `答对 ${S.right} / ${answered.length}`;
      const d = progress.load();
      const leftMiss = Object.keys(d.miss || {}).length;
      const leftLegacy = Object.keys(d.wrong).length;
      const remaining = [leftMiss && `${leftMiss} 道错题`, leftLegacy && `${leftLegacy} 难按难复习`].filter(Boolean).join("、");
      sub = S.title !== "错题本"
        ? "随机速答只用来练手，不计星级和功德。"
        : remaining ? `还剩 ${remaining}，再来一轮。` : "错题本已清空。";
      primary = `<button type="button" class="q-btn is-primary" data-qa="review">再来一轮</button>`;
    }
    const fresh = checkBadges();
    const badgeHtml = fresh.length
      ? `<ul class="res-badges">${fresh.map((b) => `<li><span class="badge-seal">${b.mark}</span>${esc(b.name)}</li>`).join("")}</ul>`
      : "";
    overlay.innerHTML = `
      <div class="quest-card is-result" role="document">
        <header class="quest-head"><span class="quest-mode">${esc(S.title)}</span><button type="button" class="quest-close" data-qa="close" aria-label="关闭">×</button></header>
        <h3 id="quest-title" class="res-title">${headline}</h3>
        ${starsHtml}
        <p class="res-sub">${esc(sub)}</p>
        <div class="res-stats"><span>本局功德 <b>+${S.merit}</b></span><span>答对 <b>${S.right}</b></span><span>最长连对 <b>${S.best}</b></span></div>
        ${badgeHtml}
        <div class="res-actions">${primary}<button type="button" class="q-btn" data-qa="close">回到导读</button></div>
      </div>`;
    S.lockUntil = performance.now() + LOCK_MS;
    const btn = overlay.querySelector(".q-btn.is-primary");
    if (btn) btn.focus({ preventScroll: true });
    refreshAll();
  }

  /* —— 事件 —— */
  overlay.addEventListener("click", (e) => {
    const t = e.target;
    if (t === overlay) return;
    const opt = t.closest(".opt");
    if (opt) {
      answer(Number(opt.dataset.k));
      return;
    }
    const qa = t.closest("[data-qa]");
    if (!qa) return;
    const act = qa.dataset.qa;
    if (act !== "close" && act !== "next" && act !== "guide" && act !== "read" && S && performance.now() < S.lockUntil) return;
    if (act === "close") close();
    else if (act === "next") next();
    else if (act === "guide") {
      const n = Number(qa.dataset.n);
      close(() => {
        if (n) app.openStopN(n);
        if (app.setTab) app.setTab("stop");
      });
    } else if (act === "read") {
      const ch = Number(qa.dataset.ch);
      close(() => {
        if (ch && window.XIYOU_READER) window.XIYOU_READER.openChapter(ch);
      });
    }
    else if (act === "again") start("stop", S.items[0].n);
    else if (act === "nextstop") start("stop", Number(qa.dataset.n));
    else if (act === "march") start("march");
    else if (act === "review") start("review");
  });

  document.addEventListener("keydown", (e) => {
    if (!S || e.isComposing) return;
    /* 长按不重复触发：否则按住 Enter 会连续「下一题」并替你作答 */
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "Tab") {
      const f = [...overlay.querySelectorAll("button:not([disabled])")];
      if (!f.length) return;
      const firstEl = f[0];
      const lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const idx = "1234".indexOf(e.key);
    const letter = "abcd".indexOf(e.key.toLowerCase());
    const k = idx >= 0 ? idx : letter;
    if (k >= 0 && !S.answered && overlay.querySelector(`.opt[data-k="${k}"]`)) {
      e.preventDefault();
      answer(k);
    }
  });

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-quest-n]");
    if (trigger) {
      const n = Number(trigger.dataset.questN) || steps[app.getIndex()].n;
      start("stop", n);
    }
  });

  if (body) {
    body.addEventListener("click", (e) => {
      const cell = e.target.closest(".qcell");
      if (cell) {
        app.openStopN(Number(cell.dataset.n));
        return;
      }
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "stop") start("stop");
      else if (act === "march") start("march");
      else if (act === "review") start("review");
      else if (act === "reset") {
        confirmDialog({
          message: "重置全部闯关星级、徽章、功德和图鉴收集？阅读记录会保留，但之前读过的难次不再自动算入图鉴，重新读到或走到才会收集。",
          okLabel: "重置",
          danger: true,
          onOk: () => {
            progress.resetGame();
            refreshAll();
            if (window.XIYOU_DEX) window.XIYOU_DEX.sync();
          }
        });
      }
    });
  }
  if (hud.root) hud.root.addEventListener("click", () => app.setTab("quest"));

  app.on("tab", (tab) => {
    panelActive = tab === "quest";
    if (panelActive) renderPanel();
  });
  app.on("arrive", () => {
    refreshDetailStars();
    if (panelActive) renderPanel();
  });

  /* 页内确认框：取代 window.confirm（不阻塞、可键盘操作、与整体样式一致）。默认焦点在「取消」。 */
  function confirmDialog({ message, okLabel = "确定", danger = false, onOk }) {
    const prevFocus = document.activeElement;
    const shell = document.getElementById("atlas-shell");
    const wasInert = shell ? shell.inert : false;
    const hadOpen = document.body.classList.contains("quest-open");
    const layer = document.createElement("div");
    layer.className = "confirm-layer";
    layer.innerHTML = `
      <div class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-msg">
        <p id="confirm-msg">${esc(message)}</p>
        <div class="confirm-actions">
          <button type="button" class="q-btn" data-c="no">取消</button>
          <button type="button" class="q-btn is-primary${danger ? " is-danger" : ""}" data-c="yes">${esc(okLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(layer);
    document.body.classList.add("quest-open");
    if (shell) shell.inert = true;
    const [no, yes] = layer.querySelectorAll("button");
    no.focus({ preventScroll: true });
    function done(ok) {
      document.removeEventListener("keydown", onKey, true);
      layer.remove();
      if (!hadOpen) document.body.classList.remove("quest-open");
      if (shell) shell.inert = wasInert;
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
      if (ok && typeof onOk === "function") onOk();
    }
    function onKey(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        done(false);
      } else if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        (document.activeElement === no ? yes : no).focus();
      } else if (e.repeat) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    document.addEventListener("keydown", onKey, true);
    layer.addEventListener("click", (e) => {
      if (e.target === layer) done(false);
      else if (e.target === no) done(false);
      else if (e.target === yes) done(true);
    });
  }

  window.XIYOU_QUEST = { start, startPractice, toast, refresh: refreshAll, checkBadges, BADGES, confirm: confirmDialog };
  refreshAll();
  checkBadges();
})();
