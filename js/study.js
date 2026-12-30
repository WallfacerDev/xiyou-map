/* 阶段复习、专题学习、考点练习。内容复用导读、图鉴、关系和题库，不另做一套事实。 */
(function () {
  "use strict";

  const TOPICS = [
    {
      id: "baigu",
      title: "三打白骨精",
      stops: [20],
      people: ["baigu", "wukong", "tangseng"],
      chapters: [27],
      focus: "人物性格、师徒矛盾",
      summary: "白骨精三次变化成村姑、老妇、老翁，唐僧肉眼凡胎，写下贬书赶走悟空。"
    },
    {
      id: "bajiao",
      title: "三调芭蕉扇",
      stops: [47, 48, 49],
      people: ["tieshan", "niumowang", "wukong", "bajiaoshan"],
      chapters: [59, 60, 61],
      focus: "情节复述、取经决心",
      summary: "火焰山挡路。悟空一调得假扇，二调变作牛魔王得真扇，三调靠诸神收缚牛魔王，铁扇公主献扇息火。"
    },
    {
      id: "zhenjia",
      title: "真假美猴王",
      stops: [45, 46],
      people: ["wukong", "liuer", "rulai", "tangseng"],
      chapters: [56, 57, 58],
      focus: "真假对照、主题理解",
      summary: "唐僧再贬悟空后，六耳猕猴假冒行者。真假打到灵山，如来指出真假。"
    },
    {
      id: "naotian",
      title: "大闹天宫",
      stops: [8],
      people: ["wukong", "rulai", "yapie", "jingu"],
      chapters: [1, 2, 3, 4, 5, 6, 7, 14],
      questions: ["8:naotian:bimawen", "8:naotian:pantao", "8:naotian:wuxing"],
      focus: "反抗精神、性格成因",
      summary: "石猴出世、学艺、闹龙宫地府、反天庭，被压五行山。取经从揭帖收徒开始。"
    },
    {
      id: "tangseng",
      title: "唐僧历次遇险",
      stops: [5, 7, 20, 27, 36, 43, 46, 61, 78],
      people: ["tangseng", "wukong"],
      chapters: [13, 27, 39, 49, 54, 58, 74, 93],
      focus: "遇险类型、性格弱点",
      summary: "唐僧多次被捉：出城逢虎、白骨精、乌鸡国、通天河、女儿国、真假猴王、狮驼岭、天竺招婚。"
    },
    {
      id: "hosts",
      title: "妖怪与主人",
      stops: [11, 14, 24, 31, 39, 58, 64, 66, 75],
      people: ["guanyin", "laojun", "wenshu", "puxian", "lingji"],
      chapters: [17, 21, 35, 42, 52, 71, 77, 79, 90],
      focus: "后台对照、收服关系",
      summary: "许多妖怪本是神佛的坐骑或童子。收服时常要请回主人，不能只记打架。"
    },
    {
      id: "treasures",
      title: "法宝归属",
      stops: [8, 10, 12, 14, 16, 18, 24, 31, 41, 47, 54, 58, 60],
      people: ["jingubang", "jinlan", "bajiaoshan", "jingangzhuo"],
      chapters: [3, 12, 14, 19, 21, 22, 24, 33, 35, 42, 52, 59, 66, 70, 73],
      questions: [
        "8:treasures:jingubang", "14:rel:lingji:dingfeng:owns", "24:rel:yinjiao:huluzi:owns",
        "31:treasures:jingping", "41:rel:laojun:jingangzhuo:owns",
        "47:rel:tieshan:bajiaoshan:owns", "54:rel:mile:renzhongdai:owns", "60:rel:pilan:xiuhuazhen:owns"
      ],
      focus: "主人、来历、作用",
      summary: "金箍棒、袈裟、芭蕉扇、金刚琢等法宝各有主人。复习时先记「谁的、做什么、在哪一难」。"
    },
    {
      id: "growth",
      title: "师徒成长",
      stops: [8, 9, 12, 16, 20, 46],
      people: ["tangseng", "wukong", "bajie", "sha", "longma"],
      chapters: [14, 15, 19, 22, 27, 58],
      focus: "入队顺序、性格变化",
      summary: "收徒顺序是悟空、白龙马、八戒、沙僧。成长写在收徒、被贬、再聚和真假难辨里。"
    },
    {
      id: "three",
      title: "数字「三」",
      stops: [20, 33, 47, 48, 49, 61, 62, 63],
      people: ["baigu", "sandaxian", "niumowang"],
      chapters: [27, 44, 45, 46, 59, 60, 61, 74, 75, 76],
      focus: "情节归纳、数字记忆",
      summary: "三打白骨精、车迟国三大仙、三调芭蕉扇、狮驼岭三魔。先分清是哪一组「三」。"
    },
    {
      id: "kingdoms",
      title: "重要国家",
      stops: [22, 26, 33, 43, 50, 56, 65, 70, 78],
      people: ["tangseng"],
      chapters: [29, 37, 44, 54, 62, 68, 78, 84, 93],
      focus: "国名、事件、人物",
      summary: "宝象国、乌鸡国、车迟国、西梁女国、祭赛国、朱紫国、比丘国、灭法国、天竺国，各有一件必记事件。"
    }
  ];

  window.XIYOU_STUDY = { topics: TOPICS };
  const app = window.XIYOU_APP;
  const progress = window.XIYOU_PROGRESS;
  if (!app || !progress || typeof document === "undefined") return;

  const steps = app.steps;
  const journey = app.journey;
  const guide = window.XIYOU_GUIDE;
  const dex = window.XIYOU_BESTIARY;
  const rel = window.XIYOU_RELATIONS;
  const quiz = window.XIYOU_QUIZ;
  const academy = window.XIYOU_ACADEMY;
  const body = document.getElementById("study-body");
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const stepOf = (n) => steps.find((s) => s.n === n);
  const deepOf = (n) => (guide && guide.deep && guide.deep[n]) || null;

  const BASIC_QUESTIONS = new Set([
    "1:h0", "2:h0", "3:h1", "4:h1", "7:h0", "8:h1", "9:h0", "10:h1", "11:h0", "12:h0",
    "16:h0", "19:h0", "20:h0", "24:h0", "28:h0", "31:h1", "33:h0", "36:h0", "40:h1",
    "46:h0", "48:h1", "50:h0", "53:h0", "53:h1", "58:h1", "59:h0", "60:h1", "62:h0",
    "66:h0", "74:h1", "75:h0", "78:h0", "80:h0", "81:h1"
  ]);
  const CAST_QUESTIONS = new Set([
    "10:h0", "17:h2", "20:h2", "27:h2", "31:h2", "43:h2", "45:h2",
    "48:h2", "58:h2", "65:h1", "70:h2", "72:h2", "78:h1"
  ]);
  const EXAM_TITLES = { basic: "基础识记", order: "情节排序", cast: "人物分析" };
  const SHORT_ANSWERS = [
    [8, "取经队伍第一位徒弟是谁？在何处收服？", [
      "孙悟空是唐僧收下的第一位徒弟。",
      "地点是两界山，也叫五行山。唐僧揭去如来的压帖，救出悟空。"
    ]],
    [8, "结合本段说明孙悟空为何愿意保唐僧。", [
      "观音先劝悟空皈依，安排他做取经人的徒弟，护送取经以修正果。",
      "唐僧揭帖救他脱困，悟空履行先前的承诺，拜唐僧为师并护送他西行。"
    ]],
    [9, "白龙马原来是什么身份？他在队伍中起什么作用？", [
      "他原是西海龙王的三太子。",
      "在鹰愁涧经观音点化后化为白马，驮唐僧西行。遇到危难时也能现出原形相助。"
    ]],
    [10, "观音院为什么要放火？结果如何？", [
      "金池长老贪图锦襕袈裟，听从广谋的计策，想烧死唐僧师徒夺取袈裟。",
      "悟空借辟火罩护住唐僧，禅院大半被烧，袈裟在火灾中失窃。"
    ]],
    [10, "观音院失火与黑风山失袈裟有何因果？", [
      "黑熊精见观音院起火赶来，见到袈裟后趁乱取走，带回黑风洞。",
      "正因为袈裟被盗，悟空才去黑风山追索，最终请观音相助。"
    ]],
    [11, "黑风山失袈裟一事表现了哪些人物的性格？各举一例。", [
      "金池长老贪婪，见到珍贵袈裟后图谋据为己有。",
      "黑熊精见宝起贪心，趁火盗走袈裟。",
      "悟空机智灵活，自己难以制服黑熊精时，转而请观音帮忙取回袈裟。"
    ]],
    [12, "简述猪八戒加入取经队伍的过程。", [
      "猪八戒在高老庄强占高翠兰，悟空出面与他交战。",
      "他得知悟空随取经人而来，愿遵观音先前的安排，拜唐僧为师，随队西行。"
    ]],
    [12, "用高老庄一段概括猪八戒性格的两面性。", [
      "贪恋婚配，强占高翠兰，给高家带来困扰。",
      "能听劝并改过，认出取经人后愿意拜师，离开高老庄随队西行。"
    ]],
    [15, "流沙河为什么难渡？", [
      "流沙河宽达八百里，河水连鹅毛都浮不起，寻常船只无法渡过。",
      "河中还有妖怪沙悟净阻路，师徒当时无法安全带唐僧过河。"
    ]],
    [15, "流沙难渡和收得沙僧这两难如何衔接？", [
      "前一难写水险与沙悟净阻路，师徒过不了河。",
      "后一难木叉引沙悟净皈依，沙悟净用九个骷髅和葫芦结成法船，助师徒渡河。"
    ]],
    [16, "唐僧按什么顺序收下三徒、得到白龙马？各在何处？", [
      "先在两界山收孙悟空，再在鹰愁涧得到白龙马。",
      "随后在高老庄收猪八戒，最后在流沙河收沙僧。"
    ]],
    [17, "四圣试禅心中谁的定力最弱？从哪里看出？", [
      "猪八戒的定力最弱。",
      "四圣假作母女招亲，唐僧等人守住了取经志向，唯有八戒动心应婚，最后受了惩戒。"
    ]],
    [18, "概括五庄观故事的起因、经过和结果。", [
      "镇元子留下人参果接待唐僧，唐僧不识仙果，不肯食用。",
      "悟空偷果后又推倒果树，师徒被捉。后请观音甘露救活果树，镇元子与悟空结拜。"
    ]],
    [20, "唐僧为什么赶走孙悟空？", [
      "唐僧肉眼凡胎，只见悟空接连「打死」三人，认定他滥杀无辜。",
      "他持守戒杀，又被悟空讥为见美色动了凡心，因而恼怒。",
      "八戒三次进谗，说障眼法和分行李，是唐僧写下贬书的直接推手。",
      "深层是火眼识妖与凡眼慈悲的冲突，加上师徒缺少信任。贬书只写一次。"
    ]],
    [20, "八戒在三打白骨精里起了什么作用？", [
      "村姑被打后，他说罐中秽物是悟空的障眼法。",
      "他又说悟空要分行李，并在现出骷髅后再次进谗。",
      "三次进谗推动唐僧写下贬书。后来请回悟空的也是八戒。"
    ]],
    [20, "悟空临行为什么流泪？", [
      "他除妖护师，却被当作滥杀，忠心不被理解。",
      "他感念揭帖之恩，不忍取经半途而废。",
      "他仍嘱咐沙僧护师。受屈仍拜别，较之「老孙去也」更能隐忍。"
    ]],
    [31, "谁收服了红孩儿？此事与火焰山有何关联？", [
      "观音收红孩儿为善财童子。",
      "铁扇公主因此记恨悟空，后文火焰山不肯轻易借出芭蕉扇。"
    ]],
    [34, "车迟国斗法比了哪些项目？", [
      "先比求雨，再比云梯显圣坐禅和隔板猜枚。",
      "此后又赌砍头、剖腹、下油锅。三大仙落败后现出虎、鹿、羊的本相。"
    ]],
    [43, "西梁女国情节主要表现唐僧什么品质？", [
      "表现唐僧守戒，并以取经为重。",
      "女王愿以一国之富招他为夫，他仍要西行。悟空定计，倒换关文后脱身。"
    ]],
    [46, "假美猴王是谁？最后怎样分辨真假？", [
      "假悟空是六耳猕猴，如来当面指出。",
      "照妖镜、紧箍咒都难辨。金钵盂罩住后，悟空一棒将他打死。",
      "「二心」「心魔」是寓意解读，情节身份以如来所说为准。"
    ]],
    [48, "简述三调芭蕉扇的经过。", [
      "一调被扇到小须弥山，得定风丹后钻腹，得到的是假扇，越扇火越旺。",
      "二调变作牛魔王骗得真扇，又被牛王变作八戒骗回。",
      "三调有天兵助力，牛王被收，铁扇公主献扇。连扇四十九扇才断火根。"
    ]],
    [61, "狮驼岭三魔是谁？最后怎样被收？", [
      "三魔是青狮、白象、大鹏。",
      "如来到来，文殊、普贤收回坐骑，大鹏也归顺佛门。"
    ]],
    [65, "比丘国故事表现了取经人怎样的用心？", [
      "国王听信国丈，要取一千一百一十一个小儿的心肝做药引。",
      "唐僧不忍小儿受害，悟空救出孩子，揭出国丈是寿星的白鹿。",
      "取经之外，师徒也救了眼前的人命。"
    ]],
    [81, "为什么取经成功后还要补一难？", [
      "难簿上只记了八十难，九九之数未满。",
      "东归再过通天河，老鼋淬水，经书浸湿，八十一难才完成。"
    ]]
  ];

  const SENIOR_TASKS = [
    {
      n: 20,
      title: "回目细读 · 三打白骨精",
      prompt: "第27回回目是「尸魔三戏唐三藏，圣僧恨逐美猴王」。上句和下句分别写谁？「恨逐」的恨从哪里来？",
      evidence: ["三戏：村姑、老妇、老翁", "唐僧先疑后信，又听八戒障眼法之说", "贬书与阿鼻地狱之誓", "悟空噙泪拜别"],
      sample: "上句写尸魔三次变化戏弄唐僧，下句写唐僧怀恨赶走悟空。恨来自他看见「打死」三人，也来自悟空讥他动了凡心，更被八戒的谗言推实。唐僧并非全无判断，见长蛆后一度相信，最终仍写下贬书。答题要同时写出妖的计策和唐僧的误判。"
    },
    {
      n: 8,
      title: "心性线 · 心猿归正",
      prompt: "第14回回目「心猿归正，六贼无踪」。收徒之外，这一回还写了哪两件约束悟空的事？",
      evidence: ["打死六个剪径强人", "「老孙去也」", "东海龙王讲圯桥进履", "定心真言即紧箍咒"],
      sample: "六个强人的名字对应六贼，打死他们与「归正」写在同一回。悟空负气出走，龙王劝回，观音留下的紧箍咒从此约束他。归正之后神通仍在，变化在他开始受师徒关系约束。"
    },
    {
      n: 46,
      title: "真假与二心",
      prompt: "如来说假悟空是六耳猕猴，回目又写「二心搅乱大乾坤」。情节身份和寓意怎样同时成立？",
      evidence: ["脊背上砑了一下，唐僧未死", "照妖镜里两个影子相同", "谛听知而不言", "如来指出六耳，悟空打死"],
      sample: "情节上，假悟空是混世四猴之一的六耳猕猴，打死他的是孙悟空。寓意上，回目和如来的「二心」把这场争斗读成取经之心的分裂。答「他是谁」用如来的话，答「这一回意味着什么」再用二心，两层不要混成「毫毛分身」。"
    },
    {
      n: 48,
      title: "三复与成长 · 芭蕉扇",
      prompt: "三调芭蕉扇每次失败的原因有何不同？这与悟空的行事有什么关系？",
      evidence: ["一调假扇，越扇火越旺", "二调真扇被牛王变作八戒骗回", "悟空只会变长，不会收小", "三调天兵合力，四十九扇断根"],
      sample: "第一次败在法宝和假扇，第二次败在变化和得意，第三次才靠合力收场。三次结构相同，难点在升级。悟空从独自钻腹，走到需要八戒和天将，行事比早年更懂得借力。"
    },
    {
      n: 65,
      title: "慈悲的两面",
      prompt: "唐僧的慈悲在白虎岭和比丘国，为什么一处误事，一处救人？",
      evidence: ["白虎岭：尸魔变作良善之人", "八戒障眼法之说", "比丘国：鹅笼中的小儿", "驿丞劝他莫问，唐僧仍要问明"],
      sample: "白虎岭上，慈悲对着变化出来的假人，又缺少火眼和信任，于是误逐悟空。比丘国里，小儿确在笼中，驿丞和八戒都劝他莫管，他仍要救。同一性格，要看对象是真苦还是假善，也要看他是否听进谗言。"
    },
    {
      n: 81,
      title: "圆满与不全",
      prompt: "难数必须满八十一，经书却在晒经时沾破。这两笔放在一起，怎样理解小说的结束？",
      evidence: ["观音说还少一难", "老鼋淬水湿经", "晒经石上沾破经尾", "原文说到天地不全"],
      sample: "补难使九九之数圆满，功行有了完成的形式。经尾沾破又留下不全。结束因此既有归真，也有缺憾。讨论时两处原文都要引用，避免只写「善始善终」。"
    }
  ];

  let mode = "phase";
  let topicId = "baigu";
  let tagId = "";
  let academyLevel = "junior";
  let seniorFocus = "";
  let renderedView;
  let active = false;
  const drafts = new Map();
  const openJuniorDetails = new Set();
  const draftInputs = "textarea[data-short], textarea[data-senior], textarea[data-chain], textarea[data-junior], textarea[data-paper]";
  const phaseTypes = ["hand", "plot", "rel", "chtitle"];
  const topicTypes = ["hand", "plot", "rel"];

  function phaseRange(phase) {
    const ns = [];
    for (let i = phase.from; i <= phase.to; i++) ns.push(steps[i].n);
    return ns;
  }

  function phaseItems(phase) {
    const ns = new Set(phaseRange(phase));
    return (dex && dex.items || []).filter((it) => ns.has(it.n));
  }

  function pitfalls(ns) {
    return ns.map((n) => {
      const d = deepOf(n);
      return d && d.pitfall ? { n, text: d.pitfall } : null;
    }).filter(Boolean).slice(0, 6);
  }

  function hostRows() {
    if (!rel) return "";
    return rel.links
      .filter((l) => l.type === "mount" || l.type === "servant")
      .map((l) => {
        const a = rel.people.get(l.a);
        const b = rel.people.get(l.b);
        return `<li><button type="button" data-n="${l.n}">${esc(a.name)} · ${rel.types[l.type].label} · ${esc(b.name)}</button><small>${esc(l.src)}</small></li>`;
      })
      .join("");
  }

  function treasureRows() {
    if (!rel) return "";
    return rel.links
      .filter((l) => l.type === "owns")
      .map((l) => {
        const a = rel.people.get(l.a);
        const b = rel.people.get(l.b);
        return `<li><button type="button" data-n="${l.n}">${esc(b.name)} · ${esc(a.name)}</button><small>${esc(l.src)}</small></li>`;
      })
      .join("");
  }

  function stopBtns(ns) {
    return ns.map((n) => {
      const s = stepOf(n);
      return s ? `<button type="button" class="study-chip" data-n="${n}">第${n}难 · ${esc(s.name)}</button>` : "";
    }).join("");
  }

  function chapterBtns(chs) {
    return (chs || []).map((c) => `<button type="button" class="text-btn" data-read-ch="${c}">读第${c}回</button>`).join("");
  }

  function chapterOf(n) {
    const step = stepOf(n);
    return step && step.chapter ? step.chapter : null;
  }

  function linkText(text) {
    const source = String(text ?? "");
    let html = "";
    let last = 0;
    const pattern = /第((?:\d+、)*\d+(?:至\d+)?)回/g;
    let match;
    while ((match = pattern.exec(source))) {
      html += esc(source.slice(last, match.index));
      const spec = match[1];
      const chapters = [];
      if (spec.includes("至")) {
        const [from, to] = spec.split("至").map(Number);
        html += esc(match[0]);
        if (from && to) {
          html += ` <button type="button" class="text-btn" data-read-ch="${from}">读第${from}回</button>`;
          if (to !== from) html += ` <button type="button" class="text-btn" data-read-ch="${to}">读第${to}回</button>`;
        }
      } else {
        spec.split("、").forEach((part) => {
          const n = Number(part);
          if (n >= 1 && n <= 100) chapters.push(n);
        });
        html += chapters.length
          ? chapters.map((n, i) => `${i ? "、" : ""}<button type="button" class="text-btn" data-read-ch="${n}">第${n}回</button>`).join("")
          : esc(match[0]);
      }
      last = match.index + match[0].length;
    }
    html += esc(source.slice(last));
    return html;
  }

  function evidenceHtml(items) {
    return `<p class="academy-evidence">${(items || []).map((item) => linkText(item)).join(" · ")}</p>`;
  }

  function quoteHtml(quote, chapter) {
    if (!quote) return "";
    const jump = chapter ? ` <button type="button" class="text-btn" data-read-ch="${chapter}">读第${chapter}回</button>` : "";
    return `<p class="academy-quote">「${esc(quote)}」${jump}</p>`;
  }

  function quizBtn(label, act, extra) {
    return `<button type="button" class="q-btn is-primary" data-study="${act}" ${extra || ""}>${esc(label)}</button>`;
  }

  function renderPhase() {
    const phase = app.phaseOf(app.getIndex());
    const pg = (guide && guide.phases || []).find((p) => p.id === phase.id) || {};
    const ns = phaseRange(phase);
    const items = phaseItems(phase);
    const must = (pg.mustKnow || []).map((m) => `<li><button type="button" data-n="${m.n}">第${m.n}难 · ${esc(m.label)}</button></li>`).join("");
    const people = items.map((it) => `<button type="button" class="study-chip" data-dex="${esc(it.id)}">${esc(it.name)}</button>`).join("");
    const pits = pitfalls(ns).map((p) => `<li>第${p.n}难：${esc(p.text)}</li>`).join("");
    const from = steps[phase.from];
    const to = steps[phase.to];
    return `
      <h3>${esc(phase.label)} · 阶段复习</h3>
      <p class="theme-line">路线：第${from.n}难「${esc(from.name)}」到第${to.n}难「${esc(to.name)}」</p>
      <p class="theme-line"><strong>阶段主题：</strong>${esc(pg.themeZh || "")}</p>
      <p class="theme-line">${esc(pg.summaryZh || "")}</p>
      <h4>必记情节</h4>
      <ul class="must-know-list">${must}</ul>
      <h4>本段人物与法宝</h4>
      <div class="study-chips">${people || "<span class='theme-line'>本段暂无图鉴条目。</span>"}</div>
      <h4>易混情节</h4>
      <ul class="guide-block" style="padding-left:1.1em">${pits || "<li>先读本段导读里的易混难点。</li>"}</ul>
      <div class="study-actions">${quizBtn("本段检测 10 题", "phase-quiz", `data-phase="${esc(phase.id)}"`)}</div>`;
  }

  function renderTopics() {
    const topic = TOPICS.find((t) => t.id === topicId) || TOPICS[0];
    const questionCount = topic.questions?.length ?? Math.min(8, questionGroups(topic.stops, topicTypes).flat().length);
    const nav = TOPICS.map((t) => `<button type="button" class="dex-chip${t.id === topic.id ? " is-active" : ""}" data-topic="${t.id}">${esc(t.title)}</button>`).join("");
    const people = (topic.people || []).map((id) => {
      const p = rel && rel.people.get(id);
      const it = dex && dex.items.find((x) => x.id === id);
      const name = (p && p.name) || (it && it.name) || id;
      return `<button type="button" class="study-chip" data-dex="${esc(id)}">${esc(name)}</button>`;
    }).join("");
    const extra = topic.id === "hosts" ? `<h4>妖怪与主人对照</h4><ul class="must-know-list">${hostRows()}</ul>`
      : topic.id === "treasures" ? `<h4>法宝归属</h4><ul class="must-know-list">${treasureRows()}</ul>` : "";
    return `
      <h3>专题学习</h3>
      <div class="dex-chips" role="group" aria-label="专题">${nav}</div>
      <article class="study-topic">
        <h4>${esc(topic.title)}</h4>
        <p class="theme-line"><strong>复习重点：</strong>${esc(topic.focus)}</p>
        <p class="theme-line">${esc(topic.summary)}</p>
        <h4>相关难次</h4>
        <div class="study-chips">${stopBtns(topic.stops)}</div>
        <h4>相关人物与法宝</h4>
        <div class="study-chips">${people}</div>
        <h4>原文</h4>
        <p class="study-reads">${chapterBtns(topic.chapters)}</p>
        ${extra}
        <div class="study-actions">${quizBtn(`专题练习 ${questionCount} 题`, "topic-quiz", `data-topic="${esc(topic.id)}"`)}</div>
      </article>`;
  }

  function shortCards() {
    return SHORT_ANSWERS.map(([n, question, points], i) => `
      <details class="quiz-item">
        <summary>简答 ${i + 1} · 第${n}难</summary>
        <p>${esc(question)}</p>
        <label class="study-self">先自己写要点<textarea rows="3" data-short="${i}"></textarea></label>
        <details class="quiz-answer">
          <summary>参考答案与得分点</summary>
          <ul>${points.map((text) => `<li>${esc(text)}</li>`).join("")}</ul>
        </details>
        <p class="study-reads"><button type="button" class="text-btn" data-n="${n}">回看第${n}难</button></p>
      </details>`).join("");
  }

  function renderExam() {
    return `
      <h3>考点练习</h3>
      <p class="theme-line">题目都来自本地题库和导读，可离线练习。简答先自写，再对照得分点。</p>
      <div class="study-actions">
        ${quizBtn("基础识记", "exam", 'data-exam="basic"')}
        ${quizBtn("情节排序", "exam", 'data-exam="order"')}
        ${quizBtn("人物分析", "exam", 'data-exam="cast"')}
      </div>
      <h4>简答训练</h4>
      <div class="quiz-list">${shortCards()}</div>`;
  }

  function seniorCards() {
    return SENIOR_TASKS.map((task, i) => `
      <details class="quiz-item">
        <summary>论述 ${i + 1} · ${esc(task.title)}</summary>
        <p>${esc(task.prompt)}</p>
        <label class="study-self">先自己写提纲或短评<textarea rows="4" data-senior="${i}"></textarea></label>
        <details>
          <summary>展开必备证据与示例</summary>
          <p><strong>必备证据</strong></p>
          <ul>${task.evidence.map((text) => `<li>${esc(text)}</li>`).join("")}</ul>
          <p><strong>示例</strong></p>
          <p>${esc(task.sample)}</p>
          <p class="study-reads"><button type="button" class="text-btn" data-n="${task.n}">回看第${task.n}难</button></p>
        </details>
      </details>`).join("");
  }

  function chapterButtons(chs) {
    return chapterBtns(chs);
  }

  function renderJunior() {
    if (!academy) return `<h3>初中研读</h3><p class="theme-line">主题材料尚未载入。</p>`;
    const tags = academy.juniorTags || academy.tags.filter((tag) => tag.level !== "senior");
    const active = tags.find((tag) => tag.id === tagId) || null;
    const chips = tags.map((tag) => `<button type="button" class="dex-chip${active && active.id === tag.id ? " is-active" : ""}" data-academy-tag="${esc(tag.id)}">${esc(tag.label)}</button>`).join("");
    const chains = academy.chainsFor ? academy.chainsFor(active && active.id) : academy.chains;
    const taskList = academy.tasksFor ? academy.tasksFor(active && active.id) : academy.juniorTasks;
    const chainHtml = chains.map((chain) => `
      <article class="academy-card">
        <h4>${esc(chain.title)}</h4>
        <ol class="academy-chain">${chain.steps.map((step) => {
          const chapter = step.chapter || chapterOf(step.n);
          return `<li><button type="button" class="text-btn" data-n="${step.n}">第${step.n}难</button>${chapter ? ` <button type="button" class="text-btn" data-read-ch="${chapter}">读第${chapter}回</button>` : ""} ${linkText(step.text)}</li>`;
        }).join("")}</ol>
        <label class="study-self">先按顺序自己复述这条因果<textarea rows="3" data-chain="${esc(chain.id)}"></textarea></label>
        <details>
          <summary>展开追问</summary>
          <p class="senior-ask"><strong>追问：</strong>${linkText(chain.ask)}</p>
        </details>
      </article>`).join("");
    const taskHtml = taskList.map((task) => `
      <details class="academy-card">
        <summary>${esc(task.title)}</summary>
        <p>${linkText(task.prompt)}</p>
        <label class="study-self">先自己写出主题判断<textarea rows="3" data-junior="${esc(task.title)}"></textarea></label>
        <details>
          <summary>展开得分点</summary>
          <ul>${task.points.map((point) => `<li>${linkText(point)}</li>`).join("")}</ul>
        </details>
        <p class="study-reads"><button type="button" class="text-btn" data-n="${task.n}">回看第${task.n}难</button></p>
      </details>`).join("");
    return `
      <h3>初中研读</h3>
      <p class="theme-line">先按标签缩小范围，再顺着因果链复述情节。主题判断要回到这一难里谁做了什么。</p>
      <p class="theme-line">${linkText(academy.historyJunior)}</p>
      <div class="dex-chips" role="group" aria-label="初中标签">
        <button type="button" class="dex-chip${active ? "" : " is-active"}" data-academy-tag="">全部</button>
        ${chips}
      </div>
      ${active ? `<h4>${esc(active.label)}</h4>
        <div class="study-chips">${stopBtns(active.stops)}</div>
        <p class="study-reads">${chapterButtons(active.chapters)}</p>` : ""}
      <h4>情节因果链</h4>
      ${chainHtml || "<p class='theme-line'>这一标签暂无单独因果链，先回看上面的难次。</p>"}
      <h4>主题归因</h4>
      ${taskHtml || "<p class='theme-line'>这一标签下的主题，请结合上面的难次自己归纳。</p>"}`;
  }

  function sectionHtml(section) {
    return `<h4>${esc(section.title)}</h4>
      ${quoteHtml(section.quote, section.chapter)}
      <p>${linkText(section.text)}</p>
      ${section.discuss ? `<p class="senior-ask"><strong>讨论：</strong>${linkText(section.discuss)}</p>` : ""}
      ${section.limit ? `<p class="academy-limit"><strong>限定：</strong>${linkText(section.limit)}</p>` : ""}
      ${evidenceHtml(section.evidence)}`;
  }

  function compareTable(rows) {
    if (!rows || !rows.length) return "";
    return `<table class="academy-table"><thead><tr><th>方面</th><th>历史玄奘</th><th>小说唐僧</th></tr></thead><tbody>
      ${rows.map((row) => `<tr><td>${esc(row.aspect)}</td><td>${linkText(row.history)}</td><td>${linkText(row.novel)}</td></tr>`).join("")}
    </tbody></table>`;
  }

  function theoryList(items) {
    if (!items || !items.length) return "";
    return `<div class="academy-theories">${items.map((item) => `<p><strong>${esc(item.name)}</strong>　${linkText(item.use)} ${linkText(item.example)}</p>`).join("")}</div>`;
  }

  function renderSenior() {
    const nav = academy ? [
      ...academy.dimensions.map((dim) => `<button type="button" class="study-chip" data-academy-focus="academy-dim-${esc(dim.id)}">${esc(dim.title.split(" · ")[0])}</button>`),
      `<button type="button" class="study-chip" data-academy-focus="academy-ming">明代隐喻</button>`,
      `<button type="button" class="study-chip" data-academy-focus="academy-papers">写作</button>`
    ].join("") : "";
    const dimensions = academy ? academy.dimensions.map((dim) => `
      <details class="academy-card" id="academy-dim-${esc(dim.id)}"${seniorFocus === `academy-dim-${dim.id}` ? " open" : ""}>
        <summary>${esc(dim.title)}</summary>
        <p>${linkText(dim.lead)}</p>
        ${compareTable(dim.compare)}
        ${theoryList(dim.theories)}
        ${dim.sections.map(sectionHtml).join("")}
      </details>`).join("") : "";
    const ming = academy ? academy.ming.map((item) => `
      <details class="academy-card" id="academy-ming-${esc(item.id)}"${seniorFocus === "academy-ming" || seniorFocus === `academy-ming-${item.id}` ? " open" : ""}>
        <summary>明代社会隐喻 · ${esc(item.title)}</summary>
        ${quoteHtml(item.quote, item.chapter)}
        <p>${linkText(item.text)}</p>
        ${item.analogy ? `<p><strong>可以类比：</strong>${linkText(item.analogy)}</p>` : ""}
        ${item.limit ? `<p class="academy-limit"><strong>限定：</strong>${linkText(item.limit)}</p>` : ""}
        ${item.discuss ? `<p class="senior-ask"><strong>讨论：</strong>${linkText(item.discuss)}</p>` : ""}
        ${item.chapters ? `<p class="study-reads">${chapterBtns(item.chapters)}</p>` : ""}
        ${evidenceHtml(item.evidence)}
      </details>`).join("") : "";
    const papers = academy ? academy.papers.map((paper) => `
      <details class="academy-card" id="academy-paper-${esc(paper.id)}"${seniorFocus === "academy-papers" ? " open" : ""}>
        <summary>${esc(paper.title)}</summary>
        <p>${linkText(paper.prompt)}</p>
        <label class="study-self">先自己写提纲或一段短论<textarea rows="4" data-paper="${esc(paper.id)}"></textarea></label>
        <p><strong>写法</strong></p>
        <ol>${paper.method.map((step) => `<li>${linkText(step)}</li>`).join("")}</ol>
        <p><strong>可回看的依据</strong></p>
        <ul>${paper.evidence.map((item) => `<li>${linkText(item)}</li>`).join("")}</ul>
        <details>
          <summary>展开示例写法</summary>
          <p>${linkText(paper.sample)}</p>
        </details>
      </details>`).join("") : "";
    return `
      <h3>高中整本书阅读</h3>
      <p class="theme-line">先通读，再精读指定回目。论述要有观点，也要回到原文证据。示例只示范写法，讨论可以另作判断。</p>
      ${nav ? `<div class="study-chips" role="group" aria-label="高中研读定位">${nav}</div>` : ""}
      <h4>阅读安排</h4>
      <ul class="must-know-list">
        <li>全书分三段：第1至7回、第8至12回、第13至100回。大闹天宫要直接读第1至7回。</li>
        <li>精读第7、14、27、57至58、59至61回，以及第98至100回。</li>
        <li>其余章回按遇难、识妖、请援、收服略读，比较重复里的变化。</li>
      </ul>
      ${dimensions ? `<h4>四维分析</h4>${dimensions}` : ""}
      ${ming ? `<h4 id="academy-ming">明代社会隐喻</h4><p class="theme-line">下列条目是可以引用原文来讨论的读法。先复述情节，再说明类比停在哪里。</p><p class="theme-line">${linkText(academy.mingPrelude || "")}</p><p class="study-reads">${chapterBtns([4, 5, 7])}</p>${ming}` : ""}
      ${papers ? `<h4 id="academy-papers">写作准备</h4>${papers}` : ""}
      <h4>论述训练</h4>
      <div class="quiz-list">${seniorCards()}</div>`;
  }

  function render() {
    if (!body) return;
    const view = mode === "phase" ? `phase:${app.phaseOf(app.getIndex()).id}`
      : mode === "topic" ? `topic:${topicId}`
      : mode === "junior" ? `junior:${tagId}` : mode;
    if (view === renderedView) return;
    if (renderedView?.startsWith("junior:")) {
      for (const [key, details] of juniorDetails()) {
        if (details.open) openJuniorDetails.add(key);
        else openJuniorDetails.delete(key);
      }
    }
    const chipItems = mode === "exam"
      ? [["exam", "考点"]]
      : [["phase", "阶段"], ["topic", "专题"], ["junior", "初中"], ["senior", "高中"]];
    const tabs = chipItems.map(([id, label]) => `<button type="button" class="dex-chip${mode === id ? " is-active" : ""}" data-study-mode="${id}">${label}</button>`).join("");
    const pane = mode === "topic" ? renderTopics() : mode === "junior" ? renderJunior() : mode === "exam" ? renderExam() : mode === "senior" ? renderSenior() : renderPhase();
    replaceStudyContent(tabs, pane, mode === "exam" ? "考点分类" : "复习分类");
    renderedView = view;
  }

  function replaceStudyContent(tabs, pane, groupLabel) {
    const previousFocus = document.activeElement;
    const selectedControl = previousFocus && body.contains(previousFocus) &&
      ["data-study-mode", "data-academy-tag", "data-topic"].find((attr) => previousFocus.hasAttribute(attr));
    body.innerHTML = `<div class="dex-views" role="group" aria-label="${groupLabel || "复习分类"}">${tabs}</div>${pane}`;
    body.querySelectorAll(draftInputs).forEach((input) => {
      input.value = drafts.get(draftKey(input)) || "";
    });
    if (mode === "junior") {
      for (const [key, details] of juniorDetails()) details.open = openJuniorDetails.has(key);
    }
    if (selectedControl) {
      const value = previousFocus.getAttribute(selectedControl);
      body.querySelector(`[${selectedControl}="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
    }
  }

  function* juniorDetails() {
    for (const input of body.querySelectorAll("textarea[data-chain], textarea[data-junior]")) {
      const card = input.closest(".academy-card");
      const key = draftKey(input);
      if (card.tagName === "DETAILS") yield [key, card];
      yield [key + ":followup", card.querySelector("details")];
    }
  }

  function draftKey(input) {
    return JSON.stringify(input.dataset);
  }

  function focusAcademy(id) {
    if (!id || !body || typeof body.querySelector !== "function") return;
    const node = body.querySelector(`#${id}`);
    if (!node) return;
    if (node.tagName === "DETAILS") node.open = true;
    if (typeof node.scrollIntoView === "function") node.scrollIntoView({ block: "start" });
  }

  function setMode(next) {
    mode = next;
    renderedView = null;
  }

  function openTopic(id) {
    topicId = id || TOPICS[0].id;
    mode = "topic";
    renderedView = null;
    app.setTab("study");
  }

  function openPhase() {
    mode = "phase";
    renderedView = null;
    app.setTab("study");
  }

  function openExam() {
    mode = "exam";
    renderedView = null;
    app.setTab("exam");
  }

  function openJunior(nextTag) {
    academyLevel = "junior";
    mode = "junior";
    tagId = nextTag || "";
    seniorFocus = "";
    app.setTab("study");
  }

  function openSenior(focus) {
    academyLevel = "senior";
    mode = "senior";
    if (focus && focus.dim) seniorFocus = `academy-dim-${focus.dim}`;
    else if (focus && focus.ming) seniorFocus = focus.ming === true ? "academy-ming" : `academy-ming-${focus.ming}`;
    else if (focus && focus.papers) seniorFocus = "academy-papers";
    else seniorFocus = "";
    app.setTab("study");
    focusAcademy(seniorFocus);
  }

  function getAcademyLevel() {
    return academyLevel;
  }

  function getMode() {
    return mode;
  }

  function pickFrom(ns, types, count) {
    const groups = questionGroups(ns, types);
    shuffle(groups);
    for (const group of groups) {
      shuffle(group);
      group.sort((a, b) => (b.src === "hand") - (a.src === "hand"));
    }
    const ids = new Set();
    for (let turn = 0; ids.size < count && groups.some((group) => group[turn]); turn++) {
      for (const group of groups) {
        if (group[turn]) ids.add(group[turn].id);
        if (ids.size === count) break;
      }
    }
    return practiceItems(ids);
  }

  function questionGroups(ns, types) {
    return ns.map((n) => (quiz?.bank[n] || []).filter((q) => types.includes(q.type)));
  }

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }

  function practiceItems(ids) {
    return Array.from(ids, (id) => {
      const q = quiz.byId(id);
      return { n: q.n, q };
    });
  }

  function pickExam(kind) {
    const pools = journey.phases.map((phase) => phaseRange(phase).flatMap((n) =>
      quiz.bank[n].filter((q) => {
        if (kind === "order") return q.type === "order";
        if (kind === "cast") return CAST_QUESTIONS.has(q.id);
        return q.type === "place" || BASIC_QUESTIONS.has(q.id);
      })));
    const items = [];
    // 每轮从各阶段各取一题，避免题目集中在开头几难。
    while (items.length < 10 && pools.some((pool) => pool.length)) {
      for (const pool of pools) {
        if (items.length === 10) break;
        if (!pool.length) continue;
        const [entry] = pool.splice(Math.floor(Math.random() * pool.length), 1);
        const q = quiz.byId(entry.id);
        items.push({ n: q.n, q });
      }
    }
    return items;
  }

  if (body) {
    body.addEventListener("input", (e) => {
      if (!e.target.matches(draftInputs)) return;
      const key = draftKey(e.target);
      if (e.target.value) drafts.set(key, e.target.value);
      else drafts.delete(key);
    });
    body.addEventListener("click", (e) => {
      const modeBtn = e.target.closest("[data-study-mode]");
      if (modeBtn) {
        mode = modeBtn.dataset.studyMode;
        if (mode === "junior") academyLevel = "junior";
        if (mode === "senior") academyLevel = "senior";
        renderedView = null;
        if (mode === "exam") app.setTab("exam");
        else app.setTab("study");
        render();
        return;
      }
      const focusBtn = e.target.closest("[data-academy-focus]");
      if (focusBtn) {
        seniorFocus = focusBtn.dataset.academyFocus;
        mode = "senior";
        academyLevel = "senior";
        focusAcademy(seniorFocus);
        return;
      }
      const topicBtn = e.target.closest("[data-topic]");
      if (topicBtn && !topicBtn.dataset.study) {
        topicId = topicBtn.dataset.topic;
        mode = "topic";
        render();
        return;
      }
      const tagBtn = e.target.closest("[data-academy-tag]");
      if (tagBtn) {
        tagId = tagBtn.dataset.academyTag || "";
        mode = "junior";
        academyLevel = "junior";
        render();
        return;
      }
      const nBtn = e.target.closest("[data-n]");
      if (nBtn) {
        app.openStopN(Number(nBtn.dataset.n));
        return;
      }
      const dexBtn = e.target.closest("[data-dex]");
      if (dexBtn && window.XIYOU_DEX) {
        app.setTab("dex");
        window.XIYOU_DEX.open(dexBtn.dataset.dex);
        return;
      }
      const read = e.target.closest("[data-read-ch]");
      if (read && window.XIYOU_READER) {
        window.XIYOU_READER.openChapter(Number(read.dataset.readCh));
        return;
      }
      const act = e.target.closest("[data-study]");
      if (!act) return;
      if (act.dataset.study === "phase-quiz") {
        const phase = journey.phases.find((p) => p.id === act.dataset.phase) || app.phaseOf(app.getIndex());
        const items = pickFrom(phaseRange(phase), phaseTypes, 10);
        window.XIYOU_QUEST.startPractice(`${phase.label} · 阶段检测`, items);
      } else if (act.dataset.study === "topic-quiz") {
        const topic = TOPICS.find((t) => t.id === act.dataset.topic) || TOPICS[0];
        const items = topic.questions ? practiceItems(topic.questions) : pickFrom(topic.stops, topicTypes, 8);
        window.XIYOU_QUEST.startPractice(`${topic.title} · 专题练习`, items);
      } else if (act.dataset.study === "exam") {
        const kind = act.dataset.exam;
        window.XIYOU_QUEST.startPractice(`考点 · ${EXAM_TITLES[kind]}`, pickExam(kind));
      }
    });
  }

  app.on("tab", (tab) => {
    active = tab === "study" || tab === "exam";
    if (active) render();
  });
  app.on("arrive", () => {
    if (active && mode === "phase") render();
  });

  if (app.addSearchItems) {
    app.addSearchItems(TOPICS.filter((topic) => topic.id !== "naotian").map((topic) => ({
      kind: "专题",
      exact: [topic.title],
      chapters: topic.chapters || [],
      label: topic.title,
      sub: "专题学习",
      q: `${topic.title} ${topic.focus || ""} ${topic.summary || ""}`,
      go: () => openTopic(topic.id),
    })));
  }

  window.XIYOU_STUDY = { topics: TOPICS, phaseItems, shortAnswers: SHORT_ANSWERS, seniorTasks: SENIOR_TASKS, openJunior, openSenior, openTopic, openPhase, openExam, setMode, getMode, getAcademyLevel };
})();
