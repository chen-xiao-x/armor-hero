(() => {
  'use strict';

  // 《铠甲勇士 · 乾坤转轮》：单铠 3 轨道 × 3 阶战中 0 弹窗实时升阶 + 双轨道 Lv.2 技能连携融合技
  const ELEMENTS = {
    fire:  { label: '火 · 炎龙', short: '火', color: '#ff6238' },
    wood:  { label: '木 · 风鹰', short: '木', color: '#36dfa0' },
    water: { label: '水 · 黑犀', short: '水', color: '#42b8ff' },
    earth: { label: '土 · 地虎', short: '土', color: '#f5a623' },
    metal: { label: '金 · 雪獒', short: '金', color: '#ffe066' },
    light: { label: '光 · 帝皇', short: '光', color: '#fff08a' }
  };

  const HERO_WHEELS = {
    yanlong: {
      name: '炎龙侠',
      element: 'fire',
      ultName: '封魔斩',
      playTip: '积攒光影晶能按 1/2/3 实时拧转乾坤腰带：双轨 Lv.2 觉醒连携技，单轨 Lv.3 触发本命超进化。',
      tracks: [
        {
          id: 'primary', key: '1', icon: '刀', name: '烈焰刀', short: '烈焰刀', color: '#ff6238',
          input: '普攻', useTip: '沿怪群边缘挥斩，让刀弧与穿透月牙剑气扫过整片敌人。',
          ranks: [
            { label: '刀弧裂焰', brief: '刀弧扩大，三段终结斩出穿透月牙剑气' },
            { label: '月牙连斩', brief: '每次普攻斩出穿透月牙剑气，近战增伤' },
            { label: '极光炎龙斩', brief: '【超进化】双层炽金巨幅月牙 + 360° 烈焰震荡环', isEvo: true }
          ],
          apply: (rank, b) => {
            b.bladeArc = rank;
            b.slashDamage = 1 + rank * 0.2;
            if (rank >= 3) { b.evoBlade = true; b.slashDamage *= 1.2; }
          }
        },
        {
          id: 'sub', key: '2', icon: '镖', name: '烈焰镖弓', short: '镖 · 弓', color: '#ff9d38',
          input: 'E / 自动', useTip: '按 E 投镖后横向移动让回程镖再次穿透敌群，烈焰弓自动追踪远敌。',
          ranks: [
            { label: '回旋火弓', brief: 'E 烈焰镖减 CD + 解锁自动追踪「烈焰弓」' },
            { label: '双星炎矢', brief: '一次投出双枚交叉烈焰镖，烈焰弓 3 箭齐发' },
            { label: '龙影镖弓阵', brief: '【超进化】巨型双镖持续向四周喷射追踪火矢', isEvo: true }
          ],
          apply: (rank, b) => {
            b.boomRank = rank;
            b.bowRank = rank;
            if (rank >= 3) b.evoRanged = true;
          }
        },
        {
          id: 'seal', key: '3', icon: '拳', name: '火焰拳 · 封魔', short: '拳 · 封魔', color: '#ffd55e',
          input: 'Q / R→Q', useTip: '看到敌人蓄力红圈按 Q 打断；发动 R 封魔斩后 4 秒内接 Q 享增伤与回能！',
          ranks: [
            { label: '爆炎冲拳', brief: 'Q 火焰拳减 CD 沿途 2 道火柱 + R 后 4 秒内接 Q 增伤 25%' },
            { label: '烈焰护环', brief: '3 道火柱 + 破招回血 + 焚影火环 + R 后接 Q 额外回能' },
            { label: '爆炎封魔域', brief: '【超进化】封魔斩焦土翻倍 + R 后接 Q 增伤 50% + 极速充能', isEvo: true }
          ],
          apply: (rank, b, state) => {
            b.punchRank = rank;
            b.auraRank = rank >= 2 ? rank - 1 : 0;
            b.sealTraining = rank;
            b.riskEnergyMult = 1 + rank * 0.14;
            if (rank === 2 && state) { state.maxHp += 18; state.hp = Math.min(state.maxHp, state.hp + 18); }
            if (rank >= 3) b.evoSeal = true;
          }
        }
      ],
      fusions: {
        primary_sub:  { id: 'primary_sub',  name: '刀劈烈焰镖', icon: '爆', color: '#ff7b33', desc: '挥刀斩中飞行中的烈焰镖，直接引爆 3 倍巨型烈焰环清屏！' },
        primary_seal: { id: 'primary_seal', name: '冲拳旋风斩', icon: '岚', color: '#ff9d38', desc: 'Q 火焰拳冲锋落地瞬间，自动衔接一记 360° 巨幅月牙旋风斩！' },
        sub_seal:     { id: 'sub_seal',     name: '火柱追踪阵', icon: '矢', color: '#ffd55e', desc: 'Q 火焰拳爆炎柱喷发时，向四周自动连射 4 支追踪烈焰火矢！' }
      }
    },

    fengying: {
      name: '风鹰侠',
      element: 'wood',
      ultName: '穿风刺',
      playTip: '以极致高速游走拉扯：按 1/2/3 实时拧转乾坤腰带强化风鹰剑、双银环弩与风鹰腿。',
      tracks: [
        {
          id: 'primary', key: '1', icon: '剑', name: '风鹰剑', short: '风鹰剑', color: '#36dfa0',
          input: '普攻', useTip: '持续高速游走连击叠【疾风】层数，快剑斩出穿透风波。',
          ranks: [
            { label: '疾风快剑', brief: '疾风印记上限升至 8 层，三段刺斩出穿透青蓝风波' },
            { label: '穿风剑波', brief: '每次快剑附带穿透风波，剑击伤害大幅提升' },
            { label: '风暴裂空刃', brief: '【超进化】双层巨幅青蓝风波 + 三段引爆 360° 苍穹风暴环', isEvo: true }
          ],
          apply: (rank, b) => {
            b.bladeArc = rank;
            b.slashDamage = 1 + rank * 0.22;
            if (rank >= 3) { b.evoBlade = true; b.slashDamage *= 1.2; }
          }
        },
        {
          id: 'sub', key: '2', icon: '弩', name: '风鹰环弩', short: '环 · 弩', color: '#45c8ff',
          input: 'E / 自动', useTip: '把敌人引到正面边走边按 E 齐射，风鹰环自动折返切怪。',
          ranks: [
            { label: '银环连弩', brief: 'E 风鹰弩 6 箭齐射 + 解锁自动折返「风鹰环」' },
            { label: '双银穿风', brief: '8 箭宽扇齐射 + 双银风鹰环左右交叉锯割' },
            { label: '苍穹双环阵', brief: '【超进化】双银风鹰环放大 40% 且沿途连射追踪穿风鹰矢', isEvo: true }
          ],
          apply: (rank, b) => {
            b.boomRank = rank;
            b.fyRingRank = rank;
            if (rank >= 3) b.evoRanged = true;
          }
        },
        {
          id: 'seal', key: '3', icon: '腿', name: '风鹰腿 · 穿风', short: '腿 · 穿风', color: '#7df5eb',
          input: 'Q / R→Q', useTip: '按 Q 打断红圈并无敌穿梭；发动 R 穿风刺后 4 秒内接 Q 享爆发追击！',
          ranks: [
            { label: '旋风四连', brief: 'Q 风鹰腿增至 4 段 + 瞬移射风刃 + R 后 4 秒接 Q 增伤 25%' },
            { label: '疾影破招', brief: '5 段穿梭 + 破招回血 + R 后接 Q 回能 + 移速攻速提升' },
            { label: '止于瞬间域', brief: '【超进化】瞬移爆射 6 道风刃 + R 后接 Q 增伤 50%', isEvo: true }
          ],
          apply: (rank, b) => {
            b.punchRank = rank;
            b.woodWind = rank >= 3 ? 2 : rank >= 1 ? 1 : 0;
            b.sealTraining = rank;
            b.riskEnergyMult = 1 + rank * 0.14;
            if (rank >= 3) b.evoSeal = true;
          }
        }
      ],
      fusions: {
        primary_sub:  { id: 'primary_sub',  name: '剑引穿风矢', icon: '箭', color: '#45c8ff', desc: '风鹰剑终结刺命中敌人时，自动朝目标群齐射 3 支追踪穿风鹰矢！' },
        primary_seal: { id: 'primary_seal', name: '腿影岚风斩', icon: '岚', color: '#36dfa0', desc: 'Q 风鹰腿收招落地瞬间，爆发 360° 苍穹青蓝风刃旋风！' },
        sub_seal:     { id: 'sub_seal',     name: '双环疾风幕', icon: '迅', color: '#7df5eb', desc: '释放 Q 风鹰腿或瞬移时，同时向外喷射 6 道穿透青蓝穿风刃！' }
      }
    },

    heixi: {
      name: '黑犀侠',
      element: 'water',
      ultName: '狂瀑扎',
      playTip: '硬朗防反重装：按 1/2/3 实时拧转乾坤腰带强化流星枪、水甲盾防反与狂瀑顶。',
      tracks: [
        {
          id: 'primary', key: '1', icon: '枪', name: '流星枪', short: '流星枪', color: '#45b8ff',
          input: '普攻', useTip: '让敌人排在同一直线枪道上，一次贯穿多个目标。',
          ranks: [
            { label: '贯阵长枪', brief: '流星枪射程与枪道加宽，三段重刺射出寒水枪芒' },
            { label: '寒水连刺', brief: '每次突刺附带穿透寒水枪芒，枪击大幅增伤' },
            { label: '怒海三叉戟', brief: '【超进化】每次突刺轰出三向扇形枪芒 + 360° 怒海潮汐波', isEvo: true }
          ],
          apply: (rank, b) => {
            b.bladeArc = rank;
            b.slashDamage = 1 + rank * 0.21;
            if (rank >= 3) { b.evoBlade = true; b.slashDamage *= 1.2; }
          }
        },
        {
          id: 'sub', key: '2', icon: '盾', name: '水甲盾 · 寒涡', short: '盾 · 寒涡', color: '#6df5eb',
          input: 'E / 被动', useTip: '看到敌人出手或弹幕临近时按 E 举盾 1.2 秒触发防反与回能。',
          ranks: [
            { label: '犀首铁壁', brief: 'E 水甲盾减 CD + 最大强度 +25 + 展开护体寒水涡' },
            { label: '防反回春', brief: '水甲防反成功回血 + 护盾吸收大增 + 寒涡扩至 4m' },
            { label: '绝对防御铠', brief: '【超进化】水甲护盾冷却减半，防反/刷新喷射 4 支追踪冰枪矢', isEvo: true }
          ],
          apply: (rank, b, state) => {
            b.boomRank = rank;
            b.waterShield = rank;
            b.auraRank = Math.min(2, rank);
            if (rank === 1 && state) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
            if (rank >= 3) b.evoFortress = true;
          }
        },
        {
          id: 'seal', key: '3', icon: '顶', name: '狂瀑顶 · 狂瀑扎', short: '顶 · 狂瀑', color: '#e8eb38',
          input: 'Q / R→Q', useTip: '用 Q 霸体冲撞打断重击；发动 R 狂瀑扎后 4 秒内接 Q 享重创追击！',
          ranks: [
            { label: '狂瀑双柱', brief: 'Q 狂瀑顶减 CD 喷发 2 道水柱 + R 后 4 秒接 Q 增伤 25%' },
            { label: '铁顶破阵', brief: '3 道狂瀑水柱 + 破招回血 15 + 减伤 10% + R 后接 Q 回能' },
            { label: '镇海狂瀑域', brief: '【超进化】推阵距暴增 + R 后接 Q 增伤 50% + 极速充能', isEvo: true }
          ],
          apply: (rank, b) => {
            b.punchRank = rank;
            b.damageReduction = rank >= 2 ? 0.1 + (rank >= 3 ? 0.08 : 0) : 0;
            b.sealTraining = rank;
            b.riskEnergyMult = 1 + rank * 0.14;
            if (rank >= 3) b.evoSeal = true;
          }
        }
      ],
      fusions: {
        primary_sub:  { id: 'primary_sub',  name: '盾反冰枪浪', icon: '浪', color: '#6df5eb', desc: '水甲盾格挡反震或刷新时，立刻向四周轰出 4 支穿透寒水枪芒！' },
        primary_seal: { id: 'primary_seal', name: '贯冲潮汐斩', icon: '汐', color: '#45b8ff', desc: 'Q 狂瀑顶重撞终点瞬间，自动爆发 360° 怒海流星震波清场！' },
        sub_seal:     { id: 'sub_seal',     name: '水甲狂瀑涌', icon: '瀑', color: '#e8eb38', desc: '释放 Q 狂瀑顶时立即刷新水甲光盾并回复 12% 必杀能量！' }
      }
    },

    dihu: {
      name: '地虎侠',
      element: 'earth',
      ultName: '裂地劈',
      playTip: '虎跃爆发控场：按 1/2/3 实时拧转乾坤腰带强化裂地刀、裂地爪与裂地掌。',
      tracks: [
        {
          id: 'primary', key: '1', icon: '刀', name: '裂地刀', short: '裂地刀', color: '#f5a623',
          input: '普攻', useTip: '配合虎跃切入破甲敌群，三段双爪猛撕打出高额暴击。',
          ranks: [
            { label: '虎啸重斩', brief: '裂地刀范围扩大，三段双爪猛撕斩出金岩刀波' },
            { label: '金岩连波', brief: '每次普攻附带穿透金岩刀波，近战伤害猛增' },
            { label: '霸虎千钧斩', brief: '【超进化】双层巨幅金岩刀波 + 三段引爆 360° 裂地地震聚怪', isEvo: true }
          ],
          apply: (rank, b) => {
            b.bladeArc = rank;
            b.slashDamage = 1 + rank * 0.21;
            if (rank >= 3) { b.evoBlade = true; b.slashDamage *= 1.2; }
          }
        },
        {
          id: 'sub', key: '2', icon: '爪', name: '裂地爪 · 厚土', short: '爪 · 厚土', color: '#ffc145',
          input: 'E / 被动', useTip: '先按 E 疾扑勾扯聚怪并挂破甲，再顺势接 Q 裂地掌一网打尽。',
          ranks: [
            { label: '狂虎勾扯', brief: 'E 裂地爪减 CD 破甲升至 35% + 展开厚土流沙环' },
            { label: '裂岩眩晕', brief: '裂地爪命中触发裂地岩环眩晕回血 + 流沙环扩至 3.8m' },
            { label: '地裂岩弹雨', brief: '【超进化】虎跃落地与 E/Q 均向外喷射 4 支追踪金岩穿刺弹', isEvo: true }
          ],
          apply: (rank, b) => {
            b.boomRank = rank;
            b.earthQuake = rank;
            b.auraRank = Math.min(2, rank);
            if (rank >= 3) b.evoRanged = true;
          }
        },
        {
          id: 'seal', key: '3', icon: '掌', name: '裂地掌 · 裂地劈', short: '掌 · 裂地', color: '#ffd97a',
          input: 'Q / R→Q', useTip: '用 Q 地裂岩刺波打断预警；发动 R 裂地劈后 4 秒内接 Q 增伤回能！',
          ranks: [
            { label: '怒掌四波', brief: 'Q 裂地掌推进 4 段金岩波 + R 后 4 秒接 Q 增伤 25%' },
            { label: '震岳护身', brief: '5 段岩刺波 + 强度 +25 + 破招回血 14 + R 后接 Q 回能' },
            { label: '裂地峡谷域', brief: '【超进化】岩刺强晕 + R 后接 Q 增伤 50% + 极速充能', isEvo: true }
          ],
          apply: (rank, b, state) => {
            b.punchRank = rank;
            b.sealTraining = rank;
            b.riskEnergyMult = 1 + rank * 0.14;
            if (rank === 2 && state) { state.maxHp += 25; state.hp = Math.min(state.maxHp, state.hp + 25); }
            if (rank >= 3) b.evoSeal = true;
          }
        }
      ],
      fusions: {
        primary_sub:  { id: 'primary_sub',  name: '狂爪接裂斩', icon: '撕', color: '#ffc145', desc: 'E 裂地爪扑撕聚怪命中瞬间，自动衔接一记大范围裂地刀重劈！' },
        primary_seal: { id: 'primary_seal', name: '怒掌地震环', icon: '震', color: '#f5a623', desc: 'Q 裂地掌轰地瞬间，周身引爆 360° 霸虎裂地聚怪震波！' },
        sub_seal:     { id: 'sub_seal',     name: '虎跃岩刺雨', icon: '岩', color: '#ffd97a', desc: '释放 Q 裂地掌或腾空虎跃落地时，自动喷射 4 支追踪金岩弹！' }
      }
    },

    xueao: {
      name: '雪獒侠',
      element: 'metal',
      ultName: '震雷削',
      playTip: '极致重装雷暴：按 1/2/3 实时拧转乾坤腰带强化震雷斧、震雷棍与震雷拳。',
      tracks: [
        {
          id: 'primary', key: '1', icon: '斧', name: '震雷斧', short: '震雷斧', color: '#ffe066',
          input: '普攻', useTip: '以重斧压制正面近敌，暴击触发连锁金雷电弧清场。',
          ranks: [
            { label: '狂雷重斧', brief: '重斧弧度扩大、暴击 +20% + 暴击劈出连锁金雷电弧' },
            { label: '破防雷芒', brief: '每次挥斧斩出金雷斧芒 + 暴击升至 35% 弹射 3 敌' },
            { label: '九霄巨斧斩', brief: '【超进化】双层炽金巨幅雷芒 + 三段引爆 360° 九霄天雷环', isEvo: true }
          ],
          apply: (rank, b) => {
            b.bladeArc = rank;
            b.metalThunder = rank;
            b.slashDamage = 1 + rank * 0.21;
            if (rank >= 3) { b.evoBlade = true; b.slashDamage *= 1.2; }
          }
        },
        {
          id: 'sub', key: '2', icon: '棍', name: '震雷棍 · 獒甲', short: '棍 · 獒甲', color: '#dbeafe',
          input: 'E / 被动', useTip: '被怪群或弹幕包围时按 E 旋转大风车，一边弹飞弹幕一边转移空位。',
          ranks: [
            { label: '旋风银铠', brief: 'E 震雷棍大风车扩大 + 最大强度 +30 减伤 +12% + 雷环' },
            { label: '雷霆弹幕', brief: '大风车劈出 4 道天雷并弹飞一切弹幕 + 减伤再 +10%' },
            { label: '雷棍天网阵', brief: '【超进化】大风车持续向四周喷射追踪金雷箭矢并回能', isEvo: true }
          ],
          apply: (rank, b, state) => {
            b.boomRank = rank;
            b.auraRank = Math.min(2, rank);
            b.damageReduction = rank >= 2 ? 0.22 : rank >= 1 ? 0.12 : 0;
            if (rank === 1 && state) { state.maxHp += 30; state.hp = Math.min(state.maxHp, state.hp + 30); }
            if (rank >= 3) b.evoRanged = true;
          }
        },
        {
          id: 'seal', key: '3', icon: '拳', name: '震雷拳 · 震雷削', short: '拳 · 震雷', color: '#fbbf24',
          input: 'Q / R→Q', useTip: '敌人蓄力时按 Q 霸体打断；发动 R 震雷削后 4 秒内接 Q 享重拳爆发！',
          ranks: [
            { label: '破天双雷', brief: 'Q 震雷拳减 CD 连劈 2 道金雷柱 + R 后 4 秒接 Q 增伤 25%' },
            { label: '霸体天罚', brief: '3 道天雷柱 + 破招 2.0× 回血 14 + R 后接 Q 回能' },
            { label: '九霄裁决域', brief: '【超进化】强晕雷爆 + R 后接 Q 增伤 50% + 极速充能', isEvo: true }
          ],
          apply: (rank, b) => {
            b.punchRank = rank;
            b.sealTraining = rank;
            b.riskEnergyMult = 1 + rank * 0.18;
            if (rank >= 3) b.evoSeal = true;
          }
        }
      ],
      fusions: {
        primary_sub:  { id: 'primary_sub',  name: '风车劈雷斧', icon: '霆', color: '#ffe066', desc: 'E 震雷棍大风车旋转期间，自动向四周挥出穿透金雷斧芒！' },
        primary_seal: { id: 'primary_seal', name: '雷拳九霄斩', icon: '霄', color: '#fbbf24', desc: 'Q 震雷拳轰击落地瞬间，自动触发 360° 震雷斧环形雷爆！' },
        sub_seal:     { id: 'sub_seal',     name: '五雷轰顶网', icon: '雷', color: '#dbeafe', desc: '释放 Q 震雷拳时额外劈落 5 道连锁九霄天雷并回复 12% 能量！' }
      }
    }
  };

  // Backwards-friendly alias for HUD/toast skill titles & combat tips
  const HERO_TRAINING = {
    yanlong:  { name: '炎龙侠', element: 'fire',  weapon: '烈焰刀', side: '烈焰镖', q: '火焰拳', ult: '封魔斩', play: '在怪群边缘挥刀，按 E 投镖拉扯清远怪，Q 火焰拳打断蓄力；有晶能随时按 1/2/3 拧乾坤转轮！' },
    fengying: { name: '风鹰侠', element: 'wood',  weapon: '风鹰剑', side: '风鹰弩', q: '风鹰腿', ult: '穿风刺', play: '移动中用 E 风鹰弩穿透敌群，Space 瞬移拉距，Q 风鹰腿追击破招；按 1/2/3 拧乾坤转轮！' },
    heixi:    { name: '黑犀侠', element: 'water', weapon: '流星枪', side: '水甲盾', q: '狂瀑顶', ult: '狂瀑扎', play: '敌人出手前按 E 举水甲盾防反，再用流星枪贯穿与 Q 狂瀑顶破阵；按 1/2/3 拧乾坤转轮！' },
    dihu:     { name: '地虎侠', element: 'earth', weapon: '裂地刀', side: '裂地爪', q: '裂地掌', ult: '裂地劈', play: '虎跃越过包围，按 E 裂地爪勾扯破甲，再接 Q 裂地掌震晕全场；按 1/2/3 拧乾坤转轮！' },
    xueao:    { name: '雪獒侠', element: 'metal', weapon: '震雷斧', side: '震雷棍', q: '震雷拳', ult: '震雷削', play: '重斧压制近敌，被围按 E 震雷棍大风车弹飞弹幕，蓄力时 Q 震雷拳破招；按 1/2/3 拧转轮！' },
    emperor:  { name: '帝皇侠', element: 'light', weapon: '极光剑', side: '五行极光盾', q: '帝皇战戟·天罚', ult: '五圣必杀·帝皇降魔歼灭斩', play: '五行主宰终极形态！Space 光影折跃贯敌，E 五行极光盾吸弹反激光，Q 战戟裂空唤五行圣枪，R 1.3 秒时停五圣锁杀！' }
  };

  function getHeroWheel(heroId) {
    return HERO_WHEELS[heroId] || HERO_WHEELS.yanlong;
  }

  function createEmptyBuild() {
    return {
      // Qiankun Belt Wheel (3 tracks × 3 ranks + Dual-Track Lv.2 Fusions)
      wheelRanks: { primary: 0, sub: 0, seal: 0 },
      fusions: { primary_sub: false, primary_seal: false, sub_seal: false },
      primaryEvo: null,
      charges: 0,
      maxCharges: 3,
      totalChargesSpent: 0,

      // Unified combat property flags consumed by game.js & combat-system.js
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
      sealTraining: 0
    };
  }

  function addWheelCharge(build, amount = 1) {
    if (!build) return { added: 0, overflow: amount };
    const before = build.charges || 0;
    const cap = build.maxCharges || 3;
    const next = Math.min(cap, before + amount);
    build.charges = next;
    return { added: next - before, overflow: Math.max(0, before + amount - cap) };
  }

  function canUpgradeTrack(build, trackId) {
    if (!build || !build.wheelRanks) return false;
    if ((build.charges || 0) <= 0) return false;
    const cur = build.wheelRanks[trackId] || 0;
    return cur < 3;
  }

  function hasAnyUpgradableTrack(build) {
    if (!build || !build.wheelRanks) return false;
    return build.wheelRanks.primary < 3 || build.wheelRanks.sub < 3 || build.wheelRanks.seal < 3;
  }

  function upgradeTrack(heroId, trackId, build, state) {
    const wheel = getHeroWheel(heroId);
    const track = wheel.tracks.find(t => t.id === trackId);
    if (!track || !canUpgradeTrack(build, trackId)) return { ok: false };

    const newRank = (build.wheelRanks[trackId] || 0) + 1;
    build.wheelRanks[trackId] = newRank;
    build.charges = Math.max(0, (build.charges || 0) - 1);
    build.totalChargesSpent = (build.totalChargesSpent || 0) + 1;
    build.ranks[trackId] = newRank;

    track.apply(newRank, build, state);

    const isEvolution = newRank === 3;
    if (isEvolution && !build.primaryEvo) build.primaryEvo = trackId;

    // Check newly unlocked Dual-Track Lv.2 Skill Combo Fusions!
    const newlyUnlockedFusions = [];
    const r = build.wheelRanks;
    const checks = [
      ['primary_sub',  r.primary >= 2 && r.sub >= 2],
      ['primary_seal', r.primary >= 2 && r.seal >= 2],
      ['sub_seal',     r.sub >= 2 && r.seal >= 2]
    ];
    for (const [fKey, met] of checks) {
      if (met && !build.fusions[fKey]) {
        build.fusions[fKey] = true;
        if (wheel.fusions[fKey]) newlyUnlockedFusions.push(wheel.fusions[fKey]);
      }
    }

    const rankInfo = track.ranks[newRank - 1];
    return { ok: true, track, newRank, rankInfo, isEvolution, newlyUnlockedFusions };
  }

  function getActiveFusions(heroId, build) {
    const wheel = getHeroWheel(heroId);
    const out = [];
    for (const key of ['primary_sub', 'primary_seal', 'sub_seal']) {
      if (build.fusions && build.fusions[key] && wheel.fusions[key]) {
        out.push(wheel.fusions[key]);
      }
    }
    return out;
  }

  function getAllFusionStatuses(heroId, build) {
    const wheel = getHeroWheel(heroId);
    const r = (build && build.wheelRanks) || { primary: 0, sub: 0, seal: 0 };
    const pairs = [
      { key: 'primary_sub',  a: 'primary', b: 'sub' },
      { key: 'primary_seal', a: 'primary', b: 'seal' },
      { key: 'sub_seal',     a: 'sub',     b: 'seal' }
    ];
    return pairs.map(pair => {
      const f = wheel.fusions[pair.key];
      const ta = wheel.tracks.find(t => t.id === pair.a);
      const tb = wheel.tracks.find(t => t.id === pair.b);
      const active = !!(build && build.fusions && build.fusions[pair.key]);
      const progress = Math.min(2, r[pair.a] || 0) + Math.min(2, r[pair.b] || 0);
      return {
        ...f,
        active,
        status: active ? 'active' : progress >= 3 ? 'ready' : 'locked',
        reqLabel: `${ta.short} Lv.2 + ${tb.short} Lv.2`,
        progress
      };
    });
  }

  function getBuildSummaryChips(heroId, build) {
    const wheel = getHeroWheel(heroId);
    const chips = [];
    for (const track of wheel.tracks) {
      const r = (build && build.wheelRanks && build.wheelRanks[track.id]) || 0;
      if (r <= 0) continue;
      chips.push({
        icon: track.icon,
        name: track.name,
        rank: r,
        isEvo: r >= 3,
        desc: track.ranks[r - 1].brief
      });
    }
    for (const f of getActiveFusions(heroId, build)) {
      chips.push({
        icon: f.icon,
        name: `连携 · ${f.name}`,
        rank: 0,
        isFusion: true,
        desc: f.desc
      });
    }
    return chips;
  }

  window.YanlongUpgrades = {
    ELEMENTS,
    HERO_WHEELS,
    HERO_TRAINING,
    CATALOG: [],
    getHeroWheel,
    createEmptyBuild,
    addWheelCharge,
    canUpgradeTrack,
    hasAnyUpgradableTrack,
    upgradeTrack,
    getActiveFusions,
    getAllFusionStatuses,
    getBuildSummaryChips
  };
})();
