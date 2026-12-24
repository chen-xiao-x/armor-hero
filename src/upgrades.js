(function () {
  // =========================================================================
  // 模块 1（方案 A）：同品类等值 · 极简高区分度三选一肉鸽卡片系统
  // 彻底解决跨品类比价导致的“只选第一张”问题：
  //   1. 【光影进化匣】（精英/宝箱/战前空投）→ 专属「本命招式改型 3 选 1」
  //      - 首次开启：本命流派定型（4 选 3 等值互斥质变，重抽可换新流派）
  //      - 后续开启：本命终极质变（4 选 3 等值超进化改型）
  //   2. 【普通升级】→ 同品类 3 选 1 轮换：
  //      - 「五行晶核 & 双行共鸣 3 选 1」（满足相生条件高亮出双行共鸣）
  //      - 「战术支援 & 风险契约 3 选 1」（生命 <55% 自动切为「绝境救急 3 选 1」）
  // 每张卡严格遵守极简大字规范：1 个标签 + 4 字卡名 + ≤18 字白话效果 + 联动高亮提示
  // =========================================================================

  const MAX_REROLLS = 2;

  const ELEMENTS = {
    fire:  { id: 'fire',  name: '火', label: '火影石', color: '#ff6238', icon: '🔥' },
    wood:  { id: 'wood',  name: '木', label: '木影石', color: '#36dfa0', icon: '🍃' },
    water: { id: 'water', name: '水', label: '水影石', color: '#42b8ff', icon: '💧' },
    earth: { id: 'earth', name: '土', label: '土影石', color: '#f5a623', icon: '🪨' },
    metal: { id: 'metal', name: '金', label: '金影石', color: '#ffe066', icon: '⚡' },
    light: { id: 'light', name: '光', label: '太极光', color: '#fff08a', icon: '☀' }
  };

  const HERO_INNATE_ELEMENT = {
    yanlong:  'fire',
    fengying: 'wood',
    heixi:    'water',
    dihu:     'earth',
    xueao:    'metal',
    emperor:  'light'
  };

  const CATEGORY_META = {
    signature: {
      id: 'signature',
      badge: '光影召唤帖',
      title: '兵器专精 · 三选一',
      subtitle: '择一主修路数，强化核心招式',
      accent: '#facc15',
      themeClass: 'theme-signature'
    },
    signature_evo: {
      id: 'signature_evo',
      badge: '乾坤腰带 · 升阶',
      title: '终极武装 · 三选一',
      subtitle: '唤醒高阶武装与封印技形态',
      accent: '#fde047',
      themeClass: 'theme-signature'
    },
    wuxing: {
      id: 'wuxing',
      badge: '五行晶石',
      title: '五行之力 · 三选一',
      subtitle: '汇聚五行光能，相生双行可触发共鸣',
      accent: '#42d9ff',
      themeClass: 'theme-wuxing'
    },
    tactical: {
      id: 'tactical',
      badge: 'ERP 支援',
      title: '战技与支援 · 三选一',
      subtitle: '神山武学、ERP 补给或高危过载',
      accent: '#c084fc',
      themeClass: 'theme-tactical'
    },
    rescue: {
      id: 'rescue',
      badge: '美真紧急支援',
      title: '险境急援 · 三选一',
      subtitle: '铠甲能量告警，择一方案稳住战局',
      accent: '#4ade80',
      themeClass: 'theme-rescue'
    }
  };

  const HERO_TRAINING = {
    yanlong:  { name: '炎龙侠', element: 'fire',  weapon: '烈焰刀', side: '烈焰镖', q: '火焰拳', ult: '封魔斩', play: '拾取光影补给箱选择主修兵器，升级汇聚五行共鸣；1/2/3 秒选，R 重抽。' },
    fengying: { name: '风鹰侠', element: 'wood',  weapon: '风鹰剑', side: '风鹰弩', q: '风鹰腿', ult: '穿风刺', play: '拾取光影补给箱选择主修路数，升级汇聚木火/水木共鸣；1/2/3 秒选，R 重抽。' },
    heixi:    { name: '黑犀侠', element: 'water', weapon: '流星枪', side: '水甲盾', q: '狂瀑顶', ult: '狂瀑扎', play: '拾取光影补给箱选择枪盾路数，升级汇聚金水/水木共鸣；1/2/3 秒选，R 重抽。' },
    dihu:     { name: '地虎侠', element: 'earth', weapon: '裂地刀', side: '裂地爪', q: '裂地掌', ult: '裂地劈', play: '拾取光影补给箱选择裂地路数，升级汇聚火土/土金共鸣；1/2/3 秒选，R 重抽。' },
    xueao:    { name: '雪獒侠', element: 'metal', weapon: '震雷斧', side: '震雷棍', q: '震雷拳', ult: '震雷削', play: '拾取光影补给箱选择雷斧/雷棍路数，升级汇聚土金/金水共鸣；1/2/3 秒选，R 重抽。' },
    emperor:  { name: '帝皇侠', element: 'light', weapon: '极光剑', side: '极光盾', q: '帝皇战戟', ult: '五圣必杀', play: '五行合一，拾取补给直接激活高阶极光武装，升级连环触发多重五行共鸣。' }
  };

  // =========================================================================
  // 1. 光影进化匣专属池 A：【本命流派定型】（6 英雄 × 4 张互斥等值改型卡）
  //    每次 4 选 3 弹出，重抽可换出第 4 张新流派；选定即锁定本命流派！
  // =========================================================================
  const HERO_SIGNATURE_STYLES = {
    yanlong: [
      {
        id: 'yl_s_blade', category: 'signature', heroId: 'yanlong', styleKey: 'blade', styleLabel: '狂刀刀芒流',
        tag: '主武改型', name: '烈焰刀芒', icon: '🗡', color: '#ff6b3d',
        effect: '每刀发烈焰剑气，攻速+14%且带灼烧',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.slashDamage *= 1.2;
          b.hasteMult *= 0.86;
          b.wxFire = Math.max(b.wxFire, 1);
        }
      },
      {
        id: 'yl_s_boom', category: 'signature', heroId: 'yanlong', styleKey: 'boom', styleLabel: '双镖引爆流',
        tag: '副武改型', name: '双镖御火', icon: '🪃', color: '#ff9440',
        effect: 'E掷双烈焰镖，挥刀命中可引爆火环',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.fusions.primary_sub = true;
          b.powerMult *= 1.12;
        }
      },
      {
        id: 'yl_s_bow', category: 'signature', heroId: 'yanlong', styleKey: 'bow', styleLabel: '烈焰弓箭流',
        tag: '远程改型', name: '烈焰弓诀', icon: '🏹', color: '#fb923c',
        effect: '烈焰弓齐射三支追踪火矢，远程压制',
        apply(b) {
          b.bowRank = Math.max(b.bowRank, 2);
          b.moveMult *= 1.08;
          b.powerMult *= 1.1;
        }
      },
      {
        id: 'yl_s_punch', category: 'signature', heroId: 'yanlong', styleKey: 'punch', styleLabel: '炎拳封魔流',
        tag: '破招改型', name: '炎拳破阵', icon: '👊', color: '#ef4444',
        effect: 'Q冲拳连爆火柱并自动旋风斩，回血',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.fusions.sub_seal = true;
          b.skillCdMult *= 0.88;
        }
      }
    ],

    fengying: [
      {
        id: 'fy_s_blade', category: 'signature', heroId: 'fengying', styleKey: 'blade', styleLabel: '瞬影疾剑流',
        tag: '主武改型', name: '风鹰疾剑', icon: '⚔', color: '#36dfa0',
        effect: '每剑发青风剑气，叠风上限提至8层',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.hasteMult *= 0.86;
          b.slashDamage *= 1.18;
        }
      },
      {
        id: 'fy_s_xbow', category: 'signature', heroId: 'fengying', styleKey: 'xbow', styleLabel: '穿风箭雨流',
        tag: '副武改型', name: '穿风箭雨', icon: '🏹', color: '#4ade80',
        effect: 'E风鹰弩暴增箭矢，挥剑连带射风矢',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.fusions.primary_sub = true;
          b.powerMult *= 1.12;
        }
      },
      {
        id: 'fy_s_ring', category: 'signature', heroId: 'fengying', styleKey: 'ring', styleLabel: '双环切割流',
        tag: '远程改型', name: '双环疾风', icon: '💫', color: '#2dd4bf',
        effect: '自动双银环折返切割，移速与闪避提',
        apply(b) {
          b.fyRingRank = Math.max(b.fyRingRank, 2);
          b.moveMult *= 1.12;
          b.dashCdMult *= 0.84;
        }
      },
      {
        id: 'fy_s_kick', category: 'signature', heroId: 'fengying', styleKey: 'kick', styleLabel: '腿影风暴流',
        tag: '破招改型', name: '腿影岚斩', icon: '🌪', color: '#22c55e',
        effect: 'Q瞬踢多段破招，落地掀岚风斩箭幕',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.fusions.sub_seal = true;
          b.skillCdMult *= 0.88;
        }
      }
    ],

    heixi: [
      {
        id: 'hx_s_lance', category: 'signature', heroId: 'heixi', styleKey: 'lance', styleLabel: '狂瀑重枪流',
        tag: '主武改型', name: '流星贯枪', icon: '🔱', color: '#42b8ff',
        effect: '枪幅大增每刺发浪芒，贯穿破甲压制',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.slashDamage *= 1.22;
          b.areaMult *= 1.12;
        }
      },
      {
        id: 'hx_s_guard', category: 'signature', heroId: 'heixi', styleKey: 'guard', styleLabel: '水甲反击流',
        tag: '副武改型', name: '水甲反涌', icon: '🛡', color: '#0ea5e9',
        effect: 'E水甲盾反回血并掀狂瀑浪，获水盾',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.waterShield = Math.max(b.waterShield, 2);
          b.fusions.primary_sub = true;
        }
      },
      {
        id: 'hx_s_aura', category: 'signature', heroId: 'heixi', styleKey: 'aura', styleLabel: '镜水护域流',
        tag: '防御改型', name: '水甲护域', icon: '🌊', color: '#22d3ee',
        effect: '周身常驻减速激流环，厚盾减伤+10%',
        apply(b) {
          b.auraRank = Math.max(b.auraRank, 2);
          b.waterShield = Math.max(b.waterShield, 2);
          b.damageReduction = Math.min(0.38, b.damageReduction + 0.10);
        }
      },
      {
        id: 'hx_s_ram', category: 'signature', heroId: 'heixi', styleKey: 'ram', styleLabel: '狂瀑冲锋流',
        tag: '破招改型', name: '狂瀑潮涌', icon: '🌊', color: '#38bdf8',
        effect: 'Q霸体狂瀑冲锋爆水柱，接潮汐环斩',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.fusions.sub_seal = true;
          b.skillCdMult *= 0.88;
        }
      }
    ],

    dihu: [
      {
        id: 'dh_s_blade', category: 'signature', heroId: 'dihu', styleKey: 'blade', styleLabel: '裂地刀罡流',
        tag: '主武改型', name: '裂地刀罡', icon: '⚔', color: '#f5a623',
        effect: '每刀带岩裂刀罡，尾刀引爆全场地裂纹',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.earthQuake = Math.max(b.earthQuake, 1);
          b.slashDamage *= 1.2;
        }
      },
      {
        id: 'dh_s_claw', category: 'signature', heroId: 'dihu', styleKey: 'claw', styleLabel: '狂爪聚怪流',
        tag: '副武改型', name: '裂地狂爪', icon: '🐾', color: '#fb923c',
        effect: 'E巨幅X爪聚怪破甲留地裂，强化普攻',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.fusions.primary_sub = true;
          b.bonusCrit += 0.12;
        }
      },
      {
        id: 'dh_s_leap', category: 'signature', heroId: 'dihu', styleKey: 'leap', styleLabel: '虎跃岩雨流',
        tag: '机动改型', name: '虎跃崩山', icon: '🐯', color: '#f97316',
        effect: '虎跃下砸留地裂，击杀返CD-24%',
        apply(b) {
          b.dashCdMult *= 0.76;
          b.earthQuake = Math.max(b.earthQuake, 2);
          b.fusions.sub_seal = true;
        }
      },
      {
        id: 'dh_s_palm', category: 'signature', heroId: 'dihu', styleKey: 'palm', styleLabel: '怒掌震地流',
        tag: '破招改型', name: '怒掌地裂', icon: '⛰', color: '#eab308',
        effect: 'Q裂地掌连发岩刺并引爆全场所有地裂纹',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.areaMult *= 1.16;
        }
      }
    ],

    xueao: [
      {
        id: 'xa_s_axe', category: 'signature', heroId: 'xueao', styleKey: 'axe', styleLabel: '震雷霸斧流',
        tag: '主武改型', name: '震雷霸斧', icon: '🪓', color: '#ffe066',
        effect: '重斧挂感电易伤30%，3段引爆天雷',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.metalThunder = Math.max(b.metalThunder, 1);
          b.slashDamage *= 1.22;
        }
      },
      {
        id: 'xa_s_staff', category: 'signature', heroId: 'xueao', styleKey: 'staff', styleLabel: '锁链雷斧流',
        tag: '副武改型', name: '锁链雷斧', icon: '🪓', color: '#e2e8f0',
        effect: 'E震雷棍清弹，双锁链雷斧拉扯聚怪',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.fusions.primary_sub = true;
          b.powerMult *= 1.12;
        }
      },
      {
        id: 'xa_s_domain', category: 'signature', heroId: 'xueao', styleKey: 'domain', styleLabel: '金影雷域流',
        tag: '领域改型', name: '震雷威压', icon: '⚡', color: '#bae6fd',
        effect: '周身金影雷环持续轰击，暴击引天雷',
        apply(b) {
          b.auraRank = Math.max(b.auraRank, 2);
          b.metalThunder = Math.max(b.metalThunder, 2);
          b.fusions.sub_seal = true;
        }
      },
      {
        id: 'xa_s_fist', category: 'signature', heroId: 'xueao', styleKey: 'fist', styleLabel: '九霄雷拳流',
        tag: '破招改型', name: '九霄雷拳', icon: '⚡', color: '#facc15',
        effect: 'Q短蓄霸体震雷拳，引爆感电强控破招',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.skillCdMult *= 0.86;
        }
      }
    ],

    emperor: [
      {
        id: 'em_s_sword', category: 'signature', heroId: 'emperor', styleKey: 'sword', styleLabel: '极光剑域流',
        tag: '主武改型', name: '极光剑域', icon: '☀', color: '#fff08a',
        effect: '每剑发三路五行剑芒，攻速伤害大增',
        apply(b) {
          b.bladeArc = Math.max(b.bladeArc, 2);
          b.hasteMult *= 0.85;
          b.slashDamage *= 1.22;
        }
      },
      {
        id: 'em_s_shield', category: 'signature', heroId: 'emperor', styleKey: 'shield', styleLabel: '太极光盾流',
        tag: '副武改型', name: '太极光盾', icon: '🛡', color: '#fde68a',
        effect: 'E极光盾强化弹反激光，获再生水盾',
        apply(b) {
          b.boomRank = Math.max(b.boomRank, 2);
          b.waterShield = Math.max(b.waterShield, 2);
          b.fusions.primary_sub = true;
        }
      },
      {
        id: 'em_s_arrow', category: 'signature', heroId: 'emperor', styleKey: 'arrow', styleLabel: '五圣神矢流',
        tag: '远程改型', name: '五圣神矢', icon: '🏹', color: '#fcd34d',
        effect: '自动齐射五行追踪光矢，周身极光环',
        apply(b) {
          b.bowRank = Math.max(b.bowRank, 2);
          b.auraRank = Math.max(b.auraRank, 2);
        }
      },
      {
        id: 'em_s_halberd', category: 'signature', heroId: 'emperor', styleKey: 'halberd', styleLabel: '战戟天罚流',
        tag: '破招改型', name: '帝皇天罚', icon: '⚡', color: '#fef08a',
        effect: 'Q战戟裂空范围大增，连携全屏天雷斩',
        apply(b) {
          b.punchRank = Math.max(b.punchRank, 2);
          b.fusions.primary_seal = true;
          b.fusions.sub_seal = true;
          b.skillCdMult *= 0.86;
        }
      }
    ]
  };

  // =========================================================================
  // 2. 光影进化匣专属池 B：【本命终极质变】（第 2 次及以后开匣，6 选 3 等值超进化）
  //    全部取材原作乾坤腰带（左轮必杀/右轮兵器/中央太极阵）与光影共通技（禅定印/瞬移）
  // =========================================================================
  const SIGNATURE_EVOLUTIONS = [
    {
      id: 'evo_blade_supreme', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '右轮极兵', name: '右轮极兵', icon: '☀', color: '#facc15',
      effect: '终极双倍刀芒，三段爆发360°震荡环',
      apply(b) {
        b.bladeArc = Math.max(b.bladeArc, 3);
        b.evoBlade = true;
        b.powerMult *= 1.18;
        b.primaryEvo = b.primaryEvo || 'primary';
      }
    },
    {
      id: 'evo_ranged_barrage', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '影石连发', name: '影石连发', icon: '☄', color: '#fb923c',
      effect: '巨型投射爆裂追踪弹幕，全伤+15%',
      apply(b) {
        b.boomRank = Math.max(b.boomRank, 3);
        b.bowRank = Math.max(b.bowRank, 2);
        b.evoRanged = true;
        b.powerMult *= 1.15;
        b.primaryEvo = b.primaryEvo || 'sub';
      }
    },
    {
      id: 'evo_fortress_aegis', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '光影护体', name: '光影护体', icon: '🛡', color: '#38bdf8',
      effect: '护盾冷却减半，盾破刷新回血并反击',
      apply(b) {
        b.waterShield = Math.max(b.waterShield, 3);
        b.evoFortress = true;
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.1);
        b.primaryEvo = b.primaryEvo || 'fortress';
      }
    },
    {
      id: 'evo_seal_judgment', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '左轮必杀', name: '左轮必杀', icon: '💥', color: '#f43f5e',
      effect: 'R后Q增伤50%回能，范围冷却强化',
      apply(b) {
        b.punchRank = Math.max(b.punchRank, 3);
        b.sealTraining = 3;
        b.evoSeal = true;
        b.areaMult *= 1.18;
        b.skillCdMult *= 0.86;
        b.primaryEvo = b.primaryEvo || 'seal';
      }
    },
    {
      id: 'evo_taiji_seal', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '太极封魔', name: '太极封魔', icon: '☯', color: '#fde047',
      effect: '击杀减E/Q冷却并回能，暴伤+35%',
      apply(b) {
        b.killCdRefund = (b.killCdRefund || 0) + 0.35;
        b.killEnergy = (b.killEnergy || 0) + 4;
        b.critMultBonus = (b.critMultBonus || 0) + 0.35;
        b.powerMult *= 1.12;
        b.primaryEvo = b.primaryEvo || 'seal';
      }
    },
    {
      id: 'evo_zen_flash', category: 'signature_evo', isEvolution: true, maxRank: 1,
      tag: '禅定瞬影', name: '禅定瞬影', icon: '✨', color: '#67e8f9',
      effect: '闪避爆禅定光环清弹幕，连击越打越猛',
      apply(b) {
        b.dashNova = (b.dashNova || 0) + 1;
        b.comboFury = (b.comboFury || 0) + 1;
        b.dashCdMult *= 0.84;
        b.primaryEvo = b.primaryEvo || 'primary';
      }
    }
  ];

  // =========================================================================
  // 3. 普通升级池 A：【五行光影石 & 五村血脉 & 双行共鸣】
  //    原作五颗光影石（火/木/水/土/金）+ 五行村血脉觉醒（消费新战斗钩子）
  // =========================================================================
  const WUXING_CORES = [
    {
      id: 'core_fire', category: 'wuxing', element: 'fire', maxRank: 2,
      tag: '元素调谐', name: '赤炎晶能', icon: '🔥', color: '#ff6238',
      effect: '尾刀留灼烧火圈，全伤害+12%',
      apply(b) {
        b.wxFire = Math.min(3, (b.wxFire || 0) + 1);
        b.powerMult *= 1.12;
      }
    },
    {
      id: 'core_wood', category: 'wuxing', element: 'wood', maxRank: 2,
      tag: '元素调谐', name: '青风晶能', icon: '🍃', color: '#36dfa0',
      effect: '移速吸晶提升，冲刺齐射青风刃',
      apply(b) {
        b.woodWind = Math.min(3, (b.woodWind || 0) + 1);
      }
    },
    {
      id: 'core_water', category: 'wuxing', element: 'water', maxRank: 2,
      tag: '元素调谐', name: '碧涛晶能', icon: '💧', color: '#42b8ff',
      effect: '获循环再生水盾，受击震退缓敌',
      apply(b) {
        b.waterShield = Math.min(3, (b.waterShield || 0) + 1);
      }
    },
    {
      id: 'core_earth', category: 'wuxing', element: 'earth', maxRank: 2,
      tag: '元素调谐', name: '裂岩晶能', icon: '🪨', color: '#f5a623',
      effect: '尾刀与Q震地聚怪，岩裂重击敌',
      apply(b) {
        b.earthQuake = Math.min(3, (b.earthQuake || 0) + 1);
      }
    },
    {
      id: 'core_metal', category: 'wuxing', element: 'metal', maxRank: 2,
      tag: '元素调谐', name: '金雷晶能', icon: '⚡', color: '#ffe066',
      effect: '暴击率大增，每次暴击引连锁雷',
      apply(b) {
        b.metalThunder = Math.min(3, (b.metalThunder || 0) + 1);
      }
    },
    {
      id: 'core_fire_blood', category: 'wuxing', element: 'fire', maxRank: 2,
      tag: '战法调谐', name: '烈焰连击', icon: '🔥', color: '#fb7185',
      effect: '连击每10层增伤提暴，附烈焰调谐',
      apply(b) {
        b.wxFire = Math.max(1, b.wxFire || 0);
        b.comboFury = (b.comboFury || 0) + 1;
        b.powerMult *= 1.08;
      }
    },
    {
      id: 'core_wood_blood', category: 'wuxing', element: 'wood', maxRank: 2,
      tag: '战法调谐', name: '疾风清弹', icon: '🍃', color: '#34d399',
      effect: '闪避爆青风清弹幕，移速与瞬步提升',
      apply(b) {
        b.woodWind = Math.max(1, b.woodWind || 0);
        b.dashNova = (b.dashNova || 0) + 1;
        b.moveMult *= 1.08;
      }
    },
    {
      id: 'core_water_blood', category: 'wuxing', element: 'water', maxRank: 2,
      tag: '战法调谐', name: '怒涛反震', icon: '💧', color: '#38bdf8',
      effect: '受击反震怒涛伤敌，获水盾减伤+6%',
      apply(b) {
        b.waterShield = Math.max(1, b.waterShield || 0);
        b.thornsBlast = (b.thornsBlast || 0) + 1;
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.06);
      }
    },
    {
      id: 'core_earth_blood', category: 'wuxing', element: 'earth', maxRank: 2,
      tag: '战法调谐', name: '厚土背水', icon: '🪨', color: '#fbbf24',
      effect: '血量越低全伤害越高，震地范围扩大',
      apply(b) {
        b.earthQuake = Math.max(1, b.earthQuake || 0);
        b.lowHpFury = (b.lowHpFury || 0) + 1;
        b.areaMult *= 1.10;
      }
    },
    {
      id: 'core_metal_blood', category: 'wuxing', element: 'metal', maxRank: 2,
      tag: '战法调谐', name: '金雷暴击', icon: '⚡', color: '#fde047',
      effect: '暴击+12%暴伤+40%，附金雷调谐',
      apply(b) {
        b.metalThunder = Math.max(1, b.metalThunder || 0);
        b.bonusCrit += 0.12;
        b.critMultBonus = (b.critMultBonus || 0) + 0.40;
      }
    }
  ];

  const WUXING_RESONANCES = [
    {
      id: 'res_wood_fire', category: 'wuxing', isResonance: true, maxRank: 1,
      resonanceKey: 'resWoodFire', requires: ['wood', 'fire'], cycleLabel: '木生火',
      tag: '双行共鸣', name: '风助炎威', icon: '🔥', color: '#ff8a3d',
      effect: '风刃附灼烧，冲刺沿途留烈焰火道',
      apply(b) {
        b.resWoodFire = true;
        b.woodWind = Math.max(b.woodWind, 1);
        b.wxFire = Math.max(b.wxFire, 1);
      }
    },
    {
      id: 'res_fire_earth', category: 'wuxing', isResonance: true, maxRank: 1,
      resonanceKey: 'resFireEarth', requires: ['fire', 'earth'], cycleLabel: '火生土',
      tag: '双行共鸣', name: '炎熔厚土', icon: '🌋', color: '#ff6b35',
      effect: '地裂喷烈焰回能10，火焰拳巨化',
      apply(b) {
        b.resFireEarth = true;
        b.wxFire = Math.max(b.wxFire, 1);
        b.earthQuake = Math.max(b.earthQuake, 1);
      }
    },
    {
      id: 'res_earth_metal', category: 'wuxing', isResonance: true, maxRank: 1,
      resonanceKey: 'resEarthMetal', requires: ['earth', 'metal'], cycleLabel: '土生金',
      tag: '双行共鸣', name: '厚土生金', icon: '⚡', color: '#fbbf24',
      effect: '每次震地引4跳落雷，连锁破敌阵',
      apply(b) {
        b.resEarthMetal = true;
        b.earthQuake = Math.max(b.earthQuake, 1);
        b.metalThunder = Math.max(b.metalThunder, 1);
      }
    },
    {
      id: 'res_metal_water', category: 'wuxing', isResonance: true, maxRank: 1,
      resonanceKey: 'resMetalWater', requires: ['metal', 'water'], cycleLabel: '金生水',
      tag: '双行共鸣', name: '金雷激瀑', icon: '⛈', color: '#38bdf8',
      effect: '水盾冷却减半，受击刷新轰5跳雷',
      apply(b) {
        b.resMetalWater = true;
        b.metalThunder = Math.max(b.metalThunder, 1);
        b.waterShield = Math.max(b.waterShield, 1);
      }
    },
    {
      id: 'res_water_wood', category: 'wuxing', isResonance: true, maxRank: 1,
      resonanceKey: 'resWaterWood', requires: ['water', 'wood'], cycleLabel: '水生木',
      tag: '双行共鸣', name: '水润风行', icon: '🌿', color: '#2dd4bf',
      effect: '疾风冲刺与水盾反击回复6点生命',
      apply(b) {
        b.resWaterWood = true;
        b.waterShield = Math.max(b.waterShield, 1);
        b.woodWind = Math.max(b.woodWind, 1);
      }
    }
  ];

  // =========================================================================
  // 4. 普通升级池 B：【ERP 支援 & 神山武学 & 过载契约】与【ERP 紧急支援】
  // =========================================================================
  const RESCUE_CARDS = [
    {
      id: 'tac_rescue_heal', category: 'rescue', isRescue: true, maxRank: 2,
      tag: 'ERP急援', name: '美真急援', icon: '💚', color: '#22c55e',
      effect: '立刻回血50%并+30上限，减伤8%',
      apply(b, state) {
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.08);
        if (state && typeof state.maxHp === 'number') {
          state.maxHp += 30;
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.50));
        }
      }
    },
    {
      id: 'tac_rescue_wall', category: 'rescue', isRescue: true, maxRank: 2,
      tag: 'ERP急援', name: '光影护甲', icon: '🛡', color: '#10b981',
      effect: '回血35%获循环水盾，全减伤+14%',
      apply(b, state) {
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.14);
        b.waterShield = Math.max(b.waterShield, 1);
        b.riskShieldBonus += 24;
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.35));
        }
      }
    },
    {
      id: 'tac_rescue_counter', category: 'rescue', isRescue: true, maxRank: 2,
      tag: '绝境反打', name: '意念爆发', icon: '🔥', color: '#34d399',
      effect: '回血30%直充必杀满能，全伤+18%',
      apply(b, state) {
        b.powerMult *= 1.18;
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.30));
        }
        if (state && typeof state.energy === 'number') {
          state.energy = state.maxEnergy || 100;
        }
      }
    },
    {
      id: 'tac_rescue_evade', category: 'rescue', isRescue: true, maxRank: 2,
      tag: '绝境脱困', name: '瞬移脱险', icon: '💨', color: '#2dd4bf',
      effect: '回血35%提速16%，闪避冷缩30%',
      apply(b, state) {
        b.dashCdMult *= 0.70;
        b.moveMult *= 1.16;
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.35));
        }
      }
    },
    {
      id: 'tac_rescue_drain', category: 'rescue', isRescue: true, maxRank: 2,
      tag: '幸福补给', name: '饺子回元', icon: '🥟', color: '#4ade80',
      effect: '立刻回血30%，击杀异能兽回复生命',
      apply(b, state) {
        b.killHeal = (b.killHeal || 0) + 2;
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.30));
        }
      }
    },
    {
      id: 'tac_rescue_thorns', category: 'rescue', isRescue: true, maxRank: 2,
      tag: '绝境反打', name: '反震铠甲', icon: '⚡', color: '#86efac',
      effect: '回血30%减伤10%，反震且残血增伤',
      apply(b, state) {
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.10);
        b.thornsBlast = (b.thornsBlast || 0) + 1;
        b.lowHpFury = (b.lowHpFury || 0) + 1;
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.30));
        }
      }
    }
  ];

  const TACTICAL_CARDS = [
    // 高收益过载/暗影契约（取材原作：强行合体、卫星过载、魔灵石汲能、血脉透支、黑域压迫等）
    {
      id: 'tac_risk_glass', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '过载契约', name: '强行合体', icon: '🔥', color: '#f43f5e',
      effect: '全伤害+42%，但受击伤害+25%',
      apply(b) {
        b.riskDmgMult *= 1.42;
        b.riskTakenMult *= 1.25;
      }
    },
    {
      id: 'tac_risk_haste', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '过载契约', name: '卫星过载', icon: '📡', color: '#fb7185',
      effect: '攻速冷却+24%，但敌移速+18%',
      apply(b) {
        b.riskHasteMult *= 0.76;
        b.riskCdMult *= 0.76;
        b.riskEnemySpeedMult *= 1.18;
      }
    },
    {
      id: 'tac_risk_greed', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '暗影契约', name: '魔石汲能', icon: '💎', color: '#e879f9',
      effect: '经验回能+40%，但受击伤害+18%',
      apply(b) {
        b.riskXpMult *= 1.40;
        b.riskEnergyMult *= 1.40;
        b.riskTakenMult *= 1.18;
      }
    },
    {
      id: 'tac_risk_crit', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '过载契约', name: '血脉透支', icon: '⚡', color: '#f97316',
      effect: '暴击+28%提速18%，上限-15%',
      apply(b, state) {
        b.riskCritBonus += 0.28;
        b.riskMoveMult *= 1.18;
        if (state && typeof state.maxHp === 'number') {
          state.maxHp = Math.max(60, Math.round(state.maxHp * 0.85));
          state.hp = Math.min(state.maxHp, state.hp || state.maxHp);
        }
      }
    },
    {
      id: 'tac_risk_fury', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '暗影契约', name: '黑域战意', icon: '🌑', color: '#ef4444',
      effect: '残血最高+65%全伤，但受击+15%',
      apply(b) {
        b.lowHpFury = (b.lowHpFury || 0) + 1.5;
        b.riskTakenMult *= 1.15;
      }
    },
    {
      id: 'tac_risk_critdmg', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '暗影契约', name: '暗影破甲', icon: '⚔', color: '#f43f5e',
      effect: '暴伤+75%暴+12%，受击+18%',
      apply(b) {
        b.critMultBonus = (b.critMultBonus || 0) + 0.75;
        b.riskCritBonus += 0.12;
        b.riskTakenMult *= 1.18;
      }
    },
    {
      id: 'tac_risk_kill', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '过载契约', name: '以战养战', icon: '🌀', color: '#fb923c',
      effect: '击杀减技能CD回能，敌移速+15%',
      apply(b) {
        b.killCdRefund = (b.killCdRefund || 0) + 0.45;
        b.killEnergy = (b.killEnergy || 0) + 5;
        b.riskEnemySpeedMult *= 1.15;
      }
    },
    {
      id: 'tac_risk_thorns', category: 'tactical', isRisk: true, maxRank: 1,
      tag: '过载契约', name: '以伤换伤', icon: '💥', color: '#f59e0b',
      effect: '受击强力反震伤+25%，受击+15%',
      apply(b) {
        b.thornsBlast = (b.thornsBlast || 0) + 2;
        b.riskDmgMult *= 1.25;
        b.riskTakenMult *= 1.15;
      }
    },

    // 稳健 ERP 支援与神山老人武学（零副作用，与过载契约同台竞争）
    {
      id: 'tac_energy', category: 'tactical', maxRank: 2,
      tag: 'ERP支援', name: '太阳充能', icon: '☀', color: '#38bdf8',
      effect: '回能+30%冷却-15%，直充40能',
      apply(b, state) {
        b.riskEnergyMult *= 1.30;
        b.skillCdMult *= 0.85;
        if (state && typeof state.energy === 'number') {
          state.energy = Math.min(state.maxEnergy || 100, state.energy + 40);
        }
      }
    },
    {
      id: 'tac_tempo', category: 'tactical', maxRank: 2,
      tag: '神山武学', name: '神山步法', icon: '💨', color: '#a78bfa',
      effect: '提速16%闪避冷缩24%，攻速+8%',
      apply(b) {
        b.moveMult *= 1.16;
        b.dashCdMult *= 0.76;
        b.hasteMult *= 0.92;
      }
    },
    {
      id: 'tac_armor', category: 'tactical', maxRank: 2,
      tag: 'ERP支援', name: '铠甲检修', icon: '🔧', color: '#60a5fa',
      effect: '生命上限+35回血35，减伤+10%',
      apply(b, state) {
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.10);
        if (state && typeof state.maxHp === 'number') {
          state.maxHp += 35;
          state.hp = Math.min(state.maxHp, (state.hp || 0) + 35);
        }
      }
    },
    {
      id: 'tac_strike', category: 'tactical', maxRank: 2,
      tag: '神山武学', name: '神山南拳', icon: '👊', color: '#c084fc',
      effect: '全伤+22%范围+16%，暴击+8%',
      apply(b) {
        b.powerMult *= 1.22;
        b.areaMult *= 1.16;
        b.bonusCrit += 0.08;
      }
    },
    {
      id: 'tac_wuxing_fist', category: 'tactical', maxRank: 2,
      tag: '神山武学', name: '五行拳意', icon: '☯', color: '#facc15',
      effect: '连击每10层增伤提暴，攻速+10%',
      apply(b) {
        b.comboFury = (b.comboFury || 0) + 1;
        b.hasteMult *= 0.90;
      }
    },
    {
      id: 'tac_quiet_breath', category: 'tactical', maxRank: 2,
      tag: '神山武学', name: '静心屏气', icon: '🧘', color: '#34d399',
      effect: '击杀异能兽回血，减伤+8%上限+20',
      apply(b, state) {
        b.killHeal = (b.killHeal || 0) + 1.5;
        b.damageReduction = Math.min(0.38, b.damageReduction + 0.08);
        if (state && typeof state.maxHp === 'number') {
          state.maxHp += 20;
          state.hp = Math.min(state.maxHp, (state.hp || 0) + 20);
        }
      }
    },
    {
      id: 'tac_zen_dash', category: 'tactical', maxRank: 2,
      tag: '共通光技', name: '禅定瞬步', icon: '✨', color: '#67e8f9',
      effect: '闪避爆光环清弹幕，闪避冷缩18%',
      apply(b) {
        b.dashNova = (b.dashNova || 0) + 1;
        b.dashCdMult *= 0.82;
      }
    },
    {
      id: 'tac_garu_tune', category: 'tactical', maxRank: 2,
      tag: 'ERP支援', name: '加鲁调校', icon: '⚙', color: '#93c5fd',
      effect: '击杀回能并缩减E/Q技能冷却',
      apply(b) {
        b.killEnergy = (b.killEnergy || 0) + 3.5;
        b.killCdRefund = (b.killCdRefund || 0) + 0.25;
      }
    },
    {
      id: 'tac_seal_focus', category: 'tactical', maxRank: 2,
      tag: '光影武学', name: '封印专精', icon: '🎯', color: '#f472b6',
      effect: '暴伤+45%暴击+10%范围+12%',
      apply(b) {
        b.critMultBonus = (b.critMultBonus || 0) + 0.45;
        b.bonusCrit += 0.10;
        b.areaMult *= 1.12;
      }
    },
    {
      id: 'tac_magnet', category: 'tactical', maxRank: 2,
      tag: 'ERP支援', name: '光影磁场', icon: '🧲', color: '#2dd4bf',
      effect: '晶石大吸附，移速+10%经验+20%',
      apply(b) {
        b.magnetBonus = (b.magnetBonus || 0) + 3.2;
        b.moveMult *= 1.10;
        b.riskXpMult *= 1.20;
      }
    }
  ];

  // Build flat catalog & lookup map
  const ALL_CARDS = [];
  for (const hKey of Object.keys(HERO_SIGNATURE_STYLES)) {
    for (const c of HERO_SIGNATURE_STYLES[hKey]) ALL_CARDS.push(c);
  }
  for (const c of SIGNATURE_EVOLUTIONS) ALL_CARDS.push(c);
  for (const c of WUXING_CORES) ALL_CARDS.push(c);
  for (const c of WUXING_RESONANCES) ALL_CARDS.push(c);
  for (const c of RESCUE_CARDS) ALL_CARDS.push(c);
  for (const c of TACTICAL_CARDS) ALL_CARDS.push(c);

  const CARD_BY_ID = {};
  for (const c of ALL_CARDS) CARD_BY_ID[c.id] = c;

  function createEmptyBuild() {
    return {
      // Plan A Equal-Value Category Roguelite State
      signatureStyle: null,    // null | styleKey (locked on 1st Evo Box)
      signatureStyleLabel: '',
      signatureEvoCount: 0,
      levelPickCount: 0,       // tracks standard level-ups for Wuxing <-> Tactical alternation
      rerollsLeft: MAX_REROLLS,
      rerollsMax: MAX_REROLLS,
      totalPicks: 0,
      pickedCards: [],
      recentOfferedIds: [],
      elements: {},
      resonances: {},

      // Legacy compatibility fields consumed by game.js / combat-system.js
      wheelRanks: { primary: 0, sub: 0, seal: 0 },
      fusions: { primary_sub: false, primary_seal: false, sub_seal: false },
      primaryEvo: null,
      charges: 0,
      maxCharges: 3,
      totalChargesSpent: 0,
      ranks: {},

      unlockedE: true,
      unlockedQ: true,
      powerMult: 1,
      hasteMult: 1,
      areaMult: 1,
      bonusCrit: 0,
      bladeArc: 0,
      bowRank: 0,
      boomRank: 0,
      fyRingRank: 0,
      punchRank: 0,
      auraRank: 0,
      wxFire: 0,
      woodWind: 0,
      waterShield: 0,
      earthQuake: 0,
      metalThunder: 0,
      evoBlade: false,
      evoRanged: false,
      evoFortress: false,
      evoSeal: false,
      resWoodFire: false,
      resFireEarth: false,
      resMetalWater: false,
      resWaterWood: false,
      resEarthMetal: false,
      slashDamage: 1,
      damageReduction: 0,
      riskDmgMult: 1,
      riskTakenMult: 1,
      riskCritBonus: 0,
      riskEnergyMult: 1,
      riskCdMult: 1,
      riskMoveMult: 1,
      riskShieldBonus: 0,
      riskHasteMult: 1,
      riskXpMult: 1,
      riskEnemySpeedMult: 1,
      moveMult: 1,
      dashCdMult: 1,
      skillCdMult: 1,
      sealTraining: 0,
      // New combat hooks consumed by game.js & combat-system.js
      killHeal: 0,
      killEnergy: 0,
      killCdRefund: 0,
      thornsBlast: 0,
      dashNova: 0,
      comboFury: 0,
      lowHpFury: 0,
      critMultBonus: 0,
      magnetBonus: 0
    };
  }

  function getHeroSignatureStyles(heroId) {
    return HERO_SIGNATURE_STYLES[heroId] || HERO_SIGNATURE_STYLES.yanlong;
  }

  function getOwnedElements(heroId, build) {
    const set = new Set();
    const innate = HERO_INNATE_ELEMENT[heroId] || 'fire';
    if (innate === 'light') {
      set.add('fire');
      set.add('wood');
      set.add('water');
      set.add('earth');
      set.add('metal');
    } else {
      set.add(innate);
    }
    if (build) {
      if (build.wxFire > 0 || (build.elements && build.elements.fire > 0)) set.add('fire');
      if (build.woodWind > 0 || (build.elements && build.elements.wood > 0)) set.add('wood');
      if (build.waterShield > 0 || (build.elements && build.elements.water > 0)) set.add('water');
      if (build.earthQuake > 0 || (build.elements && build.elements.earth > 0)) set.add('earth');
      if (build.metalThunder > 0 || (build.elements && build.elements.metal > 0)) set.add('metal');
    }
    return set;
  }

  function getReadyResonances(heroId, build) {
    const owned = getOwnedElements(heroId, build);
    return WUXING_RESONANCES.filter(r => {
      if (build && build[r.resonanceKey]) return false;
      return owned.has(r.requires[0]) && owned.has(r.requires[1]);
    });
  }

  function getAllResonanceStatuses(heroId, build) {
    const owned = getOwnedElements(heroId, build);
    return WUXING_RESONANCES.map(r => {
      const active = !!(build && build[r.resonanceKey]);
      const hasA = owned.has(r.requires[0]);
      const hasB = owned.has(r.requires[1]);
      const ready = !active && hasA && hasB;
      const elA = ELEMENTS[r.requires[0]];
      const elB = ELEMENTS[r.requires[1]];
      return {
        id: r.id,
        key: r.resonanceKey,
        name: r.name,
        icon: r.icon,
        color: r.color,
        desc: r.effect,
        cycleLabel: r.cycleLabel,
        reqLabel: `${elA.name} + ${elB.name}（${r.cycleLabel}）`,
        active,
        status: active ? 'active' : ready ? 'ready' : 'locked',
        progress: (hasA ? 1 : 0) + (hasB ? 1 : 0)
      };
    });
  }

  function getCardRank(build, cardId) {
    return (build && build.ranks && build.ranks[cardId]) || 0;
  }

  function pickUniqueWeighted(pool, count, weightFn, rng, avoidIds = new Set()) {
    const picked = [];
    const usedIds = new Set();

    function drawFrom(list) {
      const remaining = list.filter(c => !usedIds.has(c.id));
      while (picked.length < count && remaining.length > 0) {
        const weights = remaining.map(item => Math.max(0.05, Number(weightFn(item)) || 1));
        const total = weights.reduce((a, b) => a + b, 0);
        let roll = (rng ? rng() : Math.random()) * total;
        let idx = remaining.length - 1;
        for (let i = 0; i < remaining.length; i++) {
          roll -= weights[i];
          if (roll <= 0) { idx = i; break; }
        }
        const chosen = remaining.splice(idx, 1)[0];
        picked.push(chosen);
        usedIds.add(chosen.id);
      }
    }

    // Prefer cards not in avoidIds first (so rerolls genuinely swap cards!)
    const fresh = pool.filter(c => !avoidIds.has(c.id));
    drawFrom(fresh);
    if (picked.length < count) {
      drawFrom(pool);
    }
    return picked;
  }

  /**
   * 决定本次三选一的单一品类（方案 A 核心：同屏三张卡永远同品类等值！）
   * - source === 'evo_box'（光影进化匣）：
   *     首次 → 'signature'（本命互斥流派定型 3 选 1）
   *     后续 → 'signature_evo'（本命终极质变超进化 3 选 1）
   * - source === 'level'（普通升级）：
   *     生命 < 55% → 'rescue'（绝境救急 3 选 1）
   *     否则交替：奇数次普通升级 → 'wuxing'（五行晶核/双行共鸣 3 选 1）
   *               偶数次普通升级 → 若已有就绪共鸣可给五行，否则 'tactical'（战术/风险契约 3 选 1）
   */
  function resolveOfferCategory(heroId, build, state = {}, options = {}) {
    if (options.forceCategory && CATEGORY_META[options.forceCategory]) {
      return options.forceCategory;
    }
    const safeBuild = build || createEmptyBuild();
    if (options.source === 'evo_box') {
      return safeBuild.signatureStyle ? 'signature_evo' : 'signature';
    }
    const hpRatio = state && state.maxHp > 0 ? (state.hp / state.maxHp) : 1;
    if (hpRatio < 0.55) {
      return 'rescue';
    }
    const pickIdx = safeBuild.levelPickCount || 0;
    // 0 -> wuxing, 1 -> tactical, 2 -> wuxing (usually triggers ready resonance!), 3 -> tactical
    return (pickIdx % 2 === 0) ? 'wuxing' : 'tactical';
  }

  function buildCardPresentation(card, categoryId, heroId, build) {
    const rank = getCardRank(build, card.id);
    const nextRank = rank + 1;
    let synergyHint = '';
    let highlightType = 'normal';

    if (categoryId === 'signature') {
      synergyHint = `互斥流派 · 选后定型「${card.styleLabel}」`;
      highlightType = 'exclusive';
    } else if (categoryId === 'signature_evo') {
      const stylePrefix = (build && build.signatureStyleLabel) ? `强化「${build.signatureStyleLabel}」· ` : '';
      synergyHint = `${stylePrefix}终极超进化质变！`;
      highlightType = 'evolution';
    } else if (categoryId === 'wuxing') {
      if (card.isResonance) {
        const elA = ELEMENTS[card.requires[0]].name;
        const elB = ELEMENTS[card.requires[1]].name;
        synergyHint = `⚡ ${elA}+${elB} ${card.cycleLabel} · 共鸣就绪！`;
        highlightType = 'resonance';
      } else {
        const owned = getOwnedElements(heroId, build);
        const unlocked = WUXING_RESONANCES.find(r =>
          !(build && build[r.resonanceKey]) &&
          r.requires.includes(card.element) &&
          r.requires.some(el => el !== card.element && owned.has(el))
        );
        if (unlocked) {
          const partner = unlocked.requires.find(el => el !== card.element);
          synergyHint = `联动「${ELEMENTS[partner].name}」→ 解锁【${unlocked.name}】`;
          highlightType = 'resonance-hint';
        } else {
          synergyHint = `五行调谐 Lv.${nextRank} · 凑双行激活共鸣`;
        }
      }
    } else if (categoryId === 'rescue') {
      synergyHint = '生命告急 · 立刻稳住血线反打';
      highlightType = 'rescue';
    } else if (categoryId === 'tactical') {
      if (card.isRisk) {
        synergyHint = '高收益风险契约 · 收益伴随代价';
        highlightType = 'risk';
      } else {
        synergyHint = '稳健强力支援 · 零副作用稳定提升';
        highlightType = 'tactical';
      }
    }

    const sourceLabel =
      categoryId === 'signature' || categoryId === 'signature_evo' ? '铠甲构筑' :
      categoryId === 'wuxing' ? '五行调谐·自创' :
      categoryId === 'rescue' ? 'ERP急援' :
      card.isRisk ? '冒险契约' : '神山·ERP应对';

    return {
      ...card,
      category: categoryId,
      categoryMeta: CATEGORY_META[categoryId],
      sourceLabel,
      currentRank: rank,
      nextRank,
      synergyHint,
      highlightType,
      isResonanceReady: !!card.isResonance,
      isLowHpRescue: categoryId === 'rescue'
    };
  }

  /**
   * 抽取同品类等值 3 选 1 卡片
   * 返回 { category, meta, choices: [card0, card1, card2] }
   */
  function rollEqualCategoryOffer(heroId, build, state = {}, options = {}) {
    const safeBuild = build || createEmptyBuild();
    const recentIds = Array.isArray(safeBuild.recentOfferedIds) ? safeBuild.recentOfferedIds : [];
    const avoidIds = new Set([...recentIds, ...(options.avoidIds || [])]);
    const rng = options.rng || Math.random;
    const category = resolveOfferCategory(heroId, safeBuild, state, options);
    let rawCards = [];

    if (category === 'signature') {
      const pool = getHeroSignatureStyles(heroId);
      rawCards = pickUniqueWeighted(pool, 3, () => 1, rng, avoidIds);
    } else if (category === 'signature_evo') {
      let pool = SIGNATURE_EVOLUTIONS.filter(c => getCardRank(safeBuild, c.id) < (c.maxRank || 1));
      if (pool.length < 3) {
        // Backfill with unchosen hero styles or remaining evolutions so 3 cards are always valid & impactful
        const extraStyles = getHeroSignatureStyles(heroId).filter(c => getCardRank(safeBuild, c.id) < 1);
        pool = [...pool, ...extraStyles, ...SIGNATURE_EVOLUTIONS];
      }
      rawCards = pickUniqueWeighted(pool, 3, c => (c.isEvolution ? 2.5 : 1), rng, avoidIds);
    } else if (category === 'wuxing') {
      const readyRes = getReadyResonances(heroId, safeBuild);
      const owned = getOwnedElements(heroId, safeBuild);
      let cores = WUXING_CORES.filter(c => getCardRank(safeBuild, c.id) < (c.maxRank || 2));
      if (cores.length < 3) cores = WUXING_CORES;

      // Put up to 2 ready resonances up front (so player sees gleaming dual-element resonance options!)
      const pickedRes = pickUniqueWeighted(readyRes, Math.min(2, readyRes.length), () => 3, rng, avoidIds);
      const needCores = 3 - pickedRes.length;
      const pickedCores = pickUniqueWeighted(cores, needCores, c => {
        const unlocks = WUXING_RESONANCES.some(r =>
          !safeBuild[r.resonanceKey] &&
          r.requires.includes(c.element) &&
          r.requires.some(el => el !== c.element && owned.has(el))
        );
        if (unlocks && !owned.has(c.element)) return 4.2;
        if (unlocks) return 2.4;
        return 1;
      }, rng, avoidIds);
      rawCards = [...pickedRes, ...pickedCores];
    } else if (category === 'rescue') {
      let pool = RESCUE_CARDS.filter(c => getCardRank(safeBuild, c.id) < (c.maxRank || 2));
      if (pool.length < 3) pool = RESCUE_CARDS;
      rawCards = pickUniqueWeighted(pool, 3, () => 1, rng, avoidIds);
    } else {
      // Tactical & Risk Contracts: 2 Risk Contracts + 1 Tactical Support (or vice versa) for juicy equal-value tension!
      let riskPool = TACTICAL_CARDS.filter(c => c.isRisk && getCardRank(safeBuild, c.id) < (c.maxRank || 1));
      let safePool = TACTICAL_CARDS.filter(c => !c.isRisk && getCardRank(safeBuild, c.id) < (c.maxRank || 2));
      if (safePool.length < 2) safePool = TACTICAL_CARDS.filter(c => !c.isRisk);

      if (riskPool.length >= 2) {
        const pickedRisk = pickUniqueWeighted(riskPool, 2, () => 1, rng, avoidIds);
        const pickedSafe = pickUniqueWeighted(safePool, 1, () => 1, rng, avoidIds);
        rawCards = [pickedSafe[0], pickedRisk[0], pickedRisk[1]].filter(Boolean);
      } else if (riskPool.length === 1) {
        const pickedRisk = pickUniqueWeighted(riskPool, 1, () => 1, rng, avoidIds);
        const pickedSafe = pickUniqueWeighted(safePool, 2, () => 1, rng, avoidIds);
        rawCards = [pickedSafe[0], pickedRisk[0], pickedSafe[1]].filter(Boolean);
      } else {
        rawCards = pickUniqueWeighted(safePool, 3, () => 1, rng, avoidIds);
      }
    }

    const choices = rawCards.slice(0, 3).map(c => buildCardPresentation(c, category, heroId, safeBuild));
    if (build && Array.isArray(build.recentOfferedIds)) {
      const nextRecent = [...build.recentOfferedIds, ...choices.map(c => c.id)];
      build.recentOfferedIds = nextRecent.slice(-6);
    }
    return {
      category,
      meta: CATEGORY_META[category],
      choices
    };
  }

  function applyCardChoice(heroId, cardOrId, build, state = {}, options = {}) {
    const card = typeof cardOrId === 'string' ? CARD_BY_ID[cardOrId] : (CARD_BY_ID[cardOrId && cardOrId.id] || cardOrId);
    if (!card || !build) return { ok: false };

    const prevRank = getCardRank(build, card.id);
    const nextRank = prevRank + 1;
    build.ranks[card.id] = nextRank;
    build.totalPicks = (build.totalPicks || 0) + 1;

    if (options.source !== 'evo_box') {
      build.levelPickCount = (build.levelPickCount || 0) + 1;
    }

    // Lock hero signature style on 1st Evo Box pick
    if (card.category === 'signature' && card.styleKey) {
      if (!build.signatureStyle) {
        build.signatureStyle = card.styleKey;
        build.signatureStyleLabel = card.styleLabel || card.name;
      }
      build.wheelRanks.primary = Math.min(3, (build.wheelRanks.primary || 0) + 2);
    } else if (card.category === 'signature_evo' || card.isEvolution) {
      build.signatureEvoCount = (build.signatureEvoCount || 0) + 1;
      build.wheelRanks.primary = 3;
    }

    // Track Wuxing elements & dual-element resonances
    if (card.element) {
      build.elements[card.element] = (build.elements[card.element] || 0) + 1;
    }
    if (card.isResonance && card.resonanceKey) {
      build.resonances[card.resonanceKey] = true;
    }

    card.apply(build, state, nextRank);

    const existing = build.pickedCards.find(p => p.id === card.id);
    if (existing) {
      existing.rank = nextRank;
    } else {
      build.pickedCards.push({
        id: card.id,
        category: card.category,
        tag: card.tag,
        name: card.name,
        icon: card.icon,
        color: card.color,
        effect: card.effect,
        rank: nextRank,
        isEvolution: !!card.isEvolution,
        isResonance: !!card.isResonance,
        isRisk: !!card.isRisk
      });
    }

    return {
      ok: true,
      card,
      newRank: nextRank,
      isEvolution: !!card.isEvolution,
      isResonance: !!card.isResonance,
      isRisk: !!card.isRisk,
      isRescue: !!card.isRescue,
      readyResonances: getReadyResonances(heroId, build)
    };
  }

  function rerollOffer(heroId, build, state = {}, currentOffer = null, options = {}) {
    if (!build || (build.rerollsLeft || 0) <= 0) {
      return { ok: false, rerollsLeft: 0, offer: currentOffer };
    }
    build.rerollsLeft -= 1;
    const avoidIds = currentOffer && Array.isArray(currentOffer.choices)
      ? currentOffer.choices.map(c => c && c.id).filter(Boolean)
      : [];
    const offer = rollEqualCategoryOffer(heroId, build, state, {
      ...options,
      forceCategory: currentOffer ? currentOffer.category : options.forceCategory,
      avoidIds
    });
    return {
      ok: true,
      rerollsLeft: build.rerollsLeft,
      offer
    };
  }

  function skipOffer(build, state = {}, energyGainPct = 25) {
    if (!build) return { ok: false, energyGain: 0, energyAdded: 0 };
    build.skipCount = (build.skipCount || 0) + 1;
    const maxE = (state && typeof state.maxEnergy === 'number' && state.maxEnergy > 0) ? state.maxEnergy : 150;
    const rawGain = Math.round((maxE * energyGainPct) / 100);
    if (state && typeof state.energy === 'number') {
      state.energy = Math.min(maxE, state.energy + rawGain);
    }
    return {
      ok: true,
      energyGain: energyGainPct,
      energyAdded: rawGain,
      skipCount: build.skipCount
    };
  }

  function getBuildSummaryChips(heroId, build) {
    if (!build || !Array.isArray(build.pickedCards)) return [];
    return build.pickedCards.map(p => ({
      icon: p.icon,
      name: p.isResonance ? `共鸣·${p.name}` : p.name,
      rank: p.rank,
      isEvo: !!p.isEvolution,
      isFusion: !!p.isResonance,
      isRisk: !!p.isRisk,
      desc: p.effect
    }));
  }

  function hasEmperorEvolutionReady(build) {
    if (!build) return false;
    const activeResCount = Object.values(build.resonances || {}).filter(Boolean).length;
    const hasEvo = !!(build.evoBlade || build.evoRanged || build.evoFortress || build.evoSeal || build.signatureEvoCount >= 1);
    return hasEvo && (activeResCount >= 1 || (build.totalPicks || 0) >= 5);
  }

  function getAllFusionStatuses(heroId, build) {
    return getAllResonanceStatuses(heroId, build);
  }

  window.YanlongUpgrades = {
    MAX_REROLLS,
    ELEMENTS,
    HERO_INNATE_ELEMENT,
    CATEGORY_META,
    HERO_TRAINING,
    HERO_SIGNATURE_STYLES,
    SIGNATURE_EVOLUTIONS,
    WUXING_CORES,
    WUXING_RESONANCES,
    RESCUE_CARDS,
    TACTICAL_CARDS,
    CATALOG: ALL_CARDS,
    CARD_BY_ID,
    createEmptyBuild,
    getHeroSignatureStyles,
    getOwnedElements,
    getReadyResonances,
    getAllResonanceStatuses,
    getAllFusionStatuses,
    resolveOfferCategory,
    rollEqualCategoryOffer,
    rerollOffer,
    skipOffer,
    applyCardChoice,
    getBuildSummaryChips,
    hasEmperorEvolutionReady
  };
})();
