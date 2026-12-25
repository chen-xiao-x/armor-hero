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

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Upgrade Integration (Plan A), Shenshan Skill Tree & CombatSystem tests...');

test('三线卡池与旧池彻底解耦：6 英雄各 4 流派 × 6 张武装卡，无旧公用进化/救急/战术池', () => {
  for (const hid of ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao', 'emperor']) {
    const styles = U.ART_STYLES[hid];
    assert.equal(styles.length, 4, `${hid} 4 流派`);
    assert.equal(U.ART_CARDS.filter(c => c.heroId === hid).length, 24, `${hid} 24 张专属武装卡`);
  }
  assert.equal(U.SIGNATURE_EVOLUTIONS, undefined, '旧公用进化池已移除');
  assert.equal(U.RESCUE_CARDS, undefined, '旧救急池已移除');
  assert.equal(U.TACTICAL_CARDS, undefined, '旧战术池已移除');
  assert.equal(U.WUXING_RESONANCES.length, 5);
  assert.equal(U.rollEqualCategoryOffer, undefined, '旧同品类发牌入口已移除');
});

test('三线发牌流程：定型 → 混合三线 → 共鸣自动觉醒 → 满阶占位', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110, energy: 35, maxEnergy: 150 };
  assert.equal(build.unlockedE, true);
  assert.equal(build.unlockedQ, true);
  assert.equal(build.rerollsLeft, 2);

  const first = U.rollOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.1 });
  assert.equal(first.mode, 'style');
  const lock = U.applyCardChoice('yanlong', first.choices[0], build, state, { source: 'evo_box' });
  assert.equal(lock.ok, true);
  assert.equal(lock.isStyleLock, true);
  assert.ok(build.artStyle && build.artStyleLabel);

  const second = U.rollOffer('yanlong', build, state, { source: 'level', rng: () => 0.1 });
  assert.equal(second.mode, 'mixed');
  assert.equal(second.choices.map(c => c.line).join(','), 'art,wuxing,support');

  const wx = U.applyCardChoice('yanlong', 'wx_wood', build, state, { source: 'level' });
  assert.equal(wx.ok, true);
  assert.equal(build.resWoodFire, true, '木生火共鸣自动觉醒');

  const tb = B.getTalentBonuses(B.loadSave(), 'yanlong');
  const stats = C.computeStats(R.HEROES.yanlong, build, { level: 3, solar: 50, comboHits: 0, player: {} }, tb, null);
  assert.ok(Number.isFinite(stats.power) && stats.power >= 1, '卡牌不改全局乘区，力量只来自等级/天赋/超频');

  // 武装线满阶后给占位，且不会跨线回填
  const style = U.ART_STYLES.yanlong.find(st => st.key === build.artStyle);
  for (const card of style.cards) {
    if (card.tier > 1) U.applyCardChoice('yanlong', card, build, state, { source: 'level' });
  }
  const third = U.rollOffer('yanlong', build, state, { source: 'level', rng: () => 0.3 });
  assert.ok(third.choices.every(c => !c.isFull), '武装线耗尽后由其他线补位，仍是 3 张真卡');
  assert.equal(new Set(third.choices.map(c => c.id)).size, 3, '三张互不重复');
});

test('Standalone Shenshan map & single-currency (Shadow Stones) Skill Tree with free respec', () => {
  assert.equal(B.ARENAS.length, 4);
  const trialArena = B.ARENAS.find(a => a.id === 'virtual_room');
  assert.ok(trialArena && trialArena.isTrialMap === true);

  const save = B.loadSave();
  assert.equal(save.stones, 3);
  assert.equal(save.trialClearedTier, 0);
  assert.equal(B.exchangeStoneForInsight, undefined, 'Dual currency exchange removed');

  // T2 blocked before T1 and Trial Tier 1
  assert.equal(B.canUnlockSkillNode(save, 'zen_t2').ok, false);
  // T1 spends 1 Shadow Stone cleanly
  assert.equal(B.upgradeSkillNode(save, 'zen_t1').ok, true);
  assert.equal(save.stones, 2);
  assert.equal(save.skillTreeSpent, 1);

  // Still blocked until Trial Tier 1 cleared
  assert.equal(B.canUnlockSkillNode(save, 'zen_t2').ok, false);
  save.trialClearedTier = 1;
  assert.equal(B.upgradeSkillNode(save, 'zen_t2').ok, true);
  assert.equal(save.stones, 0);
  assert.equal(B.getTalentBonuses(save, 'yanlong').zenSlowMo, true);

  // Free respec refunds 100% Shadow Stones!
  const refunded = B.respecSkillTree(save);
  assert.equal(refunded, 3);
  assert.equal(save.stones, 3);
  assert.equal(save.skillTreeSpent, 0);
  assert.equal(B.getTalentBonuses(save, 'yanlong').zenSlowMo, false);
});

test('CombatSystem calculates Solar Overclock, Zen Crit Burst, Emperor form, and Grandmaster flags', () => {
  const save = B.loadSave();
  save.trialClearedTier = 3;
  save.stones = 20;
  B.upgradeSkillNode(save, 'tj_t1');
  B.upgradeSkillNode(save, 'tj_t2');
  B.upgradeSkillNode(save, 'tj_t3');
  B.upgradeSkillNode(save, 'zen_t1');
  B.upgradeSkillNode(save, 'zen_t2');
  B.upgradeSkillNode(save, 'zen_t3');
  B.upgradeSkillNode(save, 'gm_xueao');

  const tb = B.getTalentBonuses(save, 'xueao');
  assert.equal(tb.overclockThreshold, 55);
  assert.equal(tb.gmXueao, true);

  const build = U.createEmptyBuild();
  const normalStats = C.computeStats(R.HEROES.xueao, build, { level: 1, solar: 40, zenTimer: 0, zenSlowTimer: 0, player: {} }, tb, null);
  const ocStats = C.computeStats(R.HEROES.xueao, build, { level: 1, solar: 60, zenTimer: 0, zenSlowTimer: 1.0, player: {} }, tb, null);
  assert.equal(normalStats.isOverclocked, false);
  assert.equal(ocStats.isOverclocked, true);
  assert.ok(ocStats.power > normalStats.power * 1.08);
  assert.equal(ocStats.critChance, 1, 'Zen Crit Burst guarantees 100% crit during zenSlowTimer');

  assert.ok(R.HEROES.emperor, 'Emperor Armor registered in ArmorRoster');
  const empStats = C.computeStats(R.HEROES.emperor, build, { level: 8, solar: 100, emperorActive: true, player: {} }, tb, null);
  assert.equal(empStats.isOverclocked, true);
  assert.ok(empStats.power > normalStats.power * 1.4);
});

console.log(`All ${passed} tests passed!`);
