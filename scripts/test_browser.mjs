import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const root = new URL("../", import.meta.url);
const profile = await mkdtemp(join(tmpdir(), "xiyou-browser-"));
const chromeBin = process.env.CHROME_BIN || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "google-chrome");
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png"
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const web = path.startsWith("/web/");
  const route = web ? path.slice(4) : path;
  const entry = route === "/" ? "/index.html" : route;
  try {
    let data = await readFile(new URL("." + entry, root));
    if (entry === "/index.html" && !web) {
      data = data.toString().replace('<html lang="zh-CN">', '<html lang="zh-CN" data-tauri>');
    }
    res.writeHead(200, { "Content-Type": types[extname(entry)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});

async function waitFor(read) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await sleep(50);
  }
  throw new Error("浏览器测试等待超时");
}

let chrome;
let socket;
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  chrome = spawn(chromeBin, [
    "--headless", "--no-first-run", "--disable-background-networking", "--remote-debugging-port=0",
    `--user-data-dir=${profile}`, "about:blank"
  ], { stdio: "ignore" });
  let startupError;
  chrome.on("error", (error) => { startupError = error; });
  const port = await waitFor(async () => {
    if (startupError) throw startupError;
    if (chrome.exitCode !== null) throw new Error(`Chrome 启动失败，退出码 ${chrome.exitCode}`);
    try {
      return (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
  await once(socket, "open");
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const result = JSON.parse(event.data);
    const reply = pending.get(result.id);
    if (!reply) return;
    pending.delete(result.id);
    reply(result);
  });
  const send = (method, params) => new Promise((resolve, reject) => {
    const commandId = ++id;
    const timer = setTimeout(() => {
      pending.delete(commandId);
      reject(new Error(`Chrome 命令超时 ${method}`));
    }, 10000);
    pending.set(commandId, (msg) => {
      clearTimeout(timer);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    });
    socket.send(JSON.stringify({ id: commandId, method, params }));
  });
  const evaluate = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception.description);
    return reply.result.value;
  };
  const size = (width) => send("Emulation.setDeviceMetricsOverride", {
    width, height: 760, deviceScaleFactor: 1, mobile: false
  });
  await size(320);
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/?n=20` });
  await waitFor(() => evaluate("Boolean(window.XIYOU_STUDY)"));
  for (const width of [320, 360, 390]) {
    await size(width);
    const clipped = await evaluate(`[...document.querySelectorAll('#nav-bar button')].filter((button) => {
      const rect = button.getBoundingClientRect();
      return rect.width && (rect.left < 0 || rect.right > innerWidth);
    }).map((button) => button.id)`);
    assert.deepEqual(clipped, [], `${width}px 顶栏按钮应全部在视口内`);
    assert(await evaluate("document.getElementById('btn-open-text').getBoundingClientRect().width > 0"));
    assert(await evaluate(`(() => {
      const label = document.querySelector(".subtitle-mark");
      const rect = label.getBoundingClientRect();
      return label.textContent === "《西游记》八十一难导读" && rect.width > 0 && rect.right <= innerWidth;
    })()`), `${width}px 应常显八十一难导读`);
  }
  console.log("320、360、390px 顶栏操作完整可见");

  assert.equal(await evaluate("Boolean(document.getElementById('atlas-svg'))"), false);
  assert.equal(await evaluate("Boolean(document.getElementById('btn-open-nanbu') || document.getElementById('reader-nanbu'))"), false);
  assert(await evaluate("document.getElementById('chronicle-scroll').clientHeight > 320"));
  assert.equal(await evaluate("XIYOU_APP.steps[XIYOU_APP.getIndex()].n"), 20);
  assert.equal(await evaluate("XIYOU_APP.isPlaying()"), false);
  console.log("首页默认展开导读，地图和难簿原文入口已移除");

  assert.match(await evaluate("document.getElementById('detail-place').textContent"), /地理联想/);
  console.log("地点标明地理联想");

  for (const width of [390, 1280]) {
    await size(width);
    const layout = await evaluate(`(() => {
      const search = document.getElementById("map-search-box");
      const before = search.getBoundingClientRect().width;
      search.querySelector("input").focus();
      const after = search.getBoundingClientRect().width;
      search.querySelector("input").blur();
      const rail = document.getElementById("scrubber-rail-wrap").getBoundingClientRect().width;
      const dock = document.getElementById("scrubber-dock").getBoundingClientRect().width;
      const stepper = document.querySelector(".year-stepper").getBoundingClientRect().width;
      return { before, after, rail, dock, stepper, cols: getComputedStyle(document.getElementById("scrubber-dock")).gridTemplateColumns };
    })()`);
    assert(layout.after + 1 >= layout.before, `${width}px 搜索框聚焦后不应变窄`);
    assert(layout.rail > layout.dock * 0.5, `${width}px 进度条应占行程条主要宽度`);
    assert(layout.stepper < layout.rail, `${width}px 上下难按钮不应挤占进度条`);
  }
  await size(1280);
  const desktop = await evaluate(`(() => {
    const search = document.getElementById("map-search-box").getBoundingClientRect();
    const pane = document.getElementById("chronicle-pane").getBoundingClientRect();
    const detail = document.getElementById("stop-detail").getBoundingClientRect();
    const list = document.querySelector(".milestone-section").getBoundingClientRect();
    return { searchW: search.width, paneW: pane.width, detailRight: detail.right, listLeft: list.left, listTop: list.top, detailTop: detail.top };
  })()`);
  assert(desktop.searchW > 700, "1280px 搜索框应随导读栏展开");
  assert(desktop.listLeft >= desktop.detailRight - 1, "1280px 本难导读与八十一难列表应并排");
  assert(Math.abs(desktop.listTop - desktop.detailTop) < 40, "1280px 八十一难列表应与本难导读同屏");
  console.log("390、1280px 搜索框、行程条和本难并排布局通过");

  for (const width of [390, 1280]) {
    await size(width);
    for (const [first, second] of [[2, 3], [56, 57]]) {
      await evaluate(`XIYOU_APP.goToN(${first})`);
      await evaluate("document.getElementById('btn-next').click()");
      assert.equal(await evaluate("XIYOU_APP.steps[XIYOU_APP.getIndex()].n"), second);
      await send("Input.dispatchKeyEvent", { key: "ArrowLeft", code: "ArrowLeft", type: "keyDown" });
      assert.equal(await evaluate("XIYOU_APP.steps[XIYOU_APP.getIndex()].n"), first);
      await send("Input.dispatchKeyEvent", { key: "ArrowRight", code: "ArrowRight", type: "keyDown" });
      assert.equal(await evaluate("XIYOU_APP.steps[XIYOU_APP.getIndex()].n"), second);
      await evaluate(`(() => {
        const step = XIYOU_APP.steps[${second} - 1];
        document.querySelector('#milestone-list .milestone-jump[aria-label="打开第' + step.n + '难 ' + step.name + '"]').click();
      })()`);
      assert(await evaluate(`Boolean(XIYOU_PROGRESS.load().ordeals[${second}])`));
    }
  }
  console.log("390、1280px 两组相邻难次可通过行程按钮、列表和键盘到达");

  const resume = await evaluate(`(() => {
    XIYOU_APP.openStopN(20);
    const lastAfterRead = XIYOU_PROGRESS.load().meta.lastN;
    const read56Before = Boolean(XIYOU_PROGRESS.load().ordeals[56]);
    XIYOU_APP.goToN(53);
    XIYOU_APP.goToN(56);
    const afterScrub = {
      current: XIYOU_APP.steps[XIYOU_APP.getIndex()].n,
      lastN: XIYOU_PROGRESS.load().meta.lastN,
      label: document.querySelector("[data-continue=journey]").textContent,
      read56: Boolean(XIYOU_PROGRESS.load().ordeals[56])
    };
    document.querySelector("[data-continue=journey]").click();
    return {
      lastAfterRead,
      read56Before,
      afterScrub,
      afterClick: XIYOU_APP.steps[XIYOU_APP.getIndex()].n,
      lastAfterClick: XIYOU_PROGRESS.load().meta.lastN,
      read56AfterClick: Boolean(XIYOU_PROGRESS.load().ordeals[56])
    };
  })()`);
  assert.equal(resume.lastAfterRead, 20);
  assert.equal(resume.afterScrub.current, 56);
  assert.equal(resume.afterScrub.lastN, 20);
  assert.match(resume.afterScrub.label, /第20难/);
  assert.equal(resume.afterScrub.read56, resume.read56Before);
  assert.equal(resume.afterClick, 20);
  assert.equal(resume.lastAfterClick, 20);
  assert.equal(resume.read56AfterClick, resume.read56Before);
  console.log("滑块换页不改上次读到，续读按钮回到已打开的难次");

  const tabScroll = await evaluate(`(async () => {
    XIYOU_APP.openStopN(20);
    const scroller = document.getElementById("chronicle-scroll");
    scroller.scrollTop = scroller.scrollHeight;
    const from = scroller.scrollTop;
    document.getElementById("tab-exam").click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return { from, examTop: scroller.scrollTop, heading: document.querySelector("#study-body h3")?.textContent };
  })()`);
  assert(tabScroll.from > 80, "第20难导读应能滚到底部附近");
  assert.equal(tabScroll.examTop, 0);
  assert.equal(tabScroll.heading, "考点练习");
  const shortFold = await evaluate(`(() => {
    const item = document.querySelector("#study-body .quiz-item");
    item.querySelector("summary").click();
    const answer = item.querySelector(".quiz-answer");
    const questionVisible = item.open && item.textContent.includes("简答");
    const answerHidden = Boolean(answer) && !answer.open;
    answer.querySelector("summary").click();
    return { questionVisible, answerHidden, answerOpen: answer.open };
  })()`);
  assert.equal(shortFold.questionVisible, true);
  assert.equal(shortFold.answerHidden, true);
  assert.equal(shortFold.answerOpen, true);
  console.log("从长导读切到考点从顶部显示，简答答案单独折叠");

  const dexJump = await evaluate(`(() => {
    XIYOU_APP.setTab("dex");
    document.querySelector('[data-learn="review"]').click();
    XIYOU_STUDY.openTopic("bajiao");
    document.querySelector('#study-body [data-dex="tieshan"]').click();
    const graphHasTarget = Boolean(document.querySelector('#dex-body [data-gnode="tieshan"]'));
    const reviewChipOnGraph = Boolean(document.querySelector('#dex-body [data-learn="review"]'));
    document.querySelector('#dex-body [data-view="cards"]').click();
    XIYOU_APP.setTab("dex");
    document.querySelector('[data-learn="review"]').click();
    XIYOU_DEX.open("baigu");
    return {
      graphHasTarget,
      reviewChipOnGraph,
      baiguCard: Boolean(document.querySelector('#dex-body [data-id="baigu"]')),
      reviewStillOn: XIYOU_DEX.isReview()
    };
  })()`);
  assert.equal(dexJump.graphHasTarget, true);
  assert.equal(dexJump.reviewChipOnGraph, false);
  assert.equal(dexJump.baiguCard, true);
  console.log("只看已收集时仍能直达专题人物，关系图不再套用图鉴筛选");

  assert(await evaluate(`(() => {
    const press = (key, mods) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return !press('=', { metaKey: true }) && !press('-', { ctrlKey: true }) &&
      !press('ArrowLeft', { altKey: true }) && !press('=', {});
  })()`));
  await evaluate(`XIYOU_PROGRESS.clear(); XIYOU_APP.refreshProgress()`);

  const badge = await evaluate(`(() => {
    const p = XIYOU_PROGRESS;
    const steps = XIYOU_APP.steps;
    const n = steps.find((s) => !XIYOU_BESTIARY.items.some((it) => it.n === s.n)).n;
    for (const s of steps.filter((s) => s.n !== n).slice(0, 29)) p.set("ordeals", s.n, true);
    XIYOU_DEX.sync(false);
    const before = p.load();
    const toggle = document.querySelectorAll("#milestone-list .read-toggle")[n - 1];
    toggle.click();
    const earned = p.load();
    toggle.click();
    toggle.click();
    return {
      before: !!before.badges.scholar,
      after: !!earned.badges.scholar,
      newDex: Object.keys(earned.dex).length - Object.keys(before.dex).length,
      merit: earned.stats.merit - (before.stats.merit || 0),
      duplicateMerit: p.load().stats.merit - earned.stats.merit
    };
  })()`);
  assert.deepEqual(badge, { before: false, after: true, newDex: 0, merit: 30, duplicateMerit: 0 });
  console.log("第 30 难已读立即发放徽章，且只奖励一次");

  const exam = await evaluate(`(() => {
    XIYOU_APP.setTab("study");
    document.querySelector('[data-study-mode="senior"]').click();
    const seniorReady = document.querySelector("#study-body").textContent.includes("尸魔三戏唐三藏")
      && document.querySelectorAll("#study-body .quiz-item").length === 6;
    document.getElementById("tab-exam").click();
    const cards = document.querySelectorAll("#study-body .quiz-item");
    const answer = cards[0];
    answer.querySelector("summary").click();
    const points = answer.querySelector("ul").textContent;
    document.querySelector('[data-exam="cast"]').click();
    return {
      totalShort: cards.length,
      answerOpen: answer.open && points.includes("两界山"),
      seniorReady,
      mode: document.querySelector(".quest-mode").textContent,
      roundLength: document.querySelector(".quest-prog").getAttribute("aria-valuemax")
    };
  })()`);
  assert.deepEqual(exam, { totalShort: 24, answerOpen: true, seniorReady: true, mode: "考点 · 人物分析", roundLength: "10" });
  console.log("考点入口能展开逐题得分点并启动真实练习");

  const academy = await evaluate(`(() => {
    XIYOU_APP.setTab("study");
    document.querySelector('[data-study-mode="junior"]').click();
    const juniorReady = document.querySelector("#study-body").textContent.includes("主题/取经");
    document.querySelector('[data-academy-tag="theme/qujing"]').click();
    const filtered = document.querySelector("#study-body").textContent.includes("取经缘起的因果链")
      && !document.querySelector("#study-body").textContent.includes("三打白骨精的因果链")
      && !document.querySelector("#study-body").textContent.includes("火焰山的因果链");
    const evidenceJump = Boolean(document.querySelector("#study-body [data-read-ch]"));
    document.querySelector('[data-study-mode="senior"]').click();
    const seniorText = document.querySelector("#study-body").textContent;
    return {
      juniorReady,
      filtered,
      evidenceJump,
      dimensions: seniorText.includes("哲学 · 佛道儒在同一部书里") && seniorText.includes("心理 · 角色的动机与变化"),
      ming: seniorText.includes("天宫官僚") && seniorText.includes("妖怪与后台") && seniorText.includes("读第4回"),
      paper: seniorText.includes("文学鉴赏 · 结构与语言"),
      history: seniorText.includes("历史玄奘") && seniorText.includes("需要与受挫")
    };
  })()`);
  assert.deepEqual(academy, { juniorReady: true, filtered: true, evidenceJump: true, dimensions: true, ming: true, paper: true, history: true });
  console.log("初中标签过滤和高中四维入口可用");

  await evaluate("document.querySelector('[data-qa=close]').click(); XIYOU_APP.setTab('stop')");
  const draftResult = await evaluate(`(() => {
    const body = document.querySelector('#study-body');
    const watch = new MutationObserver(() => {});
    watch.observe(body, { childList: true });
    const click = selector => body.querySelector(selector).click();
    const mode = name => {
      if (name === "exam") document.getElementById("tab-exam").click();
      else {
        document.getElementById("tab-study").click();
        click('[data-study-mode=' + name + ']');
      }
    };
    const text = key => body.querySelector('textarea[data-' + key + ']');
    const fill = (key, value = '草稿' + key) => {
      text(key).value = value;
      text(key).dispatchEvent(new Event('input', { bubbles: true }));
    };
    XIYOU_APP.setTab('study');
    const enter = watch.takeRecords().length;
    mode('exam');
    fill('short');
    watch.takeRecords();
    XIYOU_STUDY.openSenior({ papers: true });
    const direct = watch.takeRecords().length;
    fill('senior');
    fill('paper');
    mode('junior');
    click('[data-academy-tag=""]');
    fill('chain');
    fill('junior');
    const input = text('chain');
    const followup = input.closest('.academy-card').querySelector('details');
    followup.open = true;
    XIYOU_APP.goToN(20);
    const sameCard = text('chain') === input && followup.open;
    click('[data-academy-tag="theme/qujing"]');
    click('[data-academy-tag=""]');
    const juniorDrafts = ['chain', 'junior'].every(key => text(key).value === '草稿' + key)
      && text('chain').closest('.academy-card').querySelector('details').open
      && body.querySelectorAll('article.academy-card details[open]').length === 1;
    mode('senior');
    const seniorDrafts = ['senior', 'paper'].every(key => text(key).value === '草稿' + key);
    mode('exam');
    XIYOU_APP.openStopN(21);
    document.getElementById("tab-exam").click();
    click('[data-exam="cast"]');
    document.querySelector('[data-qa=close]').click();
    const shortDraft = text('short').value;
    fill('short', '');
    mode('senior');
    mode('exam');
    const cleared = text('short').value === '';
    watch.disconnect();
    return { enter, direct, sameCard, juniorDrafts, seniorDrafts, shortDraft, cleared };
  })()`);
  assert.equal(draftResult.enter, 0, "重进当前已渲染视图可复用节点");
  assert.deepEqual(draftResult, { enter: 0, direct: 1, sameCard: true, juniorDrafts: true, seniorDrafts: true, shortDraft: "草稿short", cleared: true });
  console.log("五类复习草稿跨入口保留，单次渲染，清空有效");

  const reading = await evaluate(`(async () => {
    await XIYOU_READER.openChapter(27);
    const article = document.querySelector('#reader-article');
    const go = () => new Promise(resolve => requestAnimationFrame(resolve));
    const ratio = () => article.scrollTop / (article.scrollHeight - article.clientHeight);
    const first = () => document.querySelector('#reader-body').textContent;
    const before = first();
    const original = Storage.prototype.setItem;
    let writes = 0;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'xiyou-map-progress-v1') writes++;
      return original.call(this, key, value);
    };
    const between = await (async () => {
      await go();
      for (let i = 1; i <= 60; i++) {
        article.scrollTop = i / 120 * (article.scrollHeight - article.clientHeight);
        await go();
      }
      await new Promise(resolve => setTimeout(resolve, 400));
      return { ratio: ratio(), writes };
    })();
    Storage.prototype.setItem = original;
    document.querySelector('#reader-variant').click();
    while (!document.querySelector('#reader-meta').textContent.startsWith('繁体')) await go();
    const traditional = { ratio: ratio(), different: before !== first() };
    XIYOU_READER.close();
    await XIYOU_READER.openChapter(27, { restore: true });
    const resumed = ratio();
    const variant = XIYOU_PROGRESS.load().meta.lastVariant;
    document.querySelector('#reader-variant').click();
    while (!document.querySelector('#reader-meta').textContent.startsWith('简体')) await go();
    const back = ratio();
    await XIYOU_READER.openChapter(28);
    const nextScroll = article.scrollTop;
    article.scrollTop = 700;
    XIYOU_READER.close();
    await XIYOU_READER.openChapter(28, { restore: true });
    return { between, traditional, resumed, variant, back, nextScroll, quickClose: article.scrollTop };
  })()`);
  assert.equal(reading.between.writes, 1);
  assert(reading.traditional.different);
  assert.equal(reading.variant, "t");
  for (const result of [reading.traditional.ratio, reading.resumed, reading.back]) assert(Math.abs(result - reading.between.ratio) <= .02);
  assert.equal(reading.nextScroll, 0);
  assert.equal(reading.quickClose, 700, "防抖等待期间关闭仍应保存最新位置");
  console.log("滚动合并为一次写入，简繁切换和续读保留相对位置");

  await evaluate("XIYOU_READER.openToc()");
  const sourceUrl = () => evaluate("decodeURI(document.getElementById('reader-source').href)");
  assert.equal(await sourceUrl(), "https://zh.wikisource.org/wiki/西遊記");
  for (const chapter of [1, 9, 100]) {
    await evaluate(`XIYOU_READER.openChapter(${chapter})`);
    assert.equal(await sourceUrl(), `https://zh.wikisource.org/wiki/西遊記/第${String(chapter).padStart(3, "0")}回`);
  }
  await evaluate("document.getElementById('reader-variant').click()");
  assert.equal(await sourceUrl(), "https://zh.wikisource.org/wiki/西遊記/第100回");
  await evaluate("document.querySelector('.reader-sources a:last-child').click()");
  await waitFor(() => evaluate("location.hash === '#text-sources' && document.querySelector('h1')?.textContent === '许可与来源'"));
  assert(await evaluate("document.body.textContent.includes('CC BY-SA 4.0')"));
  console.log("逐回来源链接、简繁切换和本地许可页通过");

  const web = `http://127.0.0.1:${server.address().port}/web/`;
  await send("Page.navigate", { url: web });
  await waitFor(() => evaluate("document.getElementById('offline-status')?.textContent === '简繁全文可离线阅读。'"));
  await send("Page.navigate", { url: "about:blank" });
  await waitFor(() => evaluate('location.href === "about:blank"'));
  server.close();
  server.closeAllConnections();
  await send("Page.navigate", { url: web });
  await waitFor(() => evaluate("Boolean(window.XIYOU_READER)"));
  for (const n of [1, 27, 100]) {
    for (const v of ["s", "t"]) {
      const body = await evaluate(`(async () => {
        XIYOU_PROGRESS.remember({ lastChapter: ${n}, lastVariant: "${v}", lastScroll: 0 });
        await XIYOU_READER.openChapter(${n}, { restore: true });
        return document.querySelector('#reader-body').textContent;
      })()`);
      const dir = v === "s" ? "chapters" : "chapters-orig";
      const text = await readFile(new URL(`text/${dir}/${String(n).padStart(3, "0")}.txt`, root), "utf8");
      assert.equal(body, text);
    }
  }
  console.log("普通网页版缓存完成后停服重开，可读第 1、27、100 回简繁全文");
} finally {
  socket?.close();
  if (chrome?.pid && chrome.exitCode === null && chrome.signalCode === null) {
    chrome.kill();
    await once(chrome, "exit");
  }
  server.closeAllConnections();
  server.close();
  await rm(profile, { recursive: true, force: true });
}
