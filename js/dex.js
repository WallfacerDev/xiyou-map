/* 图鉴：妖魔 / 神佛 / 法宝。在某难停留片刻、读过或通关对应难次即解锁（拖滑块掠过不算）。 */
(function () {
  "use strict";

  const app = window.XIYOU_APP;
  const progress = window.XIYOU_PROGRESS;
  const data = window.XIYOU_BESTIARY;
  if (!app || !progress || !data) return;

  const steps = app.steps;
  const body = document.getElementById("dex-body");
  const items = data.items;
  const KIND_NAME = Object.fromEntries(data.kinds.map((k) => [k.id, k.label]));
  const RARE_NAME = { 1: "常见", 2: "稀有", 3: "传说" };
  const REL = window.XIYOU_RELATIONS;
  const RELG = window.XIYOU_RELGRAPH;
  let filter = "all";
  let view = "cards";
  let selected = "";
  let openId = "";
  let active = false;
  let reviewMode = false;
  let relFilter = "all";
  let dwellTimer = 0;
  const DWELL_MS = 2200;

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const stepOf = (n) => steps.find((s) => s.n === n);
  const chapterOfSrc = (src) => {
    const m = String(src || "").match(/第(\d+)回/);
    return m ? Number(m[1]) : 0;
  };
  const srcBtn = (src) => {
    const ch = chapterOfSrc(src);
    return ch
      ? `<button type="button" class="text-btn" data-read-ch="${ch}">${esc(src)}</button>`
      : `<small>${esc(src)}</small>`;
  };

  /* 走到、读过或通关的难次集合（重置闯关之前的阅读记录不算） */
  function reachedOf(d, arrivedN) {
    const since = d.meta.resetAt || 0;
    const reached = new Set(Object.entries(d.ordeals).filter(([, t]) => t > since).map(([n]) => Number(n)));
    Object.keys(d.stars).forEach((n) => reached.add(Number(n)));
    if (arrivedN) reached.add(arrivedN);
    return reached;
  }

  /* 把已读、已通关、停留过的难次对应的条目全部解锁；announce 为 true 时提示新解锁。
     重置闯关之前的阅读记录不再触发解锁，重新读到或走到才会收集。 */
  function sync(announce, arrivedN) {
    const d = progress.load();
    const reached = reachedOf(d, arrivedN);
    const fresh = items.filter((it) => reached.has(it.n) && !d.dex[it.id]);
    fresh.forEach((it) => progress.put("dex", it.id, 1));
    if (fresh.length && announce && window.XIYOU_QUEST) {
      const top = fresh.slice().sort((a, b) => b.rare - a.rare)[0];
      window.XIYOU_QUEST.toast({
        kind: "dex",
        mark: KIND_NAME[top.k][0],
        title: fresh.length === 1 ? `图鉴新增「${top.name}」` : `图鉴新增 ${fresh.length} 项`,
        text: fresh.length === 1 ? `${KIND_NAME[top.k]} · ${RARE_NAME[top.rare]} · ${top.sub}` : fresh.map((f) => f.name).join("、")
      });
    }
    markPins(progress.load());
    if (window.XIYOU_QUEST) {
      window.XIYOU_QUEST.refresh();
      if (fresh.length) window.XIYOU_QUEST.checkBadges();
    }
    if (active) render();
    return fresh;
  }

  function markPins(d) {
    const byN = new Map();
    items.forEach((it) => {
      if (d.dex[it.id]) byN.set(it.n, (byN.get(it.n) || 0) + 1);
    });
    app.pinEls().forEach((g, i) => g.classList.toggle("has-dex", byN.has(steps[i].n)));
  }

  /* 查阅时直接显示名称；收集进度仍按走到、读过或通关计算。 */
  function unlockedFn() {
    return () => true;
  }

  /* 卡片里的「相关人物」：查阅时直接显示名称 */
  function relBlock(it, d) {
    if (!REL) return "";
    const open = unlockedFn(d);
    const list = REL.of(it.id);
    if (!list.length) return "";
    const rows = list
      .map((r) => {
        const ok = open(r.other.id);
        const name = !ok
          ? `<span class="rg-chip is-locked">？？？</span>`
          : r.other.dex
            ? `<button type="button" class="rg-chip kind-${r.other.k}" data-relgo="${r.other.id}">${esc(r.other.name)}</button>`
            : `<span class="rg-chip kind-${r.other.k}">${esc(r.other.name)}</span>`;
        return `<li><b class="rg-ty t-${r.type}">${esc(r.text)}</b>${name}${srcBtn(r.src)}</li>`;
      })
      .join("");
    return `<ul class="dex-rel" aria-label="相关人物">${rows}</ul>`;
  }

  function charOf(it) {
    const chars = (window.XIYOU_GUIDE && window.XIYOU_GUIDE.characters) || [];
    return chars.find((c) => c.id === it.id || c.nameZh === it.name || (c.aliasZh || "").includes(it.name) || it.name.includes(c.nameZh)) || null;
  }

  function card(it, d) {
    const got = Boolean(d.dex[it.id]);
    const open = openId === it.id;
    const stars = "◆".repeat(it.rare) + "◇".repeat(3 - it.rare);
    const step = stepOf(it.n);
    const ch = charOf(it);
    const deep = window.XIYOU_GUIDE && window.XIYOU_GUIDE.deep && window.XIYOU_GUIDE.deep[it.n];
    const exam = deep && deep.exam && deep.exam[0] ? `<p class="dex-exam"><b>考点</b>${esc(deep.exam[0])}</p>` : "";
    const alias = ch && ch.aliasZh ? `<p class="dex-src">别称：${esc(ch.aliasZh)}</p>` : "";
    const origin = ch && ch.originZh ? `<p>${esc(ch.originZh)}</p>` : "";
    const collect = got ? "已收集" : `未收集 · 读第${it.n}难可收入`;
    return `<li class="dex-card kind-${it.k} r${it.rare}${open ? " is-open" : ""}${got ? "" : " is-pending"}">
      <button type="button" data-id="${it.id}" aria-expanded="${open}">
        <span class="dex-art">${esc(it.name[0])}</span>
        <b>${esc(it.name)}</b>
        <small>${esc(it.sub)} · ${collect}</small>
        <em class="dex-rare" title="${RARE_NAME[it.rare]}">${stars}</em>
      </button>
      ${open ? `<div class="dex-detail">${alias}${origin}<p>${esc(it.desc)}</p><p class="dex-src">${KIND_NAME[it.k]} · ${RARE_NAME[it.rare]} · 关联难次第${it.n}难「${esc(step.name)}」 · 第${step.chapter}回</p>${exam}${relBlock(it, d)}<div class="dex-actions"><button type="button" class="q-btn" data-goto="${it.n}">打开本难</button><button type="button" class="q-btn" data-read-ch="${step.chapter}">读第${step.chapter}回</button><button type="button" class="q-btn" data-quest-n="${it.n}">闯本难</button></div></div>` : ""}
    </li>`;
  }

  function render() {
    if (!body) return;
    const d = progress.load();
    const total = items.length;
    const got = items.filter((it) => d.dex[it.id]).length;
    const chips = [{ id: "all", label: "全部" }, ...data.kinds]
      .map((k) => {
        const list = k.id === "all" ? items : items.filter((it) => it.k === k.id);
        const g = list.filter((it) => d.dex[it.id]).length;
        return `<button type="button" class="dex-chip${filter === k.id ? " is-active" : ""}" data-filter="${k.id}" aria-pressed="${filter === k.id}">${k.label}<small>${g}/${list.length}</small></button>`;
      })
      .join("");
    const list = items
      .filter((it) => filter === "all" || it.k === filter)
      .filter((it) => !reviewMode || d.dex[it.id])
      .slice()
      .sort((a, b) => a.n - b.n);
    const hasGraph = Boolean(REL && RELG);
    const views = hasGraph
      ? `<div class="dex-views" role="group" aria-label="图鉴视图"><button type="button" class="dex-chip${view === "cards" ? " is-active" : ""}" data-view="cards" aria-pressed="${view === "cards"}">图鉴</button><button type="button" class="dex-chip${view === "graph" ? " is-active" : ""}" data-view="graph" aria-pressed="${view === "graph"}">关系图</button></div>`
      : "";
    const modes = view === "cards"
      ? `<div class="dex-views" role="group" aria-label="图鉴查阅范围"><button type="button" class="dex-chip${!reviewMode ? " is-active" : ""}" data-learn="explore" aria-pressed="${!reviewMode}">全部可查</button><button type="button" class="dex-chip${reviewMode ? " is-active" : ""}" data-learn="review" aria-pressed="${reviewMode}">只看已收集</button></div>`
      : "";
    const head = `
      <div class="dex-head">
        <div class="dex-meter"><b>${got}</b><span>/ ${total} 已收集</span><i style="--p:${Math.round((got / total) * 100)}%"></i></div>
        <p class="dex-tip">名称和出处可以直接查阅。走到、读过或通关一难后，对应条目会计入收集。</p>
      </div>
      ${modes}
      ${views}`;
    if (view === "graph" && hasGraph) {
      body.innerHTML = `${head}<div class="rg-body">${RELG.html({ isUnlocked: unlockedFn(d), selected, filterType: relFilter })}</div>`;
      const node = selected && body.querySelector(`[data-gnode="${selected}"]`);
      if (node && typeof node.scrollIntoView === "function") {
        node.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      return;
    }
    body.innerHTML = `${head}
      <div class="dex-chips" role="group" aria-label="图鉴分类">${chips}</div>
      <ul class="dex-grid">${list.map((it) => card(it, d)).join("")}</ul>`;
  }

  /* 从关系跳到图鉴卡片 */
  function goCard(id) {
    const known = items.some((it) => it.id === id);
    if (!known) {
      view = "graph";
      selected = id;
      render();
      return;
    }
    view = "cards";
    filter = "all";
    if (reviewMode && !progress.load().dex[id]) reviewMode = false;
    openId = id;
    render();
    const el = body.querySelector(`[data-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      el.focus({ preventScroll: true });
    }
  }

  if (body) {
    body.addEventListener("click", (e) => {
      const vbtn = e.target.closest("[data-view]");
      if (vbtn) {
        view = vbtn.dataset.view;
        render();
        return;
      }
      const learn = e.target.closest("[data-learn]");
      if (learn) {
        reviewMode = learn.dataset.learn === "review";
        render();
        return;
      }
      const relF = e.target.closest("[data-rel-filter]");
      if (relF) {
        relFilter = relF.dataset.relFilter;
        render();
        return;
      }
      const gnode = e.target.closest("[data-gnode]");
      if (gnode) {
        const id = gnode.dataset.gnode;
        selected = selected === id ? "" : id;
        render();
        const el = body.querySelector(`[data-gnode="${id}"]`);
        if (el) el.focus({ preventScroll: true });
        return;
      }
      const relcard = e.target.closest("[data-relcard]");
      if (relcard) {
        goCard(relcard.dataset.relcard);
        return;
      }
      const relgo = e.target.closest("[data-relgo]");
      if (relgo) {
        goCard(relgo.dataset.relgo);
        return;
      }
      const chip = e.target.closest("[data-filter]");
      if (chip) {
        filter = chip.dataset.filter;
        openId = "";
        render();
        return;
      }
      const go = e.target.closest("[data-goto]");
      if (go) {
        app.openStopN(Number(go.dataset.goto));
        return;
      }
      const read = e.target.closest("[data-read-ch]");
      if (read && window.XIYOU_READER) {
        window.XIYOU_READER.openChapter(Number(read.dataset.readCh));
        return;
      }
      const c = e.target.closest("[data-id]");
      if (c) {
        openId = openId === c.dataset.id ? "" : c.dataset.id;
        render();
        const el = body.querySelector(`[data-id="${c.dataset.id}"]`);
        if (el) el.focus({ preventScroll: true });
      }
    });
  }

  /* 关系图里的 SVG 节点用键盘也能操作 */
  if (body) {
    body.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const g = e.target.closest && e.target.closest("g[data-gnode]");
      if (!g) return;
      e.preventDefault();
      g.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  }

  app.on("tab", (tab) => {
    active = tab === "dex";
    if (active) render();
  });
  /* 到达一难后停留 DWELL_MS 才算「走到」，快速拖动滑块不会一次解锁全部。 */
  app.on("arrive", (e) => {
    clearTimeout(dwellTimer);
    const n = app.steps[e.index].n;
    dwellTimer = setTimeout(() => {
      if (app.steps[app.getIndex()].n === n) sync(!e.initial, n);
    }, DWELL_MS);
  });

  function open(id) {
    if (!id) return;
    const d = progress.load();
    goCard(id);
  }

  window.XIYOU_DEX = { sync, render, open, isReview: () => reviewMode };
  sync(false);
})();
