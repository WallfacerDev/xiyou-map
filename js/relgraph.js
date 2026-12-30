/* 人物关系图：只负责把 XIYOU_RELATIONS 画成 HTML / SVG 字符串，点击事件由 dex.js 统一代理。
   分组图保留取经团队、妖魔与后台、亲缘与结义。点选人物后可看围绕该人的直接关系，并按类型筛选。
   未解锁的人物显示为「？」，两端都已解锁的关系才会出现，避免剧透。复习模式由调用方把 isUnlocked 设为全开。 */
(function () {
  "use strict";
  const R = window.XIYOU_RELATIONS;
  if (!R) return;

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TYPES = R.types;
  const W = 360;
  const ROW = 34;
  const NODE_W = 112;
  const NODE_H = 28;
  const TEAM = ["wukong", "bajie", "sha", "longma"];

  const person = (id) => R.people.get(id);
  const typeOk = (ctx, type) => !ctx.filterType || ctx.filterType === "all" || ctx.filterType === type;

  /* 妖魔与后台：左列为神佛，右列为妖魔，边为 坐骑 / 童子 / 收服 */
  function campLayout() {
    const links = R.links.filter((l) => l.type === "mount" || l.type === "servant" || l.type === "subdue");
    const godOf = (l) => (l.type === "subdue" ? l.a : l.b);
    const monOf = (l) => (l.type === "subdue" ? l.b : l.a);
    const mons = [...new Set(links.map(monOf))].sort((x, y) => person(x).n - person(y).n || person(x).name.localeCompare(person(y).name, "zh"));
    const monY = new Map(mons.map((id, i) => [id, 18 + i * ROW]));
    const gods = [...new Set(links.map(godOf))];
    const want = new Map(gods.map((g) => {
      const ys = links.filter((l) => godOf(l) === g).map((l) => monY.get(monOf(l)));
      return [g, ys.reduce((s, v) => s + v, 0) / ys.length];
    }));
    gods.sort((x, y) => want.get(x) - want.get(y));
    const godY = new Map();
    let last = -Infinity;
    gods.forEach((g) => {
      const y = Math.max(want.get(g), last + ROW);
      godY.set(g, y);
      last = y;
    });
    const height = Math.max(last, 18 + (mons.length - 1) * ROW) + NODE_H / 2 + 12;
    return { links, godOf, monOf, mons, gods, monY, godY, height };
  }

  function node(id, x, y, w, ctx) {
    const p = person(id);
    const open = ctx.isUnlocked(id);
    const sel = ctx.selected === id;
    const dim = ctx.related && !ctx.related.has(id);
    const cls = `rg-node kind-${p.k}${open ? "" : " is-locked"}${sel ? " is-selected" : ""}${dim ? " is-dim" : ""}`;
    const label = open ? p.name : "？";
    const aria = open ? `${p.name}，查看关系` : `未解锁，第${p.n}难解锁`;
    return `<g class="${cls}" transform="translate(${x},${y - NODE_H / 2})" data-gnode="${id}" role="button" tabindex="0" aria-label="${esc(aria)}"><rect width="${w}" height="${NODE_H}" rx="7"/><text x="${w / 2}" y="${NODE_H / 2 + 4}" text-anchor="middle">${esc(label)}</text></g>`;
  }

  function teamSvg(ctx) {
    if (!typeOk(ctx, "kin")) return "";
    const cx = W / 2;
    const xs = [6, 96, 186, 276];
    const parts = [];
    TEAM.forEach((id, i) => {
      const unlocked = ctx.isUnlocked(id);
      if (!unlocked) return;
      const x = xs[i] + 39;
      const dim = ctx.selected && ctx.selected !== id && ctx.selected !== "tangseng";
      parts.push(`<path class="rg-edge t-kin${dim ? " is-dim" : ""}" d="M${cx} 38 C ${cx} 64, ${x} 56, ${x} 86"/>`);
    });
    parts.push(node("tangseng", cx - 39, 24, 78, ctx));
    TEAM.forEach((id, i) => parts.push(node(id, xs[i], 100, 78, ctx)));
    return `<svg class="rg-svg" viewBox="0 0 ${W} 124" role="group" aria-label="取经团队师徒关系">${parts.join("")}</svg>`;
  }

  function campSvg(ctx) {
    const lay = campLayout();
    const edges = [];
    const nodes = [];
    const pairCount = new Map();
    lay.links.forEach((l) => {
      if (!typeOk(ctx, l.type)) return;
      const g = lay.godOf(l);
      const m = lay.monOf(l);
      if (!ctx.isUnlocked(g) || !ctx.isUnlocked(m)) return;
      const key = g + ">" + m;
      const k = pairCount.get(key) || 0;
      pairCount.set(key, k + 1);
      const off = k * 5;
      const y1 = lay.godY.get(g) + off;
      const y2 = lay.monY.get(m) + off;
      const x1 = 6 + NODE_W;
      const x2 = W - 6 - NODE_W;
      const mid = (x1 + x2) / 2;
      const hot = ctx.selected && (ctx.selected === g || ctx.selected === m);
      const dim = ctx.selected && !hot;
      edges.push(`<path class="rg-edge t-${l.type}${hot ? " is-hot" : ""}${dim ? " is-dim" : ""}" d="M${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}"/>`);
    });
    lay.gods.forEach((g) => nodes.push(node(g, 6, lay.godY.get(g), NODE_W, ctx)));
    lay.mons.forEach((m) => nodes.push(node(m, W - 6 - NODE_W, lay.monY.get(m), NODE_W, ctx)));
    return `<svg class="rg-svg" viewBox="0 0 ${W} ${Math.ceil(lay.height)}" role="group" aria-label="妖魔与后台关系图">${edges.join("")}${nodes.join("")}</svg>`;
  }

  function legend() {
    const item = (t) => `<span class="rg-key"><i class="t-${t}"></i>${TYPES[t].label}</span>`;
    return `<div class="rg-legend" aria-hidden="true">${item("mount")}${item("servant")}${item("subdue")}<span class="rg-key rg-key-lock">？未解锁</span></div>`;
  }

  function filters(ctx) {
    const items = [["all", "全部"], ...Object.keys(TYPES).map((t) => [t, TYPES[t].label])];
    return `<div class="rg-filters" role="group" aria-label="关系类型">${items.map(([id, label]) =>
      `<button type="button" class="dex-chip${(ctx.filterType || "all") === id ? " is-active" : ""}" data-rel-filter="${id}" aria-pressed="${(ctx.filterType || "all") === id}">${label}</button>`
    ).join("")}</div>`;
  }

  /* 亲缘与结义：两端都解锁才显示 */
  function kinList(ctx) {
    if (!typeOk(ctx, "kin")) return `<p class="rg-empty">当前筛选下没有亲缘关系。</p>`;
    const all = R.links.filter((l) => l.type === "kin" && !(l.a === "tangseng" && TEAM.includes(l.b)));
    const shown = all.filter((l) => ctx.isUnlocked(l.a) && ctx.isUnlocked(l.b));
    const hidden = all.length - shown.length;
    const chip = (id) => `<button type="button" class="rg-chip kind-${person(id).k}" data-gnode="${id}">${esc(person(id).name)}</button>`;
    const rows = shown
      .slice()
      .sort((x, y) => x.n - y.n)
      .map((l) => {
        const ch = Number((String(l.src).match(/第(\d+)回/) || [])[1] || 0);
        const src = ch
          ? `<button type="button" class="text-btn" data-read-ch="${ch}">${esc(l.src)}</button>`
          : `<small>${esc(l.src)}</small>`;
        return `<li><span class="rg-pair">${chip(l.a)}<em>${esc(l.rel)}</em>${chip(l.b)}</span>${src}${l.ref ? "<small>（回顾）</small>" : ""}</li>`;
      })
      .join("");
    return `<ul class="rg-kin">${rows || '<li class="rg-empty">走过更多难，这里会出现结义、夫妻、父子等关系。</li>'}</ul>${hidden && rows ? `<p class="rg-more">还有 ${hidden} 条关系待解锁</p>` : ""}`;
  }

  function egoSvg(ctx) {
    const id = ctx.selected;
    if (!id || !ctx.isUnlocked(id)) return "";
    const list = R.of(id).filter((r) => typeOk(ctx, r.type));
    const others = [];
    const seen = new Set();
    list.forEach((r) => {
      if (seen.has(r.other.id)) return;
      seen.add(r.other.id);
      others.push(r);
    });
    const h = Math.max(160, 56 + others.length * 36);
    const cx = W / 2;
    const cy = h / 2;
    const parts = [];
    others.forEach((r, i) => {
      const y = 28 + i * 36;
      const x = i % 2 === 0 ? 18 : W - 18 - 96;
      parts.push(`<path class="rg-edge t-${r.type} is-hot" d="M${cx} ${cy} L${x + 48} ${y}"/>`);
      parts.push(node(r.other.id, x, y, 96, { ...ctx, related: null, selected: r.other.id === ctx.selected ? ctx.selected : "" }));
    });
    parts.push(node(id, cx - 48, cy, 96, ctx));
    return `<section class="rg-block"><h4 class="rg-title">围绕此人</h4><svg class="rg-svg" viewBox="0 0 ${W} ${h}" role="group" aria-label="围绕所选人物的直接关系">${parts.join("")}</svg></section>`;
  }

  function info(ctx) {
    const id = ctx.selected;
    if (!id) return `<p class="rg-hint">点任意人物，高亮他的关系，并看每条关系的原文出处。</p>`;
    const p = person(id);
    if (!ctx.isUnlocked(id)) return `<p class="rg-hint">第${p.n}难解锁后才能查看这个人物的关系。</p>`;
    const list = R.of(id).filter((r) => typeOk(ctx, r.type));
    const rows = list
      .map((r) => {
        const open = ctx.isUnlocked(r.other.id);
        const name = open ? `<button type="button" class="rg-chip kind-${r.other.k}" data-gnode="${r.other.id}">${esc(r.other.name)}</button>` : `<span class="rg-chip is-locked">？？？</span>`;
        const note = open ? `<span class="rg-note">${esc(r.note)}</span>` : `<span class="rg-note">第${r.other.n}难解锁</span>`;
        const ch = Number((String(r.src).match(/第(\d+)回/) || [])[1] || 0);
        const src = ch
          ? `<button type="button" class="text-btn" data-read-ch="${ch}">${esc(r.src)}</button>`
          : `<small>${esc(r.src)}</small>`;
        const tag = r.std ? "<small>通行说法</small>" : r.link && r.link.ref ? "<small>跨回提及</small>" : "<small>原文记载</small>";
        return `<li><b class="rg-ty t-${r.type}">${esc(r.text)}</b>${name}${note}${src}${tag}</li>`;
      })
      .join("");
    const card = p.dex ? `<button type="button" class="q-btn" data-relcard="${id}">看图鉴卡片</button>` : "";
    return `<div class="rg-info"><h4>${esc(p.name)}</h4>${rows ? `<ul>${rows}</ul>` : '<p class="rg-hint">暂无记录的关系。</p>'}${card}</div>`;
  }

  /* ctx: { isUnlocked(id), selected, filterType } */
  function html(ctx) {
    const related = ctx.selected ? new Set([ctx.selected, ...R.of(ctx.selected).map((r) => r.other.id)]) : null;
    const c = { ...ctx, related, filterType: ctx.filterType || "all" };
    const team = teamSvg(c);
    return `
      ${filters(c)}
      ${egoSvg(c)}
      ${team ? `<section class="rg-block"><h4 class="rg-title">取经团队</h4>${team}</section>` : ""}
      <section class="rg-block"><h4 class="rg-title">妖魔与后台</h4>${legend()}${campSvg(c)}</section>
      <section class="rg-block"><h4 class="rg-title">亲缘与结义</h4>${kinList(c)}</section>
      <section class="rg-block rg-panel" aria-live="polite">${info(c)}</section>`;
  }

  window.XIYOU_RELGRAPH = { html };
})();
