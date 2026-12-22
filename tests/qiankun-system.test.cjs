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

test('All 5 heroes + Emperor have 4 signature styles + 4 super evolutions + 5 WuXing resonances', () => {
  for (const hid of ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao', 'emperor']) {
    const styles = U.getHeroSignatureStyles(hid);
    assert.equal(styles.length, 4, `${hid} has 4 equal-value signature styles`);
  }
  assert.ok(U.SIGNATURE_EVOLUTIONS.length >= 6);
  assert.equal(U.WUXING_RESONANCES.length, 5);
});

test('Equal-value offer flow: Evo Box lock -> Evo Box super evolution -> WuXing resonance -> Risk Contract', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110, energy: 35, maxEnergy: 100 };
  assert.equal(build.unlockedE, true);
  assert.equal(build.unlockedQ, true);
  assert.equal(build.rerollsLeft, 2);

  const evo1 = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.1 });
  assert.equal(evo1.category, 'signature');
  assert.equal(U.applyCardChoice('yanlong', evo1.choices[0], build, state, { source: 'evo_box' }).ok, true);
  assert.ok(build.signatureStyle);

  const evo2 = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.1 });
  assert.equal(evo2.category, 'signature_evo');
  const resEvo = U.applyCardChoice('yanlong', evo2.choices[0], build, state, { source: 'evo_box' });
  assert.equal(resEvo.isEvolution, true);

  assert.equal(U.applyCardChoice('yanlong', 'core_wood', build, state, { source: 'level' }).ok, true);
  const wxOffer = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'level', forceCategory: 'wuxing', rng: () => 0.1 });
  const resCard = wxOffer.choices.find(c => c.id === 'res_wood_fire');
  assert.ok(resCard, 'WuXing offer surfaces ready Wood+Fire resonance');
  assert.equal(U.applyCardChoice('yanlong', resCard, build, state, { source: 'level' }).isResonance, true);
  assert.equal(build.resWoodFire, true);

  const tb = B.getTalentBonuses(B.loadSave(), 'yanlong');
  const beforeStats = C.computeStats(R.HEROES.yanlong, build, { level: 3, solar: 50, player: {} }, tb, null);
  U.applyCardChoice('yanlong', 'tac_risk_glass', build, state, { source: 'level' });
  const afterStats = C.computeStats(R.HEROES.yanlong, build, { level: 3, solar: 50, player: {} }, tb, null);
  assert.ok(afterStats.power > beforeStats.power * 1.3, 'Risk Contract scales live ArmorCombat power');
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
