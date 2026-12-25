const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadModule(relPath, sandbox) {
  const code = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: relPath });
}

function makeSandbox() {
  const store = new Map();
  const win = {
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    }
  };
  win.window = win;
  return win;
}

const sb = makeSandbox();
loadModule('src/upgrades.js', sb);
loadModule('src/base.js', sb);
loadModule('src/combat-system.js', sb);
loadModule('src/armor-roster.js', sb);
loadModule('src/armor-extra.js', sb);
loadModule('src/armor-emperor.js', sb);

const U = sb.YanlongUpgrades;
const B = sb.LightShadowBase;
const C = sb.ArmorCombat;
const R = sb.ArmorRoster;
const HEROES = ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao', 'emperor'];

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

function healthyState() {
  return { hp: 110, maxHp: 110, energy: 30, maxEnergy: 150 };
}

function snapshotFields(build, fields) {
  const snap = {};
  for (const f of fields) snap[f] = build[f];
  return snap;
}

console.log('Running Tri-Line (武装 / 五行 / 支援) roguelite card system tests...');

test('卡池结构：6 英雄 × 4 流派 × 6 张武装卡 + 5 张五行卡 + 10 张支援卡，无共鸣卡', () => {
  assert.equal(U.ART_CARDS.length, 144);
  assert.equal(U.WUXING_CARDS.length, 5);
  assert.equal(U.SUPPORT_CARDS.length, 10);
  assert.equal(U.CATALOG.length, 159);
  for (const hid of HEROES) {
    const styles = U.ART_STYLES[hid];
    assert.equal(styles.length, 4, `${hid} 4 流派`);
    for (const st of styles) {
      assert.equal(st.cards.length, 6, `${hid}/${st.key} 6 张`);
      assert.equal(st.cards.map(c => c.tier).join(','), '1,2,2,2,3,3', `${hid}/${st.key} 阶序 1/2/2/2/3/3`);
    }
  }
  assert.equal(U.CATALOG.filter(c => c.isResonance).length, 0, '共鸣不再是卡');
  assert.equal(U.CATALOG.filter(c => c.category === 'signature_evo').length, 0, '旧公用进化已删除');
  assert.equal(U.CATALOG.filter(c => c.category === 'rescue').length, 0, '旧救急池已删除');
});

test('卡面规范：名称 2-4 字、效果文案非空、每张卡都标注 hook', () => {
  for (const c of U.CATALOG) {
    assert.ok(c.id && c.name && c.tag && c.icon && c.color, `${c.id} 基础字段齐全`);
    const nameLen = [...c.name].length;
    assert.ok(nameLen >= 2 && nameLen <= 4, `${c.id} 名称「${c.name}」2-4 字`);
    const effect = Array.isArray(c.ranks) ? c.ranks.join('') : c.effect;
    assert.ok(effect && effect.length > 0 && !/undefined|NaN/.test(effect), `${c.id} 效果文案有效`);
    assert.ok(c.hook && c.hook.length > 0, `${c.id} 标注了 hook`);
  }
});

test('每张卡都必须真的改变构筑（杜绝“卡面是假的”）', () => {
  for (const c of U.CATALOG) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    U.ensureWuxing(build, c.heroId || 'yanlong');
    const before = JSON.stringify(build);
    const res = U.applyCardChoice(c.heroId || 'yanlong', c, build, state, { source: 'level' });
    assert.equal(res.ok, true, `${c.id} 可应用`);
    const after = JSON.stringify(build);
    const stateChanged = !!(c.isSupply || c.id === 'sup_burn');
    assert.ok(after !== before || stateChanged, `${c.id} 必须改变构筑或状态`);
  }
});

test('卡牌禁止写入纯乘区字段（BANNED_BUILD_FIELDS 动态校验）', () => {
  for (const c of U.CATALOG) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    U.ensureWuxing(build, c.heroId || 'yanlong');
    const before = snapshotFields(build, U.BANNED_BUILD_FIELDS);
    const maxHpBefore = state.maxHp;
    U.applyCardChoice(c.heroId || 'yanlong', c, build, state, { source: 'level' });
    for (const f of U.BANNED_BUILD_FIELDS) {
      assert.equal(build[f], before[f], `${c.id} 不得改动乘区字段 ${f}`);
    }
    assert.ok(state.maxHp >= maxHpBefore, `${c.id} 不得降低生命上限`);
  }
});

test('首次发牌是流派定型（4 选 3），定型后每轮固定三条线各一张', () => {
  for (const hid of HEROES) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    const first = U.rollOffer(hid, build, state, { rng: () => 0.2 });
    assert.equal(first.mode, 'style');
    assert.equal(first.choices.length, 3);
    assert.ok(first.choices.every(c => c.line === 'art' && c.tier === 1 && c.isStyleLock));
    assert.equal(new Set(first.choices.map(c => c.id)).size, 3, '三张定型卡互不相同');
    assert.ok(first.choices.every(c => c.icon && c.color && c.styleLabel), '定型卡带图标/颜色/流派名');

    const lock = U.applyCardChoice(hid, first.choices[0], build, state, { source: 'evo_box' });
    assert.equal(lock.ok, true);
    assert.equal(lock.isStyleLock, true);
    assert.ok(build.artStyle && build.artStyleLabel);

    const second = U.rollOffer(hid, build, state, { rng: () => 0.2 });
    assert.equal(second.mode, 'mixed');
    assert.equal(second.choices.length, 3);
    assert.equal(second.choices.map(c => c.line).join(','), 'art,wuxing,support');
    assert.ok(second.choices.every(c => !c.isFull), '三条线此时都有候选');
    assert.ok(second.choices.every(c => c.effectText && c.effectText.length > 0), '每张卡都有当前阶文案');
  }
});

test('武装线只出已锁定流派（进阶 3 → 终极 2），耗尽后由其他线补位、永远 3 张真卡', () => {
  for (const hid of HEROES) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    const style = U.ART_STYLES[hid][0];
    U.applyCardChoice(hid, style.cards[0], build, state, { source: 'evo_box' });

    const tier2 = U.getAvailableCards('art', hid, build, state);
    assert.equal(tier2.length, 3);
    assert.ok(tier2.every(c => c.tier === 2 && c.styleKey === style.key));

    U.applyCardChoice(hid, tier2[0], build, state, { source: 'level' });
    U.applyCardChoice(hid, tier2[1], build, state, { source: 'level' });
    const tier2c = U.getAvailableCards('art', hid, build, state);
    assert.equal(tier2c.length, 1);
    assert.equal(tier2c[0].id, tier2[2].id);

    U.applyCardChoice(hid, tier2c[0], build, state, { source: 'level' });
    const tier3 = U.getAvailableCards('art', hid, build, state);
    assert.equal(tier3.length, 2);
    assert.ok(tier3.every(c => c.tier === 3));

    U.applyCardChoice(hid, tier3[0], build, state, { source: 'level' });
    U.applyCardChoice(hid, tier3[1], build, state, { source: 'level' });
    assert.equal(U.getAvailableCards('art', hid, build, state).length, 0, '流派满阶后武装线为空');

    // 关键：武装线耗尽后，offer 仍然是 3 张真卡（由五行/支援补位），不再出现「只剩两张」
    const offer = U.rollOffer(hid, build, state, { rng: () => 0.4 });
    assert.equal(offer.choices.length, 3);
    assert.ok(offer.choices.every(c => !c.isFull), `${hid} 满阶后仍给 3 张真卡`);
    assert.equal(new Set(offer.choices.map(c => c.id)).size, 3, '三张互不重复');
  }
});

test('分技能冷却缩减：单项可叠、合计封顶 35%', () => {
  const build = U.createEmptyBuild();
  const state = healthyState();
  U.applyCardChoice('yanlong', 'sup_cdr_e', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'sup_cdr_e', build, state, { source: 'level' });
  assert.ok(Math.abs(U.getCooldownCut(build, 'e') - 0.30) < 1e-6);
  const over = U.applyCardChoice('yanlong', 'sup_cdr_e', build, state, { source: 'level' });
  assert.equal(over.ok, false, '满级后不可再叠');

  U.applyCardChoice('yanlong', 'sup_cdr_q', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'sup_cdr_q', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'sup_cdr_dash', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'sup_cdr_r', build, state, { source: 'level' });
  const sum = U.getCooldownSummary(build);
  assert.ok(sum.total <= U.CDR_CAP + 1e-6, '合计不超过 35%');
  assert.ok(sum.capped, '已封顶标记');
  assert.ok(Math.abs(sum.total - U.CDR_CAP) < 1e-6, '超出部分按比例压缩到上限');
});

test('五行：本命元素自带一阶，两行相生自动觉醒共鸣（5 个共鸣全部可达）', () => {
  const pairs = [
    { hero: 'yanlong', el: 'wood', flag: 'resWoodFire', resId: 'res_wood_fire' },
    { hero: 'yanlong', el: 'earth', flag: 'resFireEarth', resId: 'res_fire_earth' },
    { hero: 'dihu', el: 'metal', flag: 'resEarthMetal', resId: 'res_earth_metal' },
    { hero: 'xueao', el: 'water', flag: 'resMetalWater', resId: 'res_metal_water' },
    { hero: 'heixi', el: 'wood', flag: 'resWaterWood', resId: 'res_water_wood' }
  ];
  for (const p of pairs) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    U.ensureWuxing(build, p.hero);
    assert.equal(build.wuxing[U.HERO_INNATE_ELEMENT[p.hero]], 1, '本命元素一阶');
    const res = U.applyCardChoice(p.hero, `wx_${p.el}`, build, state, { source: 'level' });
    assert.equal(res.ok, true);
    assert.equal(build[p.flag], true, `${p.resId} 自动觉醒`);
    assert.ok(res.activatedResonances.some(r => r.id === p.resId), '返回觉醒列表供 UI 提示');
  }
  const emp = U.createEmptyBuild();
  U.ensureWuxing(emp, 'emperor');
  const activated = U.syncResonances(emp, 'emperor');
  assert.equal(activated.length, 5, '帝皇五行合一：五个共鸣开局全部觉醒');
});

test('五行卡 3 阶且满阶后不再出现；满级卡无法被应用', () => {
  const build = U.createEmptyBuild();
  const state = healthyState();
  for (let i = 1; i <= 3; i++) {
    const r = U.applyCardChoice('yanlong', 'wx_fire', build, state, { source: 'level' });
    assert.equal(r.ok, true);
    assert.equal(r.newRank, i);
  }
  assert.equal(U.getAvailableCards('wuxing', 'yanlong', build, state).some(c => c.id === 'wx_fire'), false);
  const over = U.applyCardChoice('yanlong', 'wx_fire', build, state, { source: 'level' });
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'maxed');
  assert.equal(build.wxFire, 3);
  assert.equal(build.wxFireBurst, true);
  assert.equal(build.wxFirePyre, true);
});

test('支援线：低血量只出补给，补给只回血不加属性；契约代价写入可见字段', () => {
  const build = U.createEmptyBuild();
  const hurt = { hp: 30, maxHp: 110, energy: 20, maxEnergy: 150 };
  const lowPool = U.getAvailableCards('support', 'yanlong', build, hurt);
  assert.equal(lowPool.length, 1);
  assert.equal(lowPool[0].id, 'sup_supply');

  const res = U.applyCardChoice('yanlong', 'sup_supply', build, hurt, { source: 'level' });
  assert.equal(res.ok, true);
  assert.equal(res.isSupply, true);
  assert.equal(hurt.hp, 30 + Math.round(110 * 0.4));
  assert.equal(Object.keys(build.artFlags).length, 0, '补给不加任何机制');
  assert.equal(build.killHeal + build.killEnergy + build.killCdRefund + build.dashNova + build.magnetBonus, 0, '补给不加属性');
  assert.equal(build.totalPicks, 1);

  const healthy = healthyState();
  const okPool = U.getAvailableCards('support', 'yanlong', build, healthy);
  assert.equal(okPool.some(c => c.isSupply), false, '健康时不提供补给');

  const war = U.applyCardChoice('yanlong', 'sup_war', build, healthy, { source: 'level' });
  assert.equal(war.isRisk, true);
  assert.ok(build.riskEnemySpeedMult > 1, '契约代价写入敌速倍率');
  assert.ok(build.killEnergy > 0 && build.killCdRefund > 0);

  const burn = U.applyCardChoice('yanlong', 'sup_burn', build, healthy, { source: 'level' });
  assert.equal(burn.ok, true);
  assert.equal(healthy.maxEnergy, Math.round(150 * 0.7));
  assert.equal(build.artFlags.qBlast, true);
});

test('重抽：每局 2 次、无替代候选时不消耗、三条线各自在本线内换', () => {
  const build = U.createEmptyBuild();
  const state = healthyState();
  const offer = U.rollOffer('yanlong', build, state, { rng: () => 0.1 });
  const ids = offer.choices.map(c => c.id);
  const r1 = U.rerollOffer('yanlong', build, state, offer, { rng: () => 0.1 });
  assert.equal(r1.ok, true);
  assert.equal(build.rerollsLeft, 1);
  assert.equal(r1.offer.mode, 'style');
  assert.ok(r1.offer.choices.some(c => !ids.includes(c.id)), '重抽换出第 4 个流派');

  const r2 = U.rerollOffer('yanlong', build, state, r1.offer, { rng: () => 0.5 });
  assert.equal(r2.ok, true);
  assert.equal(build.rerollsLeft, 0);
  const r3 = U.rerollOffer('yanlong', build, state, r2.offer, { rng: () => 0.5 });
  assert.equal(r3.ok, false);
  assert.equal(r3.reason, 'no-rerolls');
});

test('跳过按能量上限百分比结算，不会因上限 150 而倒扣', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110, energy: 120, maxEnergy: 150 };
  const res = U.skipOffer(build, state, 25);
  assert.equal(res.ok, true);
  assert.equal(res.energyAdded, 38);
  assert.equal(state.energy, 150, '封顶在 maxEnergy');
});

test('整局 7 选模拟（6 英雄）产出干净数值', () => {
  const tb = B.getTalentBonuses(B.loadSave(), 'yanlong');
  for (const hid of HEROES) {
    const build = U.createEmptyBuild();
    const state = healthyState();
    for (let i = 0; i < 7; i++) {
      const src = i % 2 === 0 ? 'evo_box' : 'level';
      const offer = U.rollOffer(hid, build, state, { source: src, rng: () => 0.15 + i * 0.1 });
      const pick = offer.choices.find(c => !c.isFull);
      assert.ok(pick, `${hid} 第 ${i + 1} 轮有可选卡`);
      const res = U.applyCardChoice(hid, pick, build, state, { source: src });
      assert.equal(res.ok, true);
    }
    assert.equal(build.totalPicks, 7);
    assert.ok(build.artStyle, `${hid} 已定型`);
    assert.equal(U.getBuildSummaryChips(hid, build).length, 7);
    const stats = C.computeStats(R.HEROES[hid], build, { level: 6, solar: 70, comboHits: 0, player: {} }, tb, null);
    assert.ok(Number.isFinite(stats.power) && Number.isFinite(stats.critChance) && Number.isFinite(stats.moveSpeed));
  }
});

test('帝皇觉醒条件：流派终极 或（武装≥2 且已有共鸣）', () => {
  const build = U.createEmptyBuild();
  const state = healthyState();
  assert.equal(U.hasEmperorEvolutionReady(build), false);
  const style = U.ART_STYLES.yanlong[0];
  U.applyCardChoice('yanlong', style.cards[0], build, state, { source: 'evo_box' });
  U.applyCardChoice('yanlong', style.cards[1], build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'wx_wood', build, state, { source: 'level' });
  assert.equal(build.resWoodFire, true);
  assert.equal(U.hasEmperorEvolutionReady(build), true);
});

console.log(`All ${passed} tri-line card tests passed!`);
