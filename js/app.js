(function () {
  "use strict";

  // 供 CSS 区分 Android 平台（例如去掉点按灰框）。
  if (/Android/i.test(navigator.userAgent)) document.documentElement.dataset.platform = "android";

  const journey = window.XIYOU_JOURNEY;
  const canon = window.XIYOU_CANON;
  const steps = window.XIYOU_ORDEALS;
  const guide = window.XIYOU_GUIDE;
  if (!journey || !canon || !steps) return;


  let index = 0;
  let guideTab = "stop";
  let milestoneItems = [];
  let milestonesBuilt = false;
  let scrubRaf = 0;
  let pendingScrub = null;
  let searchHits = [];
  let searchSel = -1;
  const tabScroll = Object.create(null);
  const progress = window.XIYOU_PROGRESS;

  /* 对外接口：quest.js / dex.js / study.js 通过它挂接导航与进度。 */
  const hooks = {};
  function on(evt, fn) {
    (hooks[evt] ||= []).push(fn);
  }
  function emit(evt, payload) {
    (hooks[evt] || []).forEach((fn) => {
      try {
        fn(payload);
      } catch (err) {
        if (window.console) console.error("[xiyou]", evt, err);
      }
    });
  }
  function refreshProgressUI(data = progress.load()) {
    const count = Object.keys(data.ordeals).length;
    const readout = document.getElementById("progress-readout");
    if (readout) readout.textContent = `· 已读 ${count}/81`;
    milestoneItems.forEach((li, i) => {
      const read = Boolean(data.ordeals[String(steps[i].n)]);
      li.classList.toggle("is-read", read);
      const tog = li.querySelector(".read-toggle");
      if (tog) {
        tog.setAttribute("aria-pressed", String(read));
        tog.title = read ? "取消已读" : "标记已读";
      }
    });
    renderContinue(data);
  }

  function afterOrdealRead(data, announce) {
    refreshProgressUI(data);
    const dex = window.XIYOU_DEX;
    const quest = window.XIYOU_QUEST;
    const unlocked = dex?.sync(Boolean(announce));
    if (!dex) quest?.refresh();
    if (!unlocked?.length) quest?.checkBadges();
  }

  function reviewCount(data) {
    const miss = Object.keys((data && data.miss) || {}).length;
    return miss + Object.keys((data && data.wrong) || {}).length;
  }

  function renderContinue(data) {
    const bar = document.getElementById("continue-bar");
    if (!bar) return;
    data = data || progress.load();
    const lastN = data.meta.lastN;
    const lastChapter = data.meta.lastChapter;
    const pending = reviewCount(data);
    const currentN = steps[index] && steps[index].n;
    const showJourney = Number.isInteger(lastN) && lastN !== currentN;
    const showRead = Number.isInteger(lastChapter);
    const showReview = pending > 0;
    bar.classList.toggle("is-hidden", !(showJourney || showRead || showReview));
    const startBar = document.getElementById("start-bar");
    if (startBar) startBar.classList.toggle("is-hidden", Number.isInteger(lastN));
    const journeyBtn = bar.querySelector("[data-continue=journey]");
    const readBtn = bar.querySelector("[data-continue=read]");
    const reviewBtn = bar.querySelector("[data-continue=review]");
    if (journeyBtn) {
      journeyBtn.hidden = !showJourney;
      if (showJourney) journeyBtn.textContent = `上次读到 · 第${lastN}难`;
    }
    if (readBtn) {
      readBtn.hidden = !showRead;
      if (showRead) readBtn.textContent = `继续阅读 · 第${lastChapter}回`;
    }
    if (reviewBtn) {
      reviewBtn.hidden = !showReview;
      if (showReview) reviewBtn.textContent = `复习错题 · ${pending}`;
    }
  }

  const chronicleScroll = document.getElementById("chronicle-scroll");

  const el = {
    milestoneList: document.getElementById("milestone-list"),
    legendMeta: document.getElementById("legend-meta"),
    phaseRail: document.getElementById("phase-rail"),
    scrubber: document.getElementById("scrubber"),
    stepLabel: document.getElementById("step-label"),
    bubble: document.getElementById("scrubber-bubble"),
    bubbleText: document.getElementById("bubble-text"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    search: document.getElementById("inp-search"),
    searchEmpty: document.getElementById("search-empty"),
    searchResults: document.getElementById("search-results"),
    guideDeep: document.getElementById("guide-deep"),
    detailOneliner: document.getElementById("detail-oneliner"),
    phaseGuideBody: document.getElementById("phase-guide-body"),
    castGuideBody: document.getElementById("cast-guide-body"),
    bookGuideBody: document.getElementById("book-guide-body"),
  };

  el.scrubber.max = String(steps.length - 1);

  function stopMeta(n) {
    return (guide && guide.stops && guide.stops[n]) || null;
  }

  function deepCard(n) {
    return (guide && guide.deep && guide.deep[n]) || null;
  }

  function examClass(tag) {
    if (tag === "高频") return "is-hot";
    if (tag === "常考") return "is-mid";
    return "";
  }


  function panelOf(tab) {
    return tab === "exam" || tab === "phase" ? "study" : tab;
  }

  function markStarted() {
    const data = progress.load();
    if (Number.isInteger(data.meta.lastN)) return;
    if (progress.remember) progress.remember({ lastN: steps[index].n });
    renderContinue();
  }

  function setGuideTab(tab) {
    if (tab === "phase") tab = "study";
    if (chronicleScroll && guideTab) tabScroll[guideTab] = chronicleScroll.scrollTop;
    guideTab = tab;
    const panelName = panelOf(tab);
    document.querySelectorAll(".guide-tab").forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".guide-panel").forEach((panel) => {
      panel.classList.toggle("is-hidden", panel.dataset.panel !== panelName);
    });
    const studyPanel = document.getElementById("guide-panel-study");
    if (studyPanel && (tab === "exam" || tab === "study")) {
      studyPanel.setAttribute("aria-labelledby", tab === "exam" ? "tab-exam" : "tab-study");
    }
    if (tab === "exam" && window.XIYOU_STUDY && window.XIYOU_STUDY.setMode) window.XIYOU_STUDY.setMode("exam");
    if (tab === "study" && window.XIYOU_STUDY && window.XIYOU_STUDY.getMode && window.XIYOU_STUDY.getMode() === "exam" && window.XIYOU_STUDY.setMode) {
      window.XIYOU_STUDY.setMode("phase");
    }
    markStarted();
    if (tab === "cast") renderCastGuide();
    if (tab === "book") renderBookGuide();
    if (tab === "stop") setCurrentMilestone(index);
    emit("tab", tab);
    if (chronicleScroll) {
      chronicleScroll.scrollTop = Object.prototype.hasOwnProperty.call(tabScroll, tab) ? tabScroll[tab] : 0;
    }
  }

  function chapterOf(n) {
    return canon.chapters.find((c) => c.n === n);
  }

  function openLocalChapter(n) {
    if (window.XIYOU_READER) window.XIYOU_READER.openChapter(n);
  }

  function phaseOf(i) {
    return journey.phases.find((p) => i >= p.from && i <= p.to) || journey.phases[0];
  }

  function updateBubble() {
    const step = steps[index];
    el.bubbleText.textContent = `第${step.n}难 · ${step.name}`;
    el.bubble.classList.remove("is-hidden");
    const max = steps.length - 1;
    const pct = max === 0 ? 0 : index / max;
    el.bubble.style.left = `${pct * 100}%`;
  }

  function renderPhaseRail() {
    el.phaseRail.innerHTML = "";
    journey.phases.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "phase-rail-seg";
      btn.style.flex = String(p.to - p.from + 1);
      btn.style.background = p.color;
      btn.title = p.label;
      btn.setAttribute("aria-label", `跳到${p.label}`);
      btn.addEventListener("click", () => {
        goTo(p.from, { fly: true });
        setGuideTab("study");
        if (window.XIYOU_STUDY && window.XIYOU_STUDY.openPhase) window.XIYOU_STUDY.openPhase();
      });
      el.phaseRail.appendChild(btn);
    });
  }

  function buildMilestoneList() {
    if (milestonesBuilt || !el.milestoneList) return;
    el.milestoneList.innerHTML = "";
    milestoneItems = [];
    steps.forEach((step, i) => {
      const li = document.createElement("li");
      const ch = chapterOf(step.chapter);
      const short = ch ? ch.title.split(/\s+/)[0] : "";
      const sm = stopMeta(step.n);
      const hot = sm && (sm.examTag === "高频" || sm.examTag === "常考");
      const shown = examName(step);
      const alias = shown !== step.name ? ` · ${step.name}` : "";
      li.innerHTML = `<button type="button" class="read-toggle" aria-label="标记第${step.n}难已读" aria-pressed="false">✓</button><button type="button" class="milestone-jump" aria-label="打开第${step.n}难 ${step.name}"><span class="ev-yr">${hot ? '<i class="exam-dot" aria-hidden="true"></i>' : ""}第${step.n}难</span><span>${shown}<small class="ev-sub">${alias} · 第${step.chapter}回${short ? " " + short : ""}</small></span></button>`;
      li.querySelector(".milestone-jump").addEventListener("click", () => openStop(i));
      li.querySelector(".read-toggle").addEventListener("click", (e) => {
        e.stopPropagation();
        const data = progress.set("ordeals", step.n);
        afterOrdealRead(data, Boolean(data.ordeals[step.n]));
      });
      el.milestoneList.appendChild(li);
      milestoneItems.push(li);
    });
    milestonesBuilt = true;
    refreshProgressUI();
  }

  function setCurrentMilestone(i) {
    if (!milestonesBuilt) buildMilestoneList();
    milestoneItems.forEach((li, k) => li.classList.toggle("is-current", k === i));
    const list = el.milestoneList;
    const li = milestoneItems[i];
    if (!li.offsetParent) return;
    const top = li.offsetTop;
    const bottom = top + li.offsetHeight;
    const viewTop = list.scrollTop;
    const viewBottom = viewTop + list.clientHeight;
    if (top < viewTop || bottom > viewBottom) {
      list.scrollTop = top - list.clientHeight / 2 + li.offsetHeight / 2;
    }
  }

  function pinChronicleTop() {
    if (guideTab !== "stop") return;
    chronicleScroll.scrollTop = 0;
  }

  function renderDeep(step) {
    const deep = deepCard(step.n);
    if (!el.guideDeep) return;
    const academy = window.XIYOU_ACADEMY;
    const studyApi = window.XIYOU_STUDY;
    const academyLevel = studyApi && studyApi.getAcademyLevel ? studyApi.getAcademyLevel() : "junior";
    const stopTags = academy && academy.tagsFor ? academy.tagsFor(step.n, academyLevel) : [];
    const tagHtml = stopTags.length
      ? `<div class="academy-tags" aria-label="研读标签">${stopTags.map((tag) => `<button type="button" class="study-chip" data-academy-tag="${tag.id}" data-academy-level="${tag.level || "junior"}">${tag.label}</button>`).join("")}</div>`
      : "";
    if (!deep) {
      if (!tagHtml) {
        el.guideDeep.classList.add("is-hidden");
        el.guideDeep.innerHTML = "";
        return;
      }
      el.guideDeep.classList.remove("is-hidden");
      el.guideDeep.innerHTML = tagHtml;
      bindAcademyTags(el.guideDeep);
      return;
    }
    const exam = deep.exam || [];
    const answers = deep.answers || [];
    const examLis = exam.map((t) => `<li>${t}</li>`).join("");
    const knowLis = (deep.knowledge || []).map((t) => `<li>${t}</li>`).join("");
    const quizItems = exam
      .map((t, i) => {
        const points = Array.isArray(answers[i]) ? answers[i] : [];
        const pointLis = points.map((p) => `<li>${p}</li>`).join("");
        return `<details class="quiz-item">
        <summary>第 ${i + 1} 题 · ${t}</summary>
        ${pointLis ? `<p class="quiz-hint">对照得分点</p><ul>${pointLis}</ul>` : `<p class="quiz-hint">上方「知识点」「难点」已标出，对照自答。</p>`}
      </details>`;
      })
      .join("");
    const senior = deep.senior;
    const seniorHtml = senior
      ? `<details class="guide-block is-senior">
        <summary class="guide-kicker">高中进阶 · ${senior.title || "细读"}</summary>
        <p>${senior.close || ""}</p>
        ${senior.ask ? `<p class="senior-ask"><strong>讨论：</strong>${senior.ask}</p>` : ""}
        ${senior.link ? `<p class="senior-link"><strong>勾连：</strong>${senior.link}</p>` : ""}
      </details>`
      : "";
    el.guideDeep.classList.remove("is-hidden");
    el.guideDeep.innerHTML = `
      <h4>${deep.titleZh || step.name}<span class="exam-pill is-hot">导读</span></h4>
      ${tagHtml}
      <details class="guide-block" open>
        <summary class="guide-kicker">故事梗概</summary>
        <p>${deep.summaryZh || ""}</p>
      </details>
      ${deep.readZh ? `<details class="guide-block is-read" open>
        <summary class="guide-kicker">这一难怎么读</summary>
        <p>${deep.readZh}</p>
      </details>` : ""}
      ${deep.quoteZh ? `<details class="guide-block is-quote">
        <summary class="guide-kicker">原文依据</summary>
        <p>「${deep.quoteZh}」</p>
      </details>` : ""}
      <details class="guide-block is-knowledge" open>
        <summary class="guide-kicker">必记知识点</summary>
        <ul>${knowLis}</ul>
      </details>
      <details class="guide-block">
        <summary class="guide-kicker">常考问题</summary>
        <ul>${examLis}</ul>
      </details>
      ${
        exam.length
          ? `<details class="guide-quiz" open>
        <summary>自测 · ${exam.length} 题</summary>
        <div class="quiz-list">${quizItems}</div>
      </details>`
          : ""
      }
      <details class="guide-block is-pitfall">
        <summary class="guide-kicker">易混难点</summary>
        <p>${deep.pitfall || ""}</p>
      </details>
      <details class="guide-block is-think">
        <summary class="guide-kicker">想一想</summary>
        <p>${deep.think || ""}</p>
      </details>
      ${seniorHtml}`;
    el.guideDeep.querySelectorAll(".quiz-item").forEach((item) => {
      item.addEventListener("toggle", () => {
        const open = Boolean(el.guideDeep.querySelector(".quiz-item[open]"));
        el.guideDeep.classList.toggle("is-quizzing", open);
      });
    });
    bindAcademyTags(el.guideDeep);
  }

  function bindAcademyTags(root) {
    root.querySelectorAll("[data-academy-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const study = window.XIYOU_STUDY;
        if (!study) return;
        if (btn.dataset.academyLevel === "senior" && study.openSenior) study.openSenior({ ming: true });
        else if (study.openJunior) study.openJunior(btn.dataset.academyTag);
      });
    });
  }

  let phaseRenderedId = null;
  let castBuilt = false;
  let bookBuilt = false;

  function renderPhaseGuide() {
    if (!guide || !el.phaseGuideBody) return;
    const phase = phaseOf(index);
    if (phaseRenderedId === phase.id) return;
    phaseRenderedId = phase.id;
    const pg = guide.phases.find((p) => p.id === phase.id) || guide.phases[0];
    const items = (pg.mustKnow || [])
      .map((m) => `<li><button type="button" data-n="${m.n}">第${m.n}难 · ${m.label}</button></li>`)
      .join("");
    const from = steps[phase.from];
    const to = steps[phase.to];
    const people = ((window.XIYOU_STUDY && window.XIYOU_STUDY.phaseItems(phase)) || [])
      .map((it) => `<button type="button" class="study-chip" data-dex="${it.id}">${it.name}</button>`)
      .join("");
    el.phaseGuideBody.innerHTML = `
      <h3>${phase.label}</h3>
      <p class="theme-line">路线：第${from.n}难「${from.name}」→ 第${to.n}难「${to.name}」</p>
      <p class="theme-line"><strong>阶段主题：</strong>${pg.themeZh || ""}</p>
      <p class="theme-line">${pg.summaryZh || ""}</p>
      <h3 style="font-size:14px;margin-top:8px">本段必记</h3>
      <ul class="must-know-list">${items}</ul>
      <h3 style="font-size:14px;margin-top:8px">本段人物与法宝</h3>
      <div class="study-chips">${people || "本段暂无图鉴条目。"}</div>
      <p class="theme-line"><button type="button" class="q-btn" data-open-study="phase">打开阶段复习</button></p>`;
    el.phaseGuideBody.querySelectorAll("button[data-n]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Number(btn.dataset.n);
        const i = steps.findIndex((s) => s.n === n);
        if (i >= 0) {
          openStop(i);
          document.getElementById("tab-stop").focus();
        }
      });
    });
    el.phaseGuideBody.querySelectorAll("button[data-dex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setGuideTab("dex");
        if (window.XIYOU_DEX) window.XIYOU_DEX.open(btn.dataset.dex);
      });
    });
    const studyBtn = el.phaseGuideBody.querySelector("[data-open-study]");
    if (studyBtn) studyBtn.addEventListener("click", () => setGuideTab("study"));
  }

  function examName(step) {
    const deep = deepCard(step.n);
    return (deep && deep.titleZh) || step.name;
  }

  function renderCastGuide() {
    if (!guide || !el.castGuideBody || castBuilt) return;
    castBuilt = true;
    el.castGuideBody.innerHTML = (guide.characters || [])
      .map((c) => {
        const traits = (c.traits || []).map((t) => `<span>${t}</span>`).join("");
        const exLis = (c.examples || [])
          .map((n) => {
            const s = steps.find((x) => x.n === n);
            if (!s) return "";
            return `<li><button type="button" data-n="${n}">第${n}难 · ${s.name}</button></li>`;
          })
          .join("");
        return `<article class="cast-card" id="cast-${c.id}" tabindex="-1">
          <h4>${c.nameZh}</h4>
          <p class="cast-alias">${c.aliasZh || ""}</p>
          <p class="theme-line">${c.originZh || ""}</p>
          <div class="cast-traits">${traits}</div>
          ${c.evidenceZh ? `<p class="theme-line cast-evidence">${c.evidenceZh}</p>` : ""}
          <h3 style="font-size:13px;margin:8px 0 4px">相关难次</h3>
          <ul class="must-know-list">${exLis}</ul>
        </article>`;
      })
      .join("");
    el.castGuideBody.querySelectorAll("button[data-n]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Number(btn.dataset.n);
        const i = steps.findIndex((s) => s.n === n);
        if (i >= 0) {
          openStop(i);
          document.getElementById("tab-stop").focus();
        }
      });
    });
  }

  function renderBookGuide() {
    if (!guide || !el.bookGuideBody || bookBuilt) return;
    bookBuilt = true;
    const b = guide.book;
    const struct = (b.structure || [])
      .map((s) => `<li><strong>${s.span} · ${s.label}</strong>${s.tip}</li>`)
      .join("");
    const arts = (b.arts || []).map((a) => `<li>${a}</li>`).join("");
    const titles = (b.titles || [])
      .map((t) => `<dt>${t.who}</dt><dd>${t.title}</dd>`)
      .join("");
    const tips = (b.tips || []).map((t) => `<li>${t}</li>`).join("");
    el.bookGuideBody.innerHTML = `
      <h3>${b.titleZh}</h3>
      <p class="theme-line"><span class="cast-chip">${b.authorZh}</span><span class="cast-chip">${b.genreZh}</span></p>
      <p class="theme-line">${journey.summaryZh}</p>
      <p class="theme-line">${b.themeZh}</p>
      <h3 style="font-size:14px">全书结构</h3>
      <ul class="book-struct">${struct}</ul>
      <h3 style="font-size:14px">艺术特色</h3>
      <ul class="guide-block" style="padding-left:1.1em">${arts}</ul>
      <h3 style="font-size:14px;margin-top:10px">最终封号（必记）</h3>
      <dl class="title-grid">${titles}</dl>
      <h3 style="font-size:14px">阅读提示</h3>
      <ul class="guide-block" style="padding-left:1.1em">${tips}</ul>
      ${renderBookLayers()}
      ${renderTeamTimeline()}
      ${renderItemTimeline()}`;
    el.bookGuideBody.querySelectorAll("button[data-open-academy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const study = window.XIYOU_STUDY;
        if (!study) return;
        if (btn.dataset.openAcademy === "senior" && study.openSenior) study.openSenior();
        else if (study.openJunior) study.openJunior("");
      });
    });
    el.bookGuideBody.querySelectorAll("button[data-n]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = steps.findIndex((s) => s.n === Number(btn.dataset.n));
        if (i >= 0) {
          openStop(i);
          document.getElementById("tab-stop").focus();
        }
      });
    });
  }

  function renderBookLayers() {
    const layers = (guide.book && guide.book.layers) || [];
    const senior = (guide.book && guide.book.senior) || [];
    const layerLis = layers.map((item) => `<li><strong>${item.name}</strong>${item.text}</li>`).join("");
    const seniorLis = senior.map((item) => `<li><strong>${item.title}</strong>${item.text}</li>`).join("");
    const academyLinks = window.XIYOU_ACADEMY
      ? `<p class="study-reads"><button type="button" class="text-btn" data-open-academy="junior">初中：标签、因果链与主题</button><button type="button" class="text-btn" data-open-academy="senior">高中：四维分析与写作</button></p>`
      : "";
    return `${layerLis ? `<h3 style="font-size:14px;margin-top:10px">分层阅读</h3><ul class="book-struct">${layerLis}</ul>` : ""}
      ${seniorLis ? `<h3 style="font-size:14px;margin-top:10px">高中整本书阅读</h3><ul class="book-struct">${seniorLis}</ul>` : ""}
      ${academyLinks}`;
  }

  /* 取经队伍成长：随难次入队 */
  function renderTeamTimeline() {
    const team = (guide && guide.team) || [];
    if (!team.length) return "";
    const items = team
      .map((t, k) => `<li style="--k:${k}"><button type="button" data-n="${t.n}"><b>${t.who}</b><span>第${t.n}难 · ${t.note}</span></button></li>`)
      .join("");
    return `<h3 style="font-size:14px;margin-top:10px">取经队伍成长</h3><ol class="timeline-rail is-team">${items}</ol>`;
  }

  /* 重要道具时间线：取自图鉴中的法宝，按登场难次排序 */
  function renderItemTimeline() {
    const dex = window.XIYOU_BESTIARY;
    if (!dex) return "";
    const items = dex.items
      .filter((it) => it.k === "b" && it.rare >= 3)
      .sort((a, b) => a.n - b.n)
      .map((it, k) => `<li style="--k:${k}"><button type="button" data-n="${it.n}"><b>${it.name}</b><span>第${it.n}难 · ${it.sub}</span></button></li>`)
      .join("");
    return `<h3 style="font-size:14px;margin-top:10px">重要道具时间线</h3><ol class="timeline-rail is-items">${items}</ol>`;
  }

  function renderDetailSafe() {
    const step = steps[index];
    const ch = chapterOf(step.chapter);
    const phase = phaseOf(index);
    const sm = stopMeta(step.n);
    const meta = document.getElementById("detail-meta");
    const title = document.getElementById("detail-title");
    const alias = document.getElementById("detail-alias");
    const place = document.getElementById("detail-place");
    const desc = document.getElementById("detail-desc");
    const quote = document.getElementById("detail-quote");
    const link = document.getElementById("detail-link");
    const related = document.getElementById("related-reading");

    const pill =
      sm && (sm.examTag === "高频" || sm.examTag === "常考")
        ? `<span class="exam-pill ${examClass(sm.examTag)}">${sm.examTag}</span>`
        : "";
    meta.innerHTML = `第${step.n} / 81 难 · 第${step.chapter}回 · ${phase.label}${pill}`;
    const shown = examName(step);
    title.textContent = shown;
    if (alias) {
      alias.hidden = shown === step.name;
      alias.textContent = shown === step.name ? "" : `难簿名 · ${step.name}`;
    }
    place.textContent = `${step.placeZh} · 地理联想：${step.modernZh}`;
    if (el.detailOneliner) {
      const cast = sm && sm.castFocus ? `<span class="cast-chip">看点 · ${sm.castFocus}</span>` : "";
      el.detailOneliner.innerHTML = `${cast}${sm && sm.oneLiner ? sm.oneLiner : ""}`;
    }
    desc.textContent = step.descZh;
    const poem = guide && guide.poems && guide.poems[step.n];
    quote.innerHTML = `「${step.quoteZh}」` + (poem ? `<span class="quote-poem">${poem.join("<br>")}</span>` : "");
    const couplet = document.getElementById("detail-couplet");
    if (couplet) {
      const halves = ch ? ch.title.split(/\s+/).filter(Boolean) : [];
      couplet.innerHTML = halves.length
        ? `<span class="couplet-no">第${step.chapter}回</span>${halves.map((h) => `<span class="couplet-line">${h}</span>`).join("")}`
        : "";
    }
    renderDeep(step);
    link.textContent = ch
      ? `看原文 · 第${step.chapter}回`
      : `看原文 · 第${step.chapter}回`;
    link.onclick = () => openLocalChapter(step.chapter);
    const relBtn = document.getElementById("btn-related-cast");
    if (relBtn) {
      const related = ((window.XIYOU_BESTIARY && window.XIYOU_BESTIARY.items) || []).filter((it) => it.n === step.n);
      relBtn.hidden = !related.length;
      relBtn.onclick = () => {
        setGuideTab("dex");
        if (window.XIYOU_DEX && related[0]) window.XIYOU_DEX.open(related[0].id);
      };
    }
    related.replaceChildren();
    for (const n of step.relatedChapters || []) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "text-btn";
      btn.textContent = step.n === 1
        ? `读第${n}回 · ${n === 8 ? "取经缘起" : n === 100 ? "遭贬缘由" : "相关原文"}`
        : `读第${n}回`;
      btn.addEventListener("click", () => openLocalChapter(n));
      related.appendChild(btn);
    }

    el.scrubber.value = String(index);
    el.stepLabel.textContent = `第${step.n}难`;
    el.btnPrev.disabled = index <= 0;
    el.btnNext.disabled = index >= steps.length - 1;
    if (el.legendMeta) el.legendMeta.textContent = `${phase.label} · 第${step.n}难 · ${step.placeZh}`;
    updateBubble();
  }

  function writeUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set("n", String(steps[index].n));
    history.replaceState(history.state, "", url);
  }

  function goTo(i, opts) {
    const options = opts || {};
    const prev = index;
    index = Math.max(0, Math.min(steps.length - 1, i));
    setCurrentMilestone(index);
    renderDetailSafe();
    writeUrl();
    pinChronicleTop();
    if (guideTab === "stop") tabScroll.stop = 0;
    refreshProgressUI();
    emit("arrive", { index, prev, fly: Boolean(options.fly), fromPlay: Boolean(options.fromPlay) });
  }

  function openStop(i) {
    goTo(i, { fly: true });
    if (progress.remember) progress.remember({ lastN: steps[i].n });
    afterOrdealRead(progress.set("ordeals", steps[i].n, true), true);
    tabScroll.stop = 0;
    setGuideTab("stop");
  }

  function pyJoin(text) {
    const map = window.XIYOU_PINYIN || {};
    let out = "";
    for (const ch of String(text || "")) {
      if (map[ch]) out += map[ch];
      else if (/[a-z0-9]/i.test(ch)) out += ch.toLowerCase();
    }
    return out;
  }

  function searchBlob(text) {
    const raw = String(text || "");
    return `${raw} ${pyJoin(raw)}`.toLowerCase();
  }

  const searchIndex = [];
  const chapterAliases = new Map();
  steps.forEach((s, i) => {
    const sm = stopMeta(s.n);
    const deep = deepCard(s.n);
    const ch = chapterOf(s.chapter);
    const deepBlob = deep
      ? [deep.titleZh, deep.summaryZh, deep.readZh, deep.quoteZh, ...(deep.knowledge || []), ...(deep.exam || []), deep.pitfall, deep.think, deep.senior && deep.senior.title, deep.senior && deep.senior.close, deep.senior && deep.senior.ask]
          .filter(Boolean)
          .join(" ")
      : "";
    searchIndex.push({
      kind: deep ? "导读" : "难",
      exact: [s.name, deep?.titleZh, s.placeZh, `第${s.n}难`].filter(Boolean),
      chapters: [s.chapter, ...(s.relatedChapters || [])],
      label: `第${s.n}难 · ${(deep && deep.titleZh) || s.name}`,
      sub: `第${s.chapter}回${ch ? " " + ch.title : ""} · ${s.placeZh}`,
      q: searchBlob(
        `第${s.n}难 ${s.name} ${s.placeZh} ${s.modernZh} ${s.descZh} ${(sm && sm.oneLiner) || ""} 第${s.chapter}回 ${ch ? ch.title : ""} ${deepBlob}`
      ),
      go: () => {
        openStop(i);
      },
    });
  });
  canon.chapters.forEach((c) => {
    chapterAliases.set(`第${chapterNumeral(c.n)}回`, c.n);
    searchIndex.push({
      kind: "回目",
      chapter: c.n,
      exact: [c.title],
      label: `第${c.n}回 ${c.title}`,
      sub: "打开全文",
      q: searchBlob(`第${c.n}回 ${c.title}`),
      go: () => openLocalChapter(c.n),
    });
  });
  (guide && guide.characters ? guide.characters : []).forEach((c) => {
    searchIndex.push({
      kind: "人物",
      exact: [c.nameZh, ...(c.aliasZh || "").split(" · ")],
      label: c.nameZh,
      sub: c.aliasZh || "人物",
      q: searchBlob(`${c.nameZh} ${c.aliasZh || ""} ${c.originZh || ""} ${(c.traits || []).join(" ")}`),
      go: () => {
        const n = (c.examples || [])[0];
        if (n) {
          const i = steps.findIndex((s) => s.n === n);
          if (i >= 0) goTo(i, { fly: true });
        }
        setGuideTab("cast");
        document.getElementById(`cast-${c.id}`).focus();
      },
    });
  });

  const academy = window.XIYOU_ACADEMY;
  if (academy) {
    (academy.tags || []).forEach((tag) => {
      searchIndex.push({
        kind: "标签",
        exact: [tag.label],
        label: tag.label,
        sub: "初中研读标签",
        q: searchBlob(`${tag.label} ${(tag.chapters || []).map((n) => `第${n}回`).join(" ")}`),
        go: () => {
          if (tag.level === "senior" && window.XIYOU_STUDY && window.XIYOU_STUDY.openSenior) window.XIYOU_STUDY.openSenior({ ming: true });
          else if (window.XIYOU_STUDY && window.XIYOU_STUDY.openJunior) window.XIYOU_STUDY.openJunior(tag.id);
        }
      });
    });
    (academy.dimensions || []).forEach((dim) => {
      searchIndex.push({
        kind: "研读",
        exact: [dim.title],
        label: dim.title,
        sub: "高中四维分析",
        q: searchBlob(`${dim.title} ${dim.lead} ${(dim.sections || []).map((section) => `${section.title} ${section.quote || ""} ${section.text}`).join(" ")}`),
        go: () => window.XIYOU_STUDY && window.XIYOU_STUDY.openSenior && window.XIYOU_STUDY.openSenior({ dim: dim.id })
      });
    });
    (academy.ming || []).forEach((item) => {
      searchIndex.push({
        kind: "隐喻",
        exact: [item.title, "明代社会隐喻"],
        label: `明代社会隐喻 · ${item.title}`,
        sub: "高中研读",
        q: searchBlob(`明代社会隐喻 ${item.title} ${item.quote || ""} ${item.text} ${item.analogy || ""}`),
        go: () => window.XIYOU_STUDY && window.XIYOU_STUDY.openSenior && window.XIYOU_STUDY.openSenior({ ming: item.id })
      });
    });
  }

  function sealSearchItem(item) {
    item.exact = (item.exact || []).flatMap((value) => [String(value).toLowerCase(), pyJoin(value)]);
    return item;
  }

  function addSearchItems(items) {
    (items || []).forEach((item) => {
      if (item.q) item.q = searchBlob(item.q);
      searchIndex.push(sealSearchItem(item));
    });
  }

  searchIndex.forEach(sealSearchItem);

  searchIndex.push(sealSearchItem({
    kind: "专题",
    exact: ["大闹天宫", "闹天宫"],
    chapters: [1, 2, 3, 4, 5, 6, 7],
    label: "大闹天宫",
    sub: "第1–7回 · 打开复习专题",
    q: searchBlob("大闹天宫 闹天宫 石猴出世 齐天大圣 五行山 第1回 第2回 第3回 第4回 第5回 第6回 第7回"),
    go: () => {
      if (window.XIYOU_STUDY && window.XIYOU_STUDY.openTopic) window.XIYOU_STUDY.openTopic("naotian");
      else openLocalChapter(1);
    },
  }));

  function searchScore(item, query, chapter) {
    if (chapter && item.chapter === chapter) return 4;
    if (chapter && item.chapters?.includes(chapter)) return 3;
    if (item.exact.includes(query)) return 2;
    return Number(item.q.includes(query));
  }

  function chapterNumeral(n) {
    if (n === 100) return "一百";
    const digits = "〇一二三四五六七八九";
    if (n < 10) return digits[n];
    const tens = Math.floor(n / 10);
    return (tens === 1 ? "" : digits[tens]) + "十" + (n % 10 ? digits[n % 10] : "");
  }

  function syncSearchAria() {
    const open = searchHits.length > 0 && !el.searchResults.classList.contains("is-hidden");
    el.search.setAttribute("aria-expanded", String(open));
    if (searchSel >= 0) el.search.setAttribute("aria-activedescendant", `search-opt-${searchSel}`);
    else el.search.removeAttribute("aria-activedescendant");
    el.searchResults.querySelectorAll("button").forEach((btn, i) => {
      btn.classList.toggle("is-active", i === searchSel);
      btn.setAttribute("aria-selected", String(i === searchSel));
    });
    el.searchResults.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  function clearSearchUI() {
    el.searchEmpty.classList.add("is-hidden");
    searchHits = [];
    searchSel = -1;
    el.searchResults.classList.add("is-hidden");
    el.searchResults.innerHTML = "";
    syncSearchAria();
  }

  function runSearch(q) {
    const raw = q.trim().toLowerCase();
    const query = raw.replace(/\s+/g, "");
    if (!query) {
      clearSearchUI();
      return;
    }
    const chapter = chapterAliases.get(raw) || chapterAliases.get(query) || Number(raw.match(/^第(\d{1,3})回$/)?.[1] || query.match(/^第(\d{1,3})回$/)?.[1]);
    const hits = searchIndex
      .map((item) => ({ item, score: searchScore(item, query, chapter) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 16)
      .map(({ item }) => item);
    el.searchEmpty.textContent = hits.length ? "" : "没有找到相关结果";
    el.searchEmpty.classList.toggle("is-hidden", hits.length > 0);
    el.searchResults.innerHTML = "";
    el.searchResults.scrollTop = 0;
    searchHits = hits;
    searchSel = hits.length ? 0 : -1;
    if (!hits.length) {
      el.searchResults.classList.add("is-hidden");
      syncSearchAria();
      return;
    }
    hits.forEach((hit, hi) => {
      const li = document.createElement("li");
      li.setAttribute("role", "presentation");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = `search-opt-${hi}`;
      btn.setAttribute("role", "option");
      btn.tabIndex = -1;
      btn.innerHTML = `<span class="sr-kind">${hit.kind}</span>${hit.label}${hit.sub ? `<small class="sr-sub">${hit.sub}</small>` : ""}`;
      btn.addEventListener("click", () => {
        el.search.focus();
        hit.go();
        el.search.value = "";
        clearSearchUI();
      });
      li.appendChild(btn);
      el.searchResults.appendChild(li);
    });
    el.searchResults.classList.remove("is-hidden");
    syncSearchAria();
  }

  el.btnPrev.addEventListener("click", () => {
    if (index > 0) openStop(index - 1);
  });
  el.btnNext.addEventListener("click", () => {
    if (index < steps.length - 1) openStop(index + 1);
  });
  el.scrubber.addEventListener("input", () => {
    pendingScrub = Number(el.scrubber.value);
    if (scrubRaf) return;
    scrubRaf = requestAnimationFrame(() => {
      scrubRaf = 0;
      if (pendingScrub == null) return;
      goTo(pendingScrub, { fly: true });
      pendingScrub = null;
    });
  });
  el.search.addEventListener("input", () => runSearch(el.search.value));
  el.search.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown") {
      if (!searchHits.length) return;
      e.preventDefault();
      searchSel = (searchSel + 1) % searchHits.length;
      syncSearchAria();
    } else if (e.key === "ArrowUp") {
      if (!searchHits.length) return;
      e.preventDefault();
      searchSel = (searchSel - 1 + searchHits.length) % searchHits.length;
      syncSearchAria();
    } else if (e.key === "Enter") {
      if (searchSel >= 0 && searchHits[searchSel]) {
        e.preventDefault();
        searchHits[searchSel].go();
        el.search.value = "";
        clearSearchUI();
      }
    } else if (e.key === "Escape") {
      clearSearchUI();
      el.search.blur();
    }
  });

  /* 页面不可见时暂停动画，省电 */
  document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("is-idle", document.hidden);
  });

  const btnClear = document.getElementById("btn-clear-progress");
  if (btnClear) {
    btnClear.addEventListener("click", () => {
      const run = () => {
        refreshProgressUI(progress.clear());
        if (window.XIYOU_QUEST) {
          window.XIYOU_QUEST.refresh();
          window.XIYOU_QUEST.checkBadges();
        }
      };
      if (window.XIYOU_QUEST && window.XIYOU_QUEST.confirm) {
        window.XIYOU_QUEST.confirm({ message: "清空本机已读记录？闯关星级和图鉴不受影响。", okLabel: "清空", danger: true, onOk: run });
      } else if (window.confirm("清空本机已读记录？")) run();
    });
  }

  const tabs = Array.from(document.querySelectorAll(".guide-tab"));
  tabs.forEach((btn, i) => {
    btn.tabIndex = i === 0 ? 0 : -1;
    btn.addEventListener("click", () => {
      setGuideTab(btn.dataset.tab);
    });
    btn.addEventListener("keydown", (e) => {
      let next = i;
      if (e.key === "ArrowLeft") next = (i + tabs.length - 1) % tabs.length;
      else if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      else return;
      e.preventDefault();
      const nextTab = tabs[next].dataset.tab;
      setGuideTab(nextTab);
      tabs[next].focus();
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#map-search-box")) clearSearchUI();
  });
  document.addEventListener("keydown", (e) => {
    if (e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey ||
        document.body.classList.contains("reader-open") || document.body.classList.contains("quest-open")) return;
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) {
      if (e.key === "Escape") {
        clearSearchUI();
        el.search.blur();
      }
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (index > 0) openStop(index - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (index < steps.length - 1) openStop(index + 1);
    } else if (e.key === "/") {
      e.preventDefault();
      el.search.focus();
    }
  });

  function readInitial() {
    const n = Number(new URLSearchParams(window.location.search).get("n"));
    if (Number.isInteger(n) && n >= 1 && n <= steps.length) return n - 1;
    const lastN = progress.load().meta.lastN;
    if (Number.isInteger(lastN) && lastN >= 1 && lastN <= steps.length) return lastN - 1;
    return 0;
  }

  function bindStart() {
    const bar = document.getElementById("start-bar");
    if (!bar) return;
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-start]");
      if (!btn) return;
      if (btn.dataset.start === "first") openStop(0);
      else if (btn.dataset.start === "naotian") {
        if (window.XIYOU_STUDY && window.XIYOU_STUDY.openTopic) window.XIYOU_STUDY.openTopic("naotian");
        else openLocalChapter(1);
      } else if (btn.dataset.start === "baigu") openStopN(20);
    });
  }

  function openStopN(n) {
    const i = steps.findIndex((s) => s.n === n);
    if (i >= 0) openStop(i);
  }

  function bindContinue() {
    const bar = document.getElementById("continue-bar");
    if (!bar) return;
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-continue]");
      if (!btn) return;
      const data = progress.load();
      if (btn.dataset.continue === "journey" && data.meta.lastN) openStop(data.meta.lastN - 1);
      else if (btn.dataset.continue === "read" && data.meta.lastChapter && window.XIYOU_READER) {
        window.XIYOU_READER.openChapter(data.meta.lastChapter, { restore: true });
      } else if (btn.dataset.continue === "review" && window.XIYOU_QUEST) {
        window.XIYOU_QUEST.start("review");
      }
    });
    renderContinue();
  }

  window.XIYOU_APP = {
    steps,
    journey,
    on,
    emit,
    phaseOf,
    getIndex: () => index,
    pinEls: () => [],
    goTo: (i, opts) => goTo(i, opts),
    goToN: (n, opts) => {
      const i = steps.findIndex((s) => s.n === n);
      if (i >= 0) goTo(i, opts);
    },
    openStop: (i) => openStop(i),
    openStopN: (n) => openStopN(n),
    setTab: (tab) => setGuideTab(tab),
    addSearchItems,
    refreshProgress: () => refreshProgressUI(),
    isPlaying: () => false,
    stopPlaying() {}
  };

  renderPhaseRail();
  buildMilestoneList();
  index = readInitial();
  setCurrentMilestone(index);
  renderDetailSafe();
  refreshProgressUI();
  writeUrl();
  pinChronicleTop();
  bindContinue();
  bindStart();
  emit("ready", { index });
  emit("arrive", { index, prev: index, fly: false, fromPlay: false, initial: true });

  const offlineStatus = document.getElementById("offline-status");
  if (document.documentElement.hasAttribute("data-tauri")) {
    offlineStatus.textContent = "简繁全文已随应用安装，可离线阅读。";
  } else if ("serviceWorker" in navigator) {
    const serviceWorker = navigator.serviceWorker;
    const warmChapters = () => {
      serviceWorker.controller?.postMessage("cache-chapters");
    };
    serviceWorker.addEventListener("message", (event) => {
      if (event.source !== serviceWorker.controller || event.data?.type !== "chapter-cache") return;
      const { count, total, done } = event.data;
      offlineStatus.textContent = count === total ? "简繁全文可离线阅读。"
        : `已缓存 ${count} / ${total} 份正文。${done ? "恢复联网后继续补齐。" : ""}`;
    });
    serviceWorker.addEventListener("controllerchange", warmChapters);
    window.addEventListener("online", warmChapters);
    window.addEventListener("load", () => {
      serviceWorker.register("./sw.js").then(warmChapters).catch(() => {
        offlineStatus.textContent = "当前无法启用离线缓存，阅读时请保持网络连接。";
      });
    });
  } else {
    offlineStatus.textContent = "当前地址未启用离线缓存，阅读时请保持网络连接。";
  }
})();
