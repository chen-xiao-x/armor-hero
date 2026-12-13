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
        '风鹰剑疾风印记上限升至 8 层，三段刺斩出穿透青蓝风波！',
        '每次快剑都附带穿透青蓝风波，剑击伤害提升 22%。',
        '攻速再 +16%，极速连刺瞬间叠满暴击与移速印记。'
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
      branchLabel: '风鹰专属 · 风鹰腿',
      icon: '腿',
      name: '风鹰旋风腿帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 风鹰腿冷却 -22%，折返穿梭踢击增至 4 段并卷起青蓝旋风！',
        '折返穿梭增至 5 段，每次破招打断恢复 12 点铠甲强度。',
        '风鹰腿索敌半径与落地旋风范围大幅扩大，连闪清场。'
      ][rank] || '强化风鹰腿。',
      apply: b => { b.punchRank++; }
    },
    {
      id: 'fy_step',
      heroOnly: 'fengying',
      element: 'wood',
      branchLabel: '风鹰专属 · 疾风瞬移',
      icon: '迅',
      name: '极速幻影步帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '移速 +14%，Space 疾风瞬移冷却 -20%，残影爆斩附射 4 道穿风刃！',
        '瞬移残影爆斩范围大增并附射 6 道高伤穿风刃，极致风筝刺杀。'
      ][rank] || '强化疾风瞬移。',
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
      desc: () => '【风鹰剑超进化】每次挥剑斩出双层巨幅青蓝风波，三段刺引爆 360° 苍穹风暴环！',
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
      name: '流星贯刺帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '流星枪直线贯穿射程再 +18%、枪道加宽，三段重刺射出穿透寒水枪芒！',
        '每次突刺都附带穿透寒水枪芒，枪击伤害提升 22%。',
        '攻速提升 16%，长柄直线贯穿压制整条战线。'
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
        'E 水甲盾防反冷却 -22%、反震冲击波大增，并立刻增加 25 最大强度！',
        '水甲盾防反成功额外回复 10 点强度，被动护盾吸收量升至 75 点。',
        '防反或破盾回复 30% 必杀能量，越挨打越快开狂瀑扎！'
      ][rank] || '强化水甲盾。',
      apply: (b, state) => {
        b.boomRank++;
        b.waterShield++;
        if (b.boomRank === 1) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
      }
    },
    {
      id: 'hx_waterfall',
      heroOnly: 'heixi',
      element: 'water',
      branchLabel: '黑犀专属 · 狂瀑顶',
      icon: '顶',
      name: '狂瀑铁顶帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 狂瀑顶冷却 -20%，推行冲锋终点连环喷发 2 道冲天「狂瀑水柱」！',
        '终点喷发 3 道高伤狂瀑水柱，破招打断回复 15 点铠甲强度。',
        '狂瀑顶推行距离与重撞爆炸范围大幅扩大，一撞清开怪海。'
      ][rank] || '强化狂瀑顶。',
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
        '脚底展开旋转寒水涡，持续伤害并强力减速贴身异能兽！',
        '寒水涡半径扩大至 4.0 米，贴脸防反稳如泰山。'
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
      desc: () => '【流星枪超进化】每次直线突刺掷出三向扇形寒水枪芒，终结刺引爆 360° 怒海潮汐震波！',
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
      desc: () => '【水甲盾超进化】护盾冷却缩半（下限 6 秒），每次防反成功或刷新自动向外喷射 4 支追踪冰水枪矢并回血！',
      apply: b => { b.evoFortress = true; }
    },

    // =========================================================================
    // 3.5 地虎侠专属本命武装帖（heroOnly: 'dihu'）
    // =========================================================================
    {
      id: 'dh_blade',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎专属 · 裂地刀',
      icon: '刀',
      name: '虎啸裂地刃帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '裂地刀与三段双爪猛撕范围扩大 20%，终结撕裂斩出穿透金岩刀波！',
        '每次普攻都附带穿透金岩刀波，近战伤害提升 22%。',
        '攻速提升 16%，三段双爪撕裂额外触发震地聚怪。'
      ][rank] || '强化裂地刀。',
      apply: b => { b.bladeArc++; b.slashDamage *= 1.2; }
    },
    {
      id: 'dh_claw',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎专属 · 裂地爪',
      icon: '爪',
      name: '狂虎裂地爪帖',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        'E 裂地爪扑撕冷却 -22%，勾扯范围扩大且破甲易伤升至 35%！',
        '裂地爪拉扯命中自动触发一圈「裂地岩环」，眩晕小怪并回血 8 点。',
        '裂地爪扑击距离与交叉撕裂伤害大增，破甲易伤升至 45%！'
      ][rank] || '强化裂地爪。',
      apply: b => { b.boomRank++; b.earthQuake++; }
    },
    {
      id: 'dh_cleave',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎专属 · 裂地掌',
      icon: '掌',
      name: '裂地怒掌帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 裂地掌冷却 -20%，扎马双掌轰地向前推进 4 段裂地岩刺波并引爆金岩尖刺！',
        '最大铠甲强度 +25，岩刺波延展至 5 段且破招打断回血 14 点。',
        '裂地掌岩刺扇面与震地眩晕范围大幅扩大，正面横推全场。'
      ][rank] || '强化裂地掌。',
      apply: (b, state) => {
        b.punchRank++;
        if (b.punchRank === 2) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
      }
    },
    {
      id: 'dh_aura',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎专属 · 聚岩阵',
      icon: '岩',
      name: '厚土流沙环帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '脚底展开旋转金黄厚土环，持续伤害并强力减速贴身异能兽！',
        '厚土环半径扩大至 3.8 米，贴身敌人同时受到震地牵引。'
      ][rank] || '强化厚土流沙环。',
      apply: b => { b.auraRank++; }
    },
    {
      id: 'evo_dh_king',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎武装进化',
      icon: '霸',
      name: '霸虎裂地千钧斩',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.bladeArc >= 2,
      desc: () => '【裂地刀超进化】每次挥刀斩出双层巨幅金岩刀波，三段双爪引爆 360° 裂地地震环聚怪重击！',
      apply: b => { b.evoBlade = true; b.slashDamage *= 1.32; }
    },
    {
      id: 'evo_dh_quake',
      heroOnly: 'dihu',
      element: 'earth',
      branchLabel: '地虎武装进化',
      icon: '震',
      name: '地裂天崩 · 虎跃绝阵',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.boomRank >= 2 || b.punchRank >= 2,
      desc: () => '【空战爪掌超进化】腾空虎跃落地、E 裂地爪、Q 裂地掌都会额外向外喷射 4 支追踪金岩穿刺弹并回能 +12%！',
      apply: b => { b.evoRanged = true; }
    },

    // =========================================================================
    // 3.6 雪獒侠专属本命武装帖（heroOnly: 'xueao'）
    // =========================================================================
    {
      id: 'xa_axe',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒专属 · 震雷斧',
      icon: '斧',
      name: '狂雷重斧帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        '震雷斧重劈弧度再扩大、暴击率 +15%，三段重斧斩出穿透金雷斧芒！',
        '每次挥斧都斩出穿透金雷斧芒，破防易伤升至 30% 并触发连锁金雷。',
        '攻速提升 16%，暴击额外充能弥补高耗能短板，斧斧带雷。'
      ][rank] || '强化震雷斧。',
      apply: b => { b.bladeArc++; b.metalThunder++; b.slashDamage *= 1.2; }
    },
    {
      id: 'xa_chain',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒专属 · 震雷棍',
      icon: '棍',
      name: '旋风震雷棍帖',
      maxRank: 3,
      rarity: 'epic',
      desc: rank => [
        'E 震雷棍 360° 大风车冷却 -22%、旋风半径扩大 25% 且持续延长！',
        '大风车旋转期间劈出的连锁天雷增至 4 道并弹飞一切敌方弹幕！',
        '大风车伤害大增、每次劈雷额外回复必杀能量，化身雷霆绞肉机。'
      ][rank] || '强化震雷棍。',
      apply: b => { b.boomRank++; }
    },
    {
      id: 'xa_staff',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒专属 · 震雷拳',
      icon: '拳',
      name: '破天震雷拳帖',
      maxRank: 3,
      rarity: 'rare',
      desc: rank => [
        'Q 震雷拳冷却 -20%，蓄力雷爆正面连劈 2 道冲天金雷光柱！',
        '正面劈下 3 道天雷柱、破招倍率升至 2.0×，破招打断回血 14 点。',
        '震雷拳扇形雷爆范围大幅扩大并强眩晕周围异能兽。'
      ][rank] || '强化震雷拳。',
      apply: b => { b.punchRank++; }
    },
    {
      id: 'xa_armor',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒专属 · 银獒甲',
      icon: '铠',
      name: '白银獒甲帖',
      maxRank: 2,
      rarity: 'common',
      desc: rank => [
        '最大铠甲强度 +30 并回血 30，受击减伤 +12%，周身展开银金雷环灼烧贴身敌人！',
        '受击减伤再 +10%，银金雷环半径扩大至 3.8 米并减速贴身敌人。'
      ][rank] || '强化白银獒甲。',
      apply: (b, state) => {
        b.auraRank++;
        b.damageReduction += b.auraRank === 1 ? 0.12 : 0.1;
        if (b.auraRank === 1) { state.maxHp += 30; state.hp = Math.min(state.maxHp, state.hp + 30); }
      }
    },
    {
      id: 'evo_xa_thunder',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒武装进化',
      icon: '霄',
      name: '九霄震雷巨斧斩',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.bladeArc >= 2,
      desc: () => '【震雷斧超进化】每次挥斧斩出双层炽金巨幅雷芒，三段重斧引爆 360° 九霄天雷环并弹射 4 道连锁金雷！',
      apply: b => { b.evoBlade = true; b.slashDamage *= 1.32; }
    },
    {
      id: 'evo_xa_storm',
      heroOnly: 'xueao',
      element: 'metal',
      branchLabel: '雪獒武装进化',
      icon: '霆',
      name: '雷霆万钧 · 雷棍天网',
      maxRank: 1,
      rarity: 'evolution',
      isEvolution: true,
      prereq: b => b.boomRank >= 2 || b.punchRank >= 2,
      desc: () => '【震棍雷拳超进化】E 震雷棍大风车旋转期间持续向四周喷射追踪金雷箭矢，Q 震雷拳额外弹射 5 道九霄天雷！',
      apply: b => { b.evoRanged = true; }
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
        '借用黑犀水之力：每 12 秒凝聚「湛蓝水甲光盾」吸收 60 点伤害并震退周围敌人！',
        '最大铠甲强度 +30 并回血 35，水甲吸收量提升至 75 点。'
      ][rank] || '借力黑犀水。',
      apply: (b, state) => {
        b.waterShield++;
        if (b.waterShield === 2) { state.maxHp += 30; state.hp = Math.min(state.maxHp, state.hp + 35); }
      }
    },
    {
      id: 'earth_quake',
      excludeHero: 'dihu',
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
      excludeHero: 'xueao',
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
      desc: () => '【五行共鸣】水甲光盾冷却缩半（下限 6 秒），每次刷新或破盾自动向四周劈出 5 道雪獒连锁金雷！',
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
    },
    {
      id: 'res_earth_metal',
      element: 'metal',
      branchLabel: '五行共鸣 · 土生金',
      icon: '撼',
      name: '土生金 · 裂岩震雷',
      maxRank: 1,
      rarity: 'resonance',
      isEvolution: true,
      prereq: (_b, c) => (c.earth >= 1 && c.metal >= 2) || (c.earth >= 2 && c.metal >= 1),
      desc: () => '【五行共鸣】每次触发裂地岩环自动劈出 4 道连锁金雷，全暴击率 +15% 且受击减伤 +10%！',
      apply: b => { b.resEarthMetal = true; b.riskCritBonus += 0.15; b.damageReduction += 0.1; }
    },

    // =========================================================================
    // 6. 影界风险帖（高回报带明确代价，制造真实取舍！）
    // =========================================================================
    {
      id: 'risk_glass_cannon',
      element: null,
      branchLabel: '影界风险帖 · 舍守求攻',
      icon: '狂',
      name: '暗影狂刃帖',
      maxRank: 1,
      rarity: 'risk',
      isRisk: true,
      desc: () => '全攻击伤害 +38%、暴击率 +12%；【代价】受到的所有伤害 +28%。',
      apply: b => { b.riskDmgMult *= 1.38; b.riskCritBonus += 0.12; b.riskTakenMult *= 1.28; }
    },
    {
      id: 'risk_blood_pact',
      element: null,
      branchLabel: '影界风险帖 · 燃血必杀',
      icon: '血',
      name: '燃血光影帖',
      maxRank: 1,
      rarity: 'risk',
      isRisk: true,
      desc: () => '必杀充能效率 +45%、全技能冷却 -15%；【代价】最大铠甲强度 -20%。',
      apply: (b, state) => {
        b.riskEnergyMult *= 1.45;
        b.riskCdMult *= 0.85;
        state.maxHp = Math.max(55, Math.round(state.maxHp * 0.8));
        state.hp = Math.min(state.hp, state.maxHp);
      }
    },
    {
      id: 'risk_heavy_core',
      element: null,
      branchLabel: '影界风险帖 · 重甲镇岳',
      icon: '镇',
      name: '重甲镇岳帖',
      maxRank: 1,
      rarity: 'risk',
      isRisk: true,
      desc: () => '最大强度 +55 并回血 55、受击减伤 +20%、水甲吸收 +20；【代价】移速 -14%。',
      apply: (b, state) => {
        state.maxHp += 55;
        state.hp = Math.min(state.maxHp, state.hp + 55);
        b.damageReduction += 0.2;
        b.riskShieldBonus += 20;
        b.riskMoveMult *= 0.86;
      }
    },
    {
      id: 'risk_overclock',
      element: null,
      branchLabel: '影界风险帖 · 贪潮滚雪球',
      icon: '潮',
      name: '影潮过载帖',
      maxRank: 1,
      rarity: 'risk',
      isRisk: true,
      desc: () => '全攻速提升 20%（受攻速上限约束，满攻速时不再叠加）、经验获取 +35%；【代价】移速 -8% 且敌方移速 +12%。',
      apply: b => {
        b.riskHasteMult *= 0.82;
        b.riskXpMult *= 1.35;
        b.riskMoveMult *= 0.92;
        b.riskEnemySpeedMult *= 1.12;
      }
    },

    // =========================================================================
    // 7. 通用六维战力强化帖（参考 canvas-vampire-survivors 统一乘区模型）
    // =========================================================================
    {
      id: 'stat_power',
      element: null,
      isStat: true,
      branchLabel: '基础战力 · 力量',
      icon: '力',
      name: '光影锋芒帖',
      maxRank: 3,
      rarity: 'common',
      desc: () => '全普攻、技能与五行异常伤害统一提升 +18%！',
      apply: b => { b.powerMult = (b.powerMult || 1.0) * 1.18; }
    },
    {
      id: 'stat_haste',
      element: null,
      isStat: true,
      branchLabel: '基础战力 · 疾速',
      icon: '速',
      name: '疾光脉动帖',
      maxRank: 3,
      rarity: 'common',
      desc: () => '全攻击速度与技能冷却统一缩短 14%！',
      apply: b => { b.hasteMult = (b.hasteMult || 1.0) * 0.86; }
    },
    {
      id: 'stat_area',
      element: null,
      isStat: true,
      branchLabel: '基础战力 · 广域',
      icon: '域',
      name: '广域光幕帖',
      maxRank: 3,
      rarity: 'common',
      desc: () => '全武器刀弧、火柱、岩刺与技能范围 +18%！',
      apply: b => { b.areaMult = (b.areaMult || 1.0) * 1.18; }
    },
    {
      id: 'stat_vital',
      element: null,
      isStat: true,
      branchLabel: '基础战力 · 护核',
      icon: '核',
      name: '光影护核帖',
      maxRank: 3,
      rarity: 'common',
      desc: () => '最大铠甲强度 +32 并立即回复 32，全暴击率 +8%！',
      apply: (b, state) => {
        b.bonusCrit = (b.bonusCrit || 0) + 0.08;
        state.maxHp += 32;
        state.hp = Math.min(state.maxHp, state.hp + 32);
      }
    }
  ];

  // ---- Progressive Skill Summoning Metadata (0s starts with Basic + Space + R; E & Q unlock via Level-Up!) ----
  const SKILL_UNLOCK_META = {
    // E-Slot Signature Sub-Weapons (Rank 0 -> 1 unlocks E; Rank 1 -> 4 upgrades boomRank 1..3)
    boom_twin:    { slot: 'E', unlockLine: '召唤 E 副武装【烈焰镖】弧线折返锯割',   pills: ['解锁 E 技', '折返穿透', '清怪利器'] },
    fy_crossbow:  { slot: 'E', unlockLine: '召唤 E 副武装【风鹰弩】移动扇形齐射',   pills: ['解锁 E 技', '5连风矢', '移动施法'] },
    hx_shield:    { slot: 'E', unlockLine: '召唤 E 副武装【水甲盾】1.2秒格挡防反',  pills: ['解锁 E 技', '格挡反震', '+25%必杀能'] },
    dh_claw:      { slot: 'E', unlockLine: '召唤 E 副武装【裂地爪】疾扑勾扯破甲',   pills: ['解锁 E 技', '聚怪拉扯', '破甲易伤'] },
    xa_chain:     { slot: 'E', unlockLine: '召唤 E 副武装【震雷棍】360°霸体旋风',   pills: ['解锁 E 技', '弹飞弹幕', '空心雷环'] },
    // Q-Slot Signature Sealing Skills (Rank 0 -> 1 unlocks Q; Rank 1 -> 4 upgrades punchRank 1..3)
    punch_quake:  { slot: 'Q', unlockLine: '觉醒 Q 封印技【火焰拳】破招突进轰击',   pills: ['解锁 Q 技', '打断预警', '直线爆发'] },
    fy_pierce:    { slot: 'Q', unlockLine: '觉醒 Q 封印技【风鹰腿】三段折返破招',   pills: ['解锁 Q 技', '多段穿梭', '无敌破招'] },
    hx_waterfall: { slot: 'Q', unlockLine: '觉醒 Q 封印技【狂瀑贯冲】举枪穿阵水柱', pills: ['解锁 Q 技', '霸体推怪', '破招水柱'] },
    dh_cleave:    { slot: 'Q', unlockLine: '觉醒 Q 封印技【裂地掌】扎马前冲岩刺波', pills: ['解锁 Q 技', '3段岩刺', '破招眩晕'] },
    xa_staff:     { slot: 'Q', unlockLine: '觉醒 Q 封印技【震雷拳】霸体蓄力雷爆',   pills: ['解锁 Q 技', '扇形破招', '震碎弹幕'] },
    // Passive Auto-Weapons (Rank 0 -> 1 marks as NEW passive weapon summon)
    flame_bow:    { slot: 'P', unlockLine: '召唤副武装【烈焰弓】自动齐射追踪火矢',   pills: ['自动副武', '追踪火矢'] },
    fy_ring:      { slot: 'P', unlockLine: '召唤副武装【风鹰环】自动掷出锯割飞轮',   pills: ['自动副武', '折返锯割'] },
    fire_aura:    { slot: 'P', unlockLine: '展开护体【焚影火环】持续灼烧近身怪潮',   pills: ['护体光环', '贴身割草'] },
    hx_aura:      { slot: 'P', unlockLine: '展开护体【怒海寒涡】持续伤害并强减速',   pills: ['护体光环', '贴身减速'] },
    dh_aura:      { slot: 'P', unlockLine: '展开护体【厚土流沙环】伤害并减速敌人',   pills: ['护体光环', '聚怪护身'] },
    xa_armor:     { slot: 'P', unlockLine: '展开【白银獒甲】加血减伤并展开雷环',     pills: ['护体雷环', '+30强度', '减伤+12%'] }
  };

  for (const item of CATALOG) {
    const meta = SKILL_UNLOCK_META[item.id];
    if (!meta) continue;
    item.unlocksSlot = meta.slot;
    item.unlockLine = meta.unlockLine;
    item.unlockPills = meta.pills;
    if (meta.slot === 'E' || meta.slot === 'Q') {
      const origDesc = item.desc;
      const origApply = item.apply;
      item.maxRank = (item.maxRank || 3) + 1; // Rank 1 unlocks skill; Ranks 2..4 apply original 1..3 upgrades
      item.desc = rank => (rank === 0 ? meta.unlockLine : origDesc(rank - 1));
      item.apply = (b, state) => {
        if (meta.slot === 'E' && !b.unlockedE) {
          b.unlockedE = true;
          return;
        }
        if (meta.slot === 'Q' && !b.unlockedQ) {
          b.unlockedQ = true;
          return;
        }
        origApply(b, state);
      };
    }
  }

  function createEmptyBuild() {
    return {
      ranks: {},
      unlockedE: false,
      unlockedQ: false,
      powerMult: 1.0,
      hasteMult: 1.0,
      areaMult: 1.0,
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
      resWoodFire: false,
      resFireEarth: false,
      resMetalWater: false,
      resWaterWood: false,
      resEarthMetal: false,
      slashDamage: 1.0,
      damageReduction: 0,
      riskDmgMult: 1.0,
      riskTakenMult: 1.0,
      riskCritBonus: 0,
      riskEnergyMult: 1.0,
      riskCdMult: 1.0,
      riskMoveMult: 1.0,
      riskShieldBonus: 0,
      riskHasteMult: 1.0,
      riskXpMult: 1.0,
      riskEnemySpeedMult: 1.0
    };
  }

  function getElementCounts(build, innateElement = 'fire') {
    const counts = { fire: 0, wood: 0, water: 0, earth: 0, metal: 0 };
    if (counts[innateElement] !== undefined) counts[innateElement] = 1;
    for (const item of CATALOG) {
      if (item.isEvolution || item.isRisk || item.isStat) continue;
      const r = build.ranks[item.id] || 0;
      if (r > 0 && item.element) counts[item.element] += r;
    }
    return counts;
  }

  function rollChoices(build, count = 3, innateElement = 'fire', heroId = 'yanlong', banishedIds = null, excludeIds = null) {
    const counts = getElementCounts(build, innateElement);
    const totalPicked = Object.values(build.ranks).reduce((s, v) => s + v, 0);
    const eligible = CATALOG.filter(item => {
      if (banishedIds && banishedIds.has(item.id)) return false;
      if (excludeIds && excludeIds.has(item.id)) return false;
      if (item.heroOnly && item.heroOnly !== heroId) return false;
      if (item.excludeHero && item.excludeHero === heroId) return false;
      const rank = build.ranks[item.id] || 0;
      if (rank >= item.maxRank) return false;
      // Staged skill unlocking: Q heavy skill unlocks from LV.4 (totalPicked >= 2), passive auto-weapon from LV.3 (totalPicked >= 1)
      if (item.unlocksSlot === 'Q' && rank === 0 && totalPicked < 2) return false;
      if (item.unlocksSlot === 'P' && rank === 0 && totalPicked < 1) return false;
      if (item.prereq && !item.prereq(build, counts)) return false;
      return true;
    });

    const shuffle = arr => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    // Stage 1 (LV.2, ~16-22s): Guaranteed [Unlock E 副武装] + [主武器进阶] + [6维核心属性]
    if (totalPicked === 0 && count >= 3) {
      const unlockE = eligible.find(x => x.unlocksSlot === 'E');
      const heroMelee = eligible.find(x => x.heroOnly === heroId && !x.unlocksSlot && !x.isEvolution);
      const statPool = shuffle(eligible.filter(x => x.isStat));
      const opening = [];
      if (unlockE) opening.push(unlockE);
      if (heroMelee) opening.push(heroMelee);
      if (statPool.length > 0) opening.push(statPool[0]);
      if (opening.length === count) return opening;
    }

    const special = eligible.filter(x => x.isEvolution);
    const lockedActives = eligible.filter(x => (x.unlocksSlot === 'E' || x.unlocksSlot === 'Q') && (build.ranks[x.id] || 0) === 0);
    const heroOwn = eligible.filter(x => !x.isEvolution && !x.isRisk && !x.isStat && x.heroOnly === heroId && !lockedActives.includes(x));
    const statCards = eligible.filter(x => x.isStat);
    const crossWx = eligible.filter(x => !x.isEvolution && !x.isRisk && !x.isStat && !x.heroOnly);
    const riskCards = eligible.filter(x => x.isRisk);

    const sSpec = shuffle(special);
    const sLocked = shuffle(lockedActives);
    const sOwn = shuffle(heroOwn);
    const sStat = shuffle(statCards);
    const sCross = shuffle(crossWx);
    const sRisk = shuffle(riskCards);
    const picks = [];

    // 1. Guaranteed Q unlock slot as soon as player reaches Stage 2 (LV.4 / totalPicked >= 2)
    const lockedQ = sLocked.find(x => x.unlocksSlot === 'Q');
    if (lockedQ && totalPicked >= 2 && picks.length < count) {
      picks.push(lockedQ);
    }

    // 2. Evolution / WuXing Resonance gets priority slot
    if (sSpec.length > 0 && picks.length < count) picks.push(sSpec[0]);

    // 3. Any remaining locked E skill if player skipped it earlier
    for (const lk of sLocked) {
      if (picks.length >= count) break;
      if (!picks.includes(lk) && (totalPicked <= 4 || Math.random() < 0.7)) picks.push(lk);
    }

    // 3. Hero signature weapon upgrade
    for (const item of sOwn) {
      if (picks.length >= Math.max(1, count - 1)) break;
      if (!picks.includes(item)) picks.push(item);
    }

    // 4. Final slot alternates cleanly between Cross-WuXing, 6-Stat Power Card, and Risk Pact
    const wantRisk = count >= 2 && totalPicked >= 2 && sRisk.length > 0 && Math.random() < 0.28;
    if (wantRisk && picks.length < count) {
      picks.push(sRisk[0]);
    } else if (picks.length < count) {
      const tailPool = Math.random() < 0.55 ? [...sCross, ...sStat] : [...sStat, ...sCross];
      for (const item of tailPool) {
        if (picks.length >= count) break;
        if (!picks.includes(item)) picks.push(item);
      }
    }

    for (const item of [...sLocked, ...sOwn, ...sStat, ...sCross, ...sRisk, ...sSpec]) {
      if (picks.length >= count) break;
      if (!picks.includes(item)) picks.push(item);
    }
    return picks;
  }

  const RESONANCE_RECIPES = [
    {
      id: 'res_wood_fire',
      name: '木生火 · 烈风燎原',
      short: '木生火',
      icon: '燎',
      color: '#ff6e38',
      reqLabel: '木≥1 + 火≥2',
      missingText: c => {
        const miss = [];
        if (c.wood < 1) miss.push(`木+${1 - c.wood}`);
        if (c.fire < 2) miss.push(`火+${2 - c.fire}`);
        return miss;
      },
      summary: '闪避留灼烧火路，攻速 +20%，风刃爆炎溅射'
    },
    {
      id: 'res_fire_earth',
      name: '火生土 · 熔岩地裂',
      short: '火生土',
      icon: '熔',
      color: '#f59e24',
      reqLabel: '火≥2 + 土≥1',
      missingText: c => {
        const miss = [];
        if (c.fire < 2) miss.push(`火+${2 - c.fire}`);
        if (c.earth < 1) miss.push(`土+${1 - c.earth}`);
        return miss;
      },
      summary: '裂岩震进化为熔岩喷发并回能 +10%'
    },
    {
      id: 'res_earth_metal',
      name: '土生金 · 裂岩震雷',
      short: '土生金',
      icon: '撼',
      color: '#ffe066',
      reqLabel: '土≥1金≥2 或 土≥2金≥1',
      missingText: c => {
        if ((c.earth >= 1 && c.metal >= 2) || (c.earth >= 2 && c.metal >= 1)) return [];
        const opt1 = Math.max(0, 1 - c.earth) + Math.max(0, 2 - c.metal);
        const opt2 = Math.max(0, 2 - c.earth) + Math.max(0, 1 - c.metal);
        const miss = [];
        if (opt1 <= opt2) {
          if (c.earth < 1) miss.push(`土+${1 - c.earth}`);
          if (c.metal < 2) miss.push(`金+${2 - c.metal}`);
        } else {
          if (c.earth < 2) miss.push(`土+${2 - c.earth}`);
          if (c.metal < 1) miss.push(`金+${1 - c.metal}`);
        }
        return miss;
      },
      summary: '裂地岩环劈 4 道连锁金雷，暴击 +15% 减伤 +10%'
    },
    {
      id: 'res_metal_water',
      name: '金生水 · 雷瀑护铠',
      short: '金生水',
      icon: '雷',
      color: '#45b8ff',
      reqLabel: '金≥1 + 水≥1',
      missingText: c => {
        const miss = [];
        if (c.metal < 1) miss.push(`金+${1 - c.metal}`);
        if (c.water < 1) miss.push(`水+${1 - c.water}`);
        return miss;
      },
      summary: '水甲护盾冷却减半，刷新/破盾劈 5 道连锁金雷'
    },
    {
      id: 'res_water_wood',
      name: '水生木 · 润物疾风',
      short: '水生木',
      icon: '润',
      color: '#3ee09c',
      reqLabel: '水≥1 + 木≥2',
      missingText: c => {
        const miss = [];
        if (c.water < 1) miss.push(`水+${1 - c.water}`);
        if (c.wood < 2) miss.push(`木+${2 - c.wood}`);
        return miss;
      },
      summary: '移速攻速 +18%，释放 E 或触发风刃回血 +6'
    }
  ];

  function getResonanceStatuses(build, innateElement = 'fire') {
    const counts = getElementCounts(build, innateElement);
    return RESONANCE_RECIPES.map(rec => {
      const owned = (build.ranks[rec.id] || 0) > 0;
      const missing = rec.missingText(counts);
      const status = owned ? 'active' : missing.length === 0 ? 'ready' : 'locked';
      return { ...rec, owned, missing, status };
    });
  }

  function getCardSynergyHints(item, build, innateElement = 'fire', heroId = 'yanlong') {
    const hints = [];
    if (!item || item.isEvolution || item.isRisk) return hints;

    // Simulate picking this item once to see what Evolutions or WuXing Resonances unlock immediately or advance!
    const simBuild = { ...build, ranks: { ...build.ranks } };
    const dummyState = { maxHp: 120, hp: 120 };
    simBuild.ranks[item.id] = (simBuild.ranks[item.id] || 0) + 1;
    try { item.apply(simBuild, dummyState); } catch { /* safe simulation */ }

    const curCounts = getElementCounts(build, innateElement);
    const nextCounts = getElementCounts(simBuild, innateElement);

    // 1. Check hero weapon evolutions
    for (const evo of CATALOG) {
      if (!evo.isEvolution || evo.rarity !== 'evolution') continue;
      if (evo.heroOnly && evo.heroOnly !== heroId) continue;
      if ((build.ranks[evo.id] || 0) > 0) continue;
      const beforeReady = evo.prereq ? evo.prereq(build, curCounts) : false;
      const afterReady = evo.prereq ? evo.prereq(simBuild, nextCounts) : false;
      if (!beforeReady && afterReady) {
        hints.push({ kind: 'unlock-evo', text: `⚡ 选后解锁超进化【${evo.name}】` });
      } else if (!beforeReady) {
        // Check if picking a second rank of this same item would unlock it
        const sim2 = { ...simBuild, ranks: { ...simBuild.ranks } };
        sim2.ranks[item.id] = (sim2.ranks[item.id] || 0) + 1;
        try { item.apply(sim2, dummyState); } catch {}
        if (sim2.ranks[item.id] <= item.maxRank && evo.prereq && evo.prereq(sim2, getElementCounts(sim2, innateElement))) {
          hints.push({ kind: 'step-evo', text: `进化前置：Lv.2 可解锁【${evo.name}】` });
        }
      }
    }

    // 2. Check WuXing resonances unlocked or brought within 1 step
    if (item.element) {
      for (const rec of RESONANCE_RECIPES) {
        if ((build.ranks[rec.id] || 0) > 0) continue;
        const missBefore = rec.missingText(curCounts);
        const missAfter = rec.missingText(nextCounts);
        if (missBefore.length > 0 && missAfter.length === 0) {
          hints.push({ kind: 'unlock-res', text: `✨ 选后解锁共鸣【${rec.short}】` });
        } else if (missAfter.length > 0 && missAfter.length < missBefore.length || (missBefore.length === 1 && missAfter.length === 1 && missBefore[0] !== missAfter[0])) {
          hints.push({ kind: 'step-res', text: `共鸣【${rec.short}】还差：${missAfter.join(' ')}` });
        }
      }
    }

    return hints.slice(0, 2);
  }

  // ---- Structured 0.8s-Scan Card Presentation (Clear Category Badges + Stat Pills + Build Core Tag!) ----
  const RISK_DISPLAY = {
    risk_glass_cannon: { core: '舍弃防御，极限放大输出', pos: ['▲ 全伤害 +38%', '▲ 暴击率 +12%'], neg: ['▼ 受到伤害 +28%'] },
    risk_blood_pact:   { core: '压缩强度上限，极速循环大招', pos: ['▲ 必杀充能 +45%', '▲ 全冷却 -15%'], neg: ['▼ 最大强度 -20%'] },
    risk_heavy_core:   { core: '牺牲机动换取铁壁坦度', pos: ['▲ 强度 +55', '▲ 减伤 +20%', '▲ 水甲 +20'], neg: ['▼ 移动速度 -14%'] },
    risk_overclock:    { core: '激发影潮加速滚雪球发育', pos: ['▲ 攻速 +20%', '▲ 经验 +35%'], neg: ['▼ 移速 -8%', '▼ 敌速 +12%'] }
  };

  function extractPillsFromText(text, element) {
    const pills = [];
    if (element && ELEMENTS[element]) {
      pills.push({ text: `${ELEMENTS[element].short} +1`, tone: 'el' });
    }
    const matches = text.match(/(冷却\s*-\d+%|伤害提升\s*\d+%|全攻击伤害\s*\+\d+%|攻速[^，。！、]{1,8}|移速[^，。！、]{1,8}|暴击率\s*\+\d+%|减伤\s*\+\d+%|最大[^，。！、]{1,8}\+\d+|回复?\s*\d+\s*点?[^，。！、]{0,4}|范围扩大\s*\d+%|易伤升至\s*\d+%|齐射\s*\d+\s*支|增至\s*\d+\s*[支段道])/g);
    if (matches) {
      for (const m of matches.slice(0, 2)) {
        pills.push({ text: m.replace(/\s+/g, ''), tone: 'pos' });
      }
    }
    return pills.slice(0, 3);
  }

  function getCardDisplay(item, curRank, build, innateElement = 'fire', heroId = 'yanlong') {
    const rawDesc = item.desc(curRank);
    let badgeKind = 'upgrade';
    let badgeLabel = `LV.${curRank} → ${curRank + 1}`;
    let coreLine = rawDesc;
    let pills = [];

    if (item.isRisk && RISK_DISPLAY[item.id]) {
      const rd = RISK_DISPLAY[item.id];
      badgeKind = 'risk';
      badgeLabel = '风险契约';
      coreLine = rd.core;
      pills = [
        ...rd.pos.map(t => ({ text: t, tone: 'pos' })),
        ...rd.neg.map(t => ({ text: t, tone: 'neg' }))
      ];
    } else if (item.rarity === 'resonance') {
      badgeKind = 'res';
      badgeLabel = '五行共鸣';
      coreLine = rawDesc.replace(/^【[^】]+】/, '');
      pills = [{ text: item.branchLabel.split('·')[1]?.trim() || '相生共鸣', tone: 'gold' }];
    } else if (item.isEvolution) {
      badgeKind = 'evo';
      badgeLabel = '武装超进化';
      coreLine = rawDesc.replace(/^【[^】]+】/, '');
      pills = [{ text: '质变突破', tone: 'gold' }];
    } else if (curRank === 0 && item.unlocksSlot === 'E') {
      badgeKind = 'unlock-e';
      badgeLabel = 'NEW · 解锁 E 技';
      coreLine = item.unlockLine || rawDesc;
      pills = [
        ...(item.element ? [{ text: `${ELEMENTS[item.element].short} +1`, tone: 'el' }] : []),
        ...(item.unlockPills || []).slice(0, 2).map(t => ({ text: t, tone: 'pos' }))
      ];
    } else if (curRank === 0 && item.unlocksSlot === 'Q') {
      badgeKind = 'unlock-q';
      badgeLabel = 'NEW · 解锁 Q 技';
      coreLine = item.unlockLine || rawDesc;
      pills = [
        ...(item.element ? [{ text: `${ELEMENTS[item.element].short} +1`, tone: 'el' }] : []),
        ...(item.unlockPills || []).slice(0, 2).map(t => ({ text: t, tone: 'pos' }))
      ];
    } else if (curRank === 0 && item.unlocksSlot === 'P') {
      badgeKind = 'unlock-p';
      badgeLabel = 'NEW · 召唤副武';
      coreLine = item.unlockLine || rawDesc;
      pills = [
        ...(item.element ? [{ text: `${ELEMENTS[item.element].short} +1`, tone: 'el' }] : []),
        ...(item.unlockPills || []).slice(0, 2).map(t => ({ text: t, tone: 'pos' }))
      ];
    } else if (item.isStat) {
      badgeKind = 'stat';
      badgeLabel = `战力 LV.${curRank}→${curRank + 1}`;
      coreLine = rawDesc;
      pills = extractPillsFromText(rawDesc, null);
      if (pills.length === 0) pills.push({ text: item.branchLabel.split('·')[1]?.trim() || '全局乘区', tone: 'pos' });
    } else {
      badgeKind = 'upgrade';
      const displayCur = (item.unlocksSlot === 'E' || item.unlocksSlot === 'Q') ? curRank : curRank;
      badgeLabel = `强化 LV.${displayCur}→${displayCur + 1}`;
      coreLine = rawDesc;
      pills = extractPillsFromText(rawDesc, item.element);
    }

    const hints = getCardSynergyHints(item, build, innateElement, heroId);
    const inPlan = !item.isRisk && (
      curRank > 0 ||
      item.isEvolution ||
      hints.some(h => h.kind === 'unlock-evo' || h.kind === 'unlock-res')
    );

    return { badgeKind, badgeLabel, coreLine, pills, hints, inPlan };
  }

  function applyUpgrade(item, build, state) {
    build.ranks[item.id] = (build.ranks[item.id] || 0) + 1;
    item.apply(build, state);
  }

  window.YanlongUpgrades = {
    ELEMENTS,
    CATALOG,
    RESONANCE_RECIPES,
    createEmptyBuild,
    getElementCounts,
    getResonanceStatuses,
    getCardSynergyHints,
    getCardDisplay,
    rollChoices,
    applyUpgrade
  };
})();
