(() => {
  'use strict';

  const STORAGE_KEY = 'armor_hero_lightshadow_base_v2';

  const ARENAS = [
    {
      id: 'plaza',
      stageNo: '第 1 关',
      name: '幸福市广场',
      tag: '第一章 · 影霸来袭',
      desc: '影霸放出异能兽突袭市区，中途全城断电，关底迎战张健黑化的「黑暗炎龙」。',
      unlockCost: 0,
      themeKey: 'plaza',
      accent: '#38bdf8',
      accent2: '#ef4444',
      eventBadge: '全城断电 · 黑暗炎龙',
      rewardHint: '通关解锁第 2 关',
      chapterName: '第一章 · 幸福市广场',
      midEventKind: 'blackout_surge',
      finalBossKind: 'dark_yanlong',
      finalBossName: '黑暗炎龙'
    },
    {
      id: 'harbor',
      stageNo: '第 2 关',
      name: '北郊码头',
      tag: '第二章 · 界王伏击',
      desc: '界王在集装箱港区设伏，中途影界裂隙暴走引发停电，关底决战「界王兽」。',
      unlockCost: 0,
      unlockAfter: 'plaza',
      unlockReq: '通关第 1 关「幸福市广场」解锁',
      themeKey: 'harbor',
      accent: '#f97316',
      accent2: '#a855f7',
      eventBadge: '停电裂隙 · 界王兽',
      rewardHint: '通关解锁第 3 关',
      chapterName: '第二章 · 北郊码头',
      midEventKind: 'blackout_surge',
      finalBossKind: 'jiewang',
      finalBossName: '界王兽'
    },
    {
      id: 'shadow_realm',
      stageNo: '第 3 关',
      name: '暗影黑域',
      tag: '第三章 · 五护法',
      desc: '暗影五护法合体召唤远古恶兽，终极决战「黑魔兽」，满足条件可召唤帝皇侠降临。',
      unlockCost: 0,
      unlockAfter: 'harbor',
      unlockReq: '通关第 2 关「北郊码头」解锁',
      themeKey: 'shadow_realm',
      accent: '#f43f5e',
      accent2: '#facc15',
      eventBadge: '暗影蚀月 · 黑魔兽',
      rewardHint: '最终决战 · 高额魔灵石',
      chapterName: '第三章 · 暗影黑域',
      midEventKind: 'mid_boss_jiewang',
      finalBossKind: 'boss',
      finalBossName: '黑魔兽'
    },
    {
      id: 'virtual_room',
      stageNo: '特训',
      name: '神山练武场',
      tag: '神山特训 · 赢魔灵石',
      desc: '神山老人开辟的练武空间，共三境考核，通关可拿魔灵石并解锁高阶武学。',
      unlockCost: 0,
      isTrialMap: true,
      themeKey: 'virtual_room',
      accent: '#facc15',
      accent2: '#22d3ee',
      eventBadge: '三境考核 · 神山老人',
      rewardHint: '常驻开放 · 解锁高阶武学',
      chapterName: '神山练武场',
      midEventKind: 'trial',
      finalBossKind: 'shenshan_master',
      finalBossName: '神山老人'
    }
  ];

  const BOSS_CATALOG = {
    dark_yanlong: {
      id: 'dark_yanlong',
      name: '黑暗炎龙',
      subtitle: '张健黑化炎龙 · 黑眼镜像宿敌',
      hpMult: 0.88,
      speed: 3.15,
      height: 2.72,
      shadow: 0.92,
      radius: 1.05,
      glowColor: '#dc2626',
      banner: '黑 暗 炎 龙 · 宿 敌 降 临 ！',
      introTip: '黑眼炎龙镜像宿敌！提防三连暗影刀波、火焰拳突刺与封魔十字斩！'
    },
    jiewang: {
      id: 'jiewang',
      name: '界王兽',
      subtitle: '界王眼镜蛇合体兽 · 毒炮与激光',
      hpMult: 0.96,
      speed: 2.35,
      height: 4.0,
      shadow: 1.42,
      radius: 1.44,
      glowColor: '#eab308',
      banner: '界 王 兽 · 破 界 降 临 ！',
      introTip: '界王与异能兽合体首领！优先拆毁悬浮炮台，躲避贯穿暗影光炮！'
    },
    boss: {
      id: 'boss',
      name: '黑魔兽',
      subtitle: '五护法合体终极异能兽',
      hpMult: 1.0,
      speed: 2.55,
      height: 4.15,
      shadow: 1.48,
      radius: 1.5,
      glowColor: '#ff2e63',
      banner: '黑 魔 兽 · 终 极 降 临 ！',
      introTip: '终极异能兽降临！半血狂暴时若满足条件将激活「五行合体 · 帝皇降临」！'
    },
    shenshan_master: {
      id: 'shenshan_master',
      name: '神山太极宗师',
      subtitle: 'ERP 虚拟战斗室 · 光影基因镜像',
      hpMult: 0.42,
      speed: 3.1,
      height: 2.85,
      shadow: 0.95,
      radius: 1.05,
      glowColor: '#ffd866',
      banner: '神 山 宗 师 · 武 学 印 证 ！',
      introTip: '神山老人虚拟幻影！看清蓄力红圈用 Q 破招、以精准闪避破局，最后用 R 必杀印证！'
    },
    // ---- 血脉试炼 · 四副铠甲的暗紫幻影镜像（数值完全沿用黑暗炎龙基准，差异只来自招式机制）----
    trial_fengying: {
      id: 'trial_fengying',
      name: '风鹰幻影',
      subtitle: '风鹰铠甲 · 暗紫幻影镜像',
      hpMult: 0.88,
      speed: 3.15,
      height: 2.72,
      shadow: 0.92,
      radius: 1.05,
      glowColor: '#a855f7',
      banner: '风 鹰 幻 影 · 镜 像 降 临 ！',
      introTip: '幻影三连弩封走位、瞬移侧斩贴脸——用闪避穿过箭雨，金光折返踢用 Q 破招打断！'
    },
    trial_heixi: {
      id: 'trial_heixi',
      name: '黑犀幻影',
      subtitle: '黑犀铠甲 · 暗紫幻影镜像',
      hpMult: 0.88,
      speed: 3.15,
      height: 2.72,
      shadow: 0.92,
      radius: 1.05,
      glowColor: '#a855f7',
      banner: '黑 犀 幻 影 · 镜 像 降 临 ！',
      introTip: '横扫千军贴身、立盾反震水环逼退——金光狂瀑顶冲锋用 Q 破招打断，半血后远离中央水龙卷！'
    },
    trial_dihu: {
      id: 'trial_dihu',
      name: '地虎幻影',
      subtitle: '地虎铠甲 · 暗紫幻影镜像',
      hpMult: 0.88,
      speed: 3.15,
      height: 2.72,
      shadow: 0.92,
      radius: 1.05,
      glowColor: '#a855f7',
      banner: '地 虎 幻 影 · 镜 像 降 临 ！',
      introTip: '裂地双爪留下延迟地裂、腾空虎跃砸你落点——金光裂地掌岩刺用 Q 破招打断，别在裂谷里站桩！'
    },
    trial_xueao: {
      id: 'trial_xueao',
      name: '雪獒幻影',
      subtitle: '雪獒铠甲 · 暗紫幻影镜像',
      hpMult: 0.88,
      speed: 3.15,
      height: 2.72,
      shadow: 0.92,
      radius: 1.05,
      glowColor: '#a855f7',
      banner: '雪 獒 幻 影 · 镜 像 降 临 ！',
      introTip: '锁链飞斧命中会把你拽向 Boss、落雷追脚——金光震雷拳用 Q 破招打断，半血后全场天雷按序落下！'
    }
  };

  // 血脉试炼 1v1 镜像考核的 Boss 映射：火血脉开局已觉醒不会触发试炼，炎龙沿用黑暗炎龙；其余四系各对应自己的幻影
  const TRIAL_BOSS_BY_ELEMENT = {
    fire: 'dark_yanlong',
    wood: 'trial_fengying',
    water: 'trial_heixi',
    earth: 'trial_dihu',
    metal: 'trial_xueao'
  };

  function getTrialBossKind(elementId) {
    return TRIAL_BOSS_BY_ELEMENT[elementId] || 'dark_yanlong';
  }

  const BOSS_RUSH_ORDER = ['dark_yanlong', 'jiewang', 'boss'];

  const DIFFICULTIES = [
    {
      id: 'standard',
      name: '普通',
      tag: '标准实战',
      desc: '异能兽血量扎实、攻击有威胁，需善用走位、Q 破招与技能冷却节奏。首领 16000 血。',
      enemyHpMult: 1.15,
      enemyDmgMult: 1.30,
      enemySpeedMult: 1.12,
      hordeMult: 1.18,
      bossHp: 16000,
      bossStagger: 120,
      bonusStones: 0,
      rangerSpreadFromStart: false
    },
    {
      id: 'hard',
      name: '困难',
      tag: '高伤 · +1石',
      desc: '敌方伤害 1.75×、血量 1.60×，精英与远程齐射压迫极强。首领 23000 血，通关 +1 魔灵石。',
      enemyHpMult: 1.60,
      enemyDmgMult: 1.75,
      enemySpeedMult: 1.22,
      hordeMult: 1.38,
      bossHp: 23000,
      bossStagger: 145,
      bonusStones: 1,
      rangerSpreadFromStart: true
    },
    {
      id: 'nightmare',
      name: '噩梦',
      tag: '极限 · +2石',
      desc: '敌方伤害 2.35×、血量 2.10×，稍有失误即破防。首领 31000 血，通关 +2 魔灵石。',
      enemyHpMult: 2.10,
      enemyDmgMult: 2.35,
      enemySpeedMult: 1.32,
      hordeMult: 1.56,
      bossHp: 31000,
      bossStagger: 175,
      bonusStones: 2,
      rangerSpreadFromStart: true
    }
  ];

  // ---- 神山练武场 · 三境考核 ----
  const TRIAL_TIERS = [
    {
      tier: 1,
      name: '第一境 · 身法',
      tag: '入门考核',
      firstStones: 3,
      repeatStones: 1,
      enemyScale: 0.95,
      unlockNote: '首通解锁二阶武学',
      desc: '练习闪避时机与破招节奏，约 65 秒完成。'
    },
    {
      tier: 2,
      name: '第二境 · 破招',
      tag: '进阶考核',
      firstStones: 4,
      repeatStones: 2,
      enemyScale: 1.35,
      unlockNote: '首通解锁三阶武学',
      desc: '重甲异能兽与远程围攻，考验 Q 破招打断与走位。'
    },
    {
      tier: 3,
      name: '第三境 · 宗师',
      tag: '巅峰考核',
      firstStones: 5,
      repeatStones: 2,
      enemyScale: 1.72,
      unlockNote: '首通解锁五铠宗师技',
      desc: '与神山老人正面切磋，检验综合实战能力。'
    }
  ];

  // ---- 神山武学（三脉 + 五铠宗师技）----
  const SKILL_BRANCHES = [
    { id: 'zen',     name: '身法', color: '#45c8ff', subtitle: '移速 · 禅定印' },
    { id: 'qiankun', name: '兵器', color: '#ff8a38', subtitle: '攻击 · 范围' },
    { id: 'taiji',   name: '护甲', color: '#ffe066', subtitle: '血量 · 破招' }
  ];

  const SKILL_TREE = [
    // Branch 1: 身法 (zen)
    {
      id: 'zen_t1', branch: 'zen', tier: 1, icon: '步', name: '轻身步',
      maxLevel: 3, cost: 1, requires: null, reqTrialTier: 0,
      desc: lv => `移速 +${(lv + 1) * 7}%、闪避冷却 -${(lv + 1) * 10}%（当前 +${lv * 7}%）。`
    },
    {
      id: 'zen_t2', branch: 'zen', tier: 2, icon: '禅', name: '禅定印',
      maxLevel: 1, cost: 2, requires: 'zen_t1', reqTrialTier: 1,
      desc: () => '完美闪避触发 1.8 秒「禅定印」局部定身。'
    },
    {
      id: 'zen_t3', branch: 'zen', tier: 3, icon: '瞬', name: '刹那破绽',
      maxLevel: 1, cost: 2, requires: 'zen_t2', reqTrialTier: 2,
      desc: () => '禅定印期间攻击必暴击（1.75×），完美闪避额外 +12% 必杀能量。'
    },

    // Branch 2: 兵器 (qiankun)
    {
      id: 'qk_t1', branch: 'qiankun', tier: 1, icon: '锋', name: '铸刃',
      maxLevel: 3, cost: 1, requires: null, reqTrialTier: 0,
      desc: lv => `全伤害 +${(lv + 1) * 10}%、攻击范围 +${(lv + 1) * 6}%（当前 +${lv * 10}%）。`
    },
    {
      id: 'qk_t2', branch: 'qiankun', tier: 2, icon: '核', name: '初聚光能',
      maxLevel: 1, cost: 2, requires: 'qk_t1', reqTrialTier: 1,
      desc: () => '开局自带 1 颗升级晶能，落地立刻三选一。'
    },
    {
      id: 'qk_t3', branch: 'qiankun', tier: 3, icon: '鸣', name: '兵器精通',
      maxLevel: 1, cost: 2, requires: 'qk_t2', reqTrialTier: 2,
      desc: () => '双元素共鸣伤害 +40%，必杀充能效率 +18%。'
    },

    // Branch 3: 护甲 (taiji)
    {
      id: 'tj_t1', branch: 'taiji', tier: 1, icon: '铠', name: '强甲',
      maxLevel: 3, cost: 1, requires: null, reqTrialTier: 0,
      desc: lv => `最大血量 +${(lv + 1) * 20}、拾取范围 +${((lv + 1) * 1.4).toFixed(1)}m（当前 +${lv * 20}）。`
    },
    {
      id: 'tj_t2', branch: 'taiji', tier: 2, icon: '破', name: '破招回能',
      maxLevel: 1, cost: 2, requires: 'tj_t1', reqTrialTier: 1,
      desc: () => 'Q 破招打断红圈蓄力时，回血 20 点并 +22% 必杀能量。'
    },
    {
      id: 'tj_t3', branch: 'taiji', tier: 3, icon: '阳', name: '聚阳',
      maxLevel: 1, cost: 2, requires: 'tj_t2', reqTrialTier: 2,
      desc: () => '太阳强化触发门槛由 70% 降至 55%，必杀封印精英回满太阳值。'
    },

    // Tier 4: 五铠宗师技
    {
      id: 'gm_yanlong', branch: 'master', tier: 4, heroOnly: 'yanlong', icon: '炎', name: '炎龙·烈焰不熄',
      maxLevel: 1, cost: 3, requires: null, reqTrialTier: 3,
      desc: () => '炎龙专属：太阳强化时必杀充能 +30%，封魔斩灼烧范围 +25%。'
    },
    {
      id: 'gm_fengying', branch: 'master', tier: 4, heroOnly: 'fengying', icon: '鹰', name: '风鹰·疾风双闪',
      maxLevel: 1, cost: 3, requires: null, reqTrialTier: 3,
      desc: () => '风鹰专属：Space 瞬移拥有 2 层充能，每次瞬移附带穿风刃。'
    },
    {
      id: 'gm_heixi', branch: 'master', tier: 4, heroOnly: 'heixi', icon: '犀', name: '黑犀·水甲反震',
      maxLevel: 1, cost: 3, requires: null, reqTrialTier: 3,
      desc: () => '黑犀专属：水甲盾反震范围 +45%，防反瞬间清弹幕并回血 18 点。'
    },
    {
      id: 'gm_dihu', branch: 'master', tier: 4, heroOnly: 'dihu', icon: '虎', name: '地虎·裂地连震',
      maxLevel: 1, cost: 3, requires: null, reqTrialTier: 3,
      desc: () => '地虎专属：虎跃落地自动震出破甲岩环，拉拢并重创周围异能兽。'
    },
    {
      id: 'gm_xueao', branch: 'master', tier: 4, heroOnly: 'xueao', icon: '獒', name: '雪獒·惊雷重击',
      maxLevel: 1, cost: 3, requires: null, reqTrialTier: 3,
      desc: () => '雪獒专属：常驻暴击率 +20%，暴击必落连锁金雷。'
    }
  ];

  const BESTIARY = [
    { id: 'swarm',        spriteKey: 'swarm',        name: '细菌异能兽',   tier: '蜂群兽',   desc: '成群涌出的影界细菌蜂群，血薄速快，一发范围技可瞬间割草连杀。' },
    { id: 'grunt',        spriteKey: 'grunt',        name: '鳄鱼兽',       tier: '异能兽',   desc: '第一部经典异能兽，棕褐格纹鳄甲、黑白肋骨项圈与上翘鼻角，擅长利爪扑咬。' },
    { id: 'splitter',     spriteKey: 'splitter',     name: '恶参兽',       tier: '分裂兽',   desc: '第一部首位登场的海参异能兽，深蓝躯干配雪白胸腹肌与黑点三角耳鳍，死后分裂出 2 只小体。' },
    { id: 'ranger',       spriteKey: 'ranger',       name: '魔蛛兽',       tier: '远程兽',   desc: '亮橙黑甲配六条蓝紫锋利蜘蛛长足与双金钩镰，擅长预判散射暗影毒球封锁走位。' },
    { id: 'shielder',     spriteKey: 'shielder',     name: '岩石兽',       tier: '重盾兽',   desc: '手持高亮岩盾吸收 50% 伤害，击碎护盾或 Q 破招后方可重创。' },
    { id: 'brute',        spriteKey: 'brute',        name: '魔牛兽',       tier: '重甲兽',   desc: '弯角重甲巨力怪，蓄力重锤砸地（可用 Q 破招打断）。' },
    { id: 'elite_grunt',  spriteKey: 'grunt',        name: '精英鳄鱼兽王', tier: '魔灵石',   desc: '降临战场的强化鳄鱼兽，压至虚弱后须用 Q/R 必杀封印入库魔灵石并直充晶能。' },
    { id: 'elite_brute',  spriteKey: 'brute',        name: '精英魔牛兽王', tier: '魔灵石',   desc: '狂暴魔牛兽王，压至虚弱后须用 Q/R 必杀封印，拖延过久会挣扎回血！' },
    { id: 'dark_yanlong', spriteKey: 'dark_yanlong', name: '黑暗炎龙',     tier: '宿敌 Boss', desc: '第 44 集张健黑化炎龙：外观与炎龙铠甲完全一致，唯复眼化为漆黑，擅长三连刀波与暗影火焰拳。' },
    { id: 'jiewang',      spriteKey: 'jiewang',      name: '界王兽',       tier: '章节 Boss', desc: '第 34 集界王终极合体眼镜蛇异能兽：金骨蛇兜帽与红白格甲，擅长贯穿光炮与悬浮炮台阵。' },
    { id: 'boss',         spriteKey: 'boss',         name: '黑魔兽',       tier: '终极 Boss', desc: '第一部终极融合暗影大 Boss，半血狂暴，满足条件可召唤帝皇侠以五行必杀封印。' }
  ];

  // ---- 五行血脉 + 光影石收集 + 帝皇终极试炼（局外长线解锁体系）----
  const BLOODLINE_MILESTONES = [6, 14, 24, 36];

  const BLOODLINES = [
    {
      id: 'fire',
      heroId: 'yanlong',
      name: '火之血脉',
      stoneName: '火影石',
      armorName: '炎龙侠',
      elementLabel: '火',
      color: '#ff5232',
      arenaId: 'plaza',
      arenaName: '幸福市广场',
      trialBossName: '炎龙幻影',
      guardianName: '火影石守护兽'
    },
    {
      id: 'wood',
      heroId: 'fengying',
      name: '木之血脉',
      stoneName: '木影石',
      armorName: '风鹰侠',
      elementLabel: '木',
      color: '#22c55e',
      arenaId: 'plaza',
      arenaName: '幸福市广场',
      trialBossName: '风鹰幻影',
      guardianName: '木影石守护兽'
    },
    {
      id: 'water',
      heroId: 'heixi',
      name: '水之血脉',
      stoneName: '水影石',
      armorName: '黑犀侠',
      elementLabel: '水',
      color: '#38bdf8',
      arenaId: 'harbor',
      arenaName: '北郊码头',
      trialBossName: '黑犀幻影',
      guardianName: '水影石守护兽'
    },
    {
      id: 'earth',
      heroId: 'dihu',
      name: '土之血脉',
      stoneName: '土影石',
      armorName: '地虎侠',
      elementLabel: '土',
      color: '#f59e0b',
      arenaId: 'plaza',
      arenaName: '幸福市广场',
      trialBossName: '地虎幻影',
      guardianName: '土影石守护兽'
    },
    {
      id: 'metal',
      heroId: 'xueao',
      name: '金之血脉',
      stoneName: '金影石',
      armorName: '雪獒侠',
      elementLabel: '金',
      color: '#e2e8f0',
      arenaId: 'shadow_realm',
      arenaName: '暗影黑域',
      trialBossName: '雪獒幻影',
      guardianName: '金影石守护兽'
    }
  ];

  const VALID_BLOODLINE_IDS = BLOODLINES.map(b => b.id);

  // Keep legacy TALENTS array empty/optional for backwards compat while keeping old saves working
  const TALENTS = [];

  function createDefaultSave() {
    return {
      saveVersion: 3,
      stones: 3,
      skillTreeSpent: 0,
      bloodlineInvestedPeak: 0,
      bloodlines: ['fire'],
      lightStones: ['fire'],
      emperorUnlocked: false,
      devUnlockAll: false,
      trialClearedTier: 0,
      selectedTrialTier: 1,
      bestTrialSec: 0,
      totalSealed: 0,
      runsPlayed: 0,
      runsWon: 0,
      bestEndlessSec: 0,
      bestBossRushSec: 0,
      bestCombo: 0,
      bestKills: 0,
      selectedDifficulty: 'standard',
      unlockedArenas: ['plaza', 'virtual_room'],
      clearedArenas: [],
      selectedArena: 'plaza',
      talents: { vitality: 0, charge: 0, power: 0, magnet: 0 },
      skillTree: {},
      bestiary: {}
    };
  }

  let memoryFallback = createDefaultSave();

  function loadSave() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return memoryFallback;
      const parsed = JSON.parse(raw);
      const def = createDefaultSave();
      memoryFallback = {
        ...def,
        ...parsed,
        talents: { ...def.talents, ...(parsed.talents || {}) },
        skillTree: { ...(parsed.skillTree || {}) },
        bestiary: { ...(parsed.bestiary || {}) },
        unlockedArenas: Array.isArray(parsed.unlockedArenas) ? [...parsed.unlockedArenas] : ['plaza', 'virtual_room'],
        clearedArenas: Array.isArray(parsed.clearedArenas) ? [...parsed.clearedArenas] : []
      };
      if (!memoryFallback.unlockedArenas.includes('virtual_room')) memoryFallback.unlockedArenas.push('virtual_room');
      // Seamless migration from old dual-currency saves: merge any leftover insightPoints into stones!
      if (typeof parsed.insightPoints === 'number' && parsed.insightPoints > 0 && parsed.skillTreeSpent === undefined) {
        memoryFallback.stones = (memoryFallback.stones || 0) + parsed.insightPoints;
      }
      if (typeof memoryFallback.skillTreeSpent !== 'number' || Number.isNaN(memoryFallback.skillTreeSpent)) {
        memoryFallback.skillTreeSpent = parsed.insightSpent || 0;
      }
      // Smooth migration for legacy saves lacking bloodlines / lightStones / emperorUnlocked
      const sanitizeElemList = (list) => {
        const set = new Set(['fire']);
        if (Array.isArray(list)) {
          for (const id of list) {
            if (VALID_BLOODLINE_IDS.includes(id)) set.add(id);
          }
        }
        return Array.from(set);
      };
      memoryFallback.bloodlines = sanitizeElemList(parsed.bloodlines);
      memoryFallback.lightStones = sanitizeElemList(parsed.lightStones);
      memoryFallback.emperorUnlocked = !!parsed.emperorUnlocked;
      memoryFallback.devUnlockAll = !!parsed.devUnlockAll;
      const peak = typeof parsed.bloodlineInvestedPeak === 'number' && !Number.isNaN(parsed.bloodlineInvestedPeak)
        ? parsed.bloodlineInvestedPeak
        : 0;
      memoryFallback.bloodlineInvestedPeak = Math.max(peak, memoryFallback.skillTreeSpent || 0);
      memoryFallback.saveVersion = 3;
      if (typeof memoryFallback.trialClearedTier !== 'number') memoryFallback.trialClearedTier = 0;
      if (!ARENAS.some(a => a.id === memoryFallback.selectedArena) || !isArenaUnlocked(memoryFallback, memoryFallback.selectedArena)) {
        memoryFallback.selectedArena = 'plaza';
      }
      if (!DIFFICULTIES.some(d => d.id === memoryFallback.selectedDifficulty)) memoryFallback.selectedDifficulty = 'standard';
      return memoryFallback;
    } catch {
      return memoryFallback;
    }
  }

  function writeSave(data) {
    memoryFallback = data;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
  }

  function recordKill(save, bestiaryId, isSealed = false) {
    if (!save.bestiary[bestiaryId]) save.bestiary[bestiaryId] = { seen: 0, sealed: 0 };
    save.bestiary[bestiaryId].seen++;
    if (isSealed) {
      save.bestiary[bestiaryId].sealed++;
      save.totalSealed++;
    }
    writeSave(save);
  }

  function canUnlockSkillNode(save, nodeId) {
    const node = SKILL_TREE.find(n => n.id === nodeId);
    if (!node) return { ok: false, reason: '未知节点' };
    const lv = (save.skillTree && save.skillTree[nodeId]) || 0;
    if (lv >= node.maxLevel) return { ok: false, reason: '已满级' };
    if ((save.trialClearedTier || 0) < (node.reqTrialTier || 0)) {
      const tr = TRIAL_TIERS.find(t => t.tier === node.reqTrialTier);
      return { ok: false, reason: `需先通过神山【${tr ? tr.name : `第${node.reqTrialTier}境`}】` };
    }
    if (node.requires) {
      const parentLv = (save.skillTree && save.skillTree[node.requires]) || 0;
      if (parentLv <= 0) {
        const pNode = SKILL_TREE.find(n => n.id === node.requires);
        return { ok: false, reason: `需先点亮前置【${pNode ? pNode.name : node.requires}】` };
      }
    }
    if ((save.stones || 0) < node.cost) {
      return { ok: false, reason: `魔灵石不足（需 ${node.cost} 颗）` };
    }
    return { ok: true, reason: '' };
  }

  function upgradeSkillNode(save, nodeId) {
    const check = canUnlockSkillNode(save, nodeId);
    if (!check.ok) return check;
    const node = SKILL_TREE.find(n => n.id === nodeId);
    save.stones -= node.cost;
    save.skillTreeSpent = (save.skillTreeSpent || 0) + node.cost;
    save.bloodlineInvestedPeak = Math.max(save.bloodlineInvestedPeak || 0, save.skillTreeSpent);
    if (!save.skillTree) save.skillTree = {};
    save.skillTree[nodeId] = (save.skillTree[nodeId] || 0) + 1;
    writeSave(save);
    return { ok: true, node, newLevel: save.skillTree[nodeId] };
  }

  function getBloodlineByHero(heroId) {
    return BLOODLINES.find(b => b.heroId === heroId) || null;
  }

  function getBloodlineById(elementId) {
    return BLOODLINES.find(b => b.id === elementId) || null;
  }

  function getBloodlineMilestoneState(save) {
    const invested = Math.max(save.bloodlineInvestedPeak || 0, save.skillTreeSpent || 0);
    const unlockedSlots = BLOODLINE_MILESTONES.filter(m => invested >= m).length;
    const bloodlines = Array.isArray(save.bloodlines) ? save.bloodlines : ['fire'];
    const lightStones = Array.isArray(save.lightStones) ? save.lightStones : ['fire'];
    const usedSlots = Math.max(0, bloodlines.filter(id => id !== 'fire').length);
    const lockedBloodlines = BLOODLINES.filter(b => !bloodlines.includes(b.id));
    const availableChoices = Math.max(0, Math.min(lockedBloodlines.length, unlockedSlots - usedSlots));
    const nextMilestone = BLOODLINE_MILESTONES.find(m => invested < m) || null;
    const allBloodlinesUnlocked = BLOODLINES.every(b => bloodlines.includes(b.id));
    const allLightStonesUnlocked = BLOODLINES.every(b => lightStones.includes(b.id));
    const canEmperorTrial = allBloodlinesUnlocked && allLightStonesUnlocked;
    return {
      invested,
      milestones: BLOODLINE_MILESTONES.slice(),
      unlockedSlots,
      usedSlots,
      availableChoices,
      nextMilestone,
      allBloodlinesUnlocked,
      allLightStonesUnlocked,
      canEmperorTrial,
      emperorUnlocked: !!(save.emperorUnlocked || save.devUnlockAll)
    };
  }

  function getHeroUnlockState(save, heroId) {
    if (heroId === 'emperor') {
      const ms = getBloodlineMilestoneState(save);
      const unlocked = !!(save.devUnlockAll || save.emperorUnlocked);
      const reason = unlocked
        ? ''
        : ms.canEmperorTrial
          ? '已集齐五血脉与五光影石，请前往神山血脉树开启【帝皇侠终极试炼】'
          : '需集齐五行血脉 + 五颗光影石，并通关【帝皇侠终极试炼】';
      return {
        heroId,
        isEmperor: true,
        unlocked,
        hasBloodline: ms.allBloodlinesUnlocked || !!save.devUnlockAll,
        hasLightStone: ms.allLightStonesUnlocked || !!save.devUnlockAll,
        canEmperorTrial: ms.canEmperorTrial,
        bloodline: null,
        reason
      };
    }
    const bl = getBloodlineByHero(heroId);
    if (!bl) {
      return { heroId, isEmperor: false, unlocked: true, hasBloodline: true, hasLightStone: true, bloodline: null, reason: '' };
    }
    const hasBloodline = !!(save.devUnlockAll || (Array.isArray(save.bloodlines) && save.bloodlines.includes(bl.id)));
    const hasLightStone = !!(save.devUnlockAll || (Array.isArray(save.lightStones) && save.lightStones.includes(bl.id)));
    const unlocked = hasBloodline && hasLightStone;
    let reason = '';
    if (!hasBloodline) {
      reason = `未解锁①【${bl.name}】（神山血脉树达里程碑后开启血脉试炼）`;
    } else if (!hasLightStone) {
      reason = `未获得②【${bl.stoneName}】（前往【${bl.arenaName}】实战争夺光影石）`;
    }
    return {
      heroId,
      isEmperor: false,
      unlocked,
      hasBloodline,
      hasLightStone,
      bloodline: bl,
      reason
    };
  }

  function canStartBloodlineTrial(save, elementId) {
    const bl = getBloodlineById(elementId);
    if (!bl) return { ok: false, reason: '未知血脉' };
    if (Array.isArray(save.bloodlines) && save.bloodlines.includes(elementId)) {
      return { ok: false, reason: `已拥有【${bl.name}】资格` };
    }
    const ms = getBloodlineMilestoneState(save);
    if (ms.availableChoices <= 0) {
      const target = ms.nextMilestone || BLOODLINE_MILESTONES[BLOODLINE_MILESTONES.length - 1];
      return { ok: false, reason: `神山血脉树累计投入达 ${target} 魔灵石后可开启（当前 ${ms.invested}/${target}）` };
    }
    return { ok: true, reason: '', bloodline: bl };
  }

  function grantBloodline(save, elementId) {
    const bl = getBloodlineById(elementId);
    if (!bl) return { ok: false, newlyGranted: false };
    if (!Array.isArray(save.bloodlines)) save.bloodlines = ['fire'];
    const newlyGranted = !save.bloodlines.includes(elementId);
    if (newlyGranted) save.bloodlines.push(elementId);
    writeSave(save);
    return { ok: true, newlyGranted, bloodline: bl };
  }

  function grantLightStone(save, elementId) {
    const bl = getBloodlineById(elementId);
    if (!bl) return { ok: false, newlyGranted: false };
    if (!Array.isArray(save.lightStones)) save.lightStones = ['fire'];
    const newlyGranted = !save.lightStones.includes(elementId);
    if (newlyGranted) save.lightStones.push(elementId);
    writeSave(save);
    return { ok: true, newlyGranted, bloodline: bl };
  }

  function canStartEmperorTrial(save) {
    const ms = getBloodlineMilestoneState(save);
    if (!ms.canEmperorTrial) {
      return { ok: false, reason: '需先集齐五条五行血脉与五颗光影石' };
    }
    return { ok: true, reason: '' };
  }

  function grantEmperorUnlock(save) {
    const newlyGranted = !save.emperorUnlocked;
    save.emperorUnlocked = true;
    writeSave(save);
    return { ok: true, newlyGranted };
  }

  function getPendingLightStoneForArena(save, arenaId) {
    if (!save || save.devUnlockAll) return null;
    const bloodlines = Array.isArray(save.bloodlines) ? save.bloodlines : ['fire'];
    const lightStones = Array.isArray(save.lightStones) ? save.lightStones : ['fire'];
    return BLOODLINES.find(b => b.arenaId === arenaId && bloodlines.includes(b.id) && !lightStones.includes(b.id)) || null;
  }

  function isArenaUnlocked(save, arenaId) {
    const ar = ARENAS.find(a => a.id === arenaId);
    if (!ar) return false;
    if (!ar.unlockAfter) return true;
    if (save && save.devUnlockAll) return true;
    const cleared = (save && Array.isArray(save.clearedArenas)) ? save.clearedArenas : [];
    return cleared.includes(ar.unlockAfter);
  }

  function isArenaCleared(save, arenaId) {
    if (!save || !Array.isArray(save.clearedArenas)) return false;
    return save.clearedArenas.includes(arenaId);
  }

  function recordArenaClear(save, arenaId) {
    if (!save) return { newlyCleared: false, newlyUnlockedArenas: [] };
    if (!Array.isArray(save.clearedArenas)) save.clearedArenas = [];
    if (!Array.isArray(save.unlockedArenas)) save.unlockedArenas = ['plaza', 'virtual_room'];
    const newlyCleared = !save.clearedArenas.includes(arenaId);
    if (newlyCleared) save.clearedArenas.push(arenaId);
    const newlyUnlockedArenas = [];
    for (const ar of ARENAS) {
      if (ar.unlockAfter === arenaId) {
        if (!save.unlockedArenas.includes(ar.id)) {
          save.unlockedArenas.push(ar.id);
          newlyUnlockedArenas.push(ar);
        } else if (newlyCleared) {
          newlyUnlockedArenas.push(ar);
        }
      }
    }
    writeSave(save);
    return { newlyCleared, newlyUnlockedArenas };
  }

  function getStoryArenaProgress(save) {
    const storyArenas = ARENAS.filter(a => !a.isTrialMap);
    const clearedCount = storyArenas.filter(a => isArenaCleared(save, a.id)).length;
    const unlockedCount = storyArenas.filter(a => isArenaUnlocked(save, a.id)).length;
    return { total: storyArenas.length, clearedCount, unlockedCount };
  }

  function toggleDevUnlockAll(save, forceVal) {
    const next = typeof forceVal === 'boolean' ? forceVal : !save.devUnlockAll;
    save.devUnlockAll = next;
    writeSave(save);
    return next;
  }

  function respecSkillTree(save) {
    const spent = save.skillTreeSpent || 0;
    if (spent <= 0) return 0;
    save.stones = (save.stones || 0) + spent;
    save.skillTreeSpent = 0;
    save.skillTree = {};
    writeSave(save);
    return spent;
  }

  function getTalentBonuses(save, heroId = 'yanlong') {
    const t = (save && save.talents) || {};
    const st = (save && save.skillTree) || {};
    const zen1 = st.zen_t1 || 0;
    const qk1 = st.qk_t1 || 0;
    const tj1 = st.tj_t1 || 0;

    return {
      // Legacy + New Skill Tree combined smoothly
      bonusHp: (t.vitality || 0) * 15 + tj1 * 20,
      bonusStartEnergy: (t.charge || 0) * 15,
      energyMult: 1 + (t.charge || 0) * 0.1,
      damageMult: (1 + (t.power || 0) * 0.1) * (1 + qk1 * 0.1),
      areaMult: 1 + qk1 * 0.06,
      moveMult: 1 + zen1 * 0.07,
      dashCdMult: Math.max(0.68, 1 - zen1 * 0.1),
      bonusMagnet: (t.magnet || 0) * 1.2 + tj1 * 1.4,
      xpMult: 1 + (t.magnet || 0) * 0.12 + (st.qk_t3 ? 0.2 : 0),

      // Shenshan Martial Skill Tree Mechanics!
      zenSlowMo: !!(st.zen_t2),
      zenCritBurst: !!(st.zen_t3),
      startCharges: st.qk_t2 ? 1 : 0,
      fusionMult: st.qk_t3 ? 1.4 : 1.0,
      qBreakHeal: st.tj_t2 ? 20 : 0,
      qBreakEnergy: st.tj_t2 ? 28 : 0,
      overclockThreshold: st.tj_t3 ? 55 : 70,
      sealFullSolar: !!(st.tj_t3),

      // 5-Armor Grandmaster Capstone Flags
      gmYanlong: heroId === 'yanlong' && !!(st.gm_yanlong),
      gmFengying: heroId === 'fengying' && !!(st.gm_fengying),
      gmHeixi: heroId === 'heixi' && !!(st.gm_heixi),
      gmDihu: heroId === 'dihu' && !!(st.gm_dihu),
      gmXueao: heroId === 'xueao' && !!(st.gm_xueao)
    };
  }

  window.LightShadowBase = {
    ARENAS,
    BOSS_CATALOG,
    BOSS_RUSH_ORDER,
    TRIAL_BOSS_BY_ELEMENT,
    getTrialBossKind,
    DIFFICULTIES,
    TRIAL_TIERS,
    SKILL_BRANCHES,
    SKILL_TREE,
    BLOODLINES,
    BLOODLINE_MILESTONES,
    BESTIARY,
    TALENTS,
    createDefaultSave,
    loadSave,
    writeSave,
    recordKill,
    canUnlockSkillNode,
    upgradeSkillNode,
    respecSkillTree,
    getBloodlineByHero,
    getBloodlineById,
    getBloodlineMilestoneState,
    getHeroUnlockState,
    canStartBloodlineTrial,
    grantBloodline,
    grantLightStone,
    canStartEmperorTrial,
    grantEmperorUnlock,
    getPendingLightStoneForArena,
    isArenaUnlocked,
    isArenaCleared,
    recordArenaClear,
    getStoryArenaProgress,
    toggleDevUnlockAll,
    getTalentBonuses
  };
})();
