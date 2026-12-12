(() => {
  'use strict';

  const STORAGE_KEY = 'armor_hero_lightshadow_base_v2';

  const ARENAS = [
    {
      id: 'plaza',
      name: '晴空都市广场',
      tag: '明亮日景 · 68m开放图',
      desc: '阳光蓝天与翠绿公园广场，石板开阔、花坛树木可作掩体绕行（致敬第一部经典日景打戏）。',
      unlockCost: 0
    },
    {
      id: 'harbor',
      name: '黄昏集装箱码头',
      tag: '金色夕阳 · 货轮名场面',
      desc: '暖金夕阳海岸码头：错落可绕行的钢铁集装箱区、码头龙门吊与远景巨型货轮。',
      unlockCost: 0
    },
    {
      id: 'shadow_realm',
      name: '暗红影界结界',
      tag: '异空间夜战 · 暗晶柱',
      desc: '紫红异空间结界：发光黑曜石符文大地、可绕行暗晶石柱与炽红裂隙余烬。',
      unlockCost: 2
    }
  ];

  const DIFFICULTIES = [
    {
      id: 'standard',
      name: '标准突围',
      tag: '推荐 · 正常成长',
      desc: '固定 Boss 4800 血，构筑成型可畅快割草，走位失误仍有压力。',
      enemyHpMult: 1.0,
      enemyDmgMult: 1.0,
      enemySpeedMult: 1.0,
      hordeMult: 1.0,
      bossHp: 4800,
      bonusStones: 0,
      rangerSpreadFromStart: false
    },
    {
      id: 'hard',
      name: '困难影潮',
      tag: '怪潮+25% · +1魔灵石',
      desc: '敌方伤害 1.45×、血量 1.35×、魔蛛兽开局三连散射，通关额外 +1 魔灵石。',
      enemyHpMult: 1.35,
      enemyDmgMult: 1.45,
      enemySpeedMult: 1.12,
      hordeMult: 1.25,
      bossHp: 7600,
      bonusStones: 1,
      rangerSpreadFromStart: true
    },
    {
      id: 'nightmare',
      name: '噩梦影界',
      tag: '极限压迫 · +2魔灵石',
      desc: '敌方伤害 2.0×、血量 1.75×、全员高速绕障追击，通关额外 +2 魔灵石。',
      enemyHpMult: 1.75,
      enemyDmgMult: 2.0,
      enemySpeedMult: 1.22,
      hordeMult: 1.5,
      bossHp: 11500,
      bonusStones: 2,
      rangerSpreadFromStart: true
    }
  ];

  const BESTIARY = [
    { id: 'grunt',       spriteKey: 'grunt',  name: '鳄鱼兽',       tier: '异能兽', desc: '第一部首位登场的经典异能兽，青灰鳄甲与利爪突袭。' },
    { id: 'ranger',      spriteKey: 'ranger', name: '魔蛛兽',       tier: '异能兽', desc: '背生四条金属蜘蛛长足，擅长中远距离预判与散射暗影毒球。' },
    { id: 'brute',       spriteKey: 'brute',  name: '魔牛兽',       tier: '重甲兽', desc: '弯角重甲巨力怪，蓄力重锤砸地（可用 Q 破招打断）。' },
    { id: 'elite_grunt', spriteKey: 'grunt',  name: '精英鳄鱼兽王', tier: '魔灵石', desc: '55 秒降临的强化鳄鱼兽，打至虚弱后可触发「封」字光帖封印。' },
    { id: 'elite_brute', spriteKey: 'brute',  name: '精英魔牛兽王', tier: '魔灵石', desc: '110 秒降临的狂暴魔牛王，封印后直接奖励五行光影帖与魔灵石。' },
    { id: 'boss',        spriteKey: 'boss',   name: '黑魔兽',       tier: '终极 Boss', desc: '第一部终极融合暗影大 Boss，150 秒降临，半血狂暴，虚弱后以必杀帖终结封印。' }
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

  window.LightShadowBase = { ARENAS, DIFFICULTIES, BESTIARY, TALENTS, loadSave, writeSave, recordKill, getTalentBonuses };
})();
