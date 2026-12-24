(() => {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- 1. Hard Balance Caps (single source of truth across combat-system, upgrades & game.js) ----
  const CAPS = {
    power: 1.95,
    hasteFloor: 0.78,
    area: 1.48,
    damageReduction: 0.38,
    activeArmorDrCap: 0.70,
    shieldCdFloor: 7.0,
    shieldAbsorbBase: 36,
    shieldAbsorbPerRank: 12
  };

  // ---- 2. Five-Hero + Emperor Innate 3-Tier Elemental Passives ----
  // Auto-awakens at LV.1 (Tier 1) -> LV.4 (Tier 2) -> LV.7 (Tier 3)!
  const HERO_PASSIVES = {
    yanlong: {
      name: '灼魂 · 烈焰',
      element: 'fire',
      color: '#ff6238',
      statusKey: 'burn',
      statusLabel: '灼烧',
      tiers: [
        '1阶：命中附加【灼烧】持续掉血',
        '2阶：对【灼烧】敌人全伤害 +25%',
        '3阶：击杀【灼烧】敌人触发烈焰殉爆'
      ]
    },
    fengying: {
      name: '疾印 · 穿风',
      element: 'wood',
      color: '#36dfa0',
      statusKey: 'wind',
      statusLabel: '疾风',
      tiers: [
        '1阶：命中叠【疾风】每层+4%移速与暴击',
        '2阶：≥4层疾风时每 3 击射出穿透风刃',
        '3阶：击杀敌人缩短瞬步冷却 0.45 秒'
      ]
    },
    heixi: {
      name: '激流 · 镇海',
      element: 'water',
      color: '#42b8ff',
      statusKey: 'wet',
      statusLabel: '湿润',
      tiers: [
        '1阶：命中附加【湿润】减速 28%',
        '2阶：对【湿润】敌人伤害 +25% 且减伤 +8%',
        '3阶：击杀【湿润】敌人激起寒水溅射清弹幕'
      ]
    },
    dihu: {
      name: '裂甲 · 怒土',
      element: 'earth',
      color: '#f5a623',
      statusKey: 'vuln',
      statusLabel: '破甲',
      tiers: [
        '1阶：终结斩与技能命中附加【破甲】+22%易伤',
        '2阶：对【破甲】敌人暴击率额外 +22%',
        '3阶：击杀【破甲】敌人引发微型岩震聚怪'
      ]
    },
    xueao: {
      name: '感电 · 震雷',
      element: 'metal',
      color: '#ffe066',
      statusKey: 'shock',
      statusLabel: '感电',
      tiers: [
        '1阶：命中附加【感电】持续 3 秒',
        '2阶：重击【感电】敌人必引爆 2 敌连锁金雷',
        '3阶：击杀【感电】敌人劈落九霄天雷'
      ]
    },
    emperor: {
      name: '五行归一 · 帝皇光域',
      element: 'light',
      color: '#fff08a',
      statusKey: 'burn',
      statusLabel: '极光',
      tiers: [
        '终极：三段五行极光剑气、常驻 35% 霸体减伤、五圣必杀时停裁决',
        '终极：三段五行极光剑气、常驻 35% 霸体减伤、五圣必杀时停裁决',
        '终极：三段五行极光剑气、常驻 35% 霸体减伤、五圣必杀时停裁决'
      ]
    }
  };

  function getPassiveTier(level) {
    if (level >= 7) return 3;
    if (level >= 4) return 2;
    return 1;
  }

  function getHeroPassive(heroId, level = 1) {
    const def = HERO_PASSIVES[heroId] || HERO_PASSIVES.yanlong;
    const tier = heroId === 'emperor' ? 3 : getPassiveTier(level);
    return { ...def, tier, activeDesc: def.tiers[tier - 1] };
  }

  // ---- 3. Unified CombatStats Calculator (Wheel + Solar Overclock + Shenshan Skill Tree + Smooth Auto-Level!) ----
  function computeStats(heroCfg, build, state, talentBonuses, comboTier) {
    const b = build;
    const p = state.player;
    const tb = talentBonuses || {};
    const hid = state.emperorActive ? 'emperor' : state.heroId;
    const tier = getPassiveTier(state.level);
    const passiveDr = (hid === 'heixi' && tier >= 2) ? 0.08 : (hid === 'emperor' ? 0.35 : 0);

    // Smooth auto-level baseline scaling (tightened to prevent raw stat inflation over build synergy)
    const levelPower = 1 + Math.max(0, (state.level || 1) - 1) * 0.02;

    // Solar Overclock (晨曦超频: positive reward when Solar >= threshold, never forces de-transform!)
    const ocThreshold = tb.overclockThreshold || 70;
    const isOverclocked = state.emperorActive || ((state.solar || 0) >= ocThreshold);
    const ocPower = state.emperorActive ? 1.28 : (isOverclocked ? 1.10 : 1.0);
    const ocHaste = state.emperorActive ? 0.88 : (isOverclocked ? 0.93 : 1.0);

    // 1) Power multiplier (scales basic, E, Q, R, passive weapons & fusions!)
    const rawCombo = typeof state.comboHits === 'number' ? state.comboHits : (state.combo || 0);
    const comboStacks = Math.min(6, Math.floor(rawCombo / 10));
    const comboPowerMult = (b.comboFury > 0) ? (1 + comboStacks * 0.05 * b.comboFury) : 1.0;
    const missingHpRatio = (state.maxHp > 0 && typeof state.hp === 'number')
      ? clamp(1 - state.hp / state.maxHp, 0, 0.85)
      : 0;
    const lowHpPowerMult = (b.lowHpFury > 0) ? (1 + missingHpRatio * 0.65 * b.lowHpFury) : 1.0;
    const rawPower =
      (b.powerMult || 1.0) *
      levelPower *
      ocPower *
      (tb.damageMult || 1.0) *
      (b.riskDmgMult || 1.0) *
      comboPowerMult *
      lowHpPowerMult;
    const power = Math.min(CAPS.power, rawPower);

    // 2) Basic slash mastery multiplier
    const slashPower = Math.min(1.68, (b.slashDamage || 1.0) * (state.emperorActive ? 1.15 : 1.0));

    // 3) Global Haste / Cooldown multiplier (lower = faster)
    const rawHaste =
      (comboTier ? comboTier.hasteMult : 1.0) *
      ocHaste *
      (b.hasteMult || 1.0) *
      (b.bladeArc >= 3 ? 0.90 : 1.0) *
      (b.woodWind >= 2 ? 0.90 : 1.0) *
      (b.riskHasteMult || 1.0);
    const haste = Math.max(CAPS.hasteFloor, rawHaste);

    // 4) Skill Cooldown multiplier (+65% base cooldown & 0.95 floor so E/Q skills require real tactical pacing)
    const cdMult = Math.max(0.95, 1.65 * (b.hasteMult || 1.0) * (b.riskCdMult || 1.0) * (b.skillCdMult || 1.0));

    // 5) Area / Range multiplier
    const rawArea = (b.areaMult || 1.0) * (tb.areaMult || 1.0) * (state.emperorActive ? 1.28 : 1.0);
    const area = Math.min(CAPS.area, rawArea);

    // 6) Move speed
    const windBonus = hid === 'fengying' ? (p.windStacks || 0) * 0.04 : 0;
    const moveSpeed =
      heroCfg.speed *
      (1 + (b.woodWind || 0) * 0.1 + windBonus) *
      (b.riskMoveMult || 1.0) *
      (b.moveMult || 1.0) *
      (tb.moveMult || 1.0) *
      (state.emperorActive ? 1.15 : 1.0);

    // 7) Crit chance (with Zen Crit Burst, Combo Fury & Grandmaster Xueao!)
    const windCrit = hid === 'fengying' ? (p.windStacks || 0) * 0.04 : 0;
    const comboCrit = (b.comboFury > 0) ? (comboStacks * 0.06 * b.comboFury) : 0;
    const zenGuaranteedCrit = (tb.zenCritBurst && (state.zenTimer > 0 || (state.zenSlowTimer || 0) > 0)) ? 1.0 : 0;
    const gmXueaoCrit = tb.gmXueao ? 0.20 : 0;
    const critChance = clamp(
      (b.metalThunder >= 2 ? 0.35 : b.metalThunder >= 1 ? 0.20 : 0) +
      (b.riskCritBonus || 0) +
      (b.bonusCrit || 0) +
      comboCrit +
      windCrit +
      gmXueaoCrit +
      zenGuaranteedCrit +
      (state.emperorActive ? 0.35 : 0),
      0, 1
    );
    const critMult = 1.75 + (b.critMultBonus || 0);

    // 8) Damage reduction
    const rawDr = (b.damageReduction || 0) + passiveDr;
    const damageReduction = clamp(rawDr, 0, CAPS.damageReduction);

    // 9) Energy gain & Magnet (tightened so R Ultimate feels earned rather than spammable)
    const ocEnergy = isOverclocked ? (tb.gmYanlong ? 1.25 : 1.08) : 1.0;
    const gmXueaoEnergy = tb.gmXueao ? 1.18 : 1.0;
    const energyMult =
      0.56 *
      (heroCfg.energyGainMult || 1.0) *
      (tb.energyMult || 1.0) *
      (comboTier ? comboTier.energyMult : 1.0) *
      (b.riskEnergyMult || 1.0) *
      ocEnergy *
      gmXueaoEnergy *
      (1 + (b.metalThunder >= 3 ? 0.15 : 0));

    const magnetR = 5.6 + (b.woodWind || 0) * 1.1 + (b.magnetBonus || 0) + (tb.bonusMagnet || 0);

    return {
      power,
      rawPower,
      powerCapped: rawPower >= CAPS.power - 0.001,
      slashPower,
      haste,
      hasteCapped: rawHaste <= CAPS.hasteFloor + 0.001,
      cdMult,
      area,
      areaCapped: rawArea >= CAPS.area - 0.001,
      moveSpeed,
      critChance,
      critMult,
      damageReduction,
      drCapped: rawDr >= CAPS.damageReduction - 0.001,
      energyMult,
      magnetR,
      passiveTier: tier,
      isOverclocked,
      overclockThreshold: ocThreshold,
      fusionMult: tb.fusionMult || 1.0
    };
  }

  // ---- 4. O(N) SpatialHashGrid for 60+ Simultaneous Enemies at 60 FPS ----
  class SpatialHashGrid {
    constructor(cellSize = 3.2) {
      this.cellSize = cellSize;
      this.cells = new Map();
    }

    clear() { this.cells.clear(); }

    _key(cx, cz) { return ((cx + 512) << 11) | (cz + 512); }

    insert(entity) {
      const cx = Math.floor(entity.x / this.cellSize);
      const cz = Math.floor(entity.z / this.cellSize);
      const k = this._key(cx, cz);
      let bucket = this.cells.get(k);
      if (!bucket) { bucket = []; this.cells.set(k, bucket); }
      bucket.push(entity);
    }

    queryNeighbors(x, z, outList) {
      outList.length = 0;
      const cx = Math.floor(x / this.cellSize);
      const cz = Math.floor(z / this.cellSize);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const bucket = this.cells.get(this._key(cx + ox, cz + oz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) outList.push(bucket[i]);
        }
      }
      return outList;
    }
  }

  // ---- 5. Per-Source Damage Tracker for End-of-Run Build Verification ----
  const SOURCE_META = {
    basic:     { label: '主武器普攻', color: '#ff8a38' },
    skillE:    { label: 'E 副武装技', color: '#38bdf8' },
    skillQ:    { label: 'Q 封印重技', color: '#fbbf24' },
    skillR:    { label: 'R 必杀光帖', color: '#f43f5e' },
    passive:   { label: '被动/副武',  color: '#34d399' },
    element:   { label: '连携/异常',  color: '#c084fc' }
  };

  function createDamageTracker() {
    const totals = { basic: 0, skillE: 0, skillQ: 0, skillR: 0, passive: 0, element: 0 };
    return {
      reset() { for (const k of Object.keys(totals)) totals[k] = 0; },
      record(source, amount) {
        if (!amount || amount <= 0) return;
        const key = totals[source] !== undefined ? source : 'basic';
        totals[key] += amount;
      },
      getSummary(elapsedSec = 1) {
        const total = Object.values(totals).reduce((s, v) => s + v, 0);
        const safeSec = Math.max(1, elapsedSec);
        return Object.entries(totals)
          .filter(([, v]) => v > 0)
          .map(([key, value]) => ({
            key,
            label: SOURCE_META[key].label,
            color: SOURCE_META[key].color,
            damage: Math.round(value),
            dps: Math.round(value / safeSec),
            pct: total > 0 ? Math.round((value / total) * 100) : 0
          }))
          .sort((a, b) => b.damage - a.damage);
      }
    };
  }

  window.ArmorCombat = {
    CAPS,
    HERO_PASSIVES,
    getPassiveTier,
    getHeroPassive,
    computeStats,
    SpatialHashGrid,
    createDamageTracker
  };
})();
