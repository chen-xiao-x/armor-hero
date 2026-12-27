(function () {
  'use strict';

  // =========================================================================
  // 三线肉鸽卡牌系统（武装 / 五行 / 支援）
  //   1. 每次 offer 固定三条线各一张：1 武装、2 五行、3 支援 —— 横向取舍，不再同品类三选一。
  //   2. 卡牌不改全局乘区（powerMult / hasteMult / areaMult / damageReduction / skillCdMult 等一律禁用），
  //      只打开新的行为分支；数值成长只来自等级、天赋与机制带来的额外命中。
  //   3. 候选池只有一个查询入口 getAvailableCards()，发牌与界面共用；
  //      候选不足时该线显示「本线已满」，绝不跨线回填、绝不发已满级卡。
  //   4. 五行共鸣是两行相生的自然结果，不再是抽出来的卡。
  //   5. 生命 <35% 时支援线只出「紧急补给」（只回血、不加属性），不再奖励压血线。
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
    yanlong: 'fire',
    fengying: 'wood',
    heixi: 'water',
    dihu: 'earth',
    xueao: 'metal',
    emperor: 'light'
  };

  const LINE_META = {
    art: {
      id: 'art', badge: '光影武装', title: '铠甲武装 · 三选一',
      subtitle: '定型主修路数后逐步升阶', accent: '#facc15', themeClass: 'theme-signature', cssCat: 'signature'
    },
    wuxing: {
      id: 'wuxing', badge: '五行光影石', title: '五行之力 · 三选一',
      subtitle: '两行相生即自动觉醒共鸣', accent: '#42d9ff', themeClass: 'theme-wuxing', cssCat: 'wuxing'
    },
    support: {
      id: 'support', badge: 'ERP 支援', title: '战地支援 · 三选一',
      subtitle: '补给、机制支援或明码契约', accent: '#c084fc', themeClass: 'theme-tactical', cssCat: 'tactical'
    },
    mixed: {
      id: 'mixed', badge: '光影强化', title: '武装 · 五行 · 支援',
      subtitle: '三条路线各选其一', accent: '#fde047', themeClass: 'theme-wuxing', cssCat: 'wuxing'
    }
  };
  // 兼容旧引用
  const CATEGORY_META = LINE_META;

  const HERO_TRAINING = {
    yanlong:  { name: '炎龙侠', element: 'fire',  weapon: '烈焰刀', side: '烈焰镖', q: '火焰拳', ult: '封魔斩', play: '首抽定型主修路数，之后每轮在武装/五行/支援三条线里取一；1/2/3 秒选，R 重抽。' },
    fengying: { name: '风鹰侠', element: 'wood',  weapon: '风鹰剑', side: '风鹰弩', q: '风鹰腿', ult: '穿风刺', play: '首抽定型主修路数，之后每轮在武装/五行/支援三条线里取一；1/2/3 秒选，R 重抽。' },
    heixi:    { name: '黑犀侠', element: 'water', weapon: '流星枪', side: '水甲盾', q: '狂瀑顶', ult: '狂瀑扎', play: '首抽定型主修路数，之后每轮在武装/五行/支援三条线里取一；1/2/3 秒选，R 重抽。' },
    dihu:     { name: '地虎侠', element: 'earth', weapon: '裂地刀', side: '裂地爪', q: '裂地掌', ult: '裂地劈', play: '首抽定型主修路数，之后每轮在武装/五行/支援三条线里取一；1/2/3 秒选，R 重抽。' },
    xueao:    { name: '雪獒侠', element: 'metal', weapon: '震雷斧', side: '震雷棍', q: '震雷拳', ult: '震雷削', play: '首抽定型主修路数，之后每轮在武装/五行/支援三条线里取一；1/2/3 秒选，R 重抽。' },
    emperor:  { name: '帝皇侠', element: 'light', weapon: '极光剑', side: '极光盾', q: '帝皇战戟', ult: '五圣必杀', play: '五行合一：五行各视为一阶，全部共鸣开局即觉醒；1/2/3 秒选，R 重抽。' }
  };

  // 卡牌 apply 禁止写入的纯乘区字段（测试会做静态+动态校验）
  const BANNED_BUILD_FIELDS = [
    'powerMult', 'hasteMult', 'areaMult', 'damageReduction', 'skillCdMult',
    'riskDmgMult', 'riskTakenMult', 'riskHasteMult', 'riskCdMult', 'riskCritBonus',
    'riskEnergyMult', 'riskXpMult', 'riskMoveMult', 'bonusCrit', 'critMultBonus',
    'moveMult', 'dashCdMult', 'slashDamage', 'lowHpFury', 'comboFury', 'riskShieldBonus'
  ];

  // 分技能冷却缩减：E / Q / R / 闪避 各自独立，合计封顶 35%
  const CDR_CAP = 0.35;
  const CDR_LABEL = { e: 'E 副武装', q: 'Q 封印技', r: 'R 必杀', dash: '闪避' };

  // ---- 五行线：每行 3 阶，每阶都是行为变化 ----
  const WUXING_FIELD = { fire: 'wxFire', wood: 'woodWind', water: 'waterShield', earth: 'earthQuake', metal: 'metalThunder' };

  const WUXING_CARDS = [
    {
      id: 'wx_fire', line: 'wuxing', category: 'wuxing', element: 'fire', maxRank: 3,
      tag: '火行调谐', name: '赤炎晶能', icon: '🔥', color: '#ff6238', hook: '普攻',
      ranks: ['尾刀留下灼烧火圈', '火圈到期爆裂伤敌', '灼烧敌死亡引发殉爆'],
      apply(b, state, rank) {
        b.wxFire = rank;
        if (rank >= 2) b.wxFireBurst = true;
        if (rank >= 3) b.wxFirePyre = true;
      }
    },
    {
      id: 'wx_wood', line: 'wuxing', category: 'wuxing', element: 'wood', maxRank: 3,
      tag: '木行调谐', name: '青风晶能', icon: '🍃', color: '#36dfa0', hook: '闪避',
      ranks: ['闪避齐射三道风刃', '风刃增至五道且更痛', '击杀缩短闪避冷却'],
      apply(b, state, rank) {
        b.woodWind = rank;
        if (rank >= 3) b.woodKillBlink = true;
      }
    },
    {
      id: 'wx_water', line: 'wuxing', category: 'wuxing', element: 'water', maxRank: 3,
      tag: '水行调谐', name: '碧涛晶能', icon: '💧', color: '#42b8ff', hook: '受击',
      ranks: ['获得循环再生水盾', '水盾冷却缩短并扩域', '水盾冷却再减并回能'],
      apply(b, state, rank) {
        b.waterShield = rank;
      }
    },
    {
      id: 'wx_earth', line: 'wuxing', category: 'wuxing', element: 'earth', maxRank: 3,
      tag: '土行调谐', name: '裂岩晶能', icon: '🪨', color: '#f5a623', hook: '普攻',
      ranks: ['尾刀与封印技震地', '震地范围与伤害提升', '震地附带短暂眩晕'],
      apply(b, state, rank) {
        b.earthQuake = rank;
      }
    },
    {
      id: 'wx_metal', line: 'wuxing', category: 'wuxing', element: 'metal', maxRank: 3,
      tag: '金行调谐', name: '金雷晶能', icon: '⚡', color: '#ffe066', hook: '暴击',
      ranks: ['暴击率提升并引连锁雷', '暴击率再升、连锁加一跳', '暴击回能并提升充能'],
      apply(b, state, rank) {
        b.metalThunder = rank;
      }
    }
  ];

  // 五行相生共鸣：两行各 >=1 阶即自动觉醒（无需再抽卡）
  const WUXING_RESONANCES = [
    {
      id: 'res_wood_fire', resonanceKey: 'resWoodFire', requires: ['wood', 'fire'], cycleLabel: '木生火',
      name: '风助炎威', icon: '🔥', color: '#ff8a3d', effect: '风刃附灼烧，闪避沿途留烈焰火道',
      apply(b) {
        b.resWoodFire = true;
        b.woodWind = Math.max(b.woodWind || 0, 1);
        b.wxFire = Math.max(b.wxFire || 0, 1);
      }
    },
    {
      id: 'res_fire_earth', resonanceKey: 'resFireEarth', requires: ['fire', 'earth'], cycleLabel: '火生土',
      name: '炎熔厚土', icon: '🌋', color: '#ff6b35', effect: '震地喷烈焰并回能，封印技巨化',
      apply(b) {
        b.resFireEarth = true;
        b.wxFire = Math.max(b.wxFire || 0, 1);
        b.earthQuake = Math.max(b.earthQuake || 0, 1);
      }
    },
    {
      id: 'res_earth_metal', resonanceKey: 'resEarthMetal', requires: ['earth', 'metal'], cycleLabel: '土生金',
      name: '厚土生金', icon: '⚡', color: '#fbbf24', effect: '每次震地引四跳落雷',
      apply(b) {
        b.resEarthMetal = true;
        b.earthQuake = Math.max(b.earthQuake || 0, 1);
        b.metalThunder = Math.max(b.metalThunder || 0, 1);
      }
    },
    {
      id: 'res_metal_water', resonanceKey: 'resMetalWater', requires: ['metal', 'water'], cycleLabel: '金生水',
      name: '金雷激瀑', icon: '⛈', color: '#38bdf8', effect: '水盾冷却减半，刷新与受击各轰五跳雷',
      apply(b) {
        b.resMetalWater = true;
        b.metalThunder = Math.max(b.metalThunder || 0, 1);
        b.waterShield = Math.max(b.waterShield || 0, 1);
      }
    },
    {
      id: 'res_water_wood', resonanceKey: 'resWaterWood', requires: ['water', 'wood'], cycleLabel: '水生木',
      name: '水润风行', icon: '🌿', color: '#2dd4bf', effect: '闪避、护域与水盾反击各回复生命',
      apply(b) {
        b.resWaterWood = true;
        b.waterShield = Math.max(b.waterShield || 0, 1);
        b.woodWind = Math.max(b.woodWind || 0, 1);
      }
    }
  ];

  // ---- 支援线：补给 / 机制支援 / 明码契约（契约代价必须可见） ----
  const SUPPORT_CARDS = [
    {
      id: 'sup_supply', line: 'support', category: 'support', maxRank: 2, isSupply: true,
      tag: '紧急补给', name: '光影补给', icon: '💚', color: '#22c55e', hook: '生命',
      effect: '立刻恢复40%生命，不加属性',
      apply(b, state) {
        if (state && typeof state.maxHp === 'number') {
          state.hp = Math.min(state.maxHp, (state.hp || 0) + Math.round(state.maxHp * 0.40));
        }
      }
    },
    {
      id: 'sup_magnet', line: 'support', category: 'support', maxRank: 1,
      tag: 'ERP支援', name: '光影磁场', icon: '🧲', color: '#2dd4bf', hook: '拾取',
      effect: '晶石吸附范围大增并回能',
      apply(b) {
        b.magnetBonus = (b.magnetBonus || 0) + 3.5;
        b.crystalEnergy = true;
      }
    },
    {
      id: 'sup_zen', line: 'support', category: 'support', maxRank: 2,
      tag: '共通光技', name: '禅定瞬步', icon: '✨', color: '#67e8f9', hook: '闪避',
      effect: '闪避爆光环清弹幕并伤敌',
      apply(b) {
        b.dashNova = (b.dashNova || 0) + 1;
      }
    },
    {
      id: 'sup_seal', line: 'support', category: 'support', maxRank: 2,
      tag: '光影武学', name: '封印特训', icon: '🎯', color: '#f472b6', hook: '封印技',
      effect: '封印技破招成功回血回能',
      apply(b) {
        b.qBreakHeal = (b.qBreakHeal || 0) + 12;
        b.qBreakEnergy = (b.qBreakEnergy || 0) + 10;
      }
    },
    {
      id: 'sup_cdr_e', line: 'support', category: 'support', maxRank: 2, cdrKey: 'e',
      tag: 'ERP支援', name: '迅捷副武', icon: '🪃', color: '#38bdf8', hook: '副武装',
      effect: '副武装冷却 -15%',
      apply(b) {
        b.cdr.e = Math.min(CDR_CAP, (b.cdr.e || 0) + 0.15);
      }
    },
    {
      id: 'sup_cdr_q', line: 'support', category: 'support', maxRank: 2, cdrKey: 'q',
      tag: '光影武学', name: '封印调息', icon: '🧘', color: '#a78bfa', hook: '封印技',
      effect: '封印技冷却 -15%',
      apply(b) {
        b.cdr.q = Math.min(CDR_CAP, (b.cdr.q || 0) + 0.15);
      }
    },
    {
      id: 'sup_cdr_dash', line: 'support', category: 'support', maxRank: 2, cdrKey: 'dash',
      tag: '神山武学', name: '轻身步法', icon: '💨', color: '#7dd3fc', hook: '闪避',
      effect: '闪避冷却 -12%',
      apply(b) {
        b.cdr.dash = Math.min(CDR_CAP, (b.cdr.dash || 0) + 0.12);
      }
    },
    {
      id: 'sup_cdr_r', line: 'support', category: 'support', maxRank: 1, cdrKey: 'r',
      tag: 'ERP支援', name: '必杀调息', icon: '🔋', color: '#fbbf24', hook: '必杀',
      effect: '必杀调息时间 -20%',
      apply(b) {
        b.cdr.r = Math.min(CDR_CAP, (b.cdr.r || 0) + 0.20);
      }
    },
    {
      id: 'sup_war', line: 'support', category: 'support', maxRank: 1, isRisk: true,
      tag: '明码契约', name: '以战养战', icon: '🌀', color: '#fb923c', hook: '击杀',
      effect: '击杀回能并减冷却，敌移速+15%',
      apply(b) {
        b.killEnergy = (b.killEnergy || 0) + 5;
        b.killCdRefund = (b.killCdRefund || 0) + 0.45;
        b.riskEnemySpeedMult = (b.riskEnemySpeedMult || 1) * 1.15;
      }
    },
    {
      id: 'sup_burn', line: 'support', category: 'support', maxRank: 1, isRisk: true,
      tag: '明码契约', name: '燃命', icon: '🔥', color: '#f43f5e', hook: '封印技',
      effect: '封印技命中引发爆炸，能量上限-30%',
      apply(b, state) {
        b.artFlags.qBlast = true;
        if (state && typeof state.maxEnergy === 'number') {
          state.maxEnergy = Math.max(60, Math.round(state.maxEnergy * 0.7));
          if (typeof state.energy === 'number') state.energy = Math.min(state.energy, state.maxEnergy);
        }
      }
    }
  ];

  // ---- 武装线：6 英雄 × 4 流派 × 4 张（定型 1 / 进阶 2 / 终极 1） ----
  function c(tier, id, name, tag, hook, effect, apply) {
    return { tier, id, name, tag, hook, effect, apply };
  }

  const ART_STYLES = {
    yanlong: [
      {
        key: 'blade', label: '狂刀刀芒流', icon: '🗡', color: '#ff6b3d',
        cards: [
          c(1, 'yl_blade_1', '烈焰刀芒', '主武定型', '普攻', '每刀挥出烈焰剑气', b => { b.bladeArc = Math.max(b.bladeArc || 0, 2); }),
          c(2, 'yl_blade_2a', '裂空刀罡', '主武进阶', '普攻', '剑气加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'yl_blade_2b', '三重炎环', '主武进阶', '普攻', '第三刀追加炎环震击', b => { b.evoBlade = true; }),
          c(3, 'yl_blade_3', '炎龙重劈', '主武终极', '闪避', '闪避后下一刀巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'boom', label: '双镖引爆流', icon: '🪃', color: '#ff9440',
        cards: [
          c(1, 'yl_boom_1', '双镖御火', '副武定型', '副武装', '副武装掷出双烈焰镖', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'yl_boom_2a', '刀劈爆镖', '副武进阶', '普攻', '挥刀引爆飞行中的镖', b => { b.fusions.primary_sub = true; }),
          c(2, 'yl_boom_2b', '回旋火道', '副武进阶', '副武装', '镖飞行路径留下火道', b => { b.artFlags.trailFire = true; }),
          c(3, 'yl_boom_3', '烈焰镖阵', '副武终极', '副武装', '副武装再添两镖并巨化', b => { b.boomRank = Math.max(b.boomRank || 0, 3); b.artFlags.multiShot = true; })
        ]
      },
      {
        key: 'bow', label: '烈焰弓箭流', icon: '🏹', color: '#fb923c',
        cards: [
          c(1, 'yl_bow_1', '烈焰弓诀', '远程定型', '远程', '自动齐射三支追踪火矢', b => { b.bowRank = Math.max(b.bowRank || 0, 2); }),
          c(2, 'yl_bow_2a', '穿云', '远程进阶', '远程', '火矢穿透并缩短间隔', b => { b.bowRank = Math.max(b.bowRank || 0, 3); }),
          c(2, 'yl_bow_2b', '燎原箭雨', '远程进阶', '远程', '每次齐射追加两支火矢', b => { b.artFlags.multiShot = true; }),
          c(3, 'yl_bow_3', '流星火雨', '远程终极', '必杀', '必杀附带追踪箭雨', b => { b.evoRanged = true; })
        ]
      },
      {
        key: 'punch', label: '炎拳封魔流', icon: '👊', color: '#ef4444',
        cards: [
          c(1, 'yl_punch_1', '炎拳破阵', '破招定型', '封印技', '封印技连爆三道火柱', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'yl_punch_2a', '破阵连环', '破招进阶', '封印技', '封印技落地接旋风斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'yl_punch_2b', '绝技共鸣', '破招进阶', '封印技', '封印技自动齐射火矢', b => { b.fusions.sub_seal = true; }),
          c(3, 'yl_punch_3', '封魔连击', '破招终极', '必杀', '必杀后封印技增伤回能', b => { b.evoSeal = true; b.sealTraining = 3; })
        ]
      }
    ],

    fengying: [
      {
        key: 'blade', label: '瞬影疾剑流', icon: '⚔', color: '#36dfa0',
        cards: [
          c(1, 'fy_blade_1', '风鹰疾剑', '主武定型', '普攻', '每剑发出青风剑气', b => { b.bladeArc = Math.max(b.bladeArc || 0, 2); }),
          c(2, 'fy_blade_2a', '裂空剑罡', '主武进阶', '普攻', '剑气加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'fy_blade_2b', '剑影穿风', '主武进阶', '普攻', '终结剑齐射三道风矢', b => { b.fusions.primary_sub = true; }),
          c(3, 'fy_blade_3', '疾风重劈', '主武终极', '闪避', '闪避后下一剑巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'xbow', label: '穿风箭雨流', icon: '🏹', color: '#4ade80',
        cards: [
          c(1, 'fy_xbow_1', '穿风箭雨', '副武定型', '副武装', '副武装八矢齐射', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'fy_xbow_2a', '箭幕', '副武进阶', '副武装', '副武装追加两支风矢', b => { b.artFlags.multiShot = true; }),
          c(2, 'fy_xbow_2b', '追风箭', '副武进阶', '副武装', '齐射附带追踪火矢', b => { b.boomRank = Math.max(b.boomRank || 0, 3); }),
          c(3, 'fy_xbow_3', '苍穹箭雨', '副武终极', '必杀', '必杀附带追踪箭雨', b => { b.evoRanged = true; })
        ]
      },
      {
        key: 'ring', label: '双环切割流', icon: '💫', color: '#2dd4bf',
        cards: [
          c(1, 'fy_ring_1', '双环疾风', '远程定型', '远程', '自动双银环折返切割', b => { b.fyRingRank = Math.max(b.fyRingRank || 0, 2); }),
          c(2, 'fy_ring_2a', '银环阵', '远程进阶', '远程', '银环再加一枚', b => { b.artFlags.multiShot = true; }),
          c(2, 'fy_ring_2b', '环刃火道', '远程进阶', '远程', '银环路径留下火道', b => { b.artFlags.trailFire = true; }),
          c(3, 'fy_ring_3', '疾风领域', '远程终极', '远程', '银环更快并巨化', b => { b.fyRingRank = Math.max(b.fyRingRank || 0, 3); })
        ]
      },
      {
        key: 'kick', label: '腿影风暴流', icon: '🌪', color: '#22c55e',
        cards: [
          c(1, 'fy_kick_1', '腿影岚斩', '破招定型', '封印技', '封印技瞬踢五段', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'fy_kick_2a', '破阵连环', '破招进阶', '封印技', '封印技落地接旋风斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'fy_kick_2b', '岚风箭幕', '破招进阶', '封印技', '封印技落地六向风刃', b => { b.fusions.sub_seal = true; }),
          c(3, 'fy_kick_3', '腿影风暴', '破招终极', '封印技', '瞬踢再添一段', b => { b.punchRank = Math.max(b.punchRank || 0, 3); })
        ]
      }
    ],

    heixi: [
      {
        key: 'lance', label: '狂瀑重枪流', icon: '🔱', color: '#42b8ff',
        cards: [
          c(1, 'hx_lance_1', '流星贯枪', '主武定型', '普攻', '每刺发出三向寒水枪芒', b => { b.artFlags.lanceWave = true; }),
          c(2, 'hx_lance_2a', '裂空枪罡', '主武进阶', '普攻', '枪芒加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'hx_lance_2b', '贯穿破甲', '主武进阶', '普攻', '突刺命中附加破甲', b => { b.artFlags.hitVuln = true; }),
          c(3, 'hx_lance_3', '怒涛重劈', '主武终极', '闪避', '闪避后下一枪巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'guard', label: '水甲反击流', icon: '🛡', color: '#0ea5e9',
        cards: [
          c(1, 'hx_guard_1', '水甲反涌', '副武定型', '副武装', '盾反成功回血并扩域', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'hx_guard_2a', '盾反寒枪', '副武进阶', '普攻', '盾反后突刺发出枪芒', b => { b.fusions.primary_sub = true; }),
          c(2, 'hx_guard_2b', '水甲再临', '副武进阶', '副武装', '盾反成功立即重置水盾', b => { b.artFlags.guardReset = true; }),
          c(3, 'hx_guard_3', '光影护体', '副武终极', '受击', '护盾冷却减半并刷新回血', b => { b.evoFortress = true; })
        ]
      },
      {
        key: 'aura', label: '镜水护域流', icon: '🌊', color: '#22d3ee',
        cards: [
          c(1, 'hx_aura_1', '水甲护域', '防御定型', '周身', '周身常驻减速激流环', b => { b.auraRank = Math.max(b.auraRank || 0, 2); }),
          c(2, 'hx_aura_2a', '寒流', '防御进阶', '周身', '激流环加宽并更快', b => { b.auraRank = Math.max(b.auraRank || 0, 3); }),
          c(2, 'hx_aura_2b', '潮汐', '防御进阶', '周身', '护域命中附加破甲', b => { b.artFlags.hitVuln = true; }),
          c(3, 'hx_aura_3', '怒海', '防御终极', '周身', '护域每四次命中引发寒潮', b => { b.artFlags.auraBlast = true; })
        ]
      },
      {
        key: 'ram', label: '狂瀑冲锋流', icon: '🌊', color: '#38bdf8',
        cards: [
          c(1, 'hx_ram_1', '狂瀑潮涌', '破招定型', '封印技', '封印技冲锋爆三水柱', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'hx_ram_2a', '破阵连环', '破招进阶', '封印技', '冲锋落地接潮汐环斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'hx_ram_2b', '绝技共鸣', '破招进阶', '封印技', '冲锋落地重置水甲并震退', b => { b.fusions.sub_seal = true; }),
          c(3, 'hx_ram_3', '贯阵', '破招终极', '封印技', '冲锋更远并多爆水柱', b => { b.punchRank = Math.max(b.punchRank || 0, 3); })
        ]
      }
    ],

    dihu: [
      {
        key: 'blade', label: '裂地刀罡流', icon: '⚔', color: '#f5a623',
        cards: [
          c(1, 'dh_blade_1', '裂地刀罡', '主武定型', '普攻', '每刀带岩裂刀罡', b => { b.bladeArc = Math.max(b.bladeArc || 0, 2); }),
          c(2, 'dh_blade_2a', '裂空刀罡', '主武进阶', '普攻', '刀罡加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'dh_blade_2b', '三重岩环', '主武进阶', '普攻', '第三刀追加岩环震击', b => { b.evoBlade = true; }),
          c(3, 'dh_blade_3', '崩山重劈', '主武终极', '闪避', '闪避后下一刀巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'claw', label: '狂爪聚怪流', icon: '🐾', color: '#fb923c',
        cards: [
          c(1, 'dh_claw_1', '裂地狂爪', '副武定型', '副武装', '副武装巨爪聚怪破甲', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'dh_claw_2a', '裂爪重劈', '副武进阶', '副武装', '巨爪后自动接重劈', b => { b.fusions.primary_sub = true; }),
          c(2, 'dh_claw_2b', '裂骨', '副武进阶', '副武装', '巨爪破甲提升至45%', b => { b.boomRank = Math.max(b.boomRank || 0, 3); }),
          c(3, 'dh_claw_3', '绝技共鸣', '副武终极', '封印技', '封印技落地震地留岩刺', b => { b.fusions.sub_seal = true; })
        ]
      },
      {
        key: 'leap', label: '虎跃岩雨流', icon: '🐯', color: '#f97316',
        cards: [
          c(1, 'dh_leap_1', '虎跃崩山', '机动定型', '闪避', '虎跃落地震击并清弹幕', b => { b.dashNova = (b.dashNova || 0) + 1; }),
          c(2, 'dh_leap_2a', '岩雨', '机动进阶', '闪避', '虎跃后下一刀巨幅重劈', b => { b.artFlags.dashCleave = true; }),
          c(2, 'dh_leap_2b', '连环跃', '机动进阶', '闪避', '击杀返还虎跃冷却', b => { b.killCdRefund = (b.killCdRefund || 0) + 0.6; }),
          c(3, 'dh_leap_3', '崩山箭雨', '机动终极', '必杀', '必杀附带追踪岩雨', b => { b.evoRanged = true; })
        ]
      },
      {
        key: 'palm', label: '怒掌震地流', icon: '⛰', color: '#eab308',
        cards: [
          c(1, 'dh_palm_1', '怒掌地裂', '破招定型', '封印技', '封印技五段岩刺', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'dh_palm_2a', '破阵连环', '破招进阶', '封印技', '裂地掌落地接旋风斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'dh_palm_2b', '绝技共鸣', '破招进阶', '封印技', '裂地掌落地震地留岩刺', b => { b.fusions.sub_seal = true; }),
          c(3, 'dh_palm_3', '裂地劈', '破招终极', '封印技', '岩刺再添一段', b => { b.punchRank = Math.max(b.punchRank || 0, 3); })
        ]
      }
    ],

    xueao: [
      {
        key: 'axe', label: '震雷霸斧流', icon: '🪓', color: '#ffe066',
        cards: [
          c(1, 'xa_axe_1', '震雷霸斧', '主武定型', '普攻', '重斧破甲提升至30%', b => { b.bladeArc = Math.max(b.bladeArc || 0, 2); }),
          c(2, 'xa_axe_2a', '裂空斧罡', '主武进阶', '普攻', '斧芒加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'xa_axe_2b', '三重雷环', '主武进阶', '普攻', '第三斧追加雷环震击', b => { b.evoBlade = true; }),
          c(3, 'xa_axe_3', '崩山重劈', '主武终极', '闪避', '闪避后下一斧巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'staff', label: '锁链雷斧流', icon: '🪓', color: '#e2e8f0',
        cards: [
          c(1, 'xa_staff_1', '锁链雷斧', '副武定型', '副武装', '副武装甩出双锁链雷斧', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'xa_staff_2a', '雷斧追猎', '副武进阶', '副武装', '雷斧巨化并更快', b => { b.boomRank = Math.max(b.boomRank || 0, 3); }),
          c(2, 'xa_staff_2b', '风车雷斧', '副武进阶', '副武装', '旋风期间自动劈落雷斧', b => { b.fusions.primary_sub = true; }),
          c(3, 'xa_staff_3', '雷暴箭雨', '副武终极', '必杀', '必杀附带追踪雷矢', b => { b.evoRanged = true; })
        ]
      },
      {
        key: 'domain', label: '金影雷域流', icon: '⚡', color: '#bae6fd',
        cards: [
          c(1, 'xa_domain_1', '震雷威压', '领域定型', '周身', '周身金影雷环持续轰击', b => { b.auraRank = Math.max(b.auraRank || 0, 2); }),
          c(2, 'xa_domain_2a', '雷域', '领域进阶', '周身', '雷环加宽并更快', b => { b.auraRank = Math.max(b.auraRank || 0, 3); }),
          c(2, 'xa_domain_2b', '感电破甲', '领域进阶', '周身', '普攻与雷环命中附加破甲', b => { b.artFlags.hitVuln = true; }),
          c(3, 'xa_domain_3', '雷域轰炸', '领域终极', '周身', '雷环每四次命中引发落雷', b => { b.artFlags.auraBlast = true; })
        ]
      },
      {
        key: 'fist', label: '九霄雷拳流', icon: '⚡', color: '#facc15',
        cards: [
          c(1, 'xa_fist_1', '九霄雷拳', '破招定型', '封印技', '封印技爆三道雷柱', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'xa_fist_2a', '破阵连环', '破招进阶', '封印技', '雷拳落地接旋风斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'xa_fist_2b', '拳风', '破招进阶', '封印技', '封印技后普攻追击雷矢', b => { b.artFlags.qStance = true; }),
          c(3, 'xa_fist_3', '封魔连击', '破招终极', '必杀', '必杀后封印技增伤回能', b => { b.evoSeal = true; b.sealTraining = 3; })
        ]
      }
    ],

    emperor: [
      {
        key: 'sword', label: '极光剑域流', icon: '☀', color: '#fff08a',
        cards: [
          c(1, 'em_sword_1', '极光剑域', '主武定型', '普攻', '剑域加宽并追加光矢', b => { b.bladeArc = Math.max(b.bladeArc || 0, 2); b.artFlags.multiShot = true; }),
          c(2, 'em_sword_2a', '裂空剑罡', '主武进阶', '普攻', '剑芒加宽并贯穿敌群', b => { b.artFlags.bladeWide = true; }),
          c(2, 'em_sword_2b', '三重太极', '主武进阶', '普攻', '第三剑追加太极环震', b => { b.evoBlade = true; }),
          c(3, 'em_sword_3', '帝皇重劈', '主武终极', '闪避', '闪避后下一剑巨幅重劈', b => { b.artFlags.dashCleave = true; })
        ]
      },
      {
        key: 'shield', label: '太极光盾流', icon: '🛡', color: '#fde68a',
        cards: [
          c(1, 'em_shield_1', '太极光盾', '副武定型', '副武装', '极光盾弹反激光强化', b => { b.boomRank = Math.max(b.boomRank || 0, 2); }),
          c(2, 'em_shield_2a', '盾反追击', '副武进阶', '普攻', '极光盾后普攻追击光矢', b => { b.artFlags.qStance = true; }),
          c(2, 'em_shield_2b', '极光火道', '副武进阶', '副武装', '折跃与光矢路径留光焰', b => { b.artFlags.trailFire = true; }),
          c(3, 'em_shield_3', '光影护体', '副武终极', '受击', '护盾冷却减半并刷新回血', b => { b.evoFortress = true; })
        ]
      },
      {
        key: 'arrow', label: '五圣神矢流', icon: '🏹', color: '#fcd34d',
        cards: [
          c(1, 'em_arrow_1', '五圣神矢', '远程定型', '远程', '自动齐射五行追踪光矢', b => { b.bowRank = Math.max(b.bowRank || 0, 2); }),
          c(2, 'em_arrow_2a', '穿云', '远程进阶', '远程', '光矢穿透并缩短间隔', b => { b.bowRank = Math.max(b.bowRank || 0, 3); }),
          c(2, 'em_arrow_2b', '神矢箭雨', '远程进阶', '远程', '每次齐射追加两支光矢', b => { b.artFlags.multiShot = true; }),
          c(3, 'em_arrow_3', '流星火雨', '远程终极', '必杀', '必杀附带追踪箭雨', b => { b.evoRanged = true; })
        ]
      },
      {
        key: 'halberd', label: '战戟天罚流', icon: '⚡', color: '#fef08a',
        cards: [
          c(1, 'em_halberd_1', '帝皇天罚', '破招定型', '封印技', '战戟范围与光枪增加', b => { b.punchRank = Math.max(b.punchRank || 0, 2); }),
          c(2, 'em_halberd_2a', '破阵连环', '破招进阶', '封印技', '战戟落地接太极旋风斩', b => { b.fusions.primary_seal = true; }),
          c(2, 'em_halberd_2b', '戟风', '破招进阶', '封印技', '战戟后普攻追击光矢', b => { b.artFlags.qStance = true; }),
          c(3, 'em_halberd_3', '封魔连击', '破招终极', '必杀', '必杀后封印技增伤回能', b => { b.evoSeal = true; b.sealTraining = 3; })
        ]
      }
    ]
  };

  // 每流派追加 2 张（进阶 + 终极），把流派深度从 4 张扩到 6 张，保证中后期武装线不断档
  const ART_EXTRAS = {
    'yanlong.blade': [
      c(2, 'yl_blade_2c', '刀罡回响', '主武进阶', '普攻', '剑气命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'yl_blade_3b', '烈阳刀势', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'yanlong.boom': [
      c(2, 'yl_boom_2c', '镖火连爆', '副武进阶', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; }),
      c(3, 'yl_boom_3b', '回气镖', '副武终极', '副武装', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; })
    ],
    'yanlong.bow': [
      c(2, 'yl_bow_2c', '连珠箭', '远程进阶', '远程', '齐射后追加一轮回响', b => { b.artFlags.volleyEcho = true; }),
      c(3, 'yl_bow_3b', '险境疾走', '远程终极', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; })
    ],
    'yanlong.punch': [
      c(2, 'yl_punch_2c', '炎柱回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'yl_punch_3b', '烈阳拳势', '破招终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],

    'fengying.blade': [
      c(2, 'fy_blade_2c', '剑罡回响', '主武进阶', '普攻', '剑气命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'fy_blade_3b', '疾风烈阳', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'fengying.xbow': [
      c(2, 'fy_xbow_2c', '连珠弩', '副武进阶', '副武装', '齐射后追加一轮回响', b => { b.artFlags.volleyEcho = true; }),
      c(3, 'fy_xbow_3b', '险境疾走', '副武终极', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; })
    ],
    'fengying.ring': [
      c(2, 'fy_ring_2c', '环刃回响', '远程进阶', '远程', '齐射后追加一轮回响', b => { b.artFlags.volleyEcho = true; }),
      c(3, 'fy_ring_3b', '烈阳环势', '远程终极', '远程', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'fengying.kick': [
      c(2, 'fy_kick_2c', '腿影回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'fy_kick_3b', '岚风爆裂', '破招终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ],

    'heixi.lance': [
      c(2, 'hx_lance_2c', '枪芒回响', '主武进阶', '普攻', '枪芒命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'hx_lance_3b', '烈阳枪势', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'heixi.guard': [
      c(2, 'hx_guard_2c', '盾反回气', '副武进阶', '副武装', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'hx_guard_3b', '险境护体', '副武终极', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; })
    ],
    'heixi.aura': [
      c(2, 'hx_aura_2c', '寒潮爆裂', '防御进阶', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; }),
      c(3, 'hx_aura_3b', '怒海回气', '防御终极', '周身', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; })
    ],
    'heixi.ram': [
      c(2, 'hx_ram_2c', '冲锋回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'hx_ram_3b', '潮涌爆裂', '破招终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ],

    'dihu.blade': [
      c(2, 'dh_blade_2c', '刀罡回响', '主武进阶', '普攻', '刀罡命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'dh_blade_3b', '烈阳刀势', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'dihu.claw': [
      c(2, 'dh_claw_2c', '裂爪回气', '副武进阶', '副武装', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'dh_claw_3b', '崩山爆裂', '副武终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ],
    'dihu.leap': [
      c(2, 'dh_leap_2c', '险境跃击', '机动进阶', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; }),
      c(3, 'dh_leap_3b', '烈阳跃势', '机动终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'dihu.palm': [
      c(2, 'dh_palm_2c', '掌风回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'dh_palm_3b', '裂地爆裂', '破招终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ],

    'xueao.axe': [
      c(2, 'xa_axe_2c', '斧芒回响', '主武进阶', '普攻', '斧芒命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'xa_axe_3b', '烈阳斧势', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'xueao.staff': [
      c(2, 'xa_staff_2c', '雷斧回气', '副武进阶', '副武装', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'xa_staff_3b', '旋风爆裂', '副武终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ],
    'xueao.domain': [
      c(2, 'xa_domain_2c', '雷域爆裂', '领域进阶', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; }),
      c(3, 'xa_domain_3b', '雷域回气', '领域终极', '周身', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; })
    ],
    'xueao.fist': [
      c(2, 'xa_fist_2c', '拳风回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'xa_fist_3b', '险境雷步', '破招终极', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; })
    ],

    'emperor.sword': [
      c(2, 'em_sword_2c', '剑芒回响', '主武进阶', '普攻', '剑芒命中后追加二段回响', b => { b.artFlags.waveEcho = true; }),
      c(3, 'em_sword_3b', '烈阳剑势', '主武终极', '普攻', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'emperor.shield': [
      c(2, 'em_shield_2c', '盾反回气', '副武进阶', '副武装', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'em_shield_3b', '险境光盾', '副武终极', '闪避', '残血时闪避冷却减半', b => { b.artFlags.lowHpGuard = true; })
    ],
    'emperor.arrow': [
      c(2, 'em_arrow_2c', '连珠神矢', '远程进阶', '远程', '齐射后追加一轮回响', b => { b.artFlags.volleyEcho = true; }),
      c(3, 'em_arrow_3b', '烈阳矢势', '远程终极', '远程', '强光时每五刀追加剑气', b => { b.artFlags.solarSurge = true; })
    ],
    'emperor.halberd': [
      c(2, 'em_halberd_2c', '戟风回气', '破招进阶', '封印技', '技能命中三敌返还三成冷却', b => { b.artFlags.skillRefund = true; }),
      c(3, 'em_halberd_3b', '天罚爆裂', '破招终极', '普攻', '第三击命中引发烈焰爆裂', b => { b.artFlags.finisherBurst = true; })
    ]
  };
  for (const heroId of Object.keys(ART_STYLES)) {
    for (const style of ART_STYLES[heroId]) {
      const extra = ART_EXTRAS[heroId + '.' + style.key];
      if (extra) style.cards.push(...extra);
      style.cards.sort((x, y) => x.tier - y.tier);
    }
  }

  // 规范化：补齐 line / category / maxRank / heroId / styleKey / styleLabel / icon / color
  const ART_CARDS = [];
  for (const heroId of Object.keys(ART_STYLES)) {
    for (const style of ART_STYLES[heroId]) {
      for (const card of style.cards) {
        // 原地规范化：ART_STYLES 里的卡与 ART_CARDS 是同一批对象，避免发牌时拿到缺字段的裸卡
        ART_CARDS.push(Object.assign(card, {
          line: 'art',
          category: 'art',
          heroId,
          styleKey: style.key,
          styleLabel: style.label,
          icon: style.icon,
          color: style.color,
          maxRank: 1
        }));
      }
    }
  }

  const ALL_CARDS = [...ART_CARDS, ...WUXING_CARDS, ...SUPPORT_CARDS];
  const CARD_BY_ID = {};
  for (const card of ALL_CARDS) CARD_BY_ID[card.id] = card;

  // ---- 构筑状态 ----
  function createEmptyBuild() {
    return {
      artStyle: null,
      artStyleLabel: '',
      artFlags: {},
      wuxing: { fire: 0, wood: 0, water: 0, earth: 0, metal: 0 },
      wuxingSeededFor: null,
      rerollsLeft: MAX_REROLLS,
      rerollsMax: MAX_REROLLS,
      totalPicks: 0,
      pickedCards: [],
      recentOfferedIds: [],
      ranks: {},
      elements: {},
      resonances: {},
      skipCount: 0,

      // 兼容旧字段（game.js / combat-system.js 仍会读取；卡牌不再写这些乘区）
      signatureStyle: null,
      signatureStyleLabel: '',
      signatureEvoCount: 0,
      levelPickCount: 0,
      wheelRanks: { primary: 0, sub: 0, seal: 0 },
      fusions: { primary_sub: false, primary_seal: false, sub_seal: false },
      primaryEvo: null,
      charges: 0,
      maxCharges: 3,
      totalChargesSpent: 0,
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
      resEarthMetal: false,
      resMetalWater: false,
      resWaterWood: false,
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
      killHeal: 0,
      killEnergy: 0,
      killCdRefund: 0,
      thornsBlast: 0,
      dashNova: 0,
      comboFury: 0,
      lowHpFury: 0,
      critMultBonus: 0,
      magnetBonus: 0,

      // 新机制开关
      wxFireBurst: false,
      wxFirePyre: false,
      woodKillBlink: false,
      crystalEnergy: false,
      qBreakHeal: 0,
      qBreakEnergy: 0,
      cdr: { e: 0, q: 0, r: 0, dash: 0 }
    };
  }

  function getCardRank(build, cardId) {
    return (build && build.ranks && build.ranks[cardId]) || 0;
  }

  // 本命元素视为一阶；帝皇五行合一（各一阶）
  function ensureWuxing(build, heroId) {
    if (!build) return build;
    if (!build.wuxing) build.wuxing = { fire: 0, wood: 0, water: 0, earth: 0, metal: 0 };
    if (build.wuxingSeededFor !== heroId) {
      build.wuxingSeededFor = heroId;
      const innate = HERO_INNATE_ELEMENT[heroId] || 'fire';
      if (innate === 'light') {
        for (const el of Object.keys(WUXING_FIELD)) build.wuxing[el] = Math.max(1, build.wuxing[el] || 0);
      } else {
        build.wuxing[innate] = Math.max(1, build.wuxing[innate] || 0);
      }
    }
    for (const el of Object.keys(WUXING_FIELD)) {
      const rank = build.wuxing[el] || 0;
      if (rank > 0) build[WUXING_FIELD[el]] = Math.max(build[WUXING_FIELD[el]] || 0, rank);
    }
    return build;
  }

  function syncResonances(build, heroId) {
    ensureWuxing(build, heroId);
    const activated = [];
    for (const r of WUXING_RESONANCES) {
      if (build[r.resonanceKey]) continue;
      const a = build.wuxing[r.requires[0]] || 0;
      const b2 = build.wuxing[r.requires[1]] || 0;
      if (a >= 1 && b2 >= 1) {
        r.apply(build);
        build.resonances[r.resonanceKey] = true;
        activated.push(r);
      }
    }
    return activated;
  }

  function getOwnedElements(heroId, build) {
    ensureWuxing(build, heroId);
    const set = new Set();
    for (const el of Object.keys(WUXING_FIELD)) {
      if ((build.wuxing[el] || 0) >= 1) set.add(el);
    }
    return set;
  }

  function getReadyResonances(heroId, build) {
    const owned = getOwnedElements(heroId, build);
    return WUXING_RESONANCES.filter(r => !build[r.resonanceKey] && owned.has(r.requires[0]) && owned.has(r.requires[1]));
  }

  function getAllResonanceStatuses(heroId, build) {
    const owned = getOwnedElements(heroId, build);
    return WUXING_RESONANCES.map(r => {
      const active = !!(build && build[r.resonanceKey]);
      const hasA = owned.has(r.requires[0]);
      const hasB = owned.has(r.requires[1]);
      const ready = !active && hasA && hasB;
      return {
        id: r.id,
        key: r.resonanceKey,
        name: r.name,
        icon: r.icon,
        color: r.color,
        desc: r.effect,
        cycleLabel: r.cycleLabel,
        reqLabel: `${ELEMENTS[r.requires[0]].name} + ${ELEMENTS[r.requires[1]].name}（${r.cycleLabel}）`,
        active,
        status: active ? 'active' : ready ? 'ready' : 'locked',
        progress: (hasA ? 1 : 0) + (hasB ? 1 : 0)
      };
    });
  }

  // 分技能冷却缩减：单项不超过 CDR_CAP，合计超过 CDR_CAP 时按比例压缩
  function getCooldownCut(build, kind) {
    if (!build || !build.cdr) return 0;
    const c = build.cdr;
    const raw = { e: c.e || 0, q: c.q || 0, r: c.r || 0, dash: c.dash || 0 };
    const sum = raw.e + raw.q + raw.r + raw.dash;
    const scale = sum > CDR_CAP ? CDR_CAP / sum : 1;
    return Math.min(CDR_CAP, raw[kind] || 0) * scale;
  }

  function getCooldownSummary(build) {
    const out = {};
    for (const k of Object.keys(CDR_LABEL)) out[k] = getCooldownCut(build, k);
    out.total = Object.keys(CDR_LABEL).reduce((acc, k) => acc + out[k], 0);
    out.capped = out.total >= CDR_CAP - 0.001;
    return out;
  }

  // ---- 候选池：发牌与界面共用的唯一入口 ----
  function getAvailableCards(line, heroId, build, state, avoidIds) {
    if (!build) return [];
    ensureWuxing(build, heroId);
    const owned = new Set((build.pickedCards || []).map(p => p.id));
    let pool = [];

    if (line === 'art') {
      const styles = ART_STYLES[heroId] || ART_STYLES.yanlong;
      if (!build.artStyle) {
        pool = styles.map(s => s.cards[0]);
      } else {
        const style = styles.find(s => s.key === build.artStyle);
        if (style) {
          const rest = style.cards.filter(card => card.tier > 1 && !owned.has(card.id) && getCardRank(build, card.id) < 1);
          if (rest.length) {
            const minTier = Math.min(...rest.map(card => card.tier));
            pool = rest.filter(card => card.tier === minTier);
          }
        }
      }
    } else if (line === 'wuxing') {
      pool = WUXING_CARDS.filter(card => getCardRank(build, card.id) < card.maxRank);
    } else if (line === 'support') {
      pool = SUPPORT_CARDS.filter(card => getCardRank(build, card.id) < card.maxRank);
      const lowHp = !!(state && state.maxHp > 0 && (state.hp / state.maxHp) < 0.35);
      const supply = pool.find(card => card.isSupply);
      if (lowHp && supply) pool = [supply];
      else pool = pool.filter(card => !card.isSupply);
    }

    if (avoidIds && avoidIds.size && pool.length > 1) {
      const fresh = pool.filter(card => !avoidIds.has(card.id));
      if (fresh.length) pool = fresh;
    }
    return pool;
  }

  function fullPlaceholder(line) {
    const meta = LINE_META[line] || LINE_META.mixed;
    return {
      id: null, line, category: line, isFull: true,
      tag: meta.badge, name: '本线已满', icon: '✦', color: '#64748b', hook: '',
      effect: '该路线已无强化可取', effectText: '该路线已无强化可取',
      currentRank: 0, nextRank: 0, maxRank: 0, cssCat: meta.cssCat
    };
  }

  function presentCard(card, line, build) {
    const rank = getCardRank(build, card.id);
    const nextRank = rank + 1;
    const effectText = Array.isArray(card.ranks) ? (card.ranks[Math.min(nextRank, card.ranks.length) - 1] || card.effect) : card.effect;
    let synergyHint = '';
    let shortHint = '';
    if (line === 'art') {
      synergyHint = card.tier === 1
        ? `互斥流派 · 选后定型「${card.styleLabel}」`
        : card.tier === 3 ? '流派终极质变' : '流派进阶';
      if (card.tier === 1) shortHint = `互斥 · 定型「${card.styleLabel}」`;
    } else if (line === 'wuxing') {
      const owned = getOwnedElements(card.heroId || build.wuxingSeededFor || 'yanlong', build);
      const unlock = WUXING_RESONANCES.find(r => !build[r.resonanceKey] && r.requires.includes(card.element)
        && r.requires.some(el => el !== card.element && owned.has(el)));
      if (unlock) {
        const elName = ELEMENTS[unlock.requires.find(el => el !== card.element)].name;
        synergyHint = `与已有${elName}行相生 → 觉醒【${unlock.name}】`;
        shortHint = `与${elName}行相生 → 觉醒【${unlock.name}】`;
      } else {
        synergyHint = `五行调谐 ${nextRank}/${card.maxRank} 阶`;
      }
    } else if (card.isRisk) {
      synergyHint = '明码契约 · 收益与代价同时生效';
    } else if (card.isSupply) {
      synergyHint = '只回血、不加属性';
    } else {
      synergyHint = `支援 ${nextRank}/${card.maxRank} 次`;
    }
    if (card.cdrKey) {
      synergyHint = `当前${CDR_LABEL[card.cdrKey]}冷却 -${Math.round(getCooldownCut(build, card.cdrKey) * 100)}% · 合计上限 ${Math.round(CDR_CAP * 100)}%`;
    }
    return Object.assign({}, card, {
      line,
      category: line,
      cssCat: LINE_META[line].cssCat,
      currentRank: rank,
      nextRank,
      effectText,
      synergyHint,
      shortHint,
      isStyleLock: line === 'art' && card.tier === 1,
      isFull: false
    });
  }

  function pickOne(pool, weightFn, rng) {
    if (!pool.length) return null;
    const weights = pool.map(item => Math.max(0.05, Number(weightFn ? weightFn(item) : 1) || 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = (rng ? rng() : Math.random()) * total;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function rememberOffered(build, choices) {
    if (!build || !Array.isArray(build.recentOfferedIds)) return;
    const next = [...build.recentOfferedIds, ...choices.map(c => c && c.id).filter(Boolean)];
    build.recentOfferedIds = next.slice(-6);
  }

  function wuxingWeight(build) {
    const ownedEls = Object.keys(WUXING_FIELD).filter(el => (build.wuxing[el] || 0) >= 1);
    return card => {
      const unlocks = WUXING_RESONANCES.some(r => !build[r.resonanceKey] && r.requires.includes(card.element)
        && r.requires.some(el => el !== card.element && ownedEls.includes(el)));
      return unlocks ? 3 : 1;
    };
  }

  /**
   * 发牌：
   *  - 未定型 → mode='style'，从 4 个流派里出 3 张定型卡（重抽可换出第 4 个）。
   *  - 已定型 → mode='mixed'，三条线各 1 张；某线无候选时给「本线已满」占位。
   */
  function rollOffer(heroId, build, state = {}, options = {}) {
    const safeBuild = build || createEmptyBuild();
    const rng = options.rng || Math.random;
    ensureWuxing(safeBuild, heroId);
    const avoid = new Set([...(safeBuild.recentOfferedIds || []), ...(options.avoidIds || [])]);

    if (!safeBuild.artStyle) {
      const pool = (ART_STYLES[heroId] || ART_STYLES.yanlong).map(s => s.cards[0]);
      const fresh = pool.filter(card => !avoid.has(card.id));
      const ordered = [...fresh, ...pool.filter(card => avoid.has(card.id))];
      const picks = ordered.slice(0, 3).map(card => presentCard(card, 'art', safeBuild));
      if (!options.dryRun) rememberOffered(safeBuild, picks);
      return { mode: 'style', line: 'art', category: 'art', meta: LINE_META.art, choices: picks };
    }

    const lines = ['art', 'wuxing', 'support'];
    const usedIds = new Set();
    const takeFrom = (line) => {
      const pool = getAvailableCards(line, heroId, safeBuild, state, avoid).filter(card => !usedIds.has(card.id));
      if (!pool.length) return null;
      const card = pickOne(pool, line === 'wuxing' ? wuxingWeight(safeBuild) : null, rng);
      usedIds.add(card.id);
      return card;
    };
    const choices = lines.map(line => {
      const card = takeFrom(line);
      return card ? presentCard(card, line, safeBuild) : null;
    });
    // 补位：某条线耗尽时，从其他线剩余候选补一张真卡，保证永远 3 张可选（不再出现「只剩两张」）
    for (let i = 0; i < choices.length; i++) {
      if (choices[i]) continue;
      for (const altLine of lines) {
        const card = takeFrom(altLine);
        if (card) { choices[i] = presentCard(card, altLine, safeBuild); break; }
      }
      if (!choices[i]) choices[i] = fullPlaceholder(lines[i]);
    }
    if (!options.dryRun) rememberOffered(safeBuild, choices);
    return { mode: 'mixed', line: 'mixed', category: 'mixed', meta: LINE_META.mixed, choices };
  }

  function rerollOffer(heroId, build, state = {}, currentOffer = null, options = {}) {
    if (!build || (build.rerollsLeft || 0) <= 0) {
      return { ok: false, reason: 'no-rerolls', rerollsLeft: 0, offer: currentOffer };
    }
    const avoidIds = currentOffer && Array.isArray(currentOffer.choices)
      ? currentOffer.choices.map(c => c && c.id).filter(Boolean)
      : [];
    const probe = rollOffer(heroId, build, state, Object.assign({}, options, { avoidIds, dryRun: true }));
    const sameIds = JSON.stringify(probe.choices.map(c => c && c.id));
    if (sameIds === JSON.stringify(avoidIds)) {
      return { ok: false, reason: 'no-alternative', rerollsLeft: build.rerollsLeft, offer: currentOffer };
    }
    build.rerollsLeft -= 1;
    rememberOffered(build, probe.choices);
    return { ok: true, rerollsLeft: build.rerollsLeft, offer: probe };
  }

  function skipOffer(build, state = {}, energyGainPct = 25) {
    if (!build) return { ok: false, energyGain: 0, energyAdded: 0 };
    build.skipCount = (build.skipCount || 0) + 1;
    const maxE = (state && typeof state.maxEnergy === 'number' && state.maxEnergy > 0) ? state.maxEnergy : 150;
    const rawGain = Math.round((maxE * energyGainPct) / 100);
    if (state && typeof state.energy === 'number') {
      state.energy = Math.min(maxE, state.energy + rawGain);
    }
    return { ok: true, energyGain: energyGainPct, energyAdded: rawGain, skipCount: build.skipCount };
  }

  function applyCardChoice(heroId, cardOrId, build, state = {}, options = {}) {
    const card = typeof cardOrId === 'string' ? CARD_BY_ID[cardOrId] : (CARD_BY_ID[cardOrId && cardOrId.id] || cardOrId);
    if (!card || !build || card.isFull || !card.id) return { ok: false, reason: 'invalid' };
    const prevRank = getCardRank(build, card.id);
    const maxRank = card.maxRank || 1;
    if (prevRank >= maxRank) return { ok: false, reason: 'maxed' };

    const nextRank = prevRank + 1;
    build.ranks[card.id] = nextRank;
    build.totalPicks = (build.totalPicks || 0) + 1;
    if (options.source !== 'evo_box') build.levelPickCount = (build.levelPickCount || 0) + 1;

    const isStyleLock = card.line === 'art' && card.tier === 1 && !!card.styleKey;
    if (isStyleLock && !build.artStyle) {
      build.artStyle = card.styleKey;
      build.artStyleLabel = card.styleLabel || card.name;
      build.signatureStyle = build.artStyle;
      build.signatureStyleLabel = build.artStyleLabel;
    }
    if (card.line === 'art' && card.tier === 3) build.signatureEvoCount = (build.signatureEvoCount || 0) + 1;

    if (card.element) {
      build.elements[card.element] = (build.elements[card.element] || 0) + 1;
      if (card.line === 'wuxing') build.wuxing[card.element] = nextRank;
    }

    if (typeof card.apply === 'function') card.apply(build, state, nextRank);

    const effectText = Array.isArray(card.ranks) ? (card.ranks[nextRank - 1] || card.effect) : card.effect;
    const existing = build.pickedCards.find(p => p.id === card.id);
    if (existing) {
      existing.rank = nextRank;
      existing.effect = effectText;
    } else {
      build.pickedCards.push({
        id: card.id,
        line: card.line,
        category: card.line,
        tag: card.tag,
        name: card.name,
        icon: card.icon,
        color: card.color,
        hook: card.hook || '',
        effect: effectText,
        rank: nextRank,
        maxRank,
        isEvolution: card.line === 'art' && card.tier === 3,
        isResonance: false,
        isRisk: !!card.isRisk
      });
    }

    const activatedResonances = syncResonances(build, heroId);

    return {
      ok: true,
      card,
      newRank: nextRank,
      isArt: card.line === 'art',
      isWuxing: card.line === 'wuxing',
      isSupport: card.line === 'support',
      isStyleLock,
      isRisk: !!card.isRisk,
      isSupply: !!card.isSupply,
      styleLabel: build.artStyleLabel,
      activatedResonances
    };
  }

  function getBuildSummaryChips(heroId, build) {
    if (!build || !Array.isArray(build.pickedCards)) return [];
    return build.pickedCards.map(p => ({
      icon: p.icon,
      name: p.name,
      rank: p.rank,
      maxRank: p.maxRank,
      isEvo: !!p.isEvolution,
      isFusion: false,
      isRisk: !!p.isRisk,
      line: p.line,
      desc: p.effect
    }));
  }

  function hasEmperorEvolutionReady(build) {
    if (!build) return false;
    const artOwned = (build.pickedCards || []).filter(p => p.line === 'art');
    const hasCapstone = artOwned.some(p => p.isEvolution);
    const hasRes = Object.values(build.resonances || {}).some(Boolean)
      || WUXING_RESONANCES.some(r => !!build[r.resonanceKey]);
    return hasCapstone || (artOwned.length >= 2 && hasRes);
  }

  function getAllFusionStatuses(heroId, build) {
    return getAllResonanceStatuses(heroId, build);
  }

  window.YanlongUpgrades = {
    MAX_REROLLS,
    ELEMENTS,
    HERO_INNATE_ELEMENT,
    LINE_META,
    CATEGORY_META,
    HERO_TRAINING,
    ART_STYLES,
    ART_CARDS,
    WUXING_CARDS,
    WUXING_RESONANCES,
    SUPPORT_CARDS,
    WUXING_FIELD,
    BANNED_BUILD_FIELDS,
    CDR_CAP,
    CDR_LABEL,
    getCooldownCut,
    getCooldownSummary,
    CATALOG: ALL_CARDS,
    CARD_BY_ID,
    createEmptyBuild,
    getCardRank,
    ensureWuxing,
    syncResonances,
    getOwnedElements,
    getReadyResonances,
    getAllResonanceStatuses,
    getAllFusionStatuses,
    getAvailableCards,
    rollOffer,
    rerollOffer,
    skipOffer,
    applyCardChoice,
    getBuildSummaryChips,
    hasEmperorEvolutionReady
  };
})();
