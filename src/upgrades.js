(() => {
  'use strict';

  // 分铠甲专属武装池（~65%） + 跨铠甲五行借力与四大相生共鸣池（~35%）
  const ELEMENTS = {
    fire:  { label: '火 · 炎龙', short: '火', color: '#ff5d38' },
    wood:  { label: '木 · 风鹰', short: '木', color: '#3ee09c' },
    water: { label: '水 · 黑犀', short: '水', color: '#45b8ff' },
    earth: { label: '土 · 地虎', short: '土', color: '#e6b85c' },
    metal: { label: '金 · 雪獒', short: '金', color: '#ffe570' }
  };

  const CATALOG = [
    // =========================================================================
    // 1. 炎龙侠专属本命武装帖（heroOnly: 'yanlong'）
    // =========================================================================
    {
      id: 'blade_arc',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙专属 · 烈焰刀',
      icon: '刀',
      name: '月牙剑气帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '月牙斩范围扩大 20%，三段终结斩向前飞出一道穿透月牙剑气。',
        '每次普攻都能斩出穿透月牙剑气，近战伤害提升 20%。',
        '剑气更宽且攻速提升 18%，压制正面整片异能兽。'
      ][rank] || '强化月牙剑气。',
      apply: b => { b.bladeArc++; b.slashDamage *= 1.18; }
    },
    {
      id: 'flame_bow',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙专属 · 烈焰弓',
      icon: '弓',
      name: '烈焰弓帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '解锁烈焰弓：每 2.4 秒炎龙亲自换手拉满红银烈焰弓，齐射 2 支追踪火矢！',
        '烈焰弓升级：齐射 3 支火矢，射速加快且命中附带爆裂火花。',
        '烈焰弓满阶：齐射 4 支可穿透一名敌人的高速烈焰火矢。'
      ][rank] || '强化烈焰弓。',
      apply: b => { b.bowRank++; }
    },
    {
      id: 'boom_twin',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙专属 · 烈焰镖',
      icon: '镖',
      name: '双星烈焰镖帖',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        'E 烈焰回旋镖冷却 -22%，远端悬停锯割加长且伤害提升。',
        '一次投出「双枚左右对称交叉弧线」烈焰回旋镖，来回交错收割全场！',
        '双镖更大，折返命中时引爆范围火花并回复封魔斩能量。'
      ][rank] || '强化双星烈焰镖。',
      apply: b => { b.boomRank++; }
    },
    {
      id: 'punch_quake',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙专属 · 火焰拳',
      icon: '拳',
      name: '爆炎冲拳帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 火焰冲拳冷却 -20%，突进轰拳路径连环引爆 2 道冲天爆炎火柱！',
        '连环引爆 3 道火柱，每次破招打断额外恢复 12 点铠甲强度。',
        '冲拳突进更远、火柱范围扩大，清开整条血路。'
      ][rank] || '强化火焰冲拳。',
      apply: b => { b.punchRank++; }
    },
    {
      id: 'fire_aura',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙专属 · 护体焰',
      icon: '环',
      name: '焚影火环帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '脚底展开旋转焚影火环，持续灼烧靠近的异能兽。',
        '火环半径扩大至 3.6 米，灼烧更痛并减速贴身敌人。'
      ][rank] || '强化焚影火环。',
      apply: b => { b.auraRank++; }
    },
    {
      id: 'evo_blade',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙武装进化',
      icon: '极',
      name: '极光炎龙月牙斩',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.bladeArc >= 2,
      desc: () => '【烈焰刀超进化】每次挥刀释放双层炽金巨幅月牙剑气，三段斩引爆 360° 烈焰震荡环！',
      apply: b => { b.evoBlade = true; b.slashDamage *= 1.3; }
    },
    {
      id: 'evo_ranged',
      heroOnly: 'yanlong',
      element: 'fire',
      branchLabel: '炎龙武装进化',
      icon: '星',
      name: '烈焰龙影镖阵',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.boomRank >= 2 || b.bowRank >= 2,
      desc: () => '【镖弓超进化】双星回旋镖放大 40%，飞行与悬停期间持续向四周喷射追踪烈焰火矢！',
      apply: b => { b.evoRanged = true; }
    },

    // =========================================================================
    // 2. 风鹰侠专属本命武装帖（heroOnly: 'fengying'）
    // =========================================================================
    {
      id: 'fy_sword',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 风鹰剑',
      icon: '剑',
      name: '疾风剑舞帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '风鹰剑攻速 +15%、攻击弧度扩大，三段斩向前斩出一道穿透青蓝风波！',
        '每次挥剑都附带穿透青蓝风波，剑击伤害提升 22%。',
        '攻速再 +16%，高频疾风连斩压制怪群。'
      ][rank] || '强化风鹰剑。',
      apply: b => { b.bladeArc++; b.slashDamage *= 1.2; }
    },
    {
      id: 'fy_ring',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 风鹰环',
      icon: '轮',
      name: '双银风鹰环帖',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        '解锁原作「风鹰环」：每 3.2 秒自动掷出一枚高速锯割折返的银白风鹰飞轮！',
        '升级为「双银风鹰环」，左右交叉弧线飞出切割整片异能兽！',
        '风鹰环冷却大减且切割伤害与体积显著提升。'
      ][rank] || '强化双银风鹰环。',
      apply: b => { b.fyRingRank++; }
    },
    {
      id: 'fy_crossbow',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 风鹰弩',
      icon: '弩',
      name: '风鹰连弩帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'E 风鹰弩齐射冷却 -22%，穿透蓝箭增至 6 支且伤害提高！',
        '齐射增至 8 支穿透穿风箭，覆盖极宽扇形区域。',
        '风鹰弩额外自动附射 2 支高速追踪青蓝鹰矢！'
      ][rank] || '强化风鹰弩。',
      apply: b => { b.boomRank++; }
    },
    {
      id: 'fy_pierce',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 穿风刺',
      icon: '刺',
      name: '穿风龙卷帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 穿风突刺冷却 -22%，突刺路径连环卷起 2 道青蓝风暴龙卷！',
        '卷起 3 道龙卷风柱，每次破招打断恢复 12 点铠甲强度。',
        '穿风突刺距离与风暴范围大幅扩大。'
      ][rank] || '强化穿风突刺。',
      apply: b => { b.punchRank++; }
    },
    {
      id: 'fy_step',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 掠影步',
      icon: '迅',
      name: '极速幻影步帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '移速 +14%，Space 疾风掠影冷却 -20% 且射出 4 道穿风刃！',
        '闪避射出 6 道高伤穿风刃，极致风筝走位。'
      ][rank] || '强化疾风掠影。',
      apply: b => { b.woodWind++; }
    },
    {
      id: 'evo_fy_storm',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰武装进化',
      icon: '岚',
      name: '风暴风鹰裂空刃',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.bladeArc >= 2,
      desc: () => '【风鹰剑超进化】每次挥剑斩出双层巨幅青蓝风波，三段斩引爆 360° 苍穹风暴环！',
      apply: b => { b.evoBlade = true; b.slashDamage *= 1.32; }
    },
    {
      id: 'evo_fy_sky',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰武装进化',
      icon: '苍',
      name: '苍穹双环穿风阵',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.fyRingRank >= 2 || b.boomRank >= 2,
      desc: () => '【风鹰环弩超进化】双银风鹰环放大 40%，飞行期间持续向四周连射追踪穿风鹰矢！',
      apply: b => { b.evoRanged = true; }
    },

    // =========================================================================
    // 3. 黑犀侠专属本命武装帖（heroOnly: 'heixi'）
    // =========================================================================
    {
      id: 'hx_lance',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀专属 · 流星枪',
      icon: '枪',
      name: '流星三叉帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '流星枪攻击距离再 +18%，三段重刺向前刺出一道穿透寒水枪芒！',
        '每次普攻都附带穿透寒水枪芒，枪击伤害提升 22%。',
        '枪芒加宽且攻速提升 16%，长柄控场无解。'
      ][rank] || '强化流星枪。',
      apply: b => { b.bladeArc++; b.slashDamage *= 1.2; }
    },
    {
      id: 'hx_shield',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀专属 · 水甲盾',
      icon: '盾',
      name: '犀首水甲帖',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        'E 水甲盾反震冷却 -22%、冲击波范围扩大，并立刻增加 25 最大强度！',
        '水甲盾自动充能加快，每次反震或破盾恢复 12 点铠甲强度。',
        '破盾瞬间回复 20% 必杀能量，越挨打越快开狂瀑扎！'
      ][rank] || '强化水甲盾。',
      apply: (b, state) => {
        b.boomRank++;
        b.waterShield++;
        if (b.boomRank === 1) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
        state.player.shieldReady = true;
      }
    },
    {
      id: 'hx_waterfall',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀专属 · 狂瀑扎',
      icon: '瀑',
      name: '狂瀑怒潮帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 流星贯刺冷却 -20%，冲刺路径连环喷发 2 道冲天「狂瀑水柱」！',
        '喷发 3 道高伤狂瀑水柱，破招打断回复 15 点铠甲强度。',
        '水柱范围与贯刺距离大幅扩大，重装破阵。'
      ][rank] || '强化狂瀑怒潮。',
      apply: b => { b.punchRank++; }
    },
    {
      id: 'hx_aura',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀专属 · 寒水涡',
      icon: '涡',
      name: '怒海寒涡帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '脚底展开旋转湛蓝寒水涡，持续伤害并强力减速贴身异能兽！',
        '寒水涡半径扩大至 4.0 米，贴脸站撸更稳如泰山。'
      ][rank] || '强化怒海寒涡。',
      apply: b => { b.auraRank++; }
    },
    {
      id: 'evo_hx_trident',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀武装进化',
      icon: '戟',
      name: '怒海流星三叉戟',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.bladeArc >= 2,
      desc: () => '【流星枪超进化】每次普攻掷出三向扇形寒水枪芒，终结刺引爆 360° 怒海潮汐震波！',
      apply: b => { b.evoBlade = true; b.slashDamage *= 1.32; }
    },
    {
      id: 'evo_hx_fortress',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀武装进化',
      icon: '甲',
      name: '绝对防御 · 狂瀑战甲',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.boomRank >= 2 || b.auraRank >= 2,
      desc: () => '【水甲盾超进化】水甲护盾冷却缩半，每次刷新或反震自动向外喷射 4 支追踪冰水枪矢并回血！',
      apply: b => { b.evoFortress = true; }
    },

    // =========================================================================
    // 4. 跨铠甲五行借力帖（不与当前铠甲本命元素重复，用于激活五行相生共鸣！）
    // =========================================================================
    {
      id: 'wx_fire',
      excludeHero: 'yanlong',
      element: 'fire',
      branchLabel: '跨行借力 · 火之炎龙',
      icon: '火',
      name: '炎龙帖 · 烈焰灼心',
      maxRank: 2,
      rarity: 'rare',
      desc: rank => [
        '借用炎龙火之力：全攻击伤害 +16%，终结技落地留下持续灼烧的烈焰焦土！',
        '焦土灼烧范围扩大且每秒自动向近处喷射烈焰火星。'
      ][rank] || '借力炎龙火。',
      apply: b => { b.wxFire++; b.slashDamage *= 1.16; }
    },
    {
      id: 'wx_wood',
      excludeHero: 'fengying',
      element: 'wood',
      branchLabel: '跨行借力 · 木之风鹰',
      icon: '木',
      name: '风鹰帖 · 穿风刃',
      maxRank: 2,
      rarity: 'rare',
      desc: rank => [
        '借用风鹰木之力：移速 +12%、闪避冷却 -20%，闪避向前射出 3 道穿透风刃！',
        '风刃增至 5 道，全攻速提升 14%。'
      ][rank] || '借力风鹰木。',
      apply: b => { b.woodWind++; }
    },
    {
      id: 'wx_water',
      excludeHero: 'heixi',
      element: 'water',
      branchLabel: '跨行借力 · 水之黑犀',
      icon: '水',
      name: '黑犀帖 · 狂瀑水甲',
      maxRank: 2,
      rarity: 'rare',
      desc: rank => [
        '借用黑犀水之力：每 10 秒凝聚「湛蓝水甲光盾」抵挡 1 次伤害并震退周围敌人！',
        '最大铠甲强度 +30 并回血 35，水甲冷却缩至 7.5 秒。'
      ][rank] || '借力黑犀水。',
      apply: (b, state) => {
        b.waterShield++;
        if (b.waterShield === 2) { state.maxHp += 30; state.hp = Math.min(state.maxHp, state.hp + 35); }
        state.player.shieldReady = true;
      }
    },
    {
      id: 'earth_quake',
      element: 'earth',
      branchLabel: '跨行借力 · 土之地虎',
      icon: '土',
      name: '地虎帖 · 裂岩震',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '借用地虎土之力：Q 技能与三段终结斩落地引爆「裂地岩环」，重伤并将周围敌人向内聚拢！',
        '裂岩震范围扩大 30%，最大铠甲强度 +25 并回血 25。',
        '裂岩震附带短暂眩晕，强控异能兽群。'
      ][rank] || '借力地虎土。',
      apply: (b, state) => {
        b.earthQuake++;
        if (b.earthQuake === 2) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
      }
    },
    {
      id: 'metal_thunder',
      element: 'metal',
      branchLabel: '跨行借力 · 金之雪獒',
      icon: '金',
      name: '雪獒帖 · 震雷弧',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        '借用雪獒金之力：全攻击暴击率 +20%（1.75 倍伤），暴击劈出「连锁金雷电弧」弹射 2 敌！',
        '暴击率再 +15%，金雷弹射 3 只敌人且伤害提升。',
        '暴击额外充能必杀帖，雷霆清场。'
      ][rank] || '借力雪獒金。',
      apply: b => { b.metalThunder++; }
    },

    // =========================================================================
    // 5. 四大五行相生共鸣（木生火 / 火生土 / 金生水 / 水生木）
    // =========================================================================
    {
      id: 'res_wood_fire',
      element: 'fire',
      branchLabel: '五行共鸣 · 木生火',
      icon: '燎',
      name: '木生火 · 烈风燎原',
      maxRank: 1,
      rarity: 'resonance',
      isEvolution: true,
      prereq: (_b, c) => c.wood >= 1 && c.fire >= 2,
      desc: () => '【五行共鸣】闪避路径自动燃起连环「灼烧火路」，全攻速 +20%，风刃附带爆炎溅射！',
      apply: b => { b.resWoodFire = true; }
    },
    {
      id: 'res_fire_earth',
      element: 'earth',
      branchLabel: '五行共鸣 · 火生土',
      icon: '熔',
      name: '火生土 · 熔岩地裂',
      maxRank: 1,
      rarity: 'resonance',
      isEvolution: true,
      prereq: (_b, c) => c.fire >= 2 && c.earth >= 1,
      desc: () => '【五行共鸣】地虎裂岩震进化为「熔岩喷发」，每次触发喷出冲天火柱并回能 +10%！',
      apply: b => { b.resFireEarth = true; }
    },
    {
      id: 'res_metal_water',
      element: 'water',
      branchLabel: '五行共鸣 · 金生水',
      icon: '雷',
      name: '金生水 · 雷瀑护铠',
      maxRank: 1,
      rarity: 'resonance',
      isEvolution: true,
      prereq: (_b, c) => c.metal >= 1 && c.water >= 1,
      desc: () => '【五行共鸣】水甲光盾冷却缩半，每次刷新或破盾自动向四周劈出 5 道雪獒连锁金雷！',
      apply: b => { b.resMetalWater = true; }
    },
    {
      id: 'res_water_wood',
      element: 'wood',
      branchLabel: '五行共鸣 · 水生木',
      icon: '润',
      name: '水生木 · 润物疾风',
      maxRank: 1,
      rarity: 'resonance',
      isEvolution: true,
      prereq: (_b, c) => c.water >= 1 && c.wood >= 2,
      desc: () => '【五行共鸣】移速与攻速 +18%，每次释放 E 技能或触发风刃自动回复 6 点铠甲强度！',
      apply: b => { b.resWaterWood = true; }
    }
  ];

  function createEmptyBuild() {
    return {
      ranks: {},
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
      resWoodFire: false,
      resFireEarth: false,
      resMetalWater: false,
      resWaterWood: false,
      slashDamage: 1.0
    };
  }

  function getElementCounts(build, innateElement = 'fire') {
    const counts = { fire: 0, wood: 0, water: 0, earth: 0, metal: 0 };
    if (counts[innateElement] !== undefined) counts[innateElement] = 1;
    for (const item of CATALOG) {
      if (item.isEvolution) continue;
      const r = build.ranks[item.id] || 0;
      if (r > 0 && item.element) counts[item.element] += r;
    }
    return counts;
  }

  function rollChoices(build, count = 3, innateElement = 'fire', heroId = 'yanlong') {
    const counts = getElementCounts(build, innateElement);
    const eligible = CATALOG.filter(item => {
      if (item.heroOnly && item.heroOnly !== heroId) return false;
      if (item.excludeHero && item.excludeHero === heroId) return false;
      const rank = build.ranks[item.id] || 0;
      if (rank >= item.maxRank) return false;
      if (item.prereq && !item.prereq(build, counts)) return false;
      return true;
    });

    const special = eligible.filter(x => x.isEvolution);
    const heroOwn = eligible.filter(x => !x.isEvolution && x.heroOnly === heroId);
    const crossWx = eligible.filter(x => !x.isEvolution && !x.heroOnly);

    const shuffle = arr => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const sSpec = shuffle(special);
    const sOwn = shuffle(heroOwn);
    const sCross = shuffle(crossWx);
    const picks = [];

    // Guaranteed balance: 1 newly unlocked Evolution/Resonance if ready, then ~2 hero-signature cards + 1 cross-element Wu-Xing card!
    if (sSpec.length > 0) picks.push(sSpec[0]);
    for (const item of sOwn) {
      if (picks.length >= Math.min(count - (sCross.length > 0 ? 1 : 0), count)) break;
      picks.push(item);
    }
    for (const item of sCross) {
      if (picks.length >= count) break;
      picks.push(item);
    }
    for (const item of [...sOwn, ...sSpec.slice(1)]) {
      if (picks.length >= count) break;
      if (!picks.includes(item)) picks.push(item);
    }
    return picks;
  }

  function applyUpgrade(item, build, state) {
    build.ranks[item.id] = (build.ranks[item.id] || 0) + 1;
    item.apply(build, state);
  }

  window.YanlongUpgrades = { ELEMENTS, CATALOG, createEmptyBuild, getElementCounts, rollChoices, applyUpgrade };
})();
