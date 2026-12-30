(function () {
  "use strict";

  const TEXT_BASE = "text";
  const WIKISOURCE = "https://zh.wikisource.org/wiki/西遊記";
  const VARIANT_KEY = "xiyou-reader-variant";
  const PREFS_KEY = "xiyou-reader-prefs";
  const cache = new Map();
  let indexData = null;
  const narrow = matchMedia("(max-width: 820px)");
  const isAndroidApp = document.documentElement.hasAttribute("data-tauri") &&
    /Android/i.test(navigator.userAgent);
  // 手机端没有物理键盘，不显示「← → 翻回 · Esc 关闭」提示。
  const touchOnly = () =>
    document.documentElement.dataset.platform === "android" ||
    matchMedia("(hover: none) and (pointer: coarse)").matches;
  let mode = "toc";
  let request = 0;
  let loadedChapter = null;
  let scrollTimer;
  let currentTocButton = null;
  let chapterN = 1;
  let lastFocus = null;
  let variant = loadVariant(); // "s" simplified | "t" traditional
  const prefs = loadPrefs();

  function loadVariant() {
    try {
      const v = localStorage.getItem(VARIANT_KEY);
      if (v === "t" || v === "s") return v;
      const saved = window.XIYOU_PROGRESS && window.XIYOU_PROGRESS.load().meta.lastVariant;
      if (saved === "t" || saved === "s") return saved;
    } catch (_) {}
    return "s";
  }

  function saveVariant(v) {
    variant = v;
    try {
      localStorage.setItem(VARIANT_KEY, v);
    } catch (_) {}
  }

  function loadPrefs() {
    const fallback = { size: "m", line: "m", theme: "paper" };
    try {
      const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
      return {
        size: raw.size === "s" || raw.size === "l" ? raw.size : "m",
        line: raw.line === "s" || raw.line === "l" ? raw.line : "m",
        theme: raw.theme === "night" || raw.theme === "eye" ? raw.theme : "paper"
      };
    } catch (_) {
      return fallback;
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
    applyPrefs();
  }

  function applyPrefs() {
    if (!el.overlay) return;
    el.overlay.dataset.size = prefs.size;
    el.overlay.dataset.line = prefs.line;
    el.overlay.dataset.theme = prefs.theme;
    if (el.prefs) {
      el.prefs.querySelectorAll("[data-pref]").forEach((btn) => {
        const [key, val] = btn.dataset.pref.split(":");
        btn.setAttribute("aria-pressed", String(prefs[key] === val));
        btn.classList.toggle("is-active", prefs[key] === val);
      });
    }
  }

  function updateVariant(shown) {
    const next = shown === "s" ? "繁体" : "简体";
    const label = variantLabel(shown);
    el.btnVariant.textContent = label[0];
    el.btnVariant.setAttribute("aria-label", `当前${label}，切换到${next}`);
    el.btnVariant.title = `切换到${next}`;
  }

  function chapterRel(n, v) {
    const file = String(n).padStart(3, "0") + ".txt";
    return (v === "t" ? "chapters-orig/" : "chapters/") + file;
  }

  const el = {
    overlay: null,
    title: null,
    meta: null,
    body: null,
    toc: null,
    btnPrev: null,
    btnNext: null,
    btnClose: null,
    btnVariant: null,
    prefs: null,
  };

  function markOpen() {
    if (el.overlay.open) return;
    lastFocus = document.activeElement;
    document.dispatchEvent(new Event("xiyou:reader-open"));
    setTocVisible(!narrow.matches);
    el.overlay.showModal();
    document.body.classList.add("reader-open");
    // Android 应用的系统返回键通过 WebView 历史关闭阅读器。
    if (isAndroidApp && !history.state?.xiyouReader) {
      history.pushState({ ...history.state, xiyouReader: true }, "");
    }
  }

  function ensureDom() {
    if (el.overlay) return;
    const root = document.createElement("dialog");
    root.id = "reader-overlay";
    root.setAttribute("aria-label", "西游记离线全文");
    root.innerHTML = `
      <div class="reader-panel">
        <header class="reader-bar">
          <div class="reader-bar-left">
            <button type="button" class="reader-close" id="reader-close" autofocus aria-label="关闭">×</button>
            <div class="reader-heading">
              <h2 id="reader-title">西游记</h2>
              <p id="reader-meta" class="reader-meta"></p>
              <p class="reader-sources">
                <a id="reader-source" target="_blank" rel="noopener noreferrer"></a>
                <a href="licenses.html#text-sources">正文许可与整理说明</a>
              </p>
            </div>
          </div>
          <div class="reader-bar-right">
            <button type="button" class="reader-nav-btn" id="reader-variant" title="切换为繁体原文" aria-label="当前简体，点击切繁体">简</button>
            <button type="button" class="reader-nav-btn" id="reader-prefs-toggle" aria-expanded="false" aria-controls="reader-prefs">阅读设置</button>
            <button type="button" class="reader-nav-btn" id="reader-toc" aria-controls="reader-toc-pane" aria-expanded="false">目录</button>
            <button type="button" class="reader-nav-btn" id="reader-back-guide">回导读</button>
            <button type="button" class="reader-nav-btn" id="reader-prev" aria-label="上一回">‹</button>
            <button type="button" class="reader-nav-btn" id="reader-next" aria-label="下一回">›</button>
          </div>
        </header>
        <div id="reader-prefs" class="reader-prefs" hidden>
          <div class="reader-pref-group" role="group" aria-label="字号">
            <span>字号</span>
            <button type="button" data-pref="size:s">小</button>
            <button type="button" data-pref="size:m">中</button>
            <button type="button" data-pref="size:l">大</button>
          </div>
          <div class="reader-pref-group" role="group" aria-label="行距">
            <span>行距</span>
            <button type="button" data-pref="line:s">紧</button>
            <button type="button" data-pref="line:m">标准</button>
            <button type="button" data-pref="line:l">松</button>
          </div>
          <div class="reader-pref-group" role="group" aria-label="阅读主题">
            <span>主题</span>
            <button type="button" data-pref="theme:paper">宣纸</button>
            <button type="button" data-pref="theme:eye">护眼</button>
            <button type="button" data-pref="theme:night">夜间</button>
          </div>
        </div>
        <div class="reader-body-wrap">
          <nav aria-label="回目目录" class="reader-toc" id="reader-toc-pane"></nav>
          <article class="reader-article" id="reader-article" tabindex="0">
            <pre id="reader-body" class="reader-text"></pre>
            <button type="button" id="reader-retry" class="reader-nav-btn" hidden>重试</button>
          </article>
        </div>
      </div>`;
    document.body.appendChild(root);
    el.overlay = root;
    el.title = root.querySelector("#reader-title");
    el.meta = root.querySelector("#reader-meta");
    el.source = root.querySelector("#reader-source");
    el.body = root.querySelector("#reader-body");
    el.article = root.querySelector("#reader-article");
    el.article.addEventListener("scroll", () => {
      if (!loadedChapter) return;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(rememberRead, 300);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) rememberRead();
    });
    el.btnToc = root.querySelector("#reader-toc");
    el.retry = root.querySelector("#reader-retry");
    el.toc = root.querySelector("#reader-toc-pane");
    el.btnPrev = root.querySelector("#reader-prev");
    el.btnNext = root.querySelector("#reader-next");
    el.btnClose = root.querySelector("#reader-close");
    el.btnVariant = root.querySelector("#reader-variant");
    el.prefs = root.querySelector("#reader-prefs");
    el.btnPrefs = root.querySelector("#reader-prefs-toggle");
    el.btnPrefs.addEventListener("click", () => {
      const open = el.prefs.hidden;
      el.prefs.hidden = !open;
      el.btnPrefs.setAttribute("aria-expanded", String(open));
      root.querySelector(".reader-panel").classList.toggle("is-prefs", open);
    });
    el.prefs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pref]");
      if (!btn) return;
      const [key, val] = btn.dataset.pref.split(":");
      prefs[key] = val;
      savePrefs();
    });
    applyPrefs();

    el.btnClose.addEventListener("click", close);
    const backGuide = root.querySelector("#reader-back-guide");
    if (backGuide) backGuide.addEventListener("click", close);
    root.addEventListener("click", (e) => {
      if (e.target === root) close();
    });
    root.addEventListener("cancel", (e) => {
      e.preventDefault();
      close();
    });
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
    el.btnToc.addEventListener("click", () => {
      if (mode === "toc") setTocVisible(el.toc.hidden);
      else openToc();
    });
    el.btnVariant.addEventListener("click", () => {
      const position = loadedChapter ? scrollFraction() : 0;
      saveVariant(el.btnVariant.textContent === "简" ? "t" : "s");
      if (mode === "chapter") openChapter(chapterN, { position });
      else if (mode === "toc") openToc();
    });
    updateVariant(variant);
    el.btnPrev.addEventListener("click", () => {
      if (chapterN > 1) openChapter(chapterN - 1);
    });
    el.btnNext.addEventListener("click", () => {
      if (chapterN < 100) openChapter(chapterN + 1);
    });
    root.addEventListener("keydown", (e) => {
      if (mode !== "chapter" || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft" && chapterN > 1) {
        e.preventDefault();
        openChapter(chapterN - 1);
      } else if (e.key === "ArrowRight" && chapterN < 100) {
        e.preventDefault();
        openChapter(chapterN + 1);
      }
    });
  }

  function setTocVisible(visible) {
    el.toc.hidden = !visible;
    el.btnToc.setAttribute("aria-expanded", String(visible));
    el.overlay.classList.toggle("has-toc", visible);
    if (visible) currentTocButton?.scrollIntoView({ block: "nearest" });
  }

  async function loadIndex() {
    if (indexData) return indexData;
    const res = await fetch(`${TEXT_BASE}/index.json`);
    if (!res.ok) throw new Error("未找到本地全文索引 text/index.json");
    indexData = await res.json();
    return indexData;
  }

  async function loadText(rel) {
    if (cache.has(rel)) return cache.get(rel);
    const res = await fetch(`${TEXT_BASE}/${rel}`);
    if (!res.ok) throw new Error(`无法加载 ${rel}`);
    const text = await res.text();
    cache.set(rel, text);
    return text;
  }

  function canonTitle(n) {
    const c = (window.XIYOU_CANON && window.XIYOU_CANON.chapters || []).find((x) => x.n === n);
    return c ? c.title : "";
  }

  function renderTocList(activeN) {
    if (!el.toc.firstElementChild) {
      const list = document.createElement("ul");
      for (const { n, title } of window.XIYOU_CANON.chapters) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        const num = document.createElement("span");
        const name = document.createElement("span");
        btn.type = "button";
        num.className = "rt-n";
        num.textContent = "第" + n + "回";
        name.className = "rt-t";
        name.textContent = title;
        btn.append(num, name);
        btn.addEventListener("click", () => {
          openChapter(n);
          if (narrow.matches) el.article.focus();
        });
        li.appendChild(btn);
        list.appendChild(li);
      }
      el.toc.appendChild(list);
    }
    currentTocButton?.classList.remove("is-current");
    currentTocButton?.removeAttribute("aria-current");
    currentTocButton = el.toc.firstElementChild.children[activeN - 1].firstElementChild;
    currentTocButton.classList.add("is-current");
    currentTocButton.setAttribute("aria-current", "true");
    if (!el.toc.hidden) currentTocButton.scrollIntoView({ block: "nearest" });
  }

  function setChrome(title, meta, showPager) {
    el.title.textContent = title;
    el.meta.textContent = meta;
    el.btnPrev.disabled = !showPager || chapterN <= 1;
    el.btnNext.disabled = !showPager || chapterN >= 100;
    el.btnPrev.style.visibility = showPager ? "" : "hidden";
    el.btnNext.style.visibility = showPager ? "" : "hidden";
  }

  function variantLabel(v) {
    return v === "s" ? "简体" : "繁体";
  }

  async function loadChapter(n, preferred) {
    try {
      return { text: await loadText(chapterRel(n, preferred)), shown: preferred };
    } catch (err) {
      if (preferred === "s") throw err;
      return { text: await loadText(chapterRel(n, "s")), shown: "s" };
    }
  }

  function begin(nextMode, title, showPager) {
    ensureDom();
    rememberRead();
    loadedChapter = null;
    mode = nextMode;
    markOpen();
    el.btnVariant.disabled = false;
    updateVariant(variant);
    setChrome(title, "", showPager);
    const sourceChapter = mode === "chapter" ? chapterN : null;
    el.source.href = sourceChapter ? `${WIKISOURCE}/第${String(sourceChapter).padStart(3, "0")}回` : WIKISOURCE;
    el.source.textContent = sourceChapter ? `维基文库 · 第${sourceChapter}回` : "维基文库 · 全书";
    el.retry.hidden = true;
    el.body.textContent = "载入中…";
    el.article.scrollTop = 0;
    return ++request;
  }

  function showError(message, retry) {
    el.body.textContent = message;
    el.retry.hidden = false;
    el.retry.onclick = retry;
  }

  async function openToc() {
    const reading = begin("toc", "西游记 · 目录", false);
    renderTocList(chapterN);
    setTocVisible(true);
    try {
      const data = await loadIndex();
      if (reading !== request) return;
      el.meta.textContent = `${data.sourceZh} · ${variantLabel(variant)} · 共 ${data.chapters.length} 回`;
      el.body.textContent = "点选回目阅读全文，简、繁显示使用同一底本。本站把陈光蕊与江流儿的故事列为第9回，部分整理本列作第8回后的附录。练习中的回数按本站底本标注。";
    } catch (_) {
      if (reading !== request) return;
      showError("目录索引暂不可用，可直接选择回目或重试。", openToc);
    }
  }

  function rememberRead() {
    clearTimeout(scrollTimer);
    if (!loadedChapter) return;
    const scroll = Math.floor(el.article.scrollTop);
    if (scroll === loadedChapter.savedScroll) return;
    loadedChapter.savedScroll = scroll;
    window.XIYOU_PROGRESS.remember({
      lastChapter: loadedChapter.n,
      lastScroll: scroll,
      lastVariant: loadedChapter.variant
    });
  }

  function scrollFraction() {
    return el.article.scrollTop / Math.max(1, el.article.scrollHeight - el.article.clientHeight);
  }

  async function openChapter(n, opts) {
    const saved = opts?.restore ? window.XIYOU_PROGRESS.load().meta : null;
    chapterN = Math.max(1, Math.min(100, n));
    const chapter = chapterN;
    const preferred = opts?.preferred ?? (saved?.lastVariant || variant);
    const title = "第" + chapter + "回　" + canonTitle(chapter);
    const reading = begin("chapter", title, true);
    if (narrow.matches) setTocVisible(false);
    renderTocList(chapter);
    try {
      const { text, shown } = await loadChapter(chapter, preferred);
      if (reading !== request) return;
      updateVariant(shown);
      el.meta.textContent = shown === preferred
        ? `${variantLabel(shown)}${touchOnly() ? "" : " · ← → 翻回 · Esc 关闭"}`
        : "繁体暂不可用，当前显示简体";
      el.body.textContent = text;
      if (shown !== preferred) {
        el.retry.hidden = false;
        el.retry.onclick = () => openChapter(chapter, { preferred, position: scrollFraction() });
      }
      window.XIYOU_PROGRESS.set("chapters", chapter, true);
      loadedChapter = { n: chapter, variant: shown };
      if (opts?.position != null) {
        el.article.scrollTop = opts.position * (el.article.scrollHeight - el.article.clientHeight);
      } else if (saved?.lastChapter === chapter) {
        el.article.scrollTop = saved.lastScroll || 0;
      }
      rememberRead();
    } catch (_) {
      if (reading !== request) return;
      showError("这一回暂不可用。请恢复连接后重试，或返回目录选择已缓存的回目。", () => openChapter(chapter, opts));
    }
  }

  function close() {
    if (!el.overlay?.open) return;
    request++;
    rememberRead();
    loadedChapter = null;
    el.overlay.close();
    document.body.classList.remove("reader-open");
    if (window.XIYOU_APP && window.XIYOU_APP.refreshProgress) window.XIYOU_APP.refreshProgress();
    lastFocus?.focus();
    lastFocus = null;
    // 由按钮 / 遮罩关闭时撤掉 markOpen 压入的记录；由返回键触发时该记录已被弹出。
    if (isAndroidApp && history.state?.xiyouReader) history.back();
  }

  if (isAndroidApp) {
    window.addEventListener("popstate", () => {
      if (el.overlay?.open && !history.state?.xiyouReader) close();
    });
  }

  window.XIYOU_READER = {
    openToc,
    openChapter,
    close,
  };

  document.addEventListener("DOMContentLoaded", () => {
    const btnFull = document.getElementById("btn-open-text");
    if (btnFull) btnFull.addEventListener("click", () => openToc());
  });
})();
