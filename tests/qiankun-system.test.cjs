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

console.log('Running Qiankun Wheel & Single-Currency Shenshan Skill Tree tests...');

test('All 5 heroes have 3 tracks x 3 ranks with combat tips and 3 fusions', () => {
  for (const hid of ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao']) {
    const w = U.getHeroWheel(hid);
    assert.equal(w.tracks.length, 3, `${hid} tracks`);
    for (const tr of w.tracks) {
      assert.equal(tr.ranks.length, 3, `${hid}.${tr.id} ranks`);
      assert.ok(tr.useTip && tr.useTip.length > 6, `${hid}.${tr.id} useTip`);
      assert.ok(tr.input && tr.input.length > 0, `${hid}.${tr.id} input`);
    }
    assert.ok(w.fusions.primary_sub && w.fusions.primary_seal && w.fusions.sub_seal);
  }
});

test('Charge cap (max 3), Lv.3 Super Evolution, and Dual-Track Lv.2 Fusions work cleanly', () => {
  const build = U.createEmptyBuild();
  assert.equal(build.unlockedE, true);
  assert.equal(build.unlockedQ, true);

  const r1 = U.addWheelCharge(build, 5);
  assert.equal(r1.added, 3);
  assert.equal(r1.overflow, 2);
  assert.equal(build.charges, 3);

  assert.equal(U.upgradeTrack('yanlong', 'primary', build, {}).ok, true);
  assert.equal(U.upgradeTrack('yanlong', 'primary', build, {}).ok, true);
  assert.equal(U.upgradeTrack('yanlong', 'sub', build, {}).ok, true);
  assert.equal(build.charges, 0);
  assert.equal(build.fusions.primary_sub, false);

  U.addWheelCharge(build, 3);
  const resFusion = U.upgradeTrack('yanlong', 'sub', build, {});
  assert.equal(resFusion.ok, true);
  assert.equal(build.fusions.primary_sub, true);
  assert.equal(resFusion.newlyUnlockedFusions.length, 1);

  const resEvo = U.upgradeTrack('yanlong', 'primary', build, {});
  assert.equal(resEvo.isEvolution, true);
  assert.equal(build.evoBlade, true);
  assert.equal(build.primaryEvo, 'primary');

  const resSeal = U.upgradeTrack('yanlong', 'seal', build, {});
  assert.equal(resSeal.ok, true);
  assert.equal(build.sealTraining, 1);
  assert.equal(build.punchRank, 1);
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
  assert.ok(ocStats.power > normalStats.power * 1.15);
  assert.equal(ocStats.critChance, 1, 'Zen Crit Burst guarantees 100% crit during zenSlowTimer');

  assert.ok(R.HEROES.emperor, 'Emperor Armor registered in ArmorRoster');
  const empStats = C.computeStats(R.HEROES.emperor, build, { level: 8, solar: 100, emperorActive: true, player: {} }, tb, null);
  assert.equal(empStats.isOverclocked, true);
  assert.ok(empStats.power > normalStats.power * 1.4);
});

console.log(`All ${passed} tests passed!`);
