(() => {
  'use strict';

  const STORAGE_KEY = 'armor_hero_lightshadow_base_v2';

  const ARENAS = [
    {
      id: 'plaza',
      name: '晴空都市广场',
      tag: '第1章 · 黑暗炎龙',
      desc: '阳光都市广场（第 1 章）：迎战黑化镜像宿敌「黑暗炎龙」，高速三连刀波与暗影火焰拳对决。',
      unlockCost: 0,
      chapterName: '第1章 · 宿敌镜像',
      midEventKind: 'rift_surge',
      finalBossKind: 'dark_yanlong',
      finalBossName: '黑暗炎龙'
    },
    {
      id: 'harbor',
      name: '黄昏集装箱码头',
      tag: '第2章 · 界王兽',
      desc: '夕阳海岸码头（第 2 章）：75 秒触发「ERP 卫星干扰」雷达失灵，关底迎战激光炮台 Boss「界王兽」。',
      unlockCost: 0,
      chapterName: '第2章 · 界王老巢',
      midEventKind: 'erp_jam',
      finalBossKind: 'jiewang',
      finalBossName: '界王兽'
    },
    {
      id: 'shadow_realm',
      name: '暗红影界结界',
      tag: '第3章 · 黑魔兽',
      desc: '暗红影界结界（第 3 章）：75 秒界王兽先锋突袭，150 秒终极 Boss「黑魔兽」降临决战。',
      unlockCost: 2,
      chapterName: '第3章 · 终极决战',
      midEventKind: 'mid_boss_jiewang',
      finalBossKind: 'boss',
      finalBossName: '黑魔兽'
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
      introTip: '终极异能兽降临 · 留意扇形重劈、直线冲锋与暗影弹幕！'
    }
  };

  const BOSS_RUSH_ORDER = ['dark_yanlong', 'jiewang', 'boss'];

  const DIFFICULTIES = [
    {
      id: 'standard',
      name: '标准突围',
      tag: '推荐 · 紧张割草',
      desc: '固定 Boss 11500 血，怪潮贴脸有真实压迫，合理构筑与闪避即可畅快突围。',
      enemyHpMult: 1.0,
      enemyDmgMult: 1.15,
      enemySpeedMult: 1.04,
      hordeMult: 1.0,
      bossHp: 11500,
      bonusStones: 0,
      rangerSpreadFromStart: false
    },
    {
      id: 'hard',
      name: '困难影潮',
      tag: '高压 · +1魔灵石',
      desc: '敌方伤害 1.55×、血量 1.45×、魔蛛兽开局三连散射，Boss 17500 血，通关额外 +1 魔灵石。',
      enemyHpMult: 1.45,
      enemyDmgMult: 1.55,
      enemySpeedMult: 1.14,
      hordeMult: 1.25,
      bossHp: 17500,
      bonusStones: 1,
      rangerSpreadFromStart: true
    },
    {
      id: 'nightmare',
      name: '噩梦影界',
      tag: '极限 · +2魔灵石',
      desc: '敌方伤害 2.15×、血量 1.85×、全员高速围杀，Boss 25000 血，通关额外 +2 魔灵石。',
      enemyHpMult: 1.85,
      enemyDmgMult: 2.15,
      enemySpeedMult: 1.24,
      hordeMult: 1.45,
      bossHp: 25000,
      bonusStones: 2,
      rangerSpreadFromStart: true
    }
  ];

  const BESTIARY = [
    { id: 'swarm',       spriteKey: 'swarm',    name: '细菌异能兽',   tier: '蜂群兽', desc: '成群涌出的影界细菌蜂群，血薄速快，一发范围技可瞬间割草连杀。' },
    { id: 'grunt',        spriteKey: 'grunt',        name: '鳄鱼兽',       tier: '异能兽',   desc: '第一部经典异能兽，棕褐格纹鳄甲、黑白肋骨项圈与上翘鼻角，擅长利爪扑咬。' },
    { id: 'splitter',     spriteKey: 'splitter',     name: '恶参兽',       tier: '分裂兽',   desc: '第一部首位登场的海参异能兽，深蓝躯干配雪白胸腹肌与黑点三角耳鳍，死后分裂出 2 只小体。' },
    { id: 'ranger',       spriteKey: 'ranger',       name: '魔蛛兽',       tier: '远程兽',   desc: '亮橙黑甲配六条蓝紫锋利蜘蛛长足与双金钩镰，擅长预判散射暗影毒球封锁走位。' },
    { id: 'shielder',    spriteKey: 'shielder', name: '岩石兽',       tier: '重盾兽', desc: '手持高亮岩盾吸收 50% 伤害，击碎护盾或 Q 破招后方可重创。' },
    { id: 'brute',       spriteKey: 'brute',    name: '魔牛兽',       tier: '重甲兽', desc: '弯角重甲巨力怪，蓄力重锤砸地（可用 Q 破招打断）。' },
    { id: 'elite_grunt',  spriteKey: 'grunt',        name: '精英鳄鱼兽王', tier: '魔灵石',   desc: '55 秒降临的强化鳄鱼兽，打至虚弱后可触发「封」字光帖封印。' },
    { id: 'elite_brute',  spriteKey: 'brute',        name: '精英魔牛兽王', tier: '魔灵石',   desc: '110 秒降临的狂暴魔牛王，封印后直接奖励五行光影帖与魔灵石。' },
    { id: 'dark_yanlong', spriteKey: 'dark_yanlong', name: '黑暗炎龙',     tier: '宿敌 Boss', desc: '第 44 集张健黑化炎龙：外观与炎龙铠甲完全一致，唯复眼化为漆黑，擅长三连刀波与暗影火焰拳。' },
    { id: 'jiewang',      spriteKey: 'jiewang',      name: '界王兽',       tier: '章节 Boss', desc: '第 34 集界王终极合体眼镜蛇异能兽：金骨蛇兜帽与红白格甲，擅长贯穿光炮与悬浮炮台阵。' },
    { id: 'boss',         spriteKey: 'boss',         name: '黑魔兽',       tier: '终极 Boss', desc: '第一部终极融合暗影大 Boss，半血狂暴，虚弱后以必杀帖终结封印。' }
  ];

  const TALENTS = [
    {
      id: 'vitality',
      icon: '铠',
      name: '光影血脉',
      maxLevel: 3,
      costs: [1, 2, 3],
      desc: lv => `全铠甲初始最大强度 +${(lv + 1) * 15}（当前 +${lv * 15}）。`
    },
    {
      id: 'charge',
      icon: '帖',
      name: '乾坤充能',
      maxLevel: 3,
      costs: [1, 2, 3],
      desc: lv => `开局必杀能量 +${(lv + 1) * 15}%，充能效率 +${(lv + 1) * 10}%。`
    },
    {
      id: 'power',
      icon: '锋',
      name: '五行锋芒',
      maxLevel: 3,
      costs: [1, 2, 3],
      desc: lv => `全铠甲基础攻击伤害 +${(lv + 1) * 10}%（当前 +${lv * 10}%）。`
    },
    {
      id: 'magnet',
      icon: '晶',
      name: '磁核共鸣',
      maxLevel: 3,
      costs: [1, 2, 3],
      desc: lv => `晶石吸附范围 +${((lv + 1) * 1.2).toFixed(1)}m，经验获取 +${(lv + 1) * 12}%。`
    }
  ];

  function createDefaultSave() {
    return {
      stones: 2,
      totalSealed: 0,
      runsPlayed: 0,
      runsWon: 0,
      bestEndlessSec: 0,
      bestBossRushSec: 0,
      bestCombo: 0,
      bestKills: 0,
      selectedDifficulty: 'standard',
      unlockedArenas: ['plaza', 'harbor'],
      selectedArena: 'plaza',
      talents: { vitality: 0, charge: 0, power: 0, magnet: 0 },
      bestiary: {}
    };
  }

  let memoryFallback = createDefaultSave();

  function loadSave() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return memoryFallback;
      const parsed = JSON.parse(raw);
      memoryFallback = {
        ...createDefaultSave(),
        ...parsed,
        talents: { ...createDefaultSave().talents, ...(parsed.talents || {}) },
        bestiary: { ...(parsed.bestiary || {}) },
        unlockedArenas: Array.isArray(parsed.unlockedArenas) ? parsed.unlockedArenas : ['plaza', 'harbor']
      };
      if (!ARENAS.some(a => a.id === memoryFallback.selectedArena)) memoryFallback.selectedArena = 'plaza';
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

  function getTalentBonuses(save) {
    const t = save.talents || {};
    return {
      bonusHp: (t.vitality || 0) * 15,
      bonusStartEnergy: (t.charge || 0) * 15,
      energyMult: 1 + (t.charge || 0) * 0.1,
      damageMult: 1 + (t.power || 0) * 0.1,
      bonusMagnet: (t.magnet || 0) * 1.2,
      xpMult: 1 + (t.magnet || 0) * 0.12
    };
  }

  window.LightShadowBase = { ARENAS, BOSS_CATALOG, BOSS_RUSH_ORDER, DIFFICULTIES, BESTIARY, TALENTS, loadSave, writeSave, recordKill, getTalentBonuses };
})();
