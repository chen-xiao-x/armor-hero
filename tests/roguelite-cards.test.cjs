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

console.log('Running Module 1 (Plan A): Equal-Value Same-Category Roguelite Card System tests...');

test('Every card strictly obeys 1 tag + 4-char name + <=18-char plain effect', () => {
  assert.ok(U.CATALOG.length >= 65, 'Catalog should contain expanded canon signature/evo/wuxing/tactical/rescue pool');
  for (const c of U.CATALOG) {
    assert.ok(c.tag && [...c.tag].length >= 2 && [...c.tag].length <= 5, `${c.id} tag valid`);
    assert.equal([...c.name].length, 4, `${c.id} name "${c.name}" must be 4 chars`);
    assert.ok([...c.effect].length > 0 && [...c.effect].length <= 18, `${c.id} effect "${c.effect}" must be <=18 chars`);
    assert.ok(!/undefined|NaN/.test(c.tag + c.name + c.effect), `${c.id} has no invalid text`);
  }
});

test('Anti-repeat memory prevents identical consecutive offers and new combat hooks wire cleanly', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110, energy: 30, maxEnergy: 100 };
  const offerA = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'level', forceCategory: 'tactical', rng: () => 0.1 });
  const idsA = new Set(offerA.choices.map(c => c.id));
  const offerB = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'level', forceCategory: 'tactical', rng: () => 0.1 });
  const overlap = offerB.choices.filter(c => idsA.has(c.id));
  assert.equal(overlap.length, 0, 'Consecutive tactical offers should not repeat recently offered cards');

  U.applyCardChoice('yanlong', 'evo_taiji_seal', build, state, { source: 'evo_box' });
  U.applyCardChoice('yanlong', 'evo_zen_flash', build, state, { source: 'evo_box' });
  U.applyCardChoice('yanlong', 'core_water_blood', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'core_earth_blood', build, state, { source: 'level' });
  U.applyCardChoice('yanlong', 'tac_quiet_breath', build, state, { source: 'level' });
  assert.ok(build.killCdRefund > 0 && build.killEnergy > 0 && build.critMultBonus > 0);
  assert.ok(build.dashNova > 0 && build.comboFury > 0 && build.thornsBlast > 0 && build.lowHpFury > 0 && build.killHeal > 0);
});

test('Evo Box (1st pick) offers 3 equal-value mutually-exclusive hero signature styles across all 6 heroes', () => {
  const heroes = ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao', 'emperor'];
  for (const hid of heroes) {
    const styles = U.getHeroSignatureStyles(hid);
    assert.equal(styles.length, 4, `${hid} has 4 signature styles so reroll guarantees fresh style`);

    const build = U.createEmptyBuild();
    const offer = U.rollEqualCategoryOffer(hid, build, { hp: 100, maxHp: 100 }, { source: 'evo_box', rng: () => 0.1 });
    assert.equal(offer.category, 'signature');
    assert.equal(offer.meta.themeClass, 'theme-signature');
    assert.equal(offer.choices.length, 3);
    const ids = new Set(offer.choices.map(c => c.id));
    assert.equal(ids.size, 3, `${hid} 3 signature choices are unique`);
    for (const c of offer.choices) {
      assert.equal(c.category, 'signature');
      assert.equal(c.heroId, hid, `${hid} signature card belongs strictly to hero`);
      assert.match(c.synergyHint, /互斥流派/);
    }
  }
});

test('Evo Box transitions from Signature Style Lock -> Signature Super-Evolution on subsequent opens', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110, energy: 40, maxEnergy: 100 };

  const offer1 = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.1 });
  assert.equal(offer1.category, 'signature');
  const res1 = U.applyCardChoice('yanlong', offer1.choices[0], build, state, { source: 'evo_box' });
  assert.equal(res1.ok, true);
  assert.ok(build.signatureStyle, '1st Evo Box locks signatureStyle');
  assert.equal(build.levelPickCount, 0, 'Evo Box pick does not disturb normal level-up alternation');

  const offer2 = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.2 });
  assert.equal(offer2.category, 'signature_evo');
  assert.equal(offer2.choices.length, 3);
  assert.ok(offer2.choices.every(c => c.category === 'signature_evo' && c.isEvolution), 'All 3 cards are equal-value super evolutions');

  const res2 = U.applyCardChoice('yanlong', offer2.choices[0], build, state, { source: 'evo_box' });
  assert.equal(res2.isEvolution, true);
  assert.equal(build.signatureEvoCount, 1);
});

test('Normal level-ups alternate strictly between WuXing and Tactical equal-value pools; low HP (<55%) switches to Rescue 3-choice', () => {
  const build = U.createEmptyBuild();
  const healthy = { hp: 110, maxHp: 110, energy: 30, maxEnergy: 100 };

  // Level-up #1 -> wuxing
  const lv1 = U.rollEqualCategoryOffer('yanlong', build, healthy, { source: 'level', rng: () => 0.2 });
  assert.equal(lv1.category, 'wuxing');
  assert.equal(lv1.choices.length, 3);
  assert.ok(lv1.choices.every(c => c.category === 'wuxing'));
  U.applyCardChoice('yanlong', lv1.choices[0], build, healthy, { source: 'level' });
  assert.equal(build.levelPickCount, 1);

  // Level-up #2 -> tactical (mix of Risk Contracts & Tactical Support)
  const lv2 = U.rollEqualCategoryOffer('yanlong', build, healthy, { source: 'level', rng: () => 0.2 });
  assert.equal(lv2.category, 'tactical');
  assert.equal(lv2.choices.length, 3);
  assert.ok(lv2.choices.every(c => c.category === 'tactical'));
  assert.ok(lv2.choices.some(c => c.isRisk), 'Tactical pool presents Risk Contracts alongside Support');
  assert.ok(lv2.choices.some(c => !c.isRisk), 'Tactical pool includes zero-downside Tactical Support');
  U.applyCardChoice('yanlong', lv2.choices[0], build, healthy, { source: 'level' });
  assert.equal(build.levelPickCount, 2);

  // Level-up #3 at low HP (<55%) -> rescue 3-choice!
  const injured = { hp: 40, maxHp: 110, energy: 10, maxEnergy: 100 };
  const lvRescue = U.rollEqualCategoryOffer('yanlong', build, injured, { source: 'level', rng: () => 0.2 });
  assert.equal(lvRescue.category, 'rescue');
  assert.equal(lvRescue.choices.length, 3);
  assert.ok(lvRescue.choices.every(c => c.isRescue && c.isLowHpRescue), 'All 3 rescue cards are equal-value survival options');

  const hpBefore = injured.hp;
  U.applyCardChoice('yanlong', lvRescue.choices[0], build, injured, { source: 'level' });
  assert.ok(injured.hp > hpBefore + 25, 'Rescue card substantially restores HP');
});

test('WuXing pool highlights & activates all 5 dual-element resonances in game.js', () => {
  const pairs = [
    { hero: 'yanlong',  coreId: 'core_wood',  resId: 'res_wood_fire',   flag: 'resWoodFire',   a: 'woodWind',     b: 'wxFire' },
    { hero: 'yanlong',  coreId: 'core_earth', resId: 'res_fire_earth',  flag: 'resFireEarth',  a: 'wxFire',       b: 'earthQuake' },
    { hero: 'dihu',     coreId: 'core_metal', resId: 'res_earth_metal', flag: 'resEarthMetal', a: 'earthQuake',   b: 'metalThunder' },
    { hero: 'xueao',    coreId: 'core_water', resId: 'res_metal_water', flag: 'resMetalWater', a: 'metalThunder', b: 'waterShield' },
    { hero: 'heixi',    coreId: 'core_wood',  resId: 'res_water_wood',  flag: 'resWaterWood',  a: 'waterShield',  b: 'woodWind' }
  ];

  for (const p of pairs) {
    const build = U.createEmptyBuild();
    const state = { hp: 110, maxHp: 110 };
    U.applyCardChoice(p.hero, p.coreId, build, state, { source: 'evo_box' });

    const ready = U.getReadyResonances(p.hero, build);
    assert.ok(ready.some(r => r.id === p.resId), `${p.resId} should be ready after ${p.coreId} on ${p.hero}`);

    const offer = U.rollEqualCategoryOffer(p.hero, build, state, { source: 'level', forceCategory: 'wuxing', rng: () => 0.1 });
    const resCard = offer.choices.find(c => c.id === p.resId);
    assert.ok(resCard, `WuXing offer surfaces ready resonance ${p.resId}`);
    assert.equal(resCard.isResonance, true);
    assert.equal(resCard.highlightType, 'resonance');

    const applied = U.applyCardChoice(p.hero, resCard, build, state, { source: 'level' });
    assert.equal(applied.isResonance, true);
    assert.equal(build[p.flag], true, `Flag ${p.flag} activated`);
    assert.ok(build[p.a] >= 1 && build[p.b] >= 1, `Both underlying elements ${p.a}/${p.b} enabled`);
  }
});

test('Each run grants exactly 2 rerolls; reroll preserves category & guarantees fresh signature style', () => {
  const build = U.createEmptyBuild();
  const state = { hp: 110, maxHp: 110 };
  assert.equal(build.rerollsLeft, 2);

  const offer1 = U.rollEqualCategoryOffer('yanlong', build, state, { source: 'evo_box', rng: () => 0.1 });
  const ids1 = new Set(offer1.choices.map(c => c.id));
  const r1 = U.rerollOffer('yanlong', build, state, offer1, { source: 'evo_box', rng: () => 0.1 });
  assert.equal(r1.ok, true);
  assert.equal(r1.rerollsLeft, 1);
  assert.equal(r1.offer.category, 'signature');
  assert.equal(r1.offer.choices.length, 3);
  const newOnes = r1.offer.choices.filter(c => !ids1.has(c.id));
  assert.ok(newOnes.length >= 1, 'Reroll surfaces the 4th unseen hero signature style');

  const r2 = U.rerollOffer('yanlong', build, state, r1.offer, { source: 'evo_box', rng: () => 0.5 });
  assert.equal(r2.ok, true);
  assert.equal(r2.rerollsLeft, 0);

  const r3 = U.rerollOffer('yanlong', build, state, r2.offer, { source: 'evo_box', rng: () => 0.5 });
  assert.equal(r3.ok, false, '3rd reroll must be rejected');
  assert.equal(r3.rerollsLeft, 0);
});

test('Full 7-upgrade run simulation (3 Evo Boxes + 4 Level-ups) across all 6 heroes produces clean stats & Emperor readiness', () => {
  const tb = B.getTalentBonuses(B.loadSave(), 'yanlong');
  const schedule = ['evo_box', 'level', 'level', 'evo_box', 'level', 'level', 'evo_box'];
  for (const hid of ['yanlong', 'fengying', 'heixi', 'dihu', 'xueao', 'emperor']) {
    const build = U.createEmptyBuild();
    const state = { hp: 110, maxHp: 110, energy: 35, maxEnergy: 100 };
    for (let i = 0; i < schedule.length; i++) {
      const src = schedule[i];
      const offer = U.rollEqualCategoryOffer(hid, build, state, { source: src, rng: () => 0.15 });
      assert.equal(offer.choices.length, 3);
      const res = U.applyCardChoice(hid, offer.choices[0], build, state, { source: src });
      assert.equal(res.ok, true);
    }
    assert.equal(build.totalPicks, 7);
    assert.ok(build.signatureStyle, `${hid} locked signature style`);
    assert.ok(build.signatureEvoCount >= 1, `${hid} unlocked super evolution`);
    assert.equal(U.hasEmperorEvolutionReady(build), true, `${hid} reaches Emperor readiness`);
    const chips = U.getBuildSummaryChips(hid, build);
    assert.ok(chips.length >= 5, `${hid} summary chips populated`);
    const stats = C.computeStats(R.HEROES[hid], build, { level: 6, solar: 70, player: {} }, tb, null);
    assert.ok(Number.isFinite(stats.power) && stats.power > 1, `${hid} power finite & boosted`);
  }
});

console.log(`All ${passed} roguelite card tests passed!`);
