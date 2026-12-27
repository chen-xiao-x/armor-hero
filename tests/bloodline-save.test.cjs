const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeSandbox(initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const win = {
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    }
  };
  win.window = win;
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'base.js'), 'utf8');
  vm.runInNewContext(code, win, { filename: 'src/base.js' });
  return { B: win.LightShadowBase, store };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Bloodline + Light-Shadow Stone Save & Progression tests...');

test('Default save unlocks only fire bloodline & fire light-shadow stone (Yanlong only)', () => {
  const { B } = makeSandbox();
  const save = B.loadSave();
  assert.deepEqual(Array.from(save.bloodlines), ['fire']);
  assert.deepEqual(Array.from(save.lightStones), ['fire']);
  assert.equal(save.emperorUnlocked, false);
  assert.equal(save.devUnlockAll, false);

  assert.equal(B.getHeroUnlockState(save, 'yanlong').unlocked, true);
  for (const hid of ['fengying', 'heixi', 'dihu', 'xueao']) {
    const st = B.getHeroUnlockState(save, hid);
    assert.equal(st.unlocked, false, `${hid} should be locked by default`);
    assert.equal(st.hasBloodline, false);
    assert.equal(st.hasLightStone, false);
  }
  const emp = B.getHeroUnlockState(save, 'emperor');
  assert.equal(emp.unlocked, false);
  assert.equal(emp.isEmperor, true);
});

test('Legacy save migrates smoothly without losing stones or skillTreeSpent', () => {
  const legacySave = {
    stones: 9,
    skillTreeSpent: 15,
    trialClearedTier: 2,
    unlockedArenas: ['plaza', 'harbor'],
    skillTree: { zen_t1: 2, zen_t2: 1 }
  };
  const { B } = makeSandbox({
    armor_hero_lightshadow_base_v2: JSON.stringify(legacySave)
  });
  const save = B.loadSave();
  assert.equal(save.stones, 9);
  assert.equal(save.skillTreeSpent, 15);
  assert.equal(save.bloodlineInvestedPeak, 15);
  assert.deepEqual(Array.from(save.bloodlines), ['fire']);
  assert.deepEqual(Array.from(save.lightStones), ['fire']);
  assert.equal(save.emperorUnlocked, false);
  assert.ok(save.unlockedArenas.includes('virtual_room'));

  // 15 stones invested >= 6 and 14 => 2 bloodline trial choices available immediately!
  const ms = B.getBloodlineMilestoneState(save);
  assert.equal(ms.unlockedSlots, 2);
  assert.equal(ms.availableChoices, 2);
  assert.equal(ms.nextMilestone, 24);
});

test('Milestones 6/14/24/36 unlock bloodline trials & respec does not regress milestone progress', () => {
  const { B } = makeSandbox();
  const save = B.loadSave();
  save.trialClearedTier = 3;
  save.stones = 40;

  assert.equal(B.canStartBloodlineTrial(save, 'wood').ok, false);

  // Spend 6 stones: zen_t1 (x3=3), qk_t1 (x3=3)
  B.upgradeSkillNode(save, 'zen_t1');
  B.upgradeSkillNode(save, 'zen_t1');
  B.upgradeSkillNode(save, 'zen_t1');
  B.upgradeSkillNode(save, 'qk_t1');
  B.upgradeSkillNode(save, 'qk_t1');
  B.upgradeSkillNode(save, 'qk_t1');
  assert.equal(save.skillTreeSpent, 6);
  assert.equal(B.canStartBloodlineTrial(save, 'wood').ok, true);

  // Free respec refunds stones, but bloodlineInvestedPeak remains 6!
  B.respecSkillTree(save);
  assert.equal(save.skillTreeSpent, 0);
  assert.equal(save.bloodlineInvestedPeak, 6);
  assert.equal(B.canStartBloodlineTrial(save, 'wood').ok, true);

  // Pass wood bloodline trial -> dual lock becomes half-unlocked (needs wood light stone in plaza)
  B.grantBloodline(save, 'wood');
  const fyHalf = B.getHeroUnlockState(save, 'fengying');
  assert.equal(fyHalf.hasBloodline, true);
  assert.equal(fyHalf.hasLightStone, false);
  assert.equal(fyHalf.unlocked, false);

  // Pending light stone for plaza should return wood
  const pending = B.getPendingLightStoneForArena(save, 'plaza');
  assert.ok(pending && pending.id === 'wood');

  // Contest & win wood light stone -> Fengying fully unlocked!
  B.grantLightStone(save, 'wood');
  assert.equal(B.getHeroUnlockState(save, 'fengying').unlocked, true);
  assert.equal(B.getPendingLightStoneForArena(save, 'plaza'), null);
});

test('Collecting all 5 bloodlines + 5 light stones enables Emperor Ultimate Trial & permanent unlock', () => {
  const { B } = makeSandbox();
  const save = B.loadSave();
  assert.equal(B.canStartEmperorTrial(save).ok, false);

  for (const el of ['wood', 'water', 'earth', 'metal']) {
    B.grantBloodline(save, el);
    B.grantLightStone(save, el);
  }
  assert.equal(B.canStartEmperorTrial(save).ok, true);
  assert.equal(B.getHeroUnlockState(save, 'emperor').unlocked, false);

  B.grantEmperorUnlock(save);
  assert.equal(B.getHeroUnlockState(save, 'emperor').unlocked, true);
});

test('Dev one-click unlock toggle unlocks all heroes and cleanly reverts to real save state', () => {
  const { B } = makeSandbox();
  const save = B.loadSave();
  assert.equal(B.getHeroUnlockState(save, 'xueao').unlocked, false);
  assert.equal(B.getHeroUnlockState(save, 'emperor').unlocked, false);

  assert.equal(B.toggleDevUnlockAll(save, true), true);
  assert.equal(B.getHeroUnlockState(save, 'xueao').unlocked, true);
  assert.equal(B.getHeroUnlockState(save, 'emperor').unlocked, true);

  assert.equal(B.toggleDevUnlockAll(save, false), false);
  assert.equal(B.getHeroUnlockState(save, 'xueao').unlocked, false);
  assert.equal(B.getHeroUnlockState(save, 'emperor').unlocked, false);
});

test('Bloodline trial bosses map to their own armor phantom (not always dark_yanlong)', () => {
  const { B } = makeSandbox();
  // 火血脉默认觉醒不会触发试炼（沿用黑暗炎龙），其余四系各对应本命铠甲幻影
  assert.equal(B.getTrialBossKind('fire'), 'dark_yanlong');
  assert.equal(B.getTrialBossKind('wood'), 'trial_fengying');
  assert.equal(B.getTrialBossKind('water'), 'trial_heixi');
  assert.equal(B.getTrialBossKind('earth'), 'trial_dihu');
  assert.equal(B.getTrialBossKind('metal'), 'trial_xueao');
  assert.equal(B.getTrialBossKind('unknown'), 'dark_yanlong');

  for (const bl of B.BLOODLINES) {
    if (bl.id === 'fire') continue;
    const kind = B.getTrialBossKind(bl.id);
    const spec = B.BOSS_CATALOG[kind];
    assert.ok(spec, `${kind} should exist in BOSS_CATALOG`);
    assert.equal(spec.name, bl.trialBossName, `${bl.id} trial boss should be its own armor phantom`);
    // 数值与黑暗炎龙基准一致（只差招式机制，不差数值）
    assert.equal(spec.hpMult, B.BOSS_CATALOG.dark_yanlong.hpMult);
    assert.equal(spec.speed, B.BOSS_CATALOG.dark_yanlong.speed);
    assert.equal(spec.radius, B.BOSS_CATALOG.dark_yanlong.radius);
  }
});

console.log(`All ${passed} tests passed!`);
