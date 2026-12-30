/* 人物关系：一份事实，多处引用（图鉴「相关人物」、关系图、自动出题、数据校验）。
   节点：图鉴条目（XIYOU_BESTIARY.items 的 id）+ 取经团队 + 少量只在关系里出现的人物（extra）。
   边 { type, a, b, n, src, note, rel?, std?, ref?, noq?, quizId?, quizStem? }
     mount   a=坐骑，b=主人
     servant a=童子/侍从，b=主人
     subdue  a=收服者，b=被收服者
     owns    a=主人，b=法宝
     kin     a、b 的亲缘/结义/师徒关系，rel 为关系名（a 在前）
   n    关系主要出现的难次；src 回数引证（对照 text/chapters 原文）。
   std  通行说法（原文没有逐字写明，教材口径）；ref 回数不在该难回目范围内（回顾性提及）；
   noq  不出题；quizId 保留旧错题标识；quizStem 限定出题所问的角色或动作。 */
(function () {
  "use strict";
  const bestiary = window.XIYOU_BESTIARY;
  if (!bestiary) return;

  const TYPES = {
    mount: { label: "坐骑", fwd: "主人", rev: "坐骑", color: "#3f6f8a" },
    servant: { label: "童子", fwd: "座主", rev: "座下", color: "#5a6b4a" },
    subdue: { label: "收服", fwd: "被", rev: "收服", color: "#b5452f" },
    owns: { label: "法宝", fwd: "法宝", rev: "主人", color: "#c6952b" },
    kin: { label: "亲缘", fwd: "", rev: "", color: "#7a5a8a" }
  };

  /* 团队与只出现在关系里的人物（k：s 神佛 / y 妖魔 / t 取经人） */
  const EXTRA = [
    { id: "tangseng", name: "唐僧", k: "t", n: 1, core: true },
    { id: "wukong", name: "孙悟空", k: "t", n: 8, core: true },
    { id: "longma", name: "白龙马", k: "t", n: 9, core: true },
    { id: "bajie", name: "猪八戒", k: "t", n: 12, core: true },
    { id: "sha", name: "沙僧", k: "t", n: 16, core: true },
    { id: "tieshan", name: "铁扇公主", k: "y", n: 47 },
    { id: "taiyin", name: "太阴星君", k: "s", n: 78 },
    { id: "aoshun", name: "西海龙王", k: "s", n: 32 },
    { id: "jinghe", name: "泾河龙王", k: "s", n: 32 }
  ];

  const LINKS = [
    /* —— 坐骑 —— */
    { type: "mount", a: "saitaisui", b: "guanyin", n: 58, src: "第71回", note: "金毛犼是观音的坐骑，趁牧童打盹咬断铁索下界" },
    { type: "mount", a: "qingshi_wj", b: "wenshu", n: 27, src: "第39回", note: "乌鸡国假国王原是文殊的青毛狮子" },
    { type: "mount", a: "qingshi", b: "wenshu", n: 64, src: "第77回", std: "原文只写文殊、普贤同来收二怪", note: "青狮是文殊坐骑" },
    { type: "mount", a: "baixiang", b: "puxian", n: 64, src: "第77回", std: "原文只写文殊、普贤同来收二怪", note: "白象是普贤坐骑" },
    { type: "mount", a: "dujiaosi", b: "laojun", n: 41, src: "第52回", note: "独角兕大王原是老君的青牛" },
    { type: "mount", a: "bailu", b: "shouxing", n: 66, src: "第79回", note: "寿星说白鹿是他的脚力" },
    { type: "mount", a: "jiuling", b: "tianzun", n: 75, src: "第90回", note: "九灵元圣是太乙救苦天尊坐下的九头狮子" },

    /* —— 童子 / 侍从 —— */
    { type: "servant", a: "jinjiao", b: "laojun", n: 24, src: "第35回", note: "老君说：一个是我看金炉的童子" },
    { type: "servant", a: "yinjiao", b: "laojun", n: 24, src: "第35回", note: "老君说：一个是我看银炉的童子" },
    { type: "servant", a: "huangmei", b: "mile", n: 53, src: "第66回", note: "黄眉原是弥勒座前司磬的童儿" },

    /* —— 收服 —— */
    { type: "subdue", a: "guanyin", b: "heixiong", n: 11, src: "第17回", note: "观音收黑熊精为守山大神" },
    { type: "subdue", a: "lingji", b: "huangfeng", n: 13, src: "第21回", note: "灵吉用飞龙宝杖降黄风怪" },
    { type: "subdue", a: "guanyin", b: "honghai", n: 31, src: "第42回", note: "观音借天罡刀化莲台困住红孩儿，再收为善财童子" },
    { type: "subdue", a: "mowang", b: "tuolong", n: 32, src: "第43回", note: "摩昂奉父命领兵擒下鼍龙" },
    { type: "subdue", a: "guanyin", b: "linggan", n: 38, src: "第49回", note: "观音用紫竹篮收伏金鱼精" },
    { type: "subdue", a: "maori", b: "xiezi", n: 44, src: "第55回", note: "昴日星官一声鸣叫，蝎子精现形" },
    { type: "subdue", a: "mile", b: "huangmei", n: 54, src: "第66回", note: "弥勒用瓜田之计收回黄眉" },
    { type: "subdue", a: "guanyin", b: "saitaisui", n: 58, src: "第71回", note: "观音收回自己的坐骑金毛犼" },
    { type: "subdue", a: "pilan", b: "duomu", n: 60, src: "第73回", note: "毗蓝婆用一枚绣花针破了金光" },
    { type: "subdue", a: "wenshu", b: "qingshi", n: 64, src: "第77回", std: "原文写文殊、普贤同来收服二怪", note: "文殊、普贤同来念动真言，收服青狮、白象" },
    { type: "subdue", a: "puxian", b: "baixiang", n: 64, src: "第77回", std: "原文写文殊、普贤同来收服二怪", note: "文殊、普贤同来念动真言，收服青狮、白象" },
    { type: "subdue", a: "rulai", b: "dapeng", n: 64, src: "第77回", note: "如来亲自降服大鹏" },
    { type: "subdue", a: "litianwang", b: "laoshu", n: 69, src: "第83回", quizStem: "谁与哪吒一同收服了无底洞的老鼠精？", note: "李天王与哪吒率天兵来收服老鼠精" },
    { type: "subdue", a: "tianzun", b: "jiuling", n: 75, src: "第90回", note: "太乙救苦天尊一声令下，九灵元圣认错" },
    { type: "subdue", a: "mujin", b: "xiniu", n: 77, src: "第92回", quizStem: "哪一组星官协助悟空和摩昂降服犀牛精？", note: "四木禽星与龙太子摩昂合力降服犀牛精" },
    { type: "subdue", a: "taiyin", b: "yutu", n: 78, src: "第95回", quizId: "78:rel:yutu:taiyin:servant", quizStem: "谁认回了在广寒宫捣药的玉兔？", note: "玉兔原在广寒宫捣药，太阴星君前来认出并带回" },

    /* —— 法宝 —— */
    { type: "owns", a: "rulai", b: "yapie", n: 8, src: "第14回", ref: true, note: "如来所留的压帖，压在五行山顶", noq: true },
    { type: "owns", a: "guanyin", b: "jingu", n: 8, src: "第14回", note: "观音所授，唐僧念咒可令悟空头痛", noq: true },
    { type: "owns", a: "rulai", b: "jinlan", n: 10, src: "第12回", ref: true, note: "如来托观音带到东土的锦襕袈裟", noq: true },
    { type: "owns", a: "bajie", b: "qichi", n: 12, src: "第19回", note: "八戒的兵器九齿钉钯", noq: true },
    { type: "owns", a: "lingji", b: "dingfeng", n: 14, src: "第21回", note: "灵吉的定风丹" },
    { type: "owns", a: "sha", b: "baozhang", n: 16, src: "第22回", note: "沙僧的降妖宝杖", noq: true },
    { type: "owns", a: "zhenyuan", b: "renshen", n: 18, src: "第24回", note: "五庄观镇元大仙的人参果", noq: true },
    { type: "owns", a: "laojun", b: "huluzi", n: 24, src: "第35回", quizId: "24:rel:yinjiao:huluzi:owns", quizStem: "紫金红葫芦原是谁用来装丹的宝物？", note: "银角用过这葫芦，太上老君说它原是自己用来装丹的" },
    { type: "owns", a: "laojun", b: "huangjin", n: 24, src: "第35回", note: "老君说：绳子是我一根勒袍的带" },
    { type: "owns", a: "laojun", b: "huanhun", n: 27, src: "第39回", note: "老君的九转还魂丹", noq: true },
    { type: "owns", a: "guanyin", b: "jingping", n: 31, src: "第42回", note: "观音的净瓶与甘露" },
    { type: "owns", a: "laojun", b: "jingangzhuo", n: 41, src: "第52回", note: "金刚琢是老君的随身法宝" },
    { type: "owns", a: "tieshan", b: "bajiaoshan", n: 47, src: "第59回", note: "铁扇公主的芭蕉扇" },
    { type: "owns", a: "mile", b: "renzhongdai", n: 54, src: "第66回", note: "弥勒的人种袋" },
    { type: "owns", a: "saitaisui", b: "zijinling", n: 58, src: "第70回", quizStem: "在麒麟山用紫金铃放火、喷烟、飞沙的是谁？", note: "赛太岁在麒麟山使用紫金铃；第71回说铃由老君炼成" },
    { type: "owns", a: "pilan", b: "xiuhuazhen", n: 60, src: "第73回", note: "毗蓝婆的绣花针" },
    { type: "owns", a: "jieyin", b: "wudi", n: 80, src: "第98回", note: "接引佛祖撑无底船" },
    { type: "owns", a: "wukong", b: "jingubang", n: 8, src: "第3回", ref: true, note: "悟空在东海龙宫取得如意金箍棒", noq: true },

    /* —— 亲缘 / 结义 / 师徒（a 在前） —— */
    { type: "kin", a: "rulai", b: "tangseng", rel: "前世师徒", n: 1, src: "第100回", ref: true, note: "如来说：汝前世原是我之二徒，名唤金蝉子", noq: true },
    { type: "kin", a: "tangseng", b: "wukong", rel: "师徒", n: 8, src: "第14回", note: "两界山收悟空为徒", noq: true },
    { type: "kin", a: "tangseng", b: "longma", rel: "师徒", n: 9, src: "第15回", note: "白龙马被观音点化，驮唐僧西行", noq: true },
    { type: "kin", a: "tangseng", b: "bajie", rel: "师徒", n: 12, src: "第19回", note: "八戒在云栈洞被降服，到高老庄拜师", noq: true },
    { type: "kin", a: "tangseng", b: "sha", rel: "师徒", n: 16, src: "第22回", note: "沙僧在流沙河归顺", noq: true },
    { type: "kin", a: "guanyin", b: "muzha", rel: "师徒", n: 16, src: "第22回", note: "惠岸行者随观音，奉旨到流沙河传话", noq: true },
    { type: "kin", a: "litianwang", b: "muzha", rel: "父子", n: 16, src: "第8回", ref: true, note: "木吒自称托塔天王二太子", noq: true },
    { type: "kin", a: "litianwang", b: "nezha", rel: "父子", n: 40, src: "第4回", ref: true, note: "哪吒是托塔李天王的三太子", noq: true },
    { type: "kin", a: "lishan", b: "guanyin", rel: "同扮四圣", n: 17, src: "第23回", note: "黎山老母与观音、文殊、普贤化作母女试禅心", noq: true },
    { type: "kin", a: "lishan", b: "wenshu", rel: "同扮四圣", n: 17, src: "第23回", note: "黎山老母与观音、文殊、普贤化作母女试禅心", noq: true },
    { type: "kin", a: "lishan", b: "puxian", rel: "同扮四圣", n: 17, src: "第23回", note: "黎山老母与观音、文殊、普贤化作母女试禅心", noq: true },
    { type: "kin", a: "zhenyuan", b: "wukong", rel: "结义兄弟", n: 19, src: "第26回", note: "镇元子与悟空不打不相识，结为兄弟", noq: true },
    { type: "kin", a: "niumowang", b: "honghai", rel: "父子", n: 28, src: "第40回", note: "土地说：他是牛魔王的儿子，罗刹女养的", noq: true },
    { type: "kin", a: "tieshan", b: "honghai", rel: "母子", n: 28, src: "第59回", ref: true, note: "铁扇公主是牛魔王的妻、红孩儿的母", noq: true },
    { type: "kin", a: "aoshun", b: "mowang", rel: "父子", n: 32, src: "第43回", note: "西海龙王唤太子摩昂领兵擒鼍龙（本回称敖顺，第3、15回称敖闰）", noq: true },
    { type: "kin", a: "jinghe", b: "tuolong", rel: "父子", n: 32, src: "第43回", note: "鼍龙是泾河龙王之子，西海龙王的外甥", noq: true },
    { type: "kin", a: "mowang", b: "tuolong", rel: "表兄弟", n: 32, src: "第43回", note: "鼍龙称摩昂为表兄", noq: true },
    { type: "kin", a: "niumowang", b: "tieshan", rel: "夫妻", n: 47, src: "第59回", note: "铁扇公主是牛魔王的妻", noq: true },
    { type: "kin", a: "niumowang", b: "wukong", rel: "结义兄弟", n: 47, src: "第59回", note: "悟空说：牛魔王当初曾与老孙结义，乃七兄弟之亲", noq: true },
    { type: "kin", a: "wansheng", b: "jiutouchong", rel: "翁婿", n: 50, src: "第62回", note: "万圣公主招赘九头驸马", noq: true },
    { type: "kin", a: "litianwang", b: "laoshu", rel: "自拜义父", n: 69, src: "第83回", note: "老鼠精自拜李天王为父，在下方供设牌位", noq: true },
    { type: "kin", a: "nezha", b: "laoshu", rel: "自拜义兄", n: 69, src: "第83回", note: "老鼠精自拜哪吒为兄，在下方供设牌位", noq: true },
    { type: "kin", a: "dapeng", b: "rulai", rel: "有亲", n: 64, src: "第77回", note: "大鹏与佛母孔雀大明王一母所生，所以与如来「有些亲处」", noq: true },
    { type: "kin", a: "wukong", b: "baigu", rel: "宿敌", n: 20, src: "第27回", note: "白骨精三次变化欲害唐僧，被悟空打死", noq: true },
    { type: "kin", a: "tangseng", b: "baigu", rel: "被骗", n: 20, src: "第27回", note: "唐僧肉眼凡胎，把白骨精的变化当成好人", noq: true },
    { type: "kin", a: "wukong", b: "liuer", rel: "真假难辨", n: 46, src: "第58回", note: "六耳猕猴假冒悟空，打到灵山才被如来识破", noq: true }
  ];

  const people = new Map();
  bestiary.items.forEach((it) => people.set(it.id, { id: it.id, name: it.name, k: it.k, n: it.n, dex: true }));
  EXTRA.forEach((p) => people.set(p.id, { ...p, dex: false }));

  /* 关系说明；通行说法加注 */
  function noteOf(l) {
    return l.note + (l.std ? `（通行说法${typeof l.std === "string" ? "：" + l.std : ""}）` : "");
  }

  /* 某个节点的关系列表：{ other, type, text, src, n, note, std } */
  function of(id) {
    const list = [];
    LINKS.forEach((l) => {
      if (l.a !== id && l.b !== id) return;
      const isA = l.a === id;
      const other = people.get(isA ? l.b : l.a);
      if (!other) return;
      /* 站在 id 的角度，对方是它的什么：坐骑的主人 / 主人的坐骑 / 收服者 / 被收服者 / 法宝的主人 / 主人的法宝 */
      const SIDE = {
        mount: ["主人", "坐骑"],
        servant: ["座主", "座下童子"],
        subdue: ["收服了", "收服者"],
        owns: ["法宝", "主人"]
      };
      const text = l.type === "kin" ? l.rel : SIDE[l.type][isA ? 0 : 1];
      list.push({ other, type: l.type, text, src: l.src, n: l.n, note: noteOf(l), std: !!l.std, link: l });
    });
    return list;
  }

  window.XIYOU_RELATIONS = { types: TYPES, people, links: LINKS, of, noteOf };
})();
