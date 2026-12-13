(() => {
  'use strict';

  const T = window.THREE;
  const Audio = window.ArmorAudio;
  const Vfx = window.ArmorVfx;
  const Combat = window.ArmorCombat;
  const Base = window.LightShadowBase;
  const World = window.ArmorWorld;
  const Roster = window.ArmorRoster;
  const Sprites = window.YanlongSprites;
  const Upgrades = window.YanlongUpgrades;
  const $ = id => document.getElementById(id);

  const stageRoot = document.querySelector('.stage-root');
  const canvas = $('game-canvas');
  const floatLayer = $('float-layer');
  const hpBarLayer = $('hpbar-layer');
  const offscreenLayer = $('offscreen-layer');
  const lowHpVignette = $('low-hp-vignette');
  const minimapCanvas = $('minimap-canvas');
  if (!canvas || !T || !Base || !World || !Roster || !Sprites || !Upgrades) return;
  const vfxTex = Vfx ? Vfx.getTextures() : null;
  const spatialGrid = Combat ? new Combat.SpatialHashGrid(3.4) : null;
  const neighborScratch = [];
  const dmgTracker = Combat ? Combat.createDamageTracker() : null;
  let fieldEvents = null;

  function getStats() {
    const s = Combat
      ? Combat.computeStats(heroCfg(), state.build, state, Base.getTalentBonuses(save), getComboTier())
      : {
          power: 1, slashPower: 1, haste: 1, cdMult: 1, area: 1, moveSpeed: heroCfg().speed,
          critChance: 0, critMult: 1.75, damageReduction: 0, energyMult: 1, magnetR: 5.4, passiveTier: 1
        };
    if (fieldEvents) {
      const fb = fieldEvents.getBuffs();
      if (fb.powerMult !== 1) s.power = Math.min(Combat ? Combat.CAPS.power + 0.6 : 3.8, s.power * fb.powerMult);
      if (fb.moveMult !== 1) s.moveSpeed *= fb.moveMult;
      if (fb.hasteMult !== 1) s.haste = Math.max(0.45, s.haste * fb.hasteMult);
    }
    return s;
  }

  const save = Base.loadSave();

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ARENA_RADIUS = World.WORLD_HALF;
  const BOSS_SPAWN_TIME = 150;

  // ---- 玩家战力封顶（保留硬上限防后期站桩无敌，但取消 Boss DPS 橡皮筋与敌伤吃玩家等级）----
  const SLASH_DAMAGE_CAP = 2.5;     // 普攻伤害乘区上限
  const HASTE_FLOOR = 0.6;          // 攻速乘区下限（0.6 = 最多快 67%）
  const SHIELD_ABSORB_BASE = 45;    // 水甲基础吸收量（不再整次免疫）
  const SHIELD_ABSORB_PER_RANK = 15;
  const SHIELD_CD_FLOOR = 6;        // 水甲冷却下限（秒）
  const DAMAGE_REDUCTION_CAP = 0.7; // 减伤硬上限 70%

  // ---- Audio Synth & Dynamic Adaptive Tokusatsu BGM (via src/audio.js) ----
  function ensureAudio() {
    return Audio ? Audio.ensureAudio() : null;
  }

  function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (Audio) Audio.playTone(freqStart, freqEnd, duration, type, gainPeak, delay);
  }

  function playNoise(duration, filterFreq = 1200, gainPeak = 0.06, delay = 0) {
    if (Audio) Audio.playNoise(duration, filterFreq, gainPeak, delay);
  }

  const sfx = {
    slash(stage) { if (Audio) Audio.sfx.slash(stage, state ? state.heroId : 'yanlong'); },
    hit(heavy = false) { if (Audio) Audio.sfx.hit(heavy, state ? state.heroId : 'yanlong'); },
    dash() { if (Audio) Audio.sfx.dash(state ? state.heroId : 'yanlong'); },
    perfectEvade() { if (Audio) Audio.sfx.perfectEvade(); },
    boomerangThrow() { if (Audio) Audio.sfx.boomerangThrow(); },
    boomerangSpin() { if (Audio) Audio.sfx.boomerangSpin(); },
    boomerangCatch() { if (Audio) Audio.sfx.boomerangCatch(); },
    bow() { if (Audio) Audio.sfx.bow(); },
    flamePunch() { if (Audio) Audio.sfx.flamePunch(state ? state.heroId : 'yanlong'); },
    ultCharge() { if (Audio) Audio.sfx.ultCharge(); },
    ultBoom() { if (Audio) Audio.sfx.ultBoom(state ? state.heroId : 'yanlong'); },
    crystal(combo = 0) { if (Audio) Audio.sfx.crystal(combo); },
    levelUp() { if (Audio) Audio.sfx.levelUp(); },
    evolution() { if (Audio) Audio.sfx.evolution(); },
    bossSpawn() { if (Audio) Audio.sfx.bossSpawn(); },
    hurt() { if (Audio) Audio.sfx.hurt(); },
    slam() { if (Audio) Audio.sfx.slam(); },
    victory() { if (Audio) Audio.sfx.victory(); }
  };

  function syncAudioButtons() {
    const sfxOn = Audio ? Audio.isSfxEnabled() : true;
    const bgmOn = Audio ? Audio.isBgmEnabled() : true;
    if ($('btn-sound')) $('btn-sound').textContent = sfxOn ? '音效开' : '音效关';
    if ($('btn-bgm')) $('btn-bgm').textContent = bgmOn ? '音乐开' : '音乐关';
    if ($('btn-pause-sfx')) $('btn-pause-sfx').textContent = sfxOn ? '音效：开' : '音效：关';
    if ($('btn-pause-bgm')) $('btn-pause-bgm').textContent = bgmOn ? '音乐：开' : '音乐：关';
  }

  function syncBgmState() {
    if (!Audio) return;
    if (state.mode === 'playing') {
      const targetMode = state.bossSpawned ? 'boss' : 'combat';
      Audio.setBgmState(targetMode, state.zenTimer > 0);
    } else if (state.mode === 'paused' || state.mode === 'upgrade' || state.mode === 'recipe' || (state.mode === 'base' && modeBeforeBase === 'playing')) {
      Audio.setBgmState(state.bossSpawned ? 'boss' : 'combat', true);
    } else {
      Audio.setBgmState('idle', false);
    }
  }

  // ---- Three.js Scene Setup ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new T.Scene();
  scene.background = new T.Color('#080e19');
  scene.fog = new T.Fog('#09101d', 30, 74);

  const camera = new T.PerspectiveCamera(44, 1, 0.4, 150);

  const hemiLight = new T.HemisphereLight('#789cd4', '#16111c', 1.25);
  scene.add(hemiLight);
  const moonLight = new T.DirectionalLight('#b9d6ff', 1.5);
  moonLight.position.set(-14, 24, 10);
  scene.add(moonLight);

  const heroGlow = new T.PointLight('#ff7b33', 2.4, 10, 1.8);
  heroGlow.position.set(0, 1.6, 0);
  scene.add(heroGlow);

  const sprites = Sprites.buildAll();

  // ---- Dynamic 3-Theme Open-World 3D Arena Builder (via src/world.js!) ----
  let arena = null;
  function switchArena(arenaId) {
    const cfg = Base.ARENAS.find(a => a.id === arenaId) || Base.ARENAS[0];
    if (arena && arena.dispose) arena.dispose();
    arena = World.buildWorld(scene, renderer, hemiLight, moonLight, cfg.id);
    save.selectedArena = cfg.id;
    Base.writeSave(save);
  }

  switchArena(save.selectedArena || 'plaza');

  // ---- 2.5D HD-2D Billboard Character Rig ----
  const shadowGeo = new T.CircleGeometry(1, 24);
  const shadowMatBase = new T.MeshBasicMaterial({
    map: sprites.groundShadow,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });

  function createBillboardRig(tex, height = 2.55, shadowRadius = 0.8) {
    const root = new T.Group();
    const shadow = new T.Mesh(shadowGeo, shadowMatBase.clone());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.scale.set(shadowRadius, shadowRadius * 0.65, 1);
    root.add(shadow);

    const geo = new T.PlaneGeometry(height, height);
    geo.translate(0, height * 0.44, 0);
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.42,
      side: T.DoubleSide
    });
    const sprite = new T.Mesh(geo, mat);
    sprite.rotation.x = -0.36;
    root.add(sprite);

    const flashMat = new T.MeshBasicMaterial({
      map: tex,
      color: '#ffffff',
      transparent: true,
      alphaTest: 0.42,
      opacity: 0,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false
    });
    const flashMesh = new T.Mesh(geo, flashMat);
    flashMesh.rotation.x = -0.36;
    flashMesh.position.z = 0.015;
    root.add(flashMesh);

    return {
      root, sprite, flashMesh, shadow, mat, flashMat, geo, baseHeight: height,
      setTexture(newTex) {
        if (mat.map !== newTex) {
          mat.map = newTex; mat.needsUpdate = true;
          flashMat.map = newTex; flashMat.needsUpdate = true;
        }
      },
      dispose() {
        geo.dispose(); mat.dispose(); flashMat.dispose(); shadow.material.dispose();
      }
    };
  }

  const heroRig = createBillboardRig(sprites.hero.idle, 2.55, 0.8);
  scene.add(heroRig.root);

  // Persistent 3D Rotating Fire Aura Ring (焚影护体火环 - visible when fire_aura unlocked)
  const auraGroup = new T.Group();
  const auraRingOuter = new T.Mesh(
    new T.PlaneGeometry(2.15, 2.15),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color: '#ff6e24', transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  auraRingOuter.rotation.x = -Math.PI / 2;
  auraGroup.add(auraRingOuter);
  const auraRingInner = new T.Mesh(
    new T.RingGeometry(0.68, 0.76, 36),
    new T.MeshBasicMaterial({ color: '#ffe16e', transparent: true, opacity: 0.45, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })
  );
  auraRingInner.rotation.x = -Math.PI / 2;
  auraGroup.add(auraRingInner);
  auraGroup.position.y = 0.09;
  auraGroup.visible = false;
  scene.add(auraGroup);

  // Dash-Cleave Ready Golden Halo
  const cleaveHalo = new T.Mesh(
    new T.RingGeometry(0.95, 1.12, 32),
    new T.MeshBasicMaterial({ color: '#ffe266', transparent: true, opacity: 0.85, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })
  );
  cleaveHalo.rotation.x = -Math.PI / 2;
  cleaveHalo.position.y = 0.07;
  cleaveHalo.visible = false;
  scene.add(cleaveHalo);

  // 3D Black-Rhino Water Armor Shield (黑犀帖 · 狂瀑水甲 — textured hex aegis!)
  const waterShieldMesh = new T.Mesh(
    new T.PlaneGeometry(2.55, 2.55),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.hexShield : null,
      color: '#66d6ff', transparent: true, opacity: 0.8, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  waterShieldMesh.rotation.x = -Math.PI / 2 + 0.35;
  waterShieldMesh.position.y = 0.85;
  waterShieldMesh.visible = false;
  scene.add(waterShieldMesh);

  // 3D Black-Rhino Active Guard Counter Dome (黑犀 E 主动格挡防反护罩 — translucent hex barrier!)
  const heixiGuardMesh = new T.Group();
  const hgRing = new T.Mesh(
    new T.PlaneGeometry(3.45, 3.45),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.hexShield : null,
      color: '#5ad4ff', transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  hgRing.rotation.x = -Math.PI / 2;
  hgRing.position.y = 0.14;
  heixiGuardMesh.add(hgRing);
  const hgWall = new T.Mesh(
    new T.CylinderGeometry(1.48, 1.62, 1.85, 6, 1, true),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#7be0ff', transparent: true, opacity: 0.38, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  hgWall.position.y = 0.95;
  heixiGuardMesh.add(hgWall);
  heixiGuardMesh.visible = false;
  scene.add(heixiGuardMesh);

  // 3D Black-Rhino Meteor Spear Charging Hydro-Drill Cone (黑犀 Q/R 举流星枪冲刺螺旋水钻!)
  const heixiChargeMesh = new T.Group();
  const hcOuter = new T.Mesh(
    new T.ConeGeometry(1.18, 4.4, 20, 1, true),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#38b6ff', transparent: true, opacity: 0.78, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  hcOuter.rotation.z = -Math.PI / 2;
  hcOuter.position.x = 2.4;
  heixiChargeMesh.add(hcOuter);
  const hcInner = new T.Mesh(
    new T.ConeGeometry(0.55, 4.6, 16, 1, true),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#ffffb0', transparent: true, opacity: 0.88, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  hcInner.rotation.z = -Math.PI / 2;
  hcInner.position.x = 2.55;
  heixiChargeMesh.add(hcInner);
  const hcRing = new T.Mesh(
    new T.PlaneGeometry(2.8, 2.8),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color: '#7be4ff', transparent: true, opacity: 0.82, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  hcRing.rotation.y = Math.PI / 2;
  hcRing.position.x = 1.2;
  heixiChargeMesh.add(hcRing);
  heixiChargeMesh.visible = false;
  scene.add(heixiChargeMesh);

  // 3D Snow-Mastiff HOLLOW-CENTER Whirlwind Thunder Staff (雪獒 E 震雷棍 360° 空心雷电旋风 — 绝不遮挡角色!)
  const xueaoWhirlMesh = new T.Group();
  const xwArcMain = new T.Mesh(
    new T.PlaneGeometry(2.15, 2.15),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.hollowWhirl : null,
      color: '#ffe570', transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  xwArcMain.rotation.x = -Math.PI / 2;
  xwArcMain.position.y = 0.0;
  xueaoWhirlMesh.add(xwArcMain);

  const xwArcSub = new T.Mesh(
    new T.PlaneGeometry(1.96, 1.96),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.hollowWhirl : null,
      color: '#c8ecff', transparent: true, opacity: 0.68, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  xwArcSub.rotation.x = -Math.PI / 2;
  xwArcSub.rotation.z = Math.PI * 0.45;
  xwArcSub.position.y = 0.24;
  xueaoWhirlMesh.add(xwArcSub);

  const xwGround = new T.Mesh(
    new T.PlaneGeometry(2.08, 2.08),
    new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color: '#ffca42', transparent: true, opacity: 0.48, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    })
  );
  xwGround.rotation.x = -Math.PI / 2;
  xwGround.position.y = -0.22;
  xueaoWhirlMesh.add(xwGround);

  xueaoWhirlMesh.position.y = 0.36;
  xueaoWhirlMesh.visible = false;
  scene.add(xueaoWhirlMesh);

  // Manual-mode directional aim indicator
  const aimGroup = new T.Group();
  const aimArc = new T.Mesh(
    new T.RingGeometry(1.15, 1.38, 20, 1, -0.55, 1.1),
    new T.MeshBasicMaterial({ color: '#ff9c38', transparent: true, opacity: 0.82, side: T.DoubleSide, depthWrite: false })
  );
  aimArc.rotation.x = -Math.PI / 2;
  aimArc.position.y = 0.05;
  aimGroup.add(aimArc);
  const aimDot = new T.Mesh(
    new T.CircleGeometry(0.18, 16),
    new T.MeshBasicMaterial({ color: '#ffe57f', transparent: true, opacity: 0.9, depthWrite: false })
  );
  aimDot.rotation.x = -Math.PI / 2;
  aimDot.position.set(1.75, 0.055, 0);
  aimGroup.add(aimDot);
  aimGroup.visible = false;
  scene.add(aimGroup);

  // Studio comparison dummy (Boss or Brute!)
  const studioDummy = createBillboardRig(sprites.enemies.boss.idle, 4.1, 1.4);
  studioDummy.root.position.set(2.8, 0, -1.1);
  studioDummy.sprite.scale.x = -1;
  studioDummy.flashMesh.scale.x = -1;
  studioDummy.root.visible = false;
  scene.add(studioDummy.root);

  // ---- Dynamic Combat Collections ----
  const vfxList = [];
  const afterimages = [];
  const boomerangs = [];
  const swordWaves = [];
  const windBlades = [];
  const arrows = [];
  const burnZones = [];
  const rifts = [];
  const sealOrbs = [];
  const fieldItems = []; // Rare field power-ups: 'zen' (禅定印 4s time-freeze!) & 'vacuum' (全图磁吸星河!)
  const chests = [];
  const crystals = [];
  const projectiles = [];
  const enemies = [];
  const floaters = [];
  const decoyGhosts = [];  // 风鹰瞬移残影（延时爆斩）
  const tidalWaves = [];   // 黑犀狂瀑扎推进巨浪
  const enemyBoomerangs = []; // 黑暗炎龙投出的往返暗影烈焰镖
  const enemyHazards = [];    // 界王兽喷吐的持续剧毒腐蚀地带
  const delayedEvents = []; // 帧同步定时事件队列（重开自动清空，杜绝泄露）

  function scheduleEvent(delay, fn) {
    delayedEvents.push({ timer: delay, fn });
  }

  const crystalGeo = new T.OctahedronGeometry(0.24, 0);
  const crystalMat = new T.MeshStandardMaterial({
    color: '#6df5eb', emissive: '#22c2c9', emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.15
  });
  const orbGeo = new T.SphereGeometry(0.25, 12, 10);
  const orbCoreGeo = new T.SphereGeometry(0.13, 8, 8);
  const orbMat = new T.MeshBasicMaterial({ color: '#ff428e' });
  const orbCoreMat = new T.MeshBasicMaterial({ color: '#ffe6f2' });

  // ---- High-Craft Stylized VFX Builders (Powered by Procedural CanvasTextures in src/vfx.js) ----
  function spawnSlashVfx(x, z, angle, radius = 3.2, arc = 2.0, heavy = false, colorOverride = null, coreOverride = null) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x, 0.78, z);
    const swingDir = (state.comboStage % 2 === 0) ? 1 : -1;
    group.rotation.y = -angle - swingDir * 0.42;

    const size = radius * 2.18;
    const outerGeo = new T.PlaneGeometry(size, size);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.slashArc : null,
      color: colorOverride || (heavy ? cfg.accentColor : cfg.slashColor),
      transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const outer = new T.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;
    if (swingDir < 0) outer.scale.y = -1;
    group.add(outer);

    const innerGeo = new T.PlaneGeometry(size * 0.96, size * 0.96);
    const innerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.slashArc : null,
      color: coreOverride || cfg.slashCore,
      transparent: true, opacity: heavy ? 0.98 : 0.84, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const inner = new T.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.rotation.z = swingDir * 0.1;
    if (swingDir < 0) inner.scale.y = -1;
    inner.position.y = 0.05;
    group.add(inner);

    scene.add(group);
    vfxList.push({
      mesh: group, life: heavy ? 0.25 : 0.18, maxLife: heavy ? 0.25 : 0.18,
      spinSpeed: swingDir * (heavy ? 6.2 : 5.2), scaleStart: 0.72, scaleEnd: 1.16,
      mats: [outerMat, innerMat], geos: [outerGeo, innerGeo]
    });
  }

  function spawnRingVfx(x, z, radius, color, life = 0.34, y = 0.08) {
    const geo = new T.PlaneGeometry(radius * 2.15, radius * 2.15);
    const mat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color, transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    vfxList.push({
      mesh, life, maxLife: life, spinSpeed: 0, spinZ: 1.8, scaleStart: 0.3, scaleEnd: 1.08,
      mats: [mat], geos: [geo]
    });
  }

  function spawnSealCardVfx(x, z, facingSign, isCapture = false) {
    const geo = new T.PlaneGeometry(isCapture ? 1.55 : 1.85, isCapture ? 2.3 : 2.75);
    const cardTex = isCapture ? sprites.sealCaptureCard : (sprites.heroSealCards[state.heroId] || sprites.sealCard);
    const mat = new T.MeshBasicMaterial({
      map: cardTex,
      transparent: true, opacity: 0.98, side: T.DoubleSide, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x + (isCapture ? 0 : facingSign * 1.45), isCapture ? 1.85 : 1.62, z + 0.55);
    mesh.rotation.set(-0.24, isCapture ? 0 : -facingSign * 0.22, 0);
    scene.add(mesh);
    vfxList.push({
      mesh, life: isCapture ? 0.62 : 0.72, maxLife: isCapture ? 0.62 : 0.72,
      spinSpeed: 0, scaleStart: 0.45, scaleEnd: 1.28,
      isSealCard: true, mats: [mat], geos: [geo]
    });
  }

  function spawnWindBlade(x, z, angle, dmg, fiery = false) {
    const group = new T.Group();
    group.position.set(x + Math.cos(angle) * 0.7, 0.82, z + Math.sin(angle) * 0.7);
    group.rotation.y = -angle;
    const geo = new T.PlaneGeometry(2.2, 2.2);
    const mat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.slashArc : null,
      color: fiery ? '#ff8e38' : '#3ee8b8',
      transparent: true, opacity: 0.95, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    scene.add(group);
    windBlades.push({
      group, geo, mat,
      x: group.position.x, z: group.position.z,
      vx: Math.cos(angle) * 18.5, vz: Math.sin(angle) * 18.5,
      dmg, fiery, life: 0.56, maxLife: 0.56, hit: new Set()
    });
  }

  function spawnLightningBolt(x1, z1, x2, z2, color = '#ffe570', width = 0.24) {
    if (Vfx && Vfx.createLightningRibbon) {
      const bolt = Vfx.createLightningRibbon(x1, z1, x2, z2, color, width);
      scene.add(bolt.group);
      vfxList.push({
        mesh: bolt.group, life: 0.22, maxLife: 0.22, spinSpeed: 0, scaleStart: 1, scaleEnd: 1.03,
        mats: bolt.mats, geos: bolt.geos
      });
      return;
    }
    const pts = [new T.Vector3(x1, 1.05, z1), new T.Vector3(x2, 1.05, z2)];
    const geo = new T.BufferGeometry().setFromPoints(pts);
    const mat = new T.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new T.Line(geo, mat);
    scene.add(line);
    vfxList.push({
      mesh: line, life: 0.2, maxLife: 0.2, spinSpeed: 0, scaleStart: 1, scaleEnd: 1,
      mats: [mat], geos: [geo]
    });
  }

  function triggerChainLightning(originX, originZ, skipEnemy, maxJumps, dmg) {
    const hitSet = new Set();
    if (skipEnemy) hitSet.add(skipEnemy);
    let curX = originX, curZ = originZ;
    let jumped = 0;
    for (let j = 0; j < maxJumps; j++) {
      let best = null, bestD = 7.2;
      for (const e of enemies) {
        if (e.hp <= 0 || e.weakened || hitSet.has(e)) continue;
        const d = Math.hypot(e.x - curX, e.z - curZ);
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) break;
      hitSet.add(best);
      spawnLightningBolt(curX, curZ, best.x, best.z);
      spawnSparks(best.x, best.z, '#ffe870', 4);
      damageEnemy(best, dmg, 1.4, false, false, true);
      curX = best.x; curZ = best.z;
      jumped++;
    }
    if (jumped > 0) playTone(980, 420, 0.11, 'sawtooth', 0.05);
  }

  function triggerEarthQuake(x, z, forceRank = 0) {
    const b = state.build;
    const eqRank = Math.max(b.earthQuake, forceRank);
    if (eqRank <= 0) return;
    const rad = 3.8 + eqRank * 0.85;
    const dmg = 22 + eqRank * 11;
    spawnRingVfx(x, z, rad, '#e6b85c', 0.42);
    spawnRingVfx(x, z, rad * 0.65, '#ff9838', 0.34);
    state.shake = Math.max(state.shake, 0.26);
    sfx.slam();

    // Pull surrounding enemies slightly inward (聚怪!) and damage
    for (const e of enemies) {
      if (e.hp <= 0 || e.weakened) continue;
      const dx = x - e.x, dz = z - e.z;
      const d = Math.hypot(dx, dz);
      if (d <= rad + e.radius) {
        if (!e.isBoss && d > 0.6) {
          e.vx += (dx / d) * 4.5;
          e.vz += (dz / d) * 4.5;
        }
        if (eqRank >= 3 && !e.isBoss) {
          e.state = 'recover';
          e.stateTimer = Math.max(e.stateTimer, 0.65);
        }
        damageEnemy(e, dmg, 0, true, false, true);
      }
    }

    // Resonance: 火生土 · 熔岩地裂!
    if (b.resFireEarth) {
      spawnFirePillarVfx(x, z, 2.5);
      addEnergy(10);
      spawnFloatText(x, 2.2, z, '熔岩地裂 +10能量', 'is-crit');
    }
    // Resonance: 土生金 · 裂岩震雷!
    if (b.resEarthMetal) {
      triggerChainLightning(x, z, null, 4, 38);
      spawnFloatText(x, 2.6, z, '裂岩震雷!', 'is-crit');
    }
  }

  function spawnShadowRift() {
    const pt = World.findClearSpawn(state.player.x, state.player.z, 12, 24, 2.4, arena);
    const x = pt.x, z = pt.z;

    const group = new T.Group();
    group.position.set(x, 0, z);

    const portalGeo = new T.PlaneGeometry(2.8, 2.8);
    const portalMat = new T.MeshBasicMaterial({
      map: sprites.riftPortal, transparent: true, opacity: 0.94, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const portal = new T.Mesh(portalGeo, portalMat);
    portal.position.y = 1.45;
    portal.rotation.x = -0.32;
    group.add(portal);

    const baseGeo = new T.RingGeometry(1.2, 1.55, 32);
    const baseMat = new T.MeshBasicMaterial({
      color: '#d946ef', transparent: true, opacity: 0.78, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const base = new T.Mesh(baseGeo, baseMat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.05;
    group.add(base);

    scene.add(group);
    rifts.push({
      x, z, hp: 120, maxHp: 120, spawnCd: 2.2, flash: 0,
      group, portal, base, geos: [portalGeo, baseGeo], mats: [portalMat, baseMat]
    });
    spawnRingVfx(x, z, 3.6, '#d946ef', 0.5);
    showToast('暗紫「影界裂隙」开启！主动击碎可截断怪潮并爆大量晶石。', 3.4);
    sfx.bossSpawn();
  }

  function spawnShadowTurret(x, z) {
    // 界王兽召唤的「暗影悬浮炮塔」：可被击碎，持续朝玩家点射毒球，打爆返还 18% 必杀能量！
    if (rifts.filter(r => r.isTurret).length >= 3) return;
    const tx = clamp(x, -ARENA_RADIUS + 2, ARENA_RADIUS - 2);
    const tz = clamp(z, -ARENA_RADIUS + 2, ARENA_RADIUS - 2);
    const group = new T.Group();
    group.position.set(tx, 0, tz);

    const portalGeo = new T.OctahedronGeometry(0.68, 0);
    const portalMat = new T.MeshStandardMaterial({
      color: '#f0abfc', emissive: '#a855f7', emissiveIntensity: 1.5, metalness: 0.55, roughness: 0.2
    });
    const portal = new T.Mesh(portalGeo, portalMat);
    portal.position.y = 1.35;
    group.add(portal);

    const baseGeo = new T.RingGeometry(0.85, 1.18, 24);
    const baseMat = new T.MeshBasicMaterial({
      color: '#ff2e63', transparent: true, opacity: 0.82, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const base = new T.Mesh(baseGeo, baseMat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.06;
    group.add(base);

    scene.add(group);
    const hp = Math.round(150 * diffCfg().enemyHpMult);
    rifts.push({
      x: tx, z: tz, hp, maxHp: hp, spawnCd: 1.35, flash: 0, isTurret: true,
      group, portal, base, geos: [portalGeo, baseGeo], mats: [portalMat, baseMat]
    });
    spawnRingVfx(tx, tz, 2.6, '#a855f7', 0.36);
  }

  function damageRift(r, dmg) {
    if (r.hp <= 0) return;
    r.hp -= dmg;
    r.flash = 0.1;
    spawnFloatText(r.x, 2.2, r.z, `${Math.round(dmg)}`, '');
    spawnSparks(r.x, r.z, r.isTurret ? '#c084fc' : '#e879f9', 5);
    if (r.hp <= 0) {
      spawnRingVfx(r.x, r.z, 4.2, r.isTurret ? '#a855f7' : '#e879f9', 0.48);
      spawnSparks(r.x, r.z, '#ffe570', 14);
      if (r.isTurret) {
        addEnergy(18);
        spawnFloatText(r.x, 2.6, r.z, '炮塔摧毁! +18%能', 'is-heal');
        for (let j = projectiles.length - 1; j >= 0; j--) {
          if (Math.hypot(projectiles[j].x - r.x, projectiles[j].z - r.z) <= 5.5) projectiles[j].life = 0;
        }
      } else {
        spawnCrystal(r.x, r.z, 5, 4);
        state.hp = Math.min(state.maxHp, state.hp + 10);
        spawnFloatText(r.x, 2.6, r.z, '影界裂隙净化!', 'is-heal');
        showToast('影界裂隙已击碎！掉落大量光影晶石并恢复 10 点铠甲强度。', 2.8);
      }
      sfx.levelUp();
      scene.remove(r.group);
      r.geos.forEach(g => g.dispose());
      r.mats.forEach(m => m.dispose());
      if (fieldEvents) fieldEvents.onRiftDestroyed(!!r.isTurret);
    }
  }

  function spawnFieldItem(kind, x, z) {
    const isZen = kind === 'zen';
    const group = new T.Group();
    group.position.set(x, 0, z);
    const coreGeo = new T.OctahedronGeometry(0.45, 0);
    const coreMat = new T.MeshStandardMaterial({
      color: isZen ? '#72e6ff' : '#6df5eb',
      emissive: isZen ? '#1e8cff' : '#18c4b8',
      emissiveIntensity: 1.2,
      roughness: 0.2
    });
    const core = new T.Mesh(coreGeo, coreMat);
    core.position.y = 0.95;
    group.add(core);

    const ringGeo = new T.TorusGeometry(0.85, 0.08, 6, 28);
    const ringMat = new T.MeshBasicMaterial({
      color: isZen ? '#ffe266' : '#7df5eb',
      transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false
    });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    const beamGeo = new T.CylinderGeometry(0.12, 0.42, 7.5, 12, 1, true);
    beamGeo.translate(0, 3.75, 0);
    const beamMat = new T.MeshBasicMaterial({
      color: isZen ? '#5ad4ff' : '#5ef5e4',
      transparent: true, opacity: 0.28, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(beamGeo, beamMat));

    scene.add(group);
    fieldItems.push({ kind, x, z, group, core, ring, geos: [coreGeo, ringGeo, beamGeo], mats: [coreMat, ringMat, beamMat] });
    showToast(isZen ? '场上出现金色「禅定印」！拾取可触发 4 秒全屏时间静止！' : '场上出现「光影磁吸核」！拾取可瞬间吸光全图晶石！', 3.0);
  }

  function spawnSealOrb(x, z, onAbsorb) {
    const geo = new T.OctahedronGeometry(0.42, 1);
    const mat = new T.MeshStandardMaterial({
      color: '#ffe066', emissive: '#ff5c26', emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.4
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, 1.35, z);
    scene.add(mesh);
    sealOrbs.push({ x, z, y: 1.35, timer: 0, mesh, geo, mat, onAbsorb });
  }

  function spawnSealFloorVfx(x, z, radius = 10.6) {
    const geo = new T.PlaneGeometry(radius * 2, radius * 2);
    const floorTex = sprites.heroFloorSeals[state.heroId] || sprites.sealFloor;
    const mat = new T.MeshBasicMaterial({
      map: floorTex, transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.06, z);
    scene.add(mesh);
    vfxList.push({
      mesh, life: 0.95, maxLife: 0.95, spinZ: 0.85, scaleStart: 0.28, scaleEnd: 1.04,
      mats: [mat], geos: [geo]
    });
  }

  function spawnCrossSlashVfx(x, z, radius = 10.6) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x, 0.9, z);
    const mats = [], geos = [];
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const outerGeo = new T.PlaneGeometry(radius * 2.15, 2.35);
      const outerMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.beamSlash : null,
        color: cfg.slashColor, transparent: true, opacity: 0.95, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const outer = new T.Mesh(outerGeo, outerMat);
      outer.rotation.set(-Math.PI / 2, 0, rot);
      group.add(outer);

      const coreGeo = new T.PlaneGeometry(radius * 2.05, 0.85);
      const coreMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.beamSlash : null,
        color: cfg.slashCore, transparent: true, opacity: 0.98, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const core = new T.Mesh(coreGeo, coreMat);
      core.rotation.set(-Math.PI / 2, 0, rot);
      core.position.y = 0.04;
      group.add(core);
      mats.push(outerMat, coreMat); geos.push(outerGeo, coreGeo);
    }
    const burstGeo = new T.PlaneGeometry(radius * 0.72, radius * 0.72);
    const burstMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.sparkStar : null,
      color: cfg.slashCore, transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const burst = new T.Mesh(burstGeo, burstMat);
    burst.rotation.x = -Math.PI / 2;
    burst.position.y = 0.08;
    group.add(burst);
    mats.push(burstMat); geos.push(burstGeo);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.48, maxLife: 0.48, spinSpeed: 0, scaleStart: 0.42, scaleEnd: 1.15,
      mats, geos
    });
  }

  function spawnFlamePunchVfx(x, z, angle, evolved = false) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x, 0.95, z);
    group.rotation.y = -angle;
    const mats = [], geos = [];
    const scaleW = evolved ? 1.55 : 1.0;

    const coneGeo = new T.ConeGeometry(1.55 * scaleW, 6.8, 20, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    coneGeo.translate(3.4, 0, 0);
    const coneMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: cfg.slashColor, transparent: true, opacity: 0.9, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(coneGeo, coneMat));
    mats.push(coneMat); geos.push(coneGeo);

    const coreGeo = new T.PlaneGeometry(7.2, 2.3 * scaleW);
    coreGeo.translate(3.6, 0, 0);
    const coreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.lanceThrust : null,
      color: cfg.slashCore, transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const coreM = new T.Mesh(coreGeo, coreMat);
    coreM.rotation.x = -Math.PI / 2;
    group.add(coreM);
    mats.push(coreMat); geos.push(coreGeo);

    for (let i = 0; i < 3; i++) {
      const rGeo = new T.PlaneGeometry((1.5 + i * 0.85) * scaleW, (1.5 + i * 0.85) * scaleW);
      const rMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.shockRing : null,
        color: i === 0 ? cfg.slashCore : cfg.glowColor, transparent: true, opacity: 0.9, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const rM = new T.Mesh(rGeo, rMat);
      rM.rotation.y = Math.PI / 2;
      rM.position.x = 1.2 + i * 1.85;
      group.add(rM);
      mats.push(rMat); geos.push(rGeo);
    }

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.36, maxLife: 0.36, spinSpeed: 0, scaleStart: 0.68, scaleEnd: 1.2,
      mats, geos
    });
  }

  function spawnFirePillarVfx(x, z, radius = 1.9, outerColor = null, innerColor = null) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x, 0, z);
    const mats = [], geos = [];

    const colGeo = new T.CylinderGeometry(radius * 0.56, radius * 0.88, 5.8, 20, 1, true);
    colGeo.translate(0, 2.9, 0);
    const colMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: outerColor || cfg.slashColor, transparent: true, opacity: 0.88, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(colGeo, colMat));
    mats.push(colMat); geos.push(colGeo);

    const innerGeo = new T.CylinderGeometry(radius * 0.24, radius * 0.42, 5.4, 14, 1, true);
    innerGeo.translate(0, 2.7, 0);
    const innerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: innerColor || cfg.slashCore, transparent: true, opacity: 0.95, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(innerGeo, innerMat));
    mats.push(innerMat); geos.push(innerGeo);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.42, maxLife: 0.42, spinSpeed: 5.5, scaleStart: 0.65, scaleEnd: 1.15,
      mats, geos
    });
    spawnRingVfx(x, z, radius * 1.35, outerColor || cfg.glowColor, 0.36);
  }

  function spawnEarthSpikeVfx(x, z, scale = 1.0) {
    if (Vfx && Vfx.createEarthSpikeCluster) {
      const cl = Vfx.createEarthSpikeCluster(scale);
      cl.group.position.set(x, 0, z);
      scene.add(cl.group);
      vfxList.push({
        mesh: cl.group, life: 0.62, maxLife: 0.62, spinSpeed: 0, scaleStart: 0.38, scaleEnd: 1.08,
        mats: cl.mats, geos: cl.geos
      });
    }
    spawnRingVfx(x, z, 1.85 * scale, '#f5a623', 0.36);
    spawnSparks(x, z, '#ffd257', 6);
  }

  function spawnLinearThrustVfx(x, z, angle, length = 5.0, width = 1.1, outerColor = '#45c8ff', coreColor = '#ffffad') {
    const group = new T.Group();
    group.position.set(x, 0.88, z);
    group.rotation.y = -angle;
    const outerGeo = new T.PlaneGeometry(length * 1.08, width * 1.75);
    outerGeo.translate(length * 0.54, 0, 0);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.lanceThrust : null,
      color: outerColor, transparent: true, opacity: 0.94, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m1 = new T.Mesh(outerGeo, outerMat);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);

    // Cross-vertical fin plane so the lance thrust has true 3D volume from 48° angle!
    const vertGeo = new T.PlaneGeometry(length * 1.04, width * 1.15);
    vertGeo.translate(length * 0.52, 0, 0);
    const coreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.lanceThrust : null,
      color: coreColor, transparent: true, opacity: 0.9, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(vertGeo, coreMat);
    m2.position.y = 0.08;
    group.add(m2);

    const ringGeo = new T.PlaneGeometry(width * 1.55, width * 1.55);
    const ringMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color: outerColor, transparent: true, opacity: 0.86, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const ringM = new T.Mesh(ringGeo, ringMat);
    ringM.rotation.y = Math.PI / 2;
    ringM.position.x = length * 0.36;
    group.add(ringM);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.24, maxLife: 0.24, spinSpeed: 0, scaleStart: 0.8, scaleEnd: 1.14,
      mats: [outerMat, coreMat, ringMat], geos: [outerGeo, vertGeo, ringGeo]
    });
  }

  function spawnClawCrossVfx(x, z, angle, radius = 3.8, color = '#ffc145') {
    const group = new T.Group();
    group.position.set(x + Math.cos(angle) * (radius * 0.45), 0.95, z + Math.sin(angle) * (radius * 0.45));
    group.rotation.y = -angle;
    const sz = radius * 1.48;
    const outerGeo = new T.PlaneGeometry(sz, sz);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.clawSlash : null,
      color, transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m1 = new T.Mesh(outerGeo, outerMat);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);

    const coreGeo = new T.PlaneGeometry(sz * 0.94, sz * 0.94);
    const coreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.clawSlash : null,
      color: '#fff6b8', transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(coreGeo, coreMat);
    m2.rotation.x = -Math.PI / 2;
    m2.position.y = 0.05;
    group.add(m2);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.3, maxLife: 0.3, spinSpeed: 0, scaleStart: 0.62, scaleEnd: 1.24,
      mats: [outerMat, coreMat], geos: [outerGeo, coreGeo]
    });
  }

  function spawnPhantomDashLine(x1, z1, x2, z2, color = '#45c8ff') {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const ang = Math.atan2(dz, dx);
    const group = new T.Group();
    group.position.set((x1 + x2) * 0.5, 0.9, (z1 + z2) * 0.5);
    group.rotation.y = -ang;
    const geo1 = new T.PlaneGeometry(len + 0.6, 1.35);
    const mat1 = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.dashStreak : null,
      color, transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m1 = new T.Mesh(geo1, mat1);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);
    const geo2 = new T.PlaneGeometry(len + 0.4, 0.52);
    const mat2 = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.dashStreak : null,
      color: '#e8fbff', transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(geo2, mat2);
    m2.rotation.x = -Math.PI / 2;
    m2.position.y = 0.04;
    group.add(m2);
    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.38, maxLife: 0.38, spinSpeed: 0, scaleStart: 1.0, scaleEnd: 1.04,
      mats: [mat1, mat2], geos: [geo1, geo2]
    });
  }

  function spawnFissureCanyonVfx(x, z, angle, length = 15, width = 4.6) {
    const group = new T.Group();
    group.position.set(x, 0.09, z);
    group.rotation.y = -angle;
    const outerGeo = new T.PlaneGeometry(length, width * 1.25);
    outerGeo.translate(length * 0.5, 0, 0);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.fissure : null,
      color: '#ffffff', transparent: true, opacity: 0.96, side: T.DoubleSide, depthWrite: false
    });
    const m1 = new T.Mesh(outerGeo, outerMat);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);

    const glowGeo = new T.PlaneGeometry(length * 0.98, width * 0.9);
    glowGeo.translate(length * 0.5, 0, 0);
    const glowMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.beamSlash : null,
      color: '#ffbe38', transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(glowGeo, glowMat);
    m2.rotation.x = -Math.PI / 2;
    m2.position.y = 0.04;
    group.add(m2);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 1.05, maxLife: 1.05, spinSpeed: 0, scaleStart: 0.78, scaleEnd: 1.06,
      mats: [outerMat, glowMat], geos: [outerGeo, glowGeo]
    });
  }

  function spawnSkyAxeCleaveVfx(x, z, angle, length = 13.5, width = 4.4) {
    const group = new T.Group();
    group.position.set(x, 1.05, z);
    group.rotation.y = -angle;
    const outerGeo = new T.PlaneGeometry(length, width * 1.35);
    outerGeo.translate(length * 0.42, 0, 0);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.beamSlash : null,
      color: '#ffe570', transparent: true, opacity: 0.95, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m1 = new T.Mesh(outerGeo, outerMat);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);

    const coreGeo = new T.PlaneGeometry(length * 1.04, width * 0.52);
    coreGeo.translate(length * 0.42, 0, 0);
    const coreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.beamSlash : null,
      color: '#ffffff', transparent: true, opacity: 0.99, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(coreGeo, coreMat);
    m2.rotation.x = -Math.PI / 2;
    m2.position.y = 0.05;
    group.add(m2);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.62, maxLife: 0.62, spinSpeed: 0, scaleStart: 0.55, scaleEnd: 1.18,
      mats: [outerMat, coreMat], geos: [outerGeo, coreGeo]
    });
  }

  function spawnTidalWave(x, z, angle, dmg, width = 5.6, range = 14.5) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const group = new T.Group();
    group.position.set(x + dx * 1.2, 0.82, z + dz * 1.2);
    group.rotation.y = -angle;

    const crestGeo = new T.PlaneGeometry(4.4, width * 1.25);
    const crestMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.tidalCrest : null,
      color: '#66d9ff', transparent: true, opacity: 0.94, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const crest = new T.Mesh(crestGeo, crestMat);
    crest.rotation.x = -Math.PI / 2;
    group.add(crest);

    const foamGeo = new T.PlaneGeometry(2.8, width * 1.12);
    const foamMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.tidalCrest : null,
      color: '#ffffff', transparent: true, opacity: 0.85, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const foam = new T.Mesh(foamGeo, foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0.55, 0.12, 0);
    group.add(foam);

    const wallGeo = new T.CylinderGeometry(width * 0.46, width * 0.54, 2.4, 20, 1, true, -Math.PI * 0.5, Math.PI);
    const wallMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#5ad4ff', transparent: true, opacity: 0.58, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const wall = new T.Mesh(wallGeo, wallMat);
    wall.rotation.y = Math.PI / 2;
    wall.position.y = 0.72;
    group.add(wall);

    scene.add(group);
    tidalWaves.push({
      x: group.position.x, z: group.position.z, dx, dz, speed: 20.5,
      width, traveled: 0, range, dmg, hit: new Set(),
      group, geos: [crestGeo, foamGeo, wallGeo], mats: [crestMat, foamMat, wallMat]
    });
  }

  function spawnBurnZone(x, z, radius = 2.6, duration = 3.2) {
    const geo = new T.PlaneGeometry(radius * 2.15, radius * 2.15);
    const mat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.burnZone : null,
      color: '#ff9648', transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, 0.055, z);
    scene.add(mesh);
    burnZones.push({ x, z, radius, life: duration, maxLife: duration, tick: 0.25, mesh, geo, mat });
  }

  function spawnSwordWave(x, z, angle, dmg, scale = 1.0, golden = false) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x + Math.cos(angle) * 0.9, 0.78, z + Math.sin(angle) * 0.9);
    group.rotation.y = -angle;
    const arcGeo = new T.PlaneGeometry(3.2 * scale, 3.2 * scale);
    const arcMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.slashArc : null,
      color: golden ? cfg.slashCore : cfg.slashColor, transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m = new T.Mesh(arcGeo, arcMat);
    m.rotation.x = -Math.PI / 2;
    group.add(m);
    scene.add(group);

    swordWaves.push({
      group, geo: arcGeo, mat: arcMat,
      x: group.position.x, z: group.position.z,
      vx: Math.cos(angle) * 16.5, vz: Math.sin(angle) * 16.5,
      radius: 1.5 * scale, dmg, life: 0.62, maxLife: 0.62, hit: new Set()
    });
  }

  function spawnFlameArrow(x, z, target, pierce = 0) {
    const angle = target ? Math.atan2(target.z - z, target.x - x) : state.player.aimAngle;
    const group = new T.Group();
    group.position.set(x, 0.95, z);
    group.rotation.y = -angle;

    const shaftGeo = new T.PlaneGeometry(1.85, 0.72);
    const shaftMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.lanceThrust : null,
      color: '#ffe570', transparent: true, opacity: 0.98, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const sMesh = new T.Mesh(shaftGeo, shaftMat);
    sMesh.rotation.x = -Math.PI / 2;
    group.add(sMesh);

    const glowGeo = new T.PlaneGeometry(2.1, 1.15);
    const glowMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.lanceThrust : null,
      color: '#ff6226', transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const gMesh = new T.Mesh(glowGeo, glowMat);
    gMesh.rotation.x = -Math.PI / 2;
    gMesh.position.y = -0.02;
    group.add(gMesh);

    scene.add(group);
    arrows.push({
      group, geos: [shaftGeo, glowGeo], mats: [shaftMat, glowMat],
      x, z, angle, speed: 18.5, target, pierce, life: 2.0, hit: new Set()
    });
  }

  function spawnBoomerangTrail(x, z, color = '#ff8a2e') {
    const geo = new T.PlaneGeometry(1.05, 1.05);
    const mat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.sparkStar : null,
      color, transparent: true, opacity: 0.8, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.85, z);
    scene.add(mesh);
    vfxList.push({
      mesh, life: 0.22, maxLife: 0.22, spinSpeed: 0, spinZ: 4, scaleStart: 1.0, scaleEnd: 0.18,
      mats: [mat], geos: [geo]
    });
  }

  function launchBoomerang(originX, originZ, angle, curveSign = 1, studioPreview = false, weaponKind = false) {
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const perpX = -dirZ * curveSign;
    const perpZ = dirX * curveSign;
    const isEagle = weaponKind === true || weaponKind === 'eagleRing';
    const isAxe = weaponKind === 'thunderAxe';
    const scale = state.build.evoRanged ? 1.42 : (state.build.boomRank >= 3 || state.build.fyRingRank >= 3) ? 1.2 : 1.0;

    const group = new T.Group();
    group.position.set(originX + dirX * 0.6, 0.92, originZ + dirZ * 0.6);

    const discGeo = new T.PlaneGeometry(2.05 * scale, 2.05 * scale);
    const discTex = isAxe && sprites.weapons.thunderAxe ? sprites.weapons.thunderAxe : isEagle ? sprites.weapons.eagleRing : sprites.boomerang;
    const discMat = new T.MeshBasicMaterial({
      map: discTex, transparent: true, alphaTest: 0.15, side: T.DoubleSide, depthWrite: false
    });
    const disc = new T.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2 + 0.22;
    group.add(disc);

    const haloGeo = new T.RingGeometry(0.88 * scale, 1.08 * scale, 28);
    const haloMat = new T.MeshBasicMaterial({
      color: isAxe ? '#ffe570' : isEagle ? '#45c4ff' : '#ff962e', transparent: true, opacity: 0.68, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2 + 0.22;
    group.add(halo);

    const shMat = shadowMatBase.clone();
    const sh = new T.Mesh(shadowGeo, shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = -0.88;
    sh.scale.set(0.75 * scale, 0.5 * scale, 1);
    group.add(sh);

    scene.add(group);
    boomerangs.push({
      group, disc, halo, geos: [discGeo, haloGeo], mats: [discMat, haloMat, shMat],
      x: originX + dirX * 0.6, z: originZ + dirZ * 0.6,
      dirX, dirZ, perpX, perpZ, curveSign, hitRadius: 1.38 * scale,
      isThunderAxe: isAxe, isPassiveRing: isEagle,
      phase: 'out', timer: 0,
      outDuration: studioPreview ? 0.48 : 0.44,
      hoverDuration: 0.28 + state.build.boomRank * 0.08,
      hoverTick: 0, trailTimer: 0, evoArrowTimer: 0.18,
      hitOut: new Set(), hitBack: new Set(), studioPreview
    });
  }

  function spawnSupplyChest() {
    const pt = World.findClearSpawn(state.player.x, state.player.z, 10, 22, 2.2, arena);
    const x = pt.x, z = pt.z;

    const group = new T.Group();
    group.position.set(x, 0, z);
    const boxGeo = new T.BoxGeometry(1.05, 0.82, 0.82);
    const boxMat = new T.MeshStandardMaterial({ color: '#c92e2e', metalness: 0.45, roughness: 0.35 });
    const box = new T.Mesh(boxGeo, boxMat);
    box.position.y = 0.45;
    group.add(box);

    const trimGeo = new T.BoxGeometry(1.12, 0.16, 0.88);
    const trimMat = new T.MeshBasicMaterial({ color: '#ffe078' });
    const trim = new T.Mesh(trimGeo, trimMat);
    trim.position.y = 0.55;
    group.add(trim);

    // Tall golden sky-beam so the player spots the chest instantly across the arena!
    const beamGeo = new T.CylinderGeometry(0.18, 0.58, 9, 16, 1, true);
    beamGeo.translate(0, 4.5, 0);
    const beamMat = new T.MeshBasicMaterial({
      color: '#ffda66', transparent: true, opacity: 0.32, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(beamGeo, beamMat));

    scene.add(group);
    chests.push({ x, z, group, geos: [boxGeo, trimGeo, beamGeo], mats: [boxMat, trimMat, beamMat] });
    showToast('光影补给宝箱降临！靠近拾取可获额外强化与回血。', 3.4);
    sfx.levelUp();
  }

  // ---- Shared Reusable Geometries & Pooled DOM Layers (60 FPS under Heavy Swarms!) ----
  const sharedSparkGeo = new T.PlaneGeometry(0.46, 0.46);
  const sharedAfterimageGeo = new T.PlaneGeometry(1, 1);
  sharedAfterimageGeo.translate(0, 0.44, 0);
  const MAX_ACTIVE_VFX = 145;
  const MAX_FLOATERS = 32;
  const floaterPool = [];

  function acquireFloaterEl() {
    if (floaterPool.length > 0) {
      const el = floaterPool.pop();
      el.hidden = false;
      return el;
    }
    const el = document.createElement('div');
    floatLayer.appendChild(el);
    return el;
  }

  function releaseFloaterEl(el) {
    el.hidden = true;
    floaterPool.push(el);
  }

  // Reusable World-Space HP Bars (Elites, Rifts, Damaged Brutes)
  const hpBarPool = [];
  function ensureHpBarNode(idx) {
    while (hpBarPool.length <= idx) {
      const wrap = document.createElement('div');
      wrap.className = 'world-hpbar';
      wrap.hidden = true;
      wrap.innerHTML = '<div class="world-hpbar-tag"></div><div class="world-hpbar-track"><div class="world-hpbar-fill"></div></div>';
      if (hpBarLayer) hpBarLayer.appendChild(wrap);
      hpBarPool.push({
        el: wrap,
        tag: wrap.querySelector('.world-hpbar-tag'),
        fill: wrap.querySelector('.world-hpbar-fill')
      });
    }
    return hpBarPool[idx];
  }

  // Reusable Off-Screen Tactical Edge Pointers (Boss, Elites, Rifts, Chests, Field Items)
  const offscreenPool = [];
  function ensureOffscreenNode(idx) {
    while (offscreenPool.length <= idx) {
      const el = document.createElement('div');
      el.className = 'edge-pointer';
      el.hidden = true;
      el.innerHTML = '<span class="ep-arrow"></span><span class="ep-badge"></span><small class="ep-dist"></small>';
      if (offscreenLayer) offscreenLayer.appendChild(el);
      offscreenPool.push({
        el,
        arrow: el.querySelector('.ep-arrow'),
        badge: el.querySelector('.ep-badge'),
        dist: el.querySelector('.ep-dist')
      });
    }
    return offscreenPool[idx];
  }

  function hideWorldHudPools() {
    for (const bar of hpBarPool) bar.el.hidden = true;
    for (const ptr of offscreenPool) ptr.el.hidden = true;
    if (lowHpVignette) lowHpVignette.hidden = true;
  }

  function spawnSparks(x, z, color = '#ffbe42', count = 6) {
    if (vfxList.length >= MAX_ACTIVE_VFX) return;
    const allowed = Math.min(count, Math.max(1, MAX_ACTIVE_VFX - vfxList.length));
    for (let i = 0; i < allowed; i++) {
      const mat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.sparkStar : null,
        color, transparent: true, opacity: 1, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const mesh = new T.Mesh(sharedSparkGeo, mat);
      mesh.position.set(x, 0.85 + Math.random() * 0.48, z);
      mesh.rotation.set(-0.55, 0, Math.random() * Math.PI);
      const sc = 0.65 + Math.random() * 0.75;
      mesh.scale.setScalar(sc);
      const a = Math.random() * Math.PI * 2;
      const sp = 3.2 + Math.random() * 5.8;
      scene.add(mesh);
      vfxList.push({
        mesh, vx: Math.cos(a) * sp, vy: 3.4 + Math.random() * 3.6, vz: Math.sin(a) * sp,
        gravity: 15, life: 0.28 + Math.random() * 0.15, maxLife: 0.42, isStarSpark: true,
        mats: [mat], geos: []
      });
    }
  }

  function spawnAfterimage(x, z, facingSign, tex) {
    const mat = new T.MeshBasicMaterial({
      map: tex, color: heroCfg().afterimageColor, transparent: true, opacity: 0.58, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false
    });
    const mesh = new T.Mesh(sharedAfterimageGeo, mat);
    mesh.position.set(x, 0.02, z);
    mesh.rotation.x = -0.36;
    const h = heroRig.baseHeight * state.heroScale;
    mesh.scale.set(facingSign * h, h, 1);
    scene.add(mesh);
    afterimages.push({ mesh, geo: null, mat, life: 0.24, maxLife: 0.24 });
  }

  function spawnFloatText(worldX, worldY, worldZ, text, cls = '') {
    let entry;
    if (floaters.length >= MAX_FLOATERS) {
      let recycleIdx = floaters.findIndex(f => !f.important);
      if (recycleIdx < 0) recycleIdx = 0;
      entry = floaters.splice(recycleIdx, 1)[0];
    } else {
      entry = { el: acquireFloaterEl() };
    }
    entry.el.className = 'dmg-pop ' + cls;
    entry.el.textContent = text;
    entry.el.style.opacity = '1';
    entry.x = worldX + (Math.random() - 0.5) * 0.45;
    entry.y = worldY;
    entry.z = worldZ;
    entry.vy = 2.1;
    entry.life = 0.65;
    entry.maxLife = 0.65;
    entry.important = cls.includes('is-crit') || cls.includes('is-player') || cls.includes('is-heal');
    floaters.push(entry);
  }

  // ---- Flexible Telegraphs (Circle, Cone Sector, Charge Corridor) ----
  function createCircleTelegraph(x, z, radius) {
    const group = new T.Group();
    group.position.set(x, 0.04, z);
    const ringGeo = new T.RingGeometry(radius - 0.12, radius, 40);
    const ringMat = new T.MeshBasicMaterial({ color: '#ff2e63', transparent: true, opacity: 0.92, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const fillGeo = new T.CircleGeometry(radius, 36);
    const fillMat = new T.MeshBasicMaterial({ color: '#ff2e63', transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false });
    const fill = new T.Mesh(fillGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.setScalar(0.05);
    group.add(fill);
    scene.add(group);
    return {
      update(p) { fill.scale.setScalar(clamp(p, 0.05, 1)); },
      dispose() { scene.remove(group); ringGeo.dispose(); ringMat.dispose(); fillGeo.dispose(); fillMat.dispose(); }
    };
  }

  function createConeTelegraph(x, z, angle, radius, arcRad) {
    const group = new T.Group();
    group.position.set(x, 0.045, z);
    group.rotation.y = -angle;
    const outGeo = new T.RingGeometry(radius - 0.16, radius, 28, 1, -arcRad / 2, arcRad);
    const outMat = new T.MeshBasicMaterial({ color: '#ff2e63', transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false });
    const out = new T.Mesh(outGeo, outMat);
    out.rotation.x = -Math.PI / 2;
    group.add(out);

    const fillGeo = new T.CircleGeometry(radius, 28, -arcRad / 2, arcRad);
    const fillMat = new T.MeshBasicMaterial({ color: '#ff2e63', transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false });
    const fill = new T.Mesh(fillGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.setScalar(0.05);
    group.add(fill);
    scene.add(group);
    return {
      update(p) { fill.scale.setScalar(clamp(p, 0.05, 1)); },
      dispose() { scene.remove(group); outGeo.dispose(); outMat.dispose(); fillGeo.dispose(); fillMat.dispose(); }
    };
  }

  function createRectTelegraph(x, z, angle, length, width) {
    const group = new T.Group();
    group.position.set(x, 0.045, z);
    group.rotation.y = -angle;
    const outGeo = new T.PlaneGeometry(length, width);
    outGeo.translate(length / 2, 0, 0);
    const outMat = new T.MeshBasicMaterial({ color: '#ff2e63', transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false });
    const out = new T.Mesh(outGeo, outMat);
    out.rotation.x = -Math.PI / 2;
    group.add(out);

    const fillGeo = new T.PlaneGeometry(length, width);
    fillGeo.translate(length / 2, 0, 0);
    const fillMat = new T.MeshBasicMaterial({ color: '#ff3b72', transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false });
    const fill = new T.Mesh(fillGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.scale.set(0.05, 1, 1);
    group.add(fill);
    scene.add(group);
    return {
      update(p) { fill.scale.set(clamp(p, 0.05, 1), 1, 1); },
      dispose() { scene.remove(group); outGeo.dispose(); outMat.dispose(); fillGeo.dispose(); fillMat.dispose(); }
    };
  }

  // ---- Game State ----
  const keys = new Set();
  const touchStick = { active: false, id: null, x: 0, y: 0, cx: 0, cy: 0 };
  const isTouchDevice = matchMedia('(pointer: coarse)').matches;
  const mouse = { ndcX: 0, ndcY: 0, worldX: 3, worldZ: 0, down: false };
  const raycaster = new T.Raycaster();
  const groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const rayHit = new T.Vector3();

  const state = {
    mode: 'menu', // 'menu' | 'playing' | 'upgrade' | 'paused' | 'recipe' | 'ended' | 'studio' | 'base'
    runSeq: 0,
    runMode: 'standard', // 'standard' | 'endless'
    difficultyId: save.selectedDifficulty || 'standard',
    heroId: 'yanlong',
    controlMode: 'auto',
    elapsed: 0,
    hp: 110,
    maxHp: 110,
    level: 1,
    xp: 0,
    xpNeed: 10,
    energy: 35,
    maxEnergy: 100,
    kills: 0,
    sealedStones: 0,
    evades: 0,
    hitsTaken: 0,
    comboHits: 0,
    comboTimer: 0,
    maxCombo: 0,
    zenTimer: 0,
    vacuumTimer: 0,
    fieldItemTimer: 26,
    endlessTier: 0,
    nextBossTime: BOSS_SPAWN_TIME,
    crystalStreak: 0,
    crystalStreakTimer: 0,
    comboStage: 0,
    bossFightStart: 0,
    bossFightSec: 0,
    hitstop: 0,
    slowMoTimer: 0,
    shake: 0,
    ultPending: 0,
    spawnTimer: 0.7,
    bowTimer: 1.5,
    fyRingTimer: 1.8,
    auraTick: 0.35,
    chestMarks: [45, 105],
    chestIdx: 0,
    riftMarks: [28, 72, 118],
    riftIdx: 0,
    eliteMarks: [{ time: 55, kind: 'grunt', name: '精英鳄鱼兽王' }, { time: 110, kind: 'brute', name: '精英魔牛兽王' }],
    eliteIdx: 0,
    eventMarks: [35, 75, 115],
    eventIdx: 0,
    eclipseTimer: 0,
    radarJamTimer: 0,
    bossRushIdx: 0,
    pendingUpgrades: 0,
    pendingUpgradeTitle: null,
    pendingUpgradeCallback: null,
    passiveTier: 1,
    fyHitCounter: 0,
    bossSpawned: false,
    bossRef: null,
    bossSealMode: false,
    upgradeOffers: [],
    rerollsLeft: 1,
    banishesLeft: 2,
    banishedIds: new Set(),
    banishMode: false,
    heroScale: 1.0,
    camFocus: { x: 0, z: 0, softTimer: 0 },
    build: Upgrades.createEmptyBuild(),
    player: {
      x: 0, z: 0, vx: 0, vz: 0, facingSign: 1, visualFlip: 1, aimAngle: 0,
      pose: 'idle', poseTimer: 0, jumpY: 0,
      attackCd: 0, dashCd: 0, dashTimer: 0, dashDx: 1, dashDz: 0, dashGhostTimer: 0,
      dashCleaveTimer: 0, boomCd: 0, punchCd: 0, invuln: 0, flashTimer: 0,
      shieldReady: false, shieldCd: 0,
      guardTimer: 0, guardTriggered: false,
      whirlTimer: 0, whirlTick: 0, whirlLightningTick: 0, whirlArrowTick: 0,
      blink: null, leap: null, ramCharge: null, chargePunch: null, kickChain: null,
      windStacks: 0, windStackTimer: 0, ultFreezeTimer: 0
    },
    studio: {
      pose: 'idle', closeup: false, showDummy: true, dummyKindIdx: 0, facingSign: 1
    }
  };

  function diffCfg() {
    return Base.DIFFICULTIES.find(d => d.id === state.difficultyId) || Base.DIFFICULTIES[0];
  }

  function arenaCfg() {
    return Base.ARENAS.find(a => a.id === save.selectedArena) || Base.ARENAS[0];
  }

  function bossSpec(kind) {
    const cat = Base.BOSS_CATALOG || {};
    return cat[kind] || cat.boss || { id: 'boss', name: '黑魔兽', hpMult: 1.0, speed: 2.55, height: 4.15, shadow: 1.48, radius: 1.5, glowColor: '#ff2e63', banner: '黑 魔 兽 降 临 ！', introTip: '终极异能兽降临！' };
  }

  function isBossKind(kind) {
    return kind === 'boss' || kind === 'jiewang' || kind === 'dark_yanlong';
  }

  function renderDifficultyStrip() {
    const host = $('diff-select-row');
    if (!host) return;
    host.replaceChildren();
    for (const d of Base.DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.diff = d.id;
      btn.className = 'diff-pill' + (state.difficultyId === d.id ? ' is-selected' : '');
      btn.title = d.desc;
      btn.innerHTML = `<strong>${d.name}</strong><span>${d.tag}</span>`;
      btn.addEventListener('click', () => {
        ensureAudio();
        state.difficultyId = d.id;
        save.selectedDifficulty = d.id;
        Base.writeSave(save);
        renderDifficultyStrip();
        sfx.crystal(3);
      });
      host.appendChild(btn);
    }
  }

  function heroCfg() {
    return Roster.HEROES[state.heroId] || Roster.HEROES.yanlong;
  }

  function heroTex(pose) {
    const bank = sprites.heroes[state.heroId] || sprites.hero;
    return bank[pose] || bank.idle;
  }

  function selectHero(id) {
    if (!Roster.HEROES[id]) return;
    state.heroId = id;
    const cfg = heroCfg();
    heroRig.setTexture(heroTex(state.mode === 'studio' ? state.studio.pose : 'idle'));
    heroGlow.color.set(cfg.glowColor);

    $('hud-emblem').textContent = cfg.emblem;
    $('hud-emblem').style.background = `linear-gradient(135deg, ${cfg.accentColor}, #141a26)`;
    $('hud-hero-name').textContent = cfg.name;
    $('hero-hud-card').style.borderLeftColor = cfg.accentColor;
    $('btn-start-play').textContent = `${cfg.shortTitle} · 合体突围`;
    $('start-overlay').style.setProperty('--h-accent', cfg.accentColor);
    $('start-overlay').style.setProperty('--h-glow', cfg.glowColor);

    $('slot-dash').querySelector('strong').textContent = cfg.skills.dash.name;
    $('slot-dash').querySelector('small').textContent = cfg.skills.dash.sub;
    $('slot-boom').querySelector('strong').textContent = cfg.skills.e.name;
    $('slot-boom').querySelector('small').textContent = cfg.skills.e.sub;
    $('slot-punch').querySelector('strong').textContent = cfg.skills.q.name;
    $('slot-punch').querySelector('small').textContent = cfg.skills.q.sub;
    $('slot-ult').querySelector('strong').textContent = cfg.skills.ult.name;
    $('slot-ult').querySelector('small').textContent = cfg.skills.ult.sub;

    document.querySelectorAll('[data-hero]').forEach(b => b.classList.toggle('is-selected', b.dataset.hero === id));
    document.querySelectorAll('[data-studio-hero]').forEach(b => b.classList.toggle('is-active', b.dataset.studioHero === id));
    const bonuses = Base.getTalentBonuses(save);
    state.maxHp = cfg.maxHp + bonuses.bonusHp;
    state.hp = state.maxHp;
    renderHeroPreview(cfg);
    renderBuildStrip();
    syncHud();
  }

  function heroArtUrl(id) {
    const svg = sprites.heroArt[id];
    return svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : '';
  }

  // 浅色主题（黑犀 / 地虎 / 雪獒）上的徽记文字改用深色，保证对比度
  function onAccentColor(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return lum > 150 ? '#101826' : '#ffffff';
  }

  function renderHeroStrip() {
    document.querySelectorAll('#hero-select-grid [data-hero]').forEach(btn => {
      const id = btn.dataset.hero;
      const cfg = Roster.HEROES[id];
      if (!cfg) return;
      btn.style.setProperty('--h-accent', cfg.accentColor);
      btn.style.setProperty('--h-on-accent', onAccentColor(cfg.accentColor));
      const img = btn.querySelector('img');
      if (img) img.src = heroArtUrl(id);
    });
  }

  function renderHeroPreview(cfg) {
    const host = $('hero-preview-card');
    if (!host || !cfg) return;
    const stats = [
      { label: '强度', val: `${cfg.maxHp}`, pct: clamp(((cfg.maxHp - 80) / 80) * 100, 18, 100) },
      { label: '移速', val: cfg.speed.toFixed(2), pct: clamp(((cfg.speed - 4.4) / 2.2) * 100, 18, 100) },
      { label: '攻速', val: `${(1 / cfg.attackCd).toFixed(1)}/s`, pct: clamp((((1 / cfg.attackCd) - 2.0) / 2.8) * 100, 18, 100) },
      { label: '范围', val: `${cfg.reach.toFixed(1)}m`, pct: clamp(((cfg.reach - 3.0) / 1.6) * 100, 18, 100) },
      { label: '充能', val: `${Math.round((cfg.energyGainMult || 1) * 100)}%`, pct: clamp((((cfg.energyGainMult || 1) - 0.7) / 0.5) * 100, 18, 100) }
    ];
    host.style.setProperty('--hp-accent', cfg.accentColor);
    host.style.setProperty('--hp-on-accent', onAccentColor(cfg.accentColor));
    host.innerHTML = `
      <div class="hp-stage">
        <span class="hp-glyph" aria-hidden="true">${cfg.emblem}</span>
        <img class="hp-portrait" src="${heroArtUrl(cfg.id)}" alt="" aria-hidden="true" draggable="false">
      </div>
      <div class="hp-info">
        <div class="hp-preview-head">
          <strong>${cfg.name}</strong>
          <em>${cfg.shortTitle}</em>
          <span>${cfg.tagline}</span>
        </div>
        <div class="hp-preview-bars">
          ${stats.map(s => `<div class="hp-stat-row"><span>${s.label}</span><b>${s.val}</b><div class="hp-stat-track"><i style="width:${s.pct.toFixed(0)}%"></i></div></div>`).join('')}
        </div>
        <div class="hp-preview-skills">
          <span><b>Space</b>${cfg.skills.dash.name}</span>
          <span><b>E</b>${cfg.skills.e.name}</span>
          <span><b>Q</b>${cfg.skills.q.name}</span>
          <span><b>R</b>${cfg.skills.ult.name}</span>
        </div>
      </div>
    `;
  }

  // ---- Light-Shadow Base (魔灵石图鉴 / 光影天赋 / 特摄战场切换) ----
  let modeBeforeBase = 'menu';

  function syncStoneDisplays() {
    if ($('hud-stones')) $('hud-stones').textContent = `${save.stones}石`;
    if ($('base-stones')) $('base-stones').textContent = String(save.stones);
  }

  function renderArenaStrip() {
    const host = $('arena-select-strip');
    if (!host) return;
    host.replaceChildren();
    for (const a of Base.ARENAS) {
      const unlocked = save.unlockedArenas.includes(a.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'arena-pill' + (save.selectedArena === a.id ? ' is-selected' : '') + (unlocked ? '' : ' is-locked');
      btn.innerHTML = `<strong>${a.name}</strong><span>${unlocked ? a.tag : `需 ${a.unlockCost} 魔灵石解锁`}</span>`;
      btn.addEventListener('click', () => {
        ensureAudio();
        if (!unlocked) {
          if (save.stones >= a.unlockCost) {
            save.stones -= a.unlockCost;
            save.unlockedArenas.push(a.id);
            switchArena(a.id);
            syncStoneDisplays();
            renderArenaStrip();
            renderBasePanels();
            showToast(`已消耗 ${a.unlockCost} 魔灵石解锁新战场：${a.name}！`, 2.6);
            sfx.evolution();
          } else {
            showToast(`解锁「${a.name}」需要 ${a.unlockCost} 颗魔灵石（当前 ${save.stones} 颗）。`, 2.4);
          }
          return;
        }
        switchArena(a.id);
        renderArenaStrip();
        renderBasePanels();
        sfx.crystal(3);
      });
      host.appendChild(btn);
    }
  }

  function renderBasePanels() {
    syncStoneDisplays();
    const rb = $('base-records-bar');
    if (rb) {
      const m = Math.floor((save.bestEndlessSec || 0) / 60);
      const s = Math.floor((save.bestEndlessSec || 0) % 60);
      const tStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const brSec = save.bestBossRushSec || 0;
      const brStr = brSec > 0 ? `${String(Math.floor(brSec / 60)).padStart(2, '0')}:${String(brSec % 60).padStart(2, '0')}` : '--:--';
      rb.innerHTML = `<span>出战 <b>${save.runsPlayed || 0}</b> 局</span><span>通关 <b>${save.runsWon || 0}</b> 次</span><span>累计封印 <b>${save.totalSealed || 0}</b> 石</span><span>最高连击 <b>${save.bestCombo || 0} HIT</b></span><span>无尽最长 <b>${tStr}</b></span><span>车轮最快 <b>${brStr}</b></span>`;
    }

    // 1. Bestiary (魔灵石图鉴)
    const bHost = $('base-panel-bestiary');
    bHost.replaceChildren();
    for (const item of Base.BESTIARY) {
      const rec = save.bestiary[item.id] || { seen: 0, sealed: 0 };
      const lit = rec.seen > 0 || rec.sealed > 0;
      const card = document.createElement('div');
      card.className = 'b-card ' + (lit ? 'is-lit' : 'is-unseen');
      card.innerHTML = `
        <img class="b-thumb" src="${sprites.enemyThumbs[item.spriteKey]}" alt="${item.name}">
        <div class="b-card-head"><h3>${item.name}</h3><span class="b-tier">${item.tier}</span></div>
        <p>${item.desc}</p>
        <div class="b-meta">${lit ? `击败 ${rec.seen} 次 · 封印 ${rec.sealed} 颗` : '尚未遭遇 · 进入战场封印点亮'}</div>
      `;
      bHost.appendChild(card);
    }

    // 2. Permanent Talents (光影天赋强化)
    const tHost = $('base-panel-talents');
    tHost.replaceChildren();
    for (const tl of Base.TALENTS) {
      const lv = save.talents[tl.id] || 0;
      const maxed = lv >= tl.maxLevel;
      const cost = maxed ? 0 : tl.costs[lv];
      const card = document.createElement('div');
      card.className = 'b-card' + (lv > 0 ? ' is-lit' : '');
      card.innerHTML = `
        <div class="b-card-head"><h3>[${tl.icon}] ${tl.name}</h3><span class="b-tier">LV.${lv} / ${tl.maxLevel}</span></div>
        <p>${tl.desc(lv)}</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = maxed ? 'btn-secondary' : 'btn-primary';
      btn.disabled = maxed || save.stones < cost;
      btn.textContent = maxed ? '已升至满级' : `消耗 ${cost} 魔灵石强化`;
      btn.addEventListener('click', () => {
        if (maxed || save.stones < cost) return;
        save.stones -= cost;
        save.talents[tl.id] = lv + 1;
        Base.writeSave(save);
        selectHero(state.heroId);
        renderBasePanels();
        sfx.evolution();
      });
      card.appendChild(btn);
      tHost.appendChild(card);
    }

    // 3. Arenas (三大特摄战场切换)
    const aHost = $('base-panel-arenas');
    aHost.replaceChildren();
    for (const ar of Base.ARENAS) {
      const unlocked = save.unlockedArenas.includes(ar.id);
      const selected = save.selectedArena === ar.id;
      const card = document.createElement('div');
      card.className = 'b-card' + (selected ? ' is-lit' : '');
      card.innerHTML = `
        <div class="b-card-head"><h3>${ar.name}</h3><span class="b-tier">${ar.tag}</span></div>
        <p>${ar.desc}</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = selected ? 'btn-secondary' : 'btn-primary';
      if (!unlocked) {
        btn.disabled = save.stones < ar.unlockCost;
        btn.textContent = `消耗 ${ar.unlockCost} 魔灵石解锁`;
      } else {
        btn.textContent = selected ? '当前出战场景' : '切换至此战场';
      }
      btn.addEventListener('click', () => {
        if (!unlocked) {
          if (save.stones < ar.unlockCost) return;
          save.stones -= ar.unlockCost;
          save.unlockedArenas.push(ar.id);
          sfx.evolution();
        } else {
          sfx.crystal(4);
        }
        switchArena(ar.id);
        renderArenaStrip();
        renderBasePanels();
      });
      card.appendChild(btn);
      aHost.appendChild(card);
    }
  }

  function openBaseModal(initialTab = 'bestiary') {
    if (state.mode !== 'base') modeBeforeBase = state.mode;
    state.mode = 'base';
    keys.clear(); mouse.down = false;
    renderBasePanels();
    setBaseTab(initialTab);
    $('base-overlay').hidden = false;
    syncBgmState();
  }

  function closeBaseModal() {
    $('base-overlay').hidden = true;
    state.mode = modeBeforeBase === 'playing' ? 'playing' : modeBeforeBase;
    syncBgmState();
    if (state.mode === 'playing') canvas.focus({ preventScroll: true });
  }

  function setBaseTab(tab) {
    document.querySelectorAll('[data-base-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.baseTab === tab));
    $('base-panel-bestiary').hidden = tab !== 'bestiary';
    $('base-panel-talents').hidden = tab !== 'talents';
    $('base-panel-arenas').hidden = tab !== 'arenas';
  }

  // ---- Pause Menu, Live Combat Stats & WuXing Recipe Modal ----
  let modeBeforeRecipe = 'playing';

  function computeLiveCombatStats() {
    const cfg = heroCfg();
    const s = getStats();
    const effAttackCd = cfg.attackCd * s.haste;
    const passive = Combat ? Combat.getHeroPassive(state.heroId, state.level) : null;

    return [
      { label: '铠甲强度', value: `${Math.ceil(state.hp)} / ${state.maxHp}`, capped: false },
      { label: '全局力量', value: `${s.power.toFixed(2)}×`, capped: s.powerCapped, capNote: '上限3.2×' },
      { label: '挥斩速率', value: `${(1 / effAttackCd).toFixed(2)} 次/秒`, capped: s.hasteCapped, capNote: '攻速已满' },
      { label: '技能范围', value: `${Math.round(s.area * 100)}%`, capped: s.areaCapped, capNote: '上限175%' },
      { label: '移动速度', value: `${s.moveSpeed.toFixed(2)} m/s`, capped: false },
      { label: '暴击率', value: `${Math.round(s.critChance * 100)}%`, capped: s.critChance >= 1, capNote: '百暴' },
      { label: '常驻减伤', value: `${Math.round(s.damageReduction * 100)}%`, capped: s.drCapped, capNote: '上限70%' },
      { label: passive ? `${passive.name}` : '必杀充能', value: passive ? `${passive.tier} 阶觉醒` : `${Math.round(s.energyMult * 100)}%`, capped: passive ? passive.tier >= 3 : false, capNote: '满阶' }
    ];
  }

  function renderRecipeCards(container) {
    if (!container) return;
    container.replaceChildren();
    const list = Upgrades.getResonanceStatuses(state.build, heroCfg().element);
    for (const rec of list) {
      const card = document.createElement('div');
      card.className = `recipe-card is-${rec.status}`;
      card.style.setProperty('--rec-color', rec.color);
      const badge = rec.status === 'active'
        ? '已激活'
        : rec.status === 'ready'
          ? '已就绪 · 下次升级可刷'
          : `还差 ${rec.missing.join(' ')}`;
      card.innerHTML = `
        <div class="recipe-top">
          <span class="recipe-icon">${rec.icon}</span>
          <div class="recipe-titles">
            <strong>${rec.name}</strong>
            <small>配方：${rec.reqLabel}</small>
          </div>
          <span class="recipe-state">${badge}</span>
        </div>
        <p>${rec.summary}</p>
      `;
      container.appendChild(card);
    }
  }

  function renderPauseModal() {
    const cfg = heroCfg();
    const secs = Math.floor(state.elapsed);
    const timeStr = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    if ($('pause-meta')) {
      $('pause-meta').textContent = `${cfg.shortTitle} · LV.${state.level} · ${diffCfg().name} · ${timeStr} · 杀 ${state.kills} · 最高连击 ${state.maxCombo}`;
    }

    const statsHost = $('pause-stats-grid');
    if (statsHost) {
      statsHost.replaceChildren();
      for (const s of computeLiveCombatStats()) {
        const cell = document.createElement('div');
        cell.className = 'pstat-cell' + (s.capped ? ' is-capped' : '');
        cell.innerHTML = `<small>${s.label}${s.capped ? ` <em>${s.capNote}</em>` : ''}</small><strong>${s.value}</strong>`;
        statsHost.appendChild(cell);
      }
    }

    renderRecipeCards($('pause-recipes-grid'));

    const buildHost = $('pause-build-list');
    if (buildHost) {
      buildHost.replaceChildren();
      let count = 0;
      for (const item of Upgrades.CATALOG) {
        const rank = state.build.ranks[item.id] || 0;
        if (!rank) continue;
        count++;
        const chip = document.createElement('span');
        chip.className = 'build-chip' + (item.isEvolution ? ' is-evo' : '') + (item.isRisk ? ' is-risk' : '');
        chip.title = item.desc(Math.max(0, rank - 1));
        chip.innerHTML = `<b>${item.icon}</b>${item.name}${item.maxRank > 1 ? ` Lv.${rank}` : ''}`;
        buildHost.appendChild(chip);
      }
      if (count === 0) {
        const empty = document.createElement('span');
        empty.className = 'pause-empty-note';
        empty.textContent = '暂未选择武装强化，击杀异能兽收集晶石即可升级觉醒。';
        buildHost.appendChild(empty);
      }
    }

    syncAudioButtons();
    if ($('btn-pause-control')) {
      $('btn-pause-control').textContent = state.controlMode === 'auto' ? '操控：自动挥刀' : '操控：手动挥刀';
    }
  }

  function openPauseModal() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    keys.clear();
    mouse.down = false;
    renderPauseModal();
    $('pause-overlay').hidden = false;
    syncBgmState();
  }

  function closePauseModal() {
    if (state.mode !== 'paused') return;
    $('pause-overlay').hidden = true;
    state.mode = 'playing';
    syncBgmState();
    canvas.focus({ preventScroll: true });
  }

  function openRecipeModal() {
    if (state.mode === 'recipe') { closeRecipeModal(); return; }
    if (!['playing', 'paused', 'upgrade'].includes(state.mode)) return;
    modeBeforeRecipe = state.mode;
    state.mode = 'recipe';
    keys.clear();
    mouse.down = false;

    const counts = Upgrades.getElementCounts(state.build, heroCfg().element);
    const sumHost = $('recipe-wuxing-summary');
    if (sumHost) {
      sumHost.replaceChildren();
      for (const [key, meta] of Object.entries(Upgrades.ELEMENTS)) {
        const pip = document.createElement('span');
        pip.className = 'wx-pip' + (counts[key] > 0 ? ' is-lit' : '');
        pip.style.setProperty('--el-color', meta.color);
        pip.textContent = `${meta.label}：${counts[key]} 层`;
        sumHost.appendChild(pip);
      }
    }
    renderRecipeCards($('recipe-modal-grid'));

    const evoTitle = $('recipe-evo-title');
    if (evoTitle) evoTitle.textContent = `${heroCfg().name} · 本命武装超进化条件`;
    const evoHost = $('recipe-evo-grid');
    if (evoHost) {
      evoHost.replaceChildren();
      const evos = Upgrades.CATALOG.filter(x => x.isEvolution && x.rarity === 'evolution' && x.heroOnly === state.heroId);
      for (const evo of evos) {
        const owned = (state.build.ranks[evo.id] || 0) > 0;
        const ready = !owned && evo.prereq ? evo.prereq(state.build, counts) : false;
        const st = owned ? 'active' : ready ? 'ready' : 'locked';
        const card = document.createElement('div');
        card.className = `recipe-card is-${st}`;
        card.style.setProperty('--rec-color', heroCfg().glowColor);
        const badge = owned ? '已进化' : ready ? '已就绪 · 下次升级可刷' : '前置本命武装达 Lv.2';
        card.innerHTML = `
          <div class="recipe-top">
            <span class="recipe-icon">${evo.icon}</span>
            <div class="recipe-titles"><strong>${evo.name}</strong><small>${evo.branchLabel}</small></div>
            <span class="recipe-state">${badge}</span>
          </div>
          <p>${evo.desc(0)}</p>
        `;
        evoHost.appendChild(card);
      }
    }

    $('recipe-overlay').hidden = false;
    syncBgmState();
  }

  function closeRecipeModal() {
    if (state.mode !== 'recipe') return;
    $('recipe-overlay').hidden = true;
    state.mode = modeBeforeRecipe;
    syncBgmState();
    if (state.mode === 'playing') canvas.focus({ preventScroll: true });
  }

  let toastTimer = 0;
  function showToast(msg, duration = 2.8) {
    const el = $('toast-banner');
    el.textContent = msg;
    el.classList.remove('is-hidden');
    toastTimer = duration;
  }

  let bannerTimerId = null;
  function triggerBanner(text, duration = 0.9) {
    const el = $('ult-callout');
    el.textContent = text;
    el.classList.add('is-visible');
    if (bannerTimerId !== null) clearTimeout(bannerTimerId);
    bannerTimerId = setTimeout(() => {
      el.classList.remove('is-visible');
      bannerTimerId = null;
    }, duration * 1000);
  }

  // ---- Upgrade Panel (五行光影帖 & 相生共鸣) ----
  function renderBuildStrip() {
    const wxBar = $('wuxing-bar');
    if (wxBar) {
      wxBar.replaceChildren();
      const counts = Upgrades.getElementCounts(state.build, heroCfg().element);
      for (const [key, meta] of Object.entries(Upgrades.ELEMENTS)) {
        const pip = document.createElement('span');
        pip.className = 'wx-pip' + (counts[key] > 0 ? ' is-lit' : '');
        pip.style.setProperty('--el-color', meta.color);
        pip.textContent = `${meta.short}${counts[key]}`;
        pip.title = `${meta.label}：${counts[key]} 层`;
        wxBar.appendChild(pip);
      }
    }

    const strip = $('build-strip');
    strip.replaceChildren();
    for (const item of Upgrades.CATALOG) {
      const rank = state.build.ranks[item.id] || 0;
      if (!rank) continue;
      const chip = document.createElement('span');
      chip.className = 'build-chip' + (item.isEvolution ? ' is-evo' : '') + (item.isRisk ? ' is-risk' : '');
      chip.innerHTML = `<b>${item.icon}</b>${item.name}${item.maxRank > 1 ? ` Lv.${rank}` : ''}`;
      strip.appendChild(chip);
    }
  }

  function openUpgradePanel(sourceLabel = null) {
    const offers = Upgrades.rollChoices(state.build, 3, heroCfg().element, state.heroId, state.banishedIds);
    if (offers.length === 0) {
      state.hp = Math.min(state.maxHp, state.hp + 30);
      addEnergy(25);
      showToast('全部可用武装已满级！恢复 30 强度并 +25% 必杀能量。', 2.4);
      return;
    }
    state.mode = 'upgrade';
    state.upgradeOffers = offers;
    state.rerollsLeft = 1;
    state.banishMode = false;
    keys.clear();
    mouse.down = false;

    const totalPicked = Object.values(state.build.ranks).reduce((s, v) => s + v, 0);
    $('upgrade-title').textContent = sourceLabel || (totalPicked === 0 ? '武装召唤 · 解锁你的第一件招牌武装' : '光影觉醒 · 选择武装强化');
    $('upgrade-level-badge').textContent = `LV.${state.level}`;
    drawUpgradeCards();
    $('upgrade-overlay').hidden = false;
    syncBgmState();
    sfx.levelUp();
  }

  function drawUpgradeCards() {
    const host = $('upgrade-cards');
    const modal = document.querySelector('.upgrade-modal');
    if (modal) modal.classList.toggle('is-banish-mode', state.banishMode);
    host.replaceChildren();
    state.upgradeOffers.forEach((item, idx) => {
      const curRank = state.build.ranks[item.id] || 0;
      const disp = Upgrades.getCardDisplay
        ? Upgrades.getCardDisplay(item, curRank, state.build, heroCfg().element, state.heroId)
        : { badgeKind: 'upgrade', badgeLabel: `LV.${curRank}→${curRank + 1}`, coreLine: item.desc(curRank), pills: [], hints: [], inPlan: false };

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `u-card rarity-${item.rarity} kind-${disp.badgeKind}`;
      btn.dataset.element = item.element || (item.isRisk ? 'risk' : 'neutral');

      const actionLabel = state.banishMode
        ? '点击永久排除此卡'
        : disp.badgeKind.startsWith('unlock-')
          ? '召唤解锁'
          : '选择强化';

      const pillsHtml = disp.pills && disp.pills.length > 0
        ? `<div class="u-pills">${disp.pills.map(p => `<span class="u-pill tone-${p.tone}">${p.text}</span>`).join('')}</div>`
        : '';
      const hintsHtml = disp.hints && disp.hints.length > 0
        ? `<div class="u-synergy-list">${disp.hints.map(h => `<span class="u-synergy is-${h.kind}">${h.text}</span>`).join('')}</div>`
        : '';
      const planBadge = disp.inPlan ? '<span class="u-plan-tag">★ 流派核心</span>' : '';

      btn.innerHTML = `
        <div class="u-card-top">
          <span class="u-icon">${item.icon}</span>
          <div class="u-tags">
            <span class="u-kind-badge is-${disp.badgeKind}">${disp.badgeLabel}</span>
            ${planBadge || `<span class="u-branch">${item.branchLabel}</span>`}
          </div>
        </div>
        <h3>${item.name}</h3>
        <p>${disp.coreLine}</p>
        ${pillsHtml}
        ${hintsHtml}
        <div class="u-pick"><span>${actionLabel}</span><kbd>${idx + 1}</kbd></div>
      `;
      btn.addEventListener('click', () => pickUpgrade(idx));
      host.appendChild(btn);
    });
    const rr = $('btn-reroll');
    rr.disabled = state.rerollsLeft <= 0;
    rr.textContent = state.rerollsLeft > 0 ? `重抽一次（剩 ${state.rerollsLeft} 次）` : '本次已重抽';

    const bn = $('btn-banish-mode');
    if (bn) {
      bn.disabled = state.banishesLeft <= 0 && !state.banishMode;
      bn.classList.toggle('is-active', state.banishMode);
      bn.textContent = state.banishMode ? '取消滤卡（点击卡片排除）' : `封印滤卡（剩 ${state.banishesLeft} 次）`;
    }
  }

  function flushPendingUpgrades() {
    if (state.pendingUpgrades > 0) {
      state.pendingUpgrades--;
      const title = state.pendingUpgradeTitle || '连续武装强化 · 选择下一张光影帖';
      openUpgradePanel(title);
      return true;
    }
    if (state.pendingUpgradeCallback) {
      const cb = state.pendingUpgradeCallback;
      state.pendingUpgradeCallback = null;
      state.pendingUpgradeTitle = null;
      cb();
      return true;
    }
    return false;
  }

  function skipUpgrade() {
    if (state.mode !== 'upgrade') return;
    state.upgradeOffers = [];
    state.banishMode = false;
    $('upgrade-overlay').hidden = true;
    state.mode = 'playing';
    syncBgmState();
    state.hp = Math.min(state.maxHp, state.hp + 18);
    addEnergy(25);
    spawnRingVfx(state.player.x, state.player.z, 3.0, '#6ff5e8', 0.38);
    showToast('已跳过强化：恢复 18 点铠甲强度并回复 25% 必杀能量！', 2.2);
    sfx.crystal(6);
    syncHud();
    canvas.focus({ preventScroll: true });
    if (!flushPendingUpgrades()) checkLevelUp();
  }

  function pickUpgrade(index) {
    if (state.mode !== 'upgrade') return;
    const item = state.upgradeOffers[index];
    if (!item) return;

    // Banish mode: permanently exclude this card for the rest of the run and deal a fresh replacement into its slot!
    if (state.banishMode && state.banishesLeft > 0) {
      state.banishedIds.add(item.id);
      state.banishesLeft--;
      state.banishMode = false;
      const otherIds = new Set(state.upgradeOffers.filter((_, i) => i !== index).map(c => c.id));
      const rep = Upgrades.rollChoices(state.build, 1, heroCfg().element, state.heroId, state.banishedIds, otherIds);
      if (rep.length > 0) state.upgradeOffers[index] = rep[0];
      else state.upgradeOffers.splice(index, 1);
      showToast(`已封印排除「${item.name}」，本局不再出现！`, 2.2);
      sfx.slash(2);
      if (state.upgradeOffers.length === 0) {
        skipUpgrade();
        return;
      }
      drawUpgradeCards();
      return;
    }

    const wasRank = state.build.ranks[item.id] || 0;
    Upgrades.applyUpgrade(item, state.build, state);
    state.upgradeOffers = [];
    state.banishMode = false;
    $('upgrade-overlay').hidden = true;
    state.mode = 'playing';
    syncBgmState();
    renderBuildStrip();
    syncHud();
    if (wasRank === 0 && (item.unlocksSlot === 'E' || item.unlocksSlot === 'Q')) {
      const slotName = item.unlocksSlot === 'E' ? heroCfg().skills.e.name : heroCfg().skills.q.name;
      triggerBanner(`武装召唤 · ${slotName} 解封！`, 1.25);
      spawnRingVfx(state.player.x, state.player.z, 5.2, heroCfg().glowColor, 0.55);
      sfx.evolution();
    } else if (item.isEvolution) {
      triggerBanner(`武装进化 · ${item.name}`, 1.25);
      spawnRingVfx(state.player.x, state.player.z, 5.2, '#ffe066', 0.55);
      sfx.evolution();
    } else if (item.isRisk) {
      triggerBanner(`风险契约 · ${item.name}`, 1.1);
      spawnRingVfx(state.player.x, state.player.z, 4.4, '#ff4778', 0.48);
      sfx.bossSpawn();
    } else {
      showToast(`已装备：${item.name}`, 2.2);
      sfx.crystal(4);
    }
    canvas.focus({ preventScroll: true });
    if (!flushPendingUpgrades()) checkLevelUp();
  }

  function checkLevelUp() {
    if (state.mode !== 'playing') return;
    if (state.xp >= state.xpNeed) {
      state.xp -= state.xpNeed;
      state.level++;
      // Check 3-Tier Innate Elemental Passive Awakening (LV.5 -> Tier 2, LV.9 -> Tier 3!)
      if (Combat) {
        const nextTier = Combat.getPassiveTier(state.level);
        if (nextTier > state.passiveTier) {
          state.passiveTier = nextTier;
          const pv = Combat.getHeroPassive(state.heroId, state.level);
          triggerBanner(`本命觉醒 · ${pv.name} ${nextTier}阶！`, 1.45);
          showToast(pv.activeDesc, 3.6);
          spawnRingVfx(state.player.x, state.player.z, 6.0, pv.color, 0.55);
          sfx.evolution();
        }
      }
      // Balanced 150s XP curve: LV.2 at ~16-20s (Unlock E), LV.4 at ~42-50s (Unlock Q), LV.11~14 by Boss!
      state.xpNeed = Math.round(16 + state.level * 11 + state.level * state.level * 2.1);
      openUpgradePanel();
    }
  }

  // ---- Cleanup & Reset ----
  function clearArenaEntities() {
    for (const e of enemies) {
      scene.remove(e.rig.root); e.rig.dispose();
      if (e.telegraph) e.telegraph.dispose();
    }
    enemies.length = 0;

    for (const c of crystals) scene.remove(c.mesh);
    crystals.length = 0;

    for (const pr of projectiles) scene.remove(pr.mesh);
    projectiles.length = 0;

    for (const b of boomerangs) {
      scene.remove(b.group); b.geos.forEach(g => g.dispose()); b.mats.forEach(m => m.dispose());
    }
    boomerangs.length = 0;

    for (const w of swordWaves) { scene.remove(w.group); w.geo.dispose(); w.mat.dispose(); }
    swordWaves.length = 0;

    for (const wb of windBlades) { scene.remove(wb.group); wb.geo.dispose(); wb.mat.dispose(); }
    windBlades.length = 0;

    for (const r of rifts) {
      scene.remove(r.group); r.geos.forEach(g => g.dispose()); r.mats.forEach(m => m.dispose());
    }
    rifts.length = 0;

    for (const orb of sealOrbs) { scene.remove(orb.mesh); orb.geo.dispose(); orb.mat.dispose(); }
    sealOrbs.length = 0;

    for (const fi of fieldItems) {
      scene.remove(fi.group); fi.geos.forEach(g => g.dispose()); fi.mats.forEach(m => m.dispose());
    }
    fieldItems.length = 0;

    for (const ar of arrows) {
      scene.remove(ar.group); ar.geos.forEach(g => g.dispose()); ar.mats.forEach(m => m.dispose());
    }
    arrows.length = 0;

    for (const bz of burnZones) { scene.remove(bz.mesh); bz.geo.dispose(); bz.mat.dispose(); }
    burnZones.length = 0;

    for (const ch of chests) {
      scene.remove(ch.group); ch.geos.forEach(g => g.dispose()); ch.mats.forEach(m => m.dispose());
    }
    chests.length = 0;

    for (const dg of decoyGhosts) {
      scene.remove(dg.mesh); dg.geo.dispose(); dg.mat.dispose();
    }
    decoyGhosts.length = 0;

    for (const tw of tidalWaves) {
      scene.remove(tw.group); tw.geos.forEach(g => g.dispose()); tw.mats.forEach(m => m.dispose());
    }
    tidalWaves.length = 0;

    for (const eb of enemyBoomerangs) {
      scene.remove(eb.group); eb.geos.forEach(g => g.dispose()); eb.mats.forEach(m => m.dispose());
    }
    enemyBoomerangs.length = 0;

    for (const hz of enemyHazards) {
      scene.remove(hz.mesh); hz.geo.dispose(); hz.mat.dispose();
    }
    enemyHazards.length = 0;

    for (const v of vfxList) {
      scene.remove(v.mesh);
      if (v.geos) v.geos.forEach(g => { if (g && g !== sharedSparkGeo) g.dispose(); });
      if (v.mats) v.mats.forEach(m => { if (m) m.dispose(); });
    }
    vfxList.length = 0;

    for (const a of afterimages) {
      scene.remove(a.mesh);
      if (a.geo && a.geo !== sharedAfterimageGeo) a.geo.dispose();
      if (a.mat) a.mat.dispose();
    }
    afterimages.length = 0;

    delayedEvents.length = 0;

    for (const f of floaters) releaseFloaterEl(f.el);
    floaters.length = 0;
    if (fieldEvents) fieldEvents.clearAll();
    hideWorldHudPools();
    if (bannerTimerId !== null) {
      clearTimeout(bannerTimerId);
      bannerTimerId = null;
      $('ult-callout').classList.remove('is-visible');
    }
  }

  function resetRun(nextMode = 'playing') {
    state.runSeq++;
    clearArenaEntities();
    const cfg = heroCfg();
    const bonuses = Base.getTalentBonuses(save);
    state.mode = nextMode;
    state.elapsed = 0;
    state.maxHp = cfg.maxHp + bonuses.bonusHp;
    state.hp = state.maxHp;
    state.level = 1;
    state.xp = 0;
    state.xpNeed = 18;
    state.energy = Math.min(100, bonuses.bonusStartEnergy);
    state.kills = 0;
    state.sealedStones = 0;
    state.runStonesBanked = 0;
    state.evades = 0;
    state.hitsTaken = 0;
    state.comboHits = 0;
    state.comboTimer = 0;
    state.maxCombo = 0;
    state.zenTimer = 0;
    state.vacuumTimer = 0;
    state.fieldItemTimer = 26;
    state.endlessTier = 0;
    state.nextBossTime = BOSS_SPAWN_TIME;
    state.comboStage = 0;
    state.bossFightStart = 0;
    state.bossFightSec = 0;
    state.hitstop = 0;
    state.slowMoTimer = 0;
    state.shake = 0;
    state.ultPending = 0;
    state.spawnTimer = 0.45;
    state.bowTimer = 1.2;
    state.fyRingTimer = 1.8;
    state.auraTick = 0.35;
    state.crystalStreak = 0;
    state.crystalStreakTimer = 0;
    state.chestIdx = 0;
    state.riftIdx = 0;
    state.eliteIdx = 0;
    state.eventIdx = 0;
    state.eclipseTimer = 0;
    state.radarJamTimer = 0;
    state.bossRushIdx = 0;
    state.pendingUpgrades = 0;
    state.pendingUpgradeTitle = null;
    state.pendingUpgradeCallback = null;
    state.passiveTier = 1;
    state.fyHitCounter = 0;
    state.bossSpawned = false;
    state.bossRef = null;
    state.bossSealMode = false;
    state.banishesLeft = 2;
    state.banishedIds = new Set();
    state.banishMode = false;
    state.build = Upgrades.createEmptyBuild();
    if (dmgTracker) dmgTracker.reset();
    if ($('radar-jam-mask')) $('radar-jam-mask').hidden = true;

    const p = state.player;
    p.x = 0; p.z = 0; p.vx = 0; p.vz = 0; p.facingSign = 1; p.visualFlip = 1;
    p.pose = 'idle'; p.poseTimer = 0; p.jumpY = 0; p.attackCd = 0.15;
    p.dashCd = 0; p.dashTimer = 0; p.dashCleaveTimer = 0;
    p.boomCd = 0; p.punchCd = 0; p.invuln = 0.8; p.flashTimer = 0;
    p.shieldReady = state.heroId === 'heixi'; p.shieldCd = 0;
    p.guardTimer = 0; p.guardTriggered = false;
    p.whirlTimer = 0; p.whirlTick = 0; p.whirlLightningTick = 0; p.whirlArrowTick = 0;
    p.blink = null; p.leap = null; p.ramCharge = null; p.chargePunch = null; p.kickChain = null;
    p.windStacks = 0; p.windStackTimer = 0; p.ultFreezeTimer = 0;
    state.camFocus.x = 0; state.camFocus.z = 0; state.camFocus.softTimer = 0;

    studioDummy.root.visible = false;
    auraGroup.visible = false;
    cleaveHalo.visible = false;
    waterShieldMesh.visible = false;
    heixiGuardMesh.visible = false;
    heixiChargeMesh.visible = false;
    xueaoWhirlMesh.visible = false;
    $('boss-hud').hidden = true;
    $('boss-hud').classList.remove('is-weakened');
    $('zen-overlay').hidden = true;
    $('combo-badge').hidden = true;
    const tz = $('touch-zone-left');
    if (tz) tz.hidden = !(document.body.classList.contains('is-touch-ui') && nextMode === 'playing');
    $('touch-stick').hidden = true;
    $('start-overlay').hidden = nextMode !== 'menu';
    $('upgrade-overlay').hidden = true;
    $('pause-overlay').hidden = true;
    $('recipe-overlay').hidden = true;
    $('result-overlay').hidden = true;
    $('studio-drawer').hidden = true;
    $('btn-studio').classList.remove('is-active');
    renderBuildStrip();
    syncBgmState();

    if (nextMode === 'playing') {
      if (state.runMode === 'bossrush') {
        // Boss 车轮战：直接 LV.4、E/Q 全解封、50% 初始能量，连续选 3 张武装后开启 3 连首领车轮战！
        state.level = 4;
        state.xpNeed = 9999;
        state.energy = Math.min(100, 50 + bonuses.bonusStartEnergy);
        state.build.unlockedE = true;
        state.build.unlockedQ = true;
        for (const it of Upgrades.CATALOG) {
          if (it.heroOnly === state.heroId && (it.unlocksSlot === 'E' || it.unlocksSlot === 'Q')) {
            state.build.ranks[it.id] = 1;
          }
        }
        renderBuildStrip();
        triggerBanner('Boss 车轮战 · 战前整备！', 1.2);
        spawnRingVfx(0, 0, 5.0, cfg.glowColor, 0.55);
        showToast('连续选取 3 项光影强化，随即迎战 黑暗炎龙 → 界王兽 → 黑魔兽！', 4.0);
        state.pendingUpgrades = 2;
        state.pendingUpgradeTitle = 'Boss 车轮战 · 战前武装整备';
        state.pendingUpgradeCallback = () => {
          spawnBoss(Base.BOSS_RUSH_ORDER[0], false);
        };
        openUpgradePanel('Boss 车轮战 · 战前武装整备 (3 连选)');
      } else {
        for (let i = 0; i < 4; i++) spawnEnemy('grunt', (i / 4) * Math.PI * 2 + 0.3);
        spawnSwarmCluster(7);
        const ar = arenaCfg();
        triggerBanner(`${cfg.shortTitle} · ${ar.chapterName || '合体！'}`, 1.15);
        spawnRingVfx(0, 0, 4.5, cfg.glowColor, 0.55);
        showToast(`${ar.chapterName || '突围'}：LV.2 解锁 E、LV.4 解锁 Q，150 秒迎战「${ar.finalBossName || '黑魔兽'}」！`, 3.8);
      }
      canvas.focus({ preventScroll: true });
    }
    syncHud();
  }

  function enterStudio() {
    state.mode = 'studio';
    clearArenaEntities();
    state.player.x = 0; state.player.z = 0; state.player.jumpY = 0;
    state.player.pose = state.studio.pose;
    state.player.facingSign = state.studio.facingSign;
    auraGroup.visible = false;
    cleaveHalo.visible = false;
    heixiGuardMesh.visible = false;
    heixiChargeMesh.visible = false;
    xueaoWhirlMesh.visible = false;
    $('boss-hud').hidden = true;
    $('upgrade-overlay').hidden = true;
    $('pause-overlay').hidden = true;
    $('recipe-overlay').hidden = true;
    $('start-overlay').hidden = true;
    $('result-overlay').hidden = true;
    $('studio-drawer').hidden = false;
    $('btn-studio').classList.add('is-active');
    studioDummy.root.visible = state.studio.showDummy;
    syncBgmState();
    showToast('角色检视台：可预览全招式、对比影界领主，或拖入自定义 PNG 立绘。', 3.4);
  }

  // ---- Enemy & Boss Spawning (6 Archetypes + Swarm Clusters + Timed Pressure Events!) ----
  function spawnEnemy(kind, angle = Math.random() * Math.PI * 2, overridePos = null) {
    const p = state.player;
    const isBoss = isBossKind(kind);
    let x, z;
    if (overridePos) {
      x = clamp(overridePos.x, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
      z = clamp(overridePos.z, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
    } else {
      const minD = isBoss ? 12.5 : kind === 'ranger' ? 11.5 : kind === 'swarm' ? 10.5 : 10.0;
      const maxD = isBoss ? 15.0 : 16.5;
      const pt = World.findClearSpawn(p.x, p.z, minD, maxD, isBoss ? 2.2 : 1.0, arena);
      x = pt.x; z = pt.z;
    }

    const diff = diffCfg();
    const waveScale = (1 + (state.elapsed / 30) * 0.26 + Math.pow(state.elapsed / 90, 2) * 0.35) * diff.enemyHpMult;
    const eclipseSpd = state.eclipseTimer > 0 ? 1.16 : 1.0;
    const spdScale = diff.enemySpeedMult * eclipseSpd;
    let spec;
    if (isBoss) {
      const bs = bossSpec(kind);
      spec = {
        hp: Math.round(diff.bossHp * (bs.hpMult || 1)),
        speed: (bs.speed || 2.55) * spdScale,
        height: bs.height || 4.15,
        shadow: bs.shadow || 1.48,
        radius: bs.radius || 1.5,
        shield: 0
      };
    } else if (kind === 'swarm') {
      spec = { hp: Math.round(22 * waveScale), speed: 3.6 * spdScale, height: 1.38, shadow: 0.48, radius: 0.52, shield: 0 };
    } else if (kind === 'splitter') {
      spec = { hp: Math.round(88 * waveScale), speed: 2.55 * spdScale, height: 1.92, shadow: 0.66, radius: 0.72, shield: 0 };
    } else if (kind === 'shielder') {
      spec = { hp: Math.round(135 * waveScale), speed: 2.05 * spdScale, height: 2.25, shadow: 0.82, radius: 0.88, shield: Math.round(95 * waveScale) };
    } else if (kind === 'brute') {
      spec = { hp: Math.round(220 * waveScale), speed: 1.85 * spdScale, height: 2.6, shadow: 0.96, radius: 1.05, shield: 0 };
    } else if (kind === 'ranger') {
      spec = { hp: Math.round(58 * waveScale), speed: 2.25 * spdScale, height: 1.98, shadow: 0.65, radius: 0.7, shield: 0 };
    } else {
      spec = { hp: Math.round(62 * waveScale), speed: 3.1 * spdScale, height: 1.82, shadow: 0.62, radius: 0.66, shield: 0 };
    }

    const spriteBank = sprites.enemies[kind] || sprites.enemies.grunt;
    const rig = createBillboardRig(spriteBank.idle, spec.height, spec.shadow);
    rig.root.position.set(x, 0, z);
    scene.add(rig.root);

    const enemy = {
      kind, isBoss, x, z, vx: 0, vz: 0,
      hp: spec.hp, maxHp: spec.hp, shieldHp: spec.shield || 0, maxShieldHp: spec.shield || 0,
      speed: spec.speed, radius: spec.radius,
      facingSign: x > p.x ? -1 : 1, visualFlip: x > p.x ? -1 : 1,
      state: 'move', stateTimer: 0, windupDuration: 1,
      attackCd: isBoss ? 1.6 : kind === 'swarm' ? 0.5 + Math.random() * 0.4 : 0.7 + Math.random() * 0.6,
      contactCd: 0.4,
      bossPatternIdx: 0, bossAttackKind: 'cone', bossAngle: 0,
      weakened: false, slowTimer: 0, vulnTimer: 0, vulnMult: 0,
      burnTimer: 0, burnTick: 0.45, shockTimer: 0,
      flashTimer: 0, squash: 0,
      slamX: x, slamZ: z, slamRadius: kind === 'brute' ? 3.35 : kind === 'swarm' ? 1.35 : 1.7,
      telegraph: null, rig
    };
    enemies.push(enemy);
    return enemy;
  }

  function spawnSwarmCluster(count = 7, centerAngle = Math.random() * Math.PI * 2) {
    const p = state.player;
    const dist = 12.2 + Math.random() * 3.0;
    const cx = p.x + Math.cos(centerAngle) * dist;
    const cz = p.z + Math.sin(centerAngle) * dist;
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      const r = 0.7 + Math.random() * 2.4;
      const px = clamp(cx + Math.cos(a) * r, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
      const pz = clamp(cz + Math.sin(a) * r, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
      spawnEnemy('swarm', centerAngle, { x: px, z: pz });
    }
  }

  function triggerTimedPressureEvent(idx) {
    const p = state.player;
    if (idx === 0) {
      // 35s: 360° Ring Encirclement Hunt! (18 fast bacteria/grunts closing in!)
      triggerBanner('影 界 围 猎 · 突 围 潮 ！', 1.35);
      showToast('四周 18 只异能兽形成合围！用位移或新解锁的 E/Q 撕开缺口！', 3.4);
      sfx.bossSpawn();
      const ringN = 18;
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const kind = i % 3 === 0 ? 'grunt' : 'swarm';
        const px = p.x + Math.cos(a) * 12.2;
        const pz = p.z + Math.sin(a) * 12.2;
        spawnEnemy(kind, a, { x: px, z: pz });
      }
      spawnRingVfx(p.x, p.z, 12.5, '#d946ef', 0.65);
    } else if (idx === 1) {
      // 75s: Chapter-Specific Signature Mid-Game Event!
      const ar = arenaCfg();
      if (ar.midEventKind === 'erp_jam') {
        state.radarJamTimer = 10.0;
        if ($('radar-jam-mask')) $('radar-jam-mask').hidden = false;
        triggerBanner('E R P 卫 星 遭 干 扰 ！', 1.45);
        showToast('界王篡改卫星信号：雷达受扰 10 秒！先拆毁暗影炮塔并清理突袭兽群！', 3.8);
        sfx.bossSpawn();
        spawnShadowTurret(p.x + 8.5, p.z - 5.5);
        spawnShadowTurret(p.x - 8.5, p.z + 5.5);
        for (let i = 0; i < 2; i++) spawnEnemy('shielder');
        spawnSwarmCluster(8);
      } else if (ar.midEventKind === 'mid_boss_jiewang') {
        showToast('影界先锋突袭！击败中期首领「界王兽 · 先锋体」赢取额外光影帖与魔灵石！', 3.8);
        spawnBoss('jiewang', true);
      } else {
        triggerBanner('影 界 狂 潮 · 裂 隙 连 爆 ！', 1.4);
        showToast('双影界裂隙同开！重盾岩石兽与分裂恶参兽突袭战场！', 3.5);
        spawnShadowRift();
        spawnShadowRift();
        for (let i = 0; i < 2; i++) spawnEnemy('shielder');
        for (let i = 0; i < 3; i++) spawnEnemy('splitter');
        spawnSwarmCluster(8);
      }
    } else if (idx === 2) {
      // 115s: Dark Eclipse (20s high-pressure speed & swarm surge before Chapter Boss!)
      const ar = arenaCfg();
      state.eclipseTimer = 20.0;
      triggerBanner('暗 影 日 蚀 · 极 速 狂 潮 ！', 1.5);
      showToast(`20 秒暗影日蚀：敌速+15%、怪潮翻涌、晶石经验 +35%！撑住迎接「${ar.finalBossName || '黑魔兽'}」！`, 3.8);
      sfx.bossSpawn();
      spawnSwarmCluster(9, 0.4);
      spawnSwarmCluster(9, Math.PI + 0.4);
      spawnEnemy('shielder');
      spawnEnemy('brute');
    }
  }

  function spawnEliteEnemy(kind, label) {
    const e = spawnEnemy(kind);
    e.isElite = true;
    e.eliteName = label;
    e.hp = Math.round(e.hp * 3.1);
    e.maxHp = e.hp;
    e.radius *= 1.3;
    e.rig.root.scale.setScalar(1.36);

    const haloGeo = new T.RingGeometry(0.95, 1.22, 28);
    const haloMat = new T.MeshBasicMaterial({
      color: '#e879f9', transparent: true, opacity: 0.82, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    e.rig.root.add(halo);
    e.eliteHalo = { mesh: halo, geo: haloGeo, mat: haloMat };

    triggerBanner(`${label} 现身！`, 1.15);
    showToast(`打至虚弱后靠近或攻击，即可触发「封」字光帖封印魔灵石！`, 3.5);
    sfx.bossSpawn();
    return e;
  }

  function sealEliteBeast(e) {
    if (e.hp <= 0) return;
    e.hp = 0;
    state.kills++;
    state.sealedStones++;
    state.runStonesBanked = (state.runStonesBanked || 0) + 1;
    save.stones += 1;

    const sx = e.x, sz = e.z, ename = e.eliteName || '精英异能兽';
    const floatH = e.rig.baseHeight * 1.1;
    // 先摘模型再跑特效/存档：任何一步抛异常都不会留下僵尸怪
    if (e.eliteHalo) { e.eliteHalo.geo.dispose(); e.eliteHalo.mat.dispose(); e.eliteHalo = null; }
    scene.remove(e.rig.root);
    e.rig.dispose();
    if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }

    Base.recordKill(save, e.kind === 'brute' ? 'elite_brute' : 'elite_grunt', true);
    syncStoneDisplays();
    state.hitstop = 0.11;
    state.shake = Math.max(state.shake, 0.36);

    spawnSealCardVfx(sx, sz, state.player.facingSign, true);
    spawnRingVfx(sx, sz, 4.4, '#ffe266', 0.48);
    spawnSparks(sx, sz, '#ffe266', 16);
    spawnFloatText(sx, floatH, sz, '魔灵石封印!', 'is-crit');
    sfx.evolution();

    // Glowing Shadow Stone zips straight into Yanlong's belt and rewards bonus Wu-Xing seal!
    spawnSealOrb(sx, sz, () => {
      addEnergy(35);
      state.hp = Math.min(state.maxHp, state.hp + 20);
      openUpgradePanel(`封印「${ename}」· 获取五行光影帖！`);
    });
  }

  function spawnBoss(overrideKind = null, isMidBoss = false) {
    state.bossSpawned = true;
    state.bossSealMode = false;
    if (!isMidBoss) state.endlessTier++;

    const rushOrder = Base.BOSS_RUSH_ORDER || ['dark_yanlong', 'jiewang', 'boss'];
    let kind = overrideKind;
    if (!kind) {
      if (state.runMode === 'bossrush') kind = rushOrder[state.bossRushIdx % rushOrder.length];
      else if (state.runMode === 'endless') kind = rushOrder[(state.endlessTier - 1) % rushOrder.length];
      else kind = arenaCfg().finalBossKind || 'boss';
    }

    const bs = bossSpec(kind);
    const boss = spawnEnemy(kind, -Math.PI / 2);
    boss.isMidBoss = !!isMidBoss;
    boss.bossTitle = bs.name;
    state.bossFightStart = state.elapsed;
    state.bossFightSec = 0;

    if (isMidBoss) {
      boss.maxHp = Math.round(boss.maxHp * 0.48);
      boss.hp = boss.maxHp;
    } else if (state.runMode === 'bossrush') {
      const rushScale = 0.78 + state.bossRushIdx * 0.14;
      boss.maxHp = Math.round(boss.maxHp * rushScale);
      boss.hp = boss.maxHp;
    } else if (state.runMode === 'endless' && state.endlessTier > 1) {
      boss.maxHp = Math.round(boss.maxHp * (1 + (state.endlessTier - 1) * 0.45));
      boss.hp = boss.maxHp;
    }

    state.bossRef = boss;
    const dName = diffCfg().name;
    if (isMidBoss) {
      $('boss-name').textContent = `${bs.name} · 先锋体`;
    } else if (state.runMode === 'bossrush') {
      $('boss-name').textContent = `车轮战 ${state.bossRushIdx + 1}/${rushOrder.length} · ${bs.name}`;
    } else if (state.runMode === 'endless' && state.endlessTier > 1) {
      $('boss-name').textContent = `${bs.name} · 强化形态 ${state.endlessTier}`;
    } else {
      $('boss-name').textContent = `${bs.name} · ${dName}`;
    }
    $('boss-hud').hidden = false;
    $('boss-hud').classList.remove('is-weakened');
    $('boss-state-tag').textContent = bs.introTip || '首领降临 · 留意地面预警与破招时机';
    triggerBanner(isMidBoss ? `先锋首领 · ${bs.name}！` : bs.banner, 1.45);
    spawnRingVfx(boss.x, boss.z, 6.5, bs.glowColor || '#ff2e63', 0.65);
    state.shake = 0.55;
    syncBgmState();
    sfx.bossSpawn();
  }

  function spawnCrystal(x, z, amount = 1, xpEach = 3, energyEach = 2.5) {
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 0.25 + Math.random() * 0.75;
      const mesh = new T.Mesh(crystalGeo, crystalMat);
      const cx = clamp(x + Math.cos(a) * d, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      const cz = clamp(z + Math.sin(a) * d, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      mesh.position.set(cx, 0.36, cz);
      scene.add(mesh);
      crystals.push({ x: cx, z: cz, mesh, xp: xpEach, energy: energyEach });
    }
  }

  function spawnEnemyBolt(x, z, dirX, dirZ, speed = 7.6) {
    const group = new T.Group();
    group.add(new T.Mesh(orbGeo, orbMat));
    group.add(new T.Mesh(orbCoreGeo, orbCoreMat));
    group.position.set(x, 0.85, z);
    scene.add(group);
    projectiles.push({ x, z, vx: dirX * speed, vz: dirZ * speed, life: 3.6, mesh: group });
  }

  function spawnEnemyBoomerang(owner, angle, curveSign = 1) {
    // 黑暗炎龙专属：真正弧线折返的暗影烈焰回旋镖！
    const dirX = Math.cos(angle), dirZ = Math.sin(angle);
    const perpX = -dirZ * curveSign, perpZ = dirX * curveSign;
    const group = new T.Group();
    group.position.set(owner.x + dirX * 0.8, 0.92, owner.z + dirZ * 0.8);
    const discGeo = new T.PlaneGeometry(2.1, 2.1);
    const discMat = new T.MeshBasicMaterial({
      map: sprites.boomerang, color: '#ff5277', transparent: true, alphaTest: 0.15, side: T.DoubleSide, depthWrite: false
    });
    const disc = new T.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2 + 0.22;
    group.add(disc);
    const haloGeo = new T.RingGeometry(0.85, 1.08, 24);
    const haloMat = new T.MeshBasicMaterial({
      color: '#c026d3', transparent: true, opacity: 0.78, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2 + 0.22;
    group.add(halo);
    scene.add(group);
    enemyBoomerangs.push({
      owner, group, disc, halo, geos: [discGeo, haloGeo], mats: [discMat, haloMat],
      x: owner.x + dirX * 0.8, z: owner.z + dirZ * 0.8,
      dirX, dirZ, perpX, perpZ, curveSign,
      phase: 'out', timer: 0, outDuration: 0.62, hoverDuration: 0.22, hitCd: 0
    });
  }

  function spawnEnemyHazard(x, z, radius = 2.6, duration = 4.6, color = '#84cc16') {
    // 界王兽专属：蛇口毒液残留腐蚀地带（逼迫玩家走位换区！）
    const hx = clamp(x, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
    const hz = clamp(z, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
    const geo = new T.PlaneGeometry(radius * 2.1, radius * 2.1);
    const mat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.burnZone : null,
      color, transparent: true, opacity: 0.68, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(hx, 0.06, hz);
    scene.add(mesh);
    enemyHazards.push({ x: hx, z: hz, radius, life: duration, maxLife: duration, tick: 0.25, mesh, geo, mat });
  }

  // ---- Combat Damage & Seal Climax ----
  function getComboTier() {
    if (state.comboHits >= 90) return { grade: 'SSS', bonus: '充能+30% 攻速+18%', energyMult: 1.3, hasteMult: 0.82, isSSS: true };
    if (state.comboHits >= 50) return { grade: 'SS',  bonus: '充能+20% 攻速+12%', energyMult: 1.2, hasteMult: 0.88, isSSS: false };
    if (state.comboHits >= 25) return { grade: 'S',   bonus: '充能+12% 攻速+6%',  energyMult: 1.12, hasteMult: 0.94, isSSS: false };
    if (state.comboHits >= 10) return { grade: 'A',   bonus: '充能+5%',           energyMult: 1.05, hasteMult: 1.0, isSSS: false };
    return { grade: '', bonus: '', energyMult: 1.0, hasteMult: 1.0, isSSS: false };
  }

  function addEnergy(amount) {
    state.energy = Math.min(state.maxEnergy, state.energy + amount * getStats().energyMult);
  }

  function applyEnemyVuln(e, mult, duration, label = null) {
    if (!e || e.hp <= 0) return;
    const wasFresh = e.vulnTimer <= 0;
    e.vulnTimer = Math.max(e.vulnTimer || 0, duration);
    e.vulnMult = wasFresh ? mult : Math.max(e.vulnMult || 0, mult);
    if (wasFresh && label) {
      spawnFloatText(e.x, e.rig.baseHeight * 1.08, e.z, label, 'is-crit');
    }
  }

  function triggerHeixiGuardCounter(isCounter = true) {
    const p = state.player;
    const b = state.build;
    p.guardTimer = 0;
    p.guardTriggered = true;
    p.pose = 'bow';
    p.poseTimer = 0.42;
    if (isCounter) {
      p.invuln = Math.max(p.invuln, 0.55);
      if (!p.shieldReady) p.shieldCd = Math.max(0, p.shieldCd - 3);
      heroGlow.intensity = 8.4;
      state.hitstop = Math.max(state.hitstop, 0.055);
      state.shake = Math.max(state.shake, 0.45);
      const rad = (7.2 + b.boomRank * 0.85) * getStats().area;
      const dmg = 62 + b.boomRank * 18;
      spawnRingVfx(p.x, p.z, rad, '#45c8ff', 0.48);
      spawnRingVfx(p.x, p.z, rad * 0.62, '#ffffad', 0.36);
      spawnSparks(p.x, p.z, '#8ae4ff', 14);
      const energyGain = b.boomRank >= 3 ? 30 : 25;
      addEnergy(energyGain);
      spawnFloatText(p.x, 2.55, p.z, `狂瀑防反! +${energyGain}%能`, 'is-heal');
      if (b.boomRank >= 2) {
        state.hp = Math.min(state.maxHp, state.hp + 10);
        spawnFloatText(p.x, 2.95, p.z, '+10 铠甲', 'is-heal');
      }
      if (b.resWaterWood) state.hp = Math.min(state.maxHp, state.hp + 6);
      // Mark nearby projectiles dead so the outer projectiles loop removes them safely without mutating indices mid-iteration!
      for (let i = projectiles.length - 1; i >= 0; i--) {
        if (Math.hypot(projectiles[i].x - p.x, projectiles[i].z - p.z) <= rad) {
          projectiles[i].life = 0;
        }
      }
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= rad + e.radius) {
          if (e.state === 'windup') {
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.state = 'recover';
            e.stateTimer = e.isBoss ? 1.15 : 1.0;
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '防反破招!', 'is-heal');
          } else if (!e.isBoss) {
            e.state = 'recover';
            e.stateTimer = Math.max(e.stateTimer, 0.75);
          }
          e.slowTimer = 2.4;
          damageEnemy(e, dmg, 12.0, true, false, false, 'skillE');
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= rad + 1.2) damageRift(r, dmg);
      }
      if (b.evoFortress) {
        state.hp = Math.min(state.maxHp, state.hp + 5);
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 0);
      }
      if (b.resMetalWater) triggerChainLightning(p.x, p.z, null, 5, 42);
      sfx.evolution();
    } else {
      // Unhit stance end: release a smaller regular cold-water pulse
      const rad = (4.6 + b.boomRank * 0.55) * getStats().area;
      const dmg = 26 + b.boomRank * 8;
      spawnRingVfx(p.x, p.z, rad, '#45b8ff', 0.36);
      if (b.resWaterWood) state.hp = Math.min(state.maxHp, state.hp + 4);
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= rad + e.radius) {
          e.slowTimer = 1.6;
          damageEnemy(e, dmg, 6.8, false, false, false, 'skillE');
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= rad + 1.0) damageRift(r, dmg);
      }
      sfx.slam();
    }
  }

  function damageEnemy(e, dmg, knock = 3.2, heavy = false, fromUltimate = false, fromChain = false, source = null) {
    if (e.hp <= 0) return;

    // Elite Sealing Climax: hitting a weakened Elite immediately seals its Shadow Stone!
    if (e.isElite && e.weakened) {
      sealEliteBeast(e);
      return;
    }

    // Boss Sealing Climax: when Boss is weakened, R seals it instantly!
    if (e.isBoss && e.weakened) {
      if (fromUltimate) {
        e.hp = 0;
        sealBossVictory(e);
      } else {
        e.hp = Math.max(1, e.hp - dmg * 0.25);
        e.flashTimer = 0.08;
        spawnFloatText(e.x, e.rig.baseHeight * 0.85, e.z, '按 R 封印!', 'is-crit');
      }
      return;
    }

    const b = state.build;
    const stats = getStats();
    const hid = state.heroId;
    const pTier = stats.passiveTier || 1;
    const srcKey = source || (fromUltimate ? 'skillR' : fromChain ? 'element' : 'basic');

    // Unified CombatStats Power + Vulnerability + Innate Elemental Status Bonus Damage!
    const vulnFactor = e.vulnTimer > 0 ? (1 + (e.vulnMult || 0)) : 1;
    let statusBonus = 1.0;
    if (hid === 'yanlong' && pTier >= 2 && e.burnTimer > 0) statusBonus *= 1.25;
    if (hid === 'heixi' && pTier >= 2 && e.slowTimer > 0) statusBonus *= 1.25;
    dmg *= stats.power * vulnFactor * statusBonus;

    let isCrit = heavy;
    let critChance = stats.critChance;
    if (hid === 'dihu' && pTier >= 2 && e.vulnTimer > 0) critChance = Math.min(1, critChance + 0.22);
    if (!fromChain && critChance > 0 && Math.random() < critChance) {
      dmg *= stats.critMult;
      isCrit = true;
      if (b.metalThunder >= 3) addEnergy(4);
      if (b.metalThunder > 0) {
        triggerChainLightning(e.x, e.z, e, b.metalThunder >= 2 ? 3 : 2, dmg * 0.55);
      }
    }

    // Rock Shielder (岩石兽) Front Shield Absorption (absorbs 50% until shattered; heavy/Q hits deal 2x shield dmg!)
    if (e.shieldHp > 0 && !fromUltimate) {
      const shieldHit = dmg * (heavy ? 1.0 : 0.55);
      e.shieldHp = Math.max(0, e.shieldHp - shieldHit);
      dmg *= 0.5;
      if (e.shieldHp <= 0) {
        spawnRingVfx(e.x, e.z, 2.4, '#f59e0b', 0.34);
        spawnFloatText(e.x, e.rig.baseHeight * 1.15, e.z, '岩盾击碎!', 'is-crit');
        sfx.slam();
      }
    }

    // Apply Hero Innate Elemental Statuses (Tier 1+)
    const wasBurning = e.burnTimer > 0;
    const wasWet = e.slowTimer > 0;
    const wasVuln = e.vulnTimer > 0;
    const wasShocked = e.shockTimer > 0;
    if (!fromChain) {
      if (hid === 'yanlong') {
        e.burnTimer = Math.max(e.burnTimer || 0, 3.0);
      } else if (hid === 'heixi') {
        e.slowTimer = Math.max(e.slowTimer || 0, 2.6);
      } else if (hid === 'dihu' && heavy) {
        applyEnemyVuln(e, 0.22, 3.2);
      } else if (hid === 'xueao') {
        if (pTier >= 2 && heavy && wasShocked) {
          triggerChainLightning(e.x, e.z, e, 2, dmg * 0.42);
        }
        e.shockTimer = Math.max(e.shockTimer || 0, 3.0);
      } else if (hid === 'fengying' && pTier >= 2 && (state.player.windStacks || 0) >= 4) {
        state.fyHitCounter = (state.fyHitCounter || 0) + 1;
        if (state.fyHitCounter >= 3) {
          state.fyHitCounter = 0;
          const ang = Math.atan2(e.z - state.player.z, e.x - state.player.x);
          spawnWindBlade(state.player.x, state.player.z, ang - 0.14, 16, b.resWoodFire);
          spawnWindBlade(state.player.x, state.player.z, ang + 0.14, 16, b.resWoodFire);
        }
      }
    }

    const dealt = Math.min(e.hp, dmg);
    if (dmgTracker) dmgTracker.record(srcKey, dealt);

    e.hp -= dmg;
    e.flashTimer = 0.1;
    e.squash = 0.28;
    state.comboHits++;
    state.comboTimer = 3.2;
    if (state.comboHits > state.maxCombo) state.maxCombo = state.comboHits;
    if (fieldEvents && !fromChain) fieldEvents.onEnemyHit();
    const dx = e.x - state.player.x;
    const dz = e.z - state.player.z;
    const len = Math.hypot(dx, dz) || 1;
    const resist = e.isBoss ? 0.08 : (e.isElite || e.kind === 'brute' || e.kind === 'shielder') ? 0.3 : 1;
    e.vx += (dx / len) * knock * resist;
    e.vz += (dz / len) * knock * resist;

    spawnFloatText(e.x, e.rig.baseHeight * 0.86, e.z, `${Math.round(dmg)}`, isCrit ? 'is-crit' : '');
    spawnSparks(e.x, e.z, isCrit ? '#ffdf66' : heroCfg().glowColor, e.kind === 'swarm' ? 2 : (isCrit ? 6 : 3));
    addEnergy(e.kind === 'swarm' ? 0.45 : (isCrit ? 2.0 : 1.2));

    // Trigger Elite Weakened State at <= 22% HP (or immediate seal on R!)
    if (e.isElite && !e.weakened && e.hp <= e.maxHp * 0.22) {
      if (fromUltimate) {
        sealEliteBeast(e);
        return;
      }
      e.hp = Math.max(1, Math.round(e.maxHp * 0.16));
      e.weakened = true;
      e.state = 'weakened';
      if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
      if (e.eliteHalo) e.eliteHalo.mat.color.set('#ffe266');
      spawnRingVfx(e.x, e.z, 3.2, '#ffe266', 0.45);
      spawnFloatText(e.x, e.rig.baseHeight * 1.05, e.z, '虚弱！靠近封印!', 'is-crit');
      sfx.levelUp();
      return;
    }

    // Trigger Boss Weakened State at <= 15% HP (or immediate seal if hit by R below 22%!)
    if (e.isBoss && !e.weakened && e.hp <= e.maxHp * (fromUltimate ? 0.22 : 0.15)) {
      if (fromUltimate) {
        e.hp = 0;
        sealBossVictory(e);
        return;
      }
      e.hp = Math.max(1, Math.round(e.maxHp * 0.12));
      e.weakened = true;
      state.bossSealMode = true;
      if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
      e.state = 'weakened';
      state.energy = state.maxEnergy;
      $('boss-hud').classList.add('is-weakened');
      const bName = bossSpec(e.kind).name;
      $('boss-state-tag').textContent = `${bName}魔灵核外露！按 R 必杀终结封印`;
      triggerBanner(`虚弱！按 R 封印${bName}`, 1.5);
      spawnRingVfx(e.x, e.z, 4.5, '#ffe266', 0.6);
      sfx.levelUp();
      return;
    }

    if (e.hp <= 0 && !e.isBoss && !e.isElite) {
      e.hp = 0;
      state.kills++;
      if (fieldEvents) fieldEvents.onEnemyKilled(e);
      const ex = e.x, ez = e.z, ekind = e.kind;
      // 先把模型从场景摘掉，再跑特效/存档：任何一步抛异常都不会留下僵尸怪
      scene.remove(e.rig.root);
      e.rig.dispose();
      if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
      Base.recordKill(save, ekind, false);
      spawnRingVfx(ex, ez, ekind === 'brute' ? 2.1 : ekind === 'swarm' ? 0.85 : 1.15, '#6df5eb', 0.28);

      // XP Crystal drops scaled cleanly for high-density swarms (38% swarm drop keeps LV.11-14 pacing!)
      if (ekind === 'swarm') {
        if (Math.random() < 0.38) spawnCrystal(ex, ez, 1, 1.2, 1.4);
      } else {
        const crysCount = ekind === 'brute' ? 3 : ekind === 'shielder' ? 2 : 1;
        const xpEach = ekind === 'brute' ? 5.5 : ekind === 'shielder' ? 4.2 : ekind === 'ranger' || ekind === 'splitter' ? 3.4 : 2.5;
        spawnCrystal(ex, ez, crysCount, xpEach, 2.6);
      }

      // Splitter (恶参兽) splits into 2 fast mini-spawns on death!
      if (ekind === 'splitter' && enemies.length < 75) {
        spawnRingVfx(ex, ez, 2.0, '#34d399', 0.34);
        for (const off of [-0.9, 0.9]) {
          spawnEnemy('swarm', 0, { x: ex + off, z: ez + (Math.random() - 0.5) * 0.9 });
        }
      }

      // Tier-3 Innate Elemental Passive On-Kill Explosions (Pure Horde-Mowing Payoff!)
      if (!fromChain && pTier >= 3) {
        if (hid === 'yanlong' && (wasBurning || e.burnTimer > 0)) {
          const rad = 3.4 * stats.area;
          spawnRingVfx(ex, ez, rad, '#ff5d28', 0.34);
          spawnSparks(ex, ez, '#ffe066', 6);
          for (const other of enemies) {
            if (other.hp > 0 && Math.hypot(other.x - ex, other.z - ez) <= rad + other.radius) {
              damageEnemy(other, 26, 3.2, false, false, true, 'element');
            }
          }
        } else if (hid === 'fengying') {
          state.player.dashCd = Math.max(0, state.player.dashCd - 0.45);
        } else if (hid === 'heixi' && (wasWet || e.slowTimer > 0)) {
          const rad = 3.3 * stats.area;
          spawnRingVfx(ex, ez, rad, '#45c8ff', 0.34);
          for (let j = projectiles.length - 1; j >= 0; j--) {
            if (Math.hypot(projectiles[j].x - ex, projectiles[j].z - ez) <= rad) projectiles[j].life = 0;
          }
          for (const other of enemies) {
            if (other.hp > 0 && Math.hypot(other.x - ex, other.z - ez) <= rad + other.radius) {
              other.slowTimer = Math.max(other.slowTimer, 2.0);
              damageEnemy(other, 22, 4.0, false, false, true, 'element');
            }
          }
        } else if (hid === 'dihu' && (wasVuln || e.vulnTimer > 0)) {
          const rad = 3.4 * stats.area;
          spawnRingVfx(ex, ez, rad, '#f5a623', 0.34);
          for (const other of enemies) {
            if (other.hp > 0 && !other.isBoss && Math.hypot(other.x - ex, other.z - ez) <= rad + other.radius) {
              const pdx = ex - other.x, pdz = ez - other.z;
              const pd = Math.hypot(pdx, pdz) || 1;
              other.vx += (pdx / pd) * 4.5;
              other.vz += (pdz / pd) * 4.5;
              damageEnemy(other, 22, 0, false, false, true, 'element');
            }
          }
        } else if (hid === 'xueao' && (wasShocked || e.shockTimer > 0)) {
          spawnFirePillarVfx(ex, ez, 1.35 * stats.area, '#ffe570', '#ffffff');
          for (const other of enemies) {
            if (other.hp > 0 && Math.hypot(other.x - ex, other.z - ez) <= 2.9 * stats.area + other.radius) {
              damageEnemy(other, 28, 2.8, false, false, true, 'element');
            }
          }
        }
      }
    }
  }

  function sealBossVictory(boss) {
    state.kills++;
    const bName = bossSpec(boss.kind).name;
    const isMid = !!boss.isMidBoss;
    const rushOrder = Base.BOSS_RUSH_ORDER || ['dark_yanlong', 'jiewang', 'boss'];
    const stoneReward = isMid ? 1 : (state.runMode === 'bossrush' ? 1 : 2 + (diffCfg().bonusStones || 0));
    state.sealedStones++;
    state.runStonesBanked = (state.runStonesBanked || 0) + stoneReward;
    save.stones += stoneReward;
    state.bossFightSec = state.bossFightStart > 0 ? state.elapsed - state.bossFightStart : 0;
    const bx = boss.x, bz = boss.z;
    // 先摘模型再跑特效/存档：任何一步抛异常都不会留下僵尸怪
    scene.remove(boss.rig.root);
    boss.rig.dispose();
    if (boss.telegraph) { boss.telegraph.dispose(); boss.telegraph = null; }
    state.bossRef = null;
    state.bossSealMode = false;
    $('boss-hud').hidden = true;
    Base.recordKill(save, boss.kind || 'boss', true);
    syncStoneDisplays();
    spawnRingVfx(bx, bz, 7.5, '#6ef5eb', 0.7);
    spawnSparks(bx, bz, '#ffe570', 22);
    triggerBanner(`${bName} · 魔 灵 石 封 印 ！`, 1.35);

    // Clear leftover turrets/projectiles cleanly on boss seal
    for (let i = rifts.length - 1; i >= 0; i--) {
      if (rifts[i].isTurret) {
        scene.remove(rifts[i].group); rifts[i].geos.forEach(g => g.dispose()); rifts[i].mats.forEach(m => m.dispose());
        rifts.splice(i, 1);
      }
    }

    const seq = state.runSeq;
    if (isMid) {
      state.bossSpawned = false;
      state.hp = Math.min(state.maxHp, state.hp + 35);
      syncBgmState();
      showToast(`先锋首领「${bName}」已封印！+${stoneReward} 魔灵石并获得光影强化，准备迎接终极首领！`, 3.6);
      setTimeout(() => { if (state.runSeq === seq && state.mode === 'playing') openUpgradePanel(`封印「${bName}」· 黄金光影强化！`); }, 650);
      return;
    }

    if (state.runMode === 'bossrush') {
      state.bossRushIdx++;
      if (state.bossRushIdx < rushOrder.length) {
        state.bossSpawned = false;
        state.level += 2;
        state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.45));
        addEnergy(35);
        syncBgmState();
        const nextName = bossSpec(rushOrder[state.bossRushIdx]).name;
        showToast(`已封印「${bName}」！回血 45% 并连续选取 2 项强化，下一战：「${nextName}」！`, 3.6);
        setTimeout(() => {
          if (state.runSeq !== seq || state.mode !== 'playing') return;
          state.pendingUpgrades = 1;
          state.pendingUpgradeTitle = `车轮战整备 · 迎战「${nextName}」`;
          state.pendingUpgradeCallback = () => {
            spawnBoss(rushOrder[state.bossRushIdx], false);
          };
          openUpgradePanel(`封印「${bName}」· 战间强化 (2 连选)`);
        }, 700);
      } else {
        const clearBonus = 2 + (diffCfg().bonusStones || 0);
        save.stones += clearBonus;
        state.runStonesBanked += clearBonus;
        const elapsedSec = Math.max(1, Math.floor(state.elapsed));
        if (!save.bestBossRushSec || elapsedSec < save.bestBossRushSec) save.bestBossRushSec = elapsedSec;
        syncStoneDisplays();
        setTimeout(() => { if (state.runSeq === seq && state.mode === 'playing') finishRun(true); }, 850);
      }
      return;
    }

    if (state.runMode === 'endless') {
      state.bossSpawned = false;
      state.nextBossTime = state.elapsed + 75;
      state.hp = Math.min(state.maxHp, state.hp + 45);
      syncBgmState();
      showToast(`无尽影潮：封印「${bName}」+${stoneReward} 魔灵石！75 秒后下一位强敌降临！`, 3.6);
      setTimeout(() => { if (state.runSeq === seq && state.mode === 'playing') openUpgradePanel(`封印「${bName}」· 额外光影强化！`); }, 650);
    } else {
      setTimeout(() => { if (state.runSeq === seq && state.mode === 'playing') finishRun(true); }, 850);
    }
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    const b = state.build;
    if (state.mode !== 'playing') return;

    // 黑犀侠 E 水甲盾 1.2s 主动防反架势：挡下任意敌方攻击即刻引爆狂瀑反震！
    if (p.guardTimer > 0 && !p.guardTriggered) {
      triggerHeixiGuardCounter(true);
      return;
    }

    // 纯时间轴 + 难度档位成长（彻底取消敌伤吃玩家等级，升级永远是正向变强！）
    const diff = diffCfg();
    const timeThreat = 1 + Math.min(1.15, (state.elapsed / 150) * 1.15);
    const activeArmorDr = p.chargePunch ? 0.55 : p.ramCharge ? 0.48 : p.whirlTimer > 0 ? 0.35 : 0;
    const dr = clamp(getStats().damageReduction + activeArmorDr, 0, DAMAGE_REDUCTION_CAP);
    dmg = Math.max(1, Math.round(dmg * timeThreat * diff.enemyDmgMult * b.riskTakenMult * (1 - dr)));
    if (p.invuln > 0) {
      if (p.dashTimer > 0 || p.leap) {
        state.evades++;
        addEnergy(14);
        p.invuln = Math.max(p.invuln, 0.25);
        spawnFloatText(p.x, 2.3, p.z, '完美闪避 +能量', 'is-heal');
        sfx.perfectEvade();
      }
      return;
    }

    // Water · Black-Rhino Shield：吸收固定数值（不再整次免疫），超出部分照常扣血
    if ((b.waterShield > 0 || state.heroId === 'heixi') && p.shieldReady) {
      p.shieldReady = false;
      const baseCd = b.waterShield >= 3 ? 8 : b.waterShield >= 2 ? 10 : 12;
      const rawCd = (b.resMetalWater || b.evoFortress) ? baseCd * 0.5 : baseCd;
      p.shieldCd = Math.max(SHIELD_CD_FLOOR, rawCd);
      const absorb = SHIELD_ABSORB_BASE + b.waterShield * SHIELD_ABSORB_PER_RANK + (b.riskShieldBonus || 0);
      const absorbed = Math.min(dmg, absorb);
      dmg -= absorbed;
      const rad = b.waterShield >= 2 ? 5.4 : 4.0;
      spawnRingVfx(p.x, p.z, rad, '#45b8ff', 0.42);
      spawnFloatText(p.x, 2.4, p.z, dmg > 0 ? `水甲吸收 ${absorbed}!` : '黑犀水甲抵挡!', 'is-heal');
      if (b.waterShield >= 3 || b.boomRank >= 3) addEnergy(b.boomRank >= 3 ? 30 : 18);
      for (const e of enemies) {
        if (e.hp > 0 && !e.weakened && Math.hypot(e.x - p.x, e.z - p.z) <= rad + e.radius) {
          e.slowTimer = 1.6;
          damageEnemy(e, 18 + b.waterShield * 8, 7.5, false, false, true);
        }
      }
      if (b.evoFortress) {
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 0);
      }
      // Resonance: 金生水 · 雷瀑护铠!
      if (b.resMetalWater) {
        triggerChainLightning(p.x, p.z, null, 5, 42);
        spawnFloatText(p.x, 2.8, p.z, '雷瀑反击!', 'is-crit');
      }
      sfx.perfectEvade();
      // 吸收不完的部分继续结算，不给无敌帧
      if (dmg <= 0) return;
    }

    state.hp = Math.max(0, state.hp - dmg);
    state.hitsTaken++;
    p.invuln = 0.5;
    p.flashTimer = 0.14;
    state.shake = Math.max(state.shake, 0.42);
    spawnRingVfx(p.x, p.z, 1.5, '#ff3366', 0.28);
    spawnFloatText(p.x, 2.3, p.z, `-${dmg}`, 'is-player');
    sfx.hurt();
    if (state.hp <= 0) finishRun(false);
  }

  // ---- Player Skills & Evolutions ----
  function getSkillAimAngle() {
    const p = state.player;
    if (state.controlMode === 'manual') {
      updateMouseWorld();
      return Math.atan2(mouse.worldZ - p.z, mouse.worldX - p.x);
    }
    let best = null, bestD = 15;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best ? Math.atan2(best.z - p.z, best.x - p.x) : p.aimAngle;
  }

  function performSlash(angle) {
    const p = state.player;
    const b = state.build;
    const cfg = heroCfg();
    const hid = state.heroId;
    state.comboStage = (state.comboStage + 1) % 3;
    const isFinisher = state.comboStage === 2;

    const stats = getStats();
    const arcBonus = (1 + b.bladeArc * 0.14 + (b.evoBlade ? 0.22 : 0)) * stats.area;
    const reach = (isFinisher ? cfg.reach + 0.55 : cfg.reach) * arcBonus;
    let arc = Math.min(Math.PI * 1.65, (isFinisher ? 2.4 : 1.85) * (1 + b.bladeArc * 0.08));
    if (hid === 'fengying') arc = Math.min(Math.PI * 1.2, (isFinisher ? 1.7 : 1.32) * (1 + b.bladeArc * 0.07));
    else if (hid === 'xueao') arc = Math.min(Math.PI * 1.85, (isFinisher ? 3.85 : 3.25) * (1 + b.bladeArc * 0.05));
    else if (hid === 'dihu') arc = Math.min(Math.PI * 1.5, (isFinisher ? 2.35 : 1.7) * (1 + b.bladeArc * 0.08));

    // 伤害乘区：由 CombatStats 统一驱动
    const heroPowerMult = hid === 'xueao' ? 1.42 : hid === 'heixi' ? 1.15 : hid === 'dihu' ? 1.08 : hid === 'fengying' ? 0.92 : 1.0;
    const dmg = (isFinisher ? 34 : 21) * stats.slashPower * heroPowerMult;

    p.aimAngle = angle;
    p.facingSign = Math.cos(angle) >= 0 ? 1 : -1;
    // 地虎第三段切换「裂地爪」姿态发动双爪交叉猛撕！
    p.pose = (hid === 'dihu' && isFinisher) ? 'bow' : 'attack';
    p.poseTimer = isFinisher ? 0.2 : 0.14;
    p.attackCd = (isFinisher ? cfg.attackCd + 0.1 : cfg.attackCd) * stats.haste;

    // 地虎侠普攻小幅前踏贴脸（仅在未反向拉扯风筝时生效，保证边走边打丝滑不别扭！）
    if (hid === 'dihu' && !p.leap && p.dashTimer <= 0) {
      const mvNow = readMoveInput();
      const pullingBack = mvNow.len > 0.15 && (mvNow.x * Math.cos(angle) + mvNow.z * Math.sin(angle)) < -0.25;
      if (!pullingBack) {
        p.x += Math.cos(angle) * (isFinisher ? 0.36 : 0.2);
        p.z += Math.sin(angle) * (isFinisher ? 0.36 : 0.2);
        World.resolveCollision(p, 0.72, arena);
      }
    }

    heroGlow.intensity = isFinisher ? 5.8 : 4.6;
    if (hid === 'heixi') {
      // 黑犀侠：超长直线贯穿流星枪突刺！
      const lanceLen = reach * 1.16;
      const lanceW = (isFinisher ? 1.55 : 1.15) * (1 + b.bladeArc * 0.12);
      spawnLinearThrustVfx(p.x, p.z, angle, lanceLen, lanceW, '#45c8ff', '#ffffad');
      if (b.evoBlade) spawnLinearThrustVfx(p.x, p.z, angle, lanceLen * 1.12, lanceW * 1.35, '#e8eb38', '#ffffff');
    } else if (hid === 'dihu' && isFinisher) {
      // 地虎侠三段：双爪交叉猛撕！
      spawnClawCrossVfx(p.x, p.z, angle, reach, '#ffc145');
    } else {
      spawnSlashVfx(p.x, p.z, angle, reach, arc, isFinisher);
      if (b.evoBlade) {
        spawnSlashVfx(p.x, p.z, angle + 0.18, reach * 1.12, arc * 1.08, true);
      }
    }
    sfx.slash(state.comboStage);

    // Hero-specific melee wave & evolution payoffs!
    if (hid === 'heixi' && b.evoBlade) {
      // 黑犀进化：怒海流星三叉戟 — 每次普攻三向扇形寒水枪芒!
      [-0.3, 0, 0.3].forEach(off => spawnSwordWave(p.x, p.z, angle + off, dmg * 0.72, 1.32, true));
    } else if ((b.bladeArc >= 1 && isFinisher) || b.bladeArc >= 2 || b.evoBlade) {
      spawnSwordWave(p.x, p.z, angle, dmg * 0.72, b.evoBlade ? 1.45 : 1.0 + b.bladeArc * 0.12, b.evoBlade);
    }
    if (isFinisher && b.wxFire > 0) {
      spawnBurnZone(p.x + Math.cos(angle) * 2.0, p.z + Math.sin(angle) * 2.0, 2.3 + b.wxFire * 0.6, 3.2);
    }
    if (isFinisher && (b.earthQuake > 0 || (hid === 'dihu' && b.bladeArc >= 3))) {
      triggerEarthQuake(p.x + Math.cos(angle) * 1.8, p.z + Math.sin(angle) * 1.8, hid === 'dihu' && b.bladeArc >= 3 ? 1 : 0);
    }
    if (b.evoBlade && state.comboStage === 2) {
      spawnRingVfx(p.x, p.z, 5.2, cfg.slashColor, 0.38);
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= 5.2 + e.radius) {
          damageEnemy(e, dmg * 0.65, 5.5, true);
        }
      }
      if (hid === 'xueao') {
        triggerChainLightning(p.x, p.z, null, 4, dmg * 0.75);
      }
    }

    const dirX = Math.cos(angle), dirZ = Math.sin(angle);
    const lanceLen = reach * 1.18;
    const lanceHalfW = (isFinisher ? 1.25 : 0.95) * (1 + b.bladeArc * 0.12);
    let hitCount = 0;
    let firstHitEnemy = null;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x, dz = e.z - p.z;
      let isHit = false;
      if (hid === 'heixi') {
        // 矩形直线贯穿判定：一枪穿透整条直线上的所有异能兽
        const along = dx * dirX + dz * dirZ;
        const side = Math.abs(-dx * dirZ + dz * dirX);
        isHit = (along >= -0.35 && along <= lanceLen + e.radius && side <= lanceHalfW + e.radius);
      } else {
        const d = Math.hypot(dx, dz);
        if (d <= reach + e.radius) {
          const dot = (dx * dirX + dz * dirZ) / (d || 1);
          isHit = (dot > Math.cos(arc * 0.56) || d < 1.35);
        }
      }
      if (isHit) {
        if (!firstHitEnemy) firstHitEnemy = e;
        const knock = hid === 'xueao' ? (isFinisher ? 9.5 : 6.0) : hid === 'dihu' && isFinisher ? -2.2 : (isFinisher ? 6.5 : 3.4);
        damageEnemy(e, dmg, knock, isFinisher || hid === 'xueao');
        if (hid === 'xueao') {
          // 雪獒震雷斧：每次重劈施加震裂破防（易伤 +20% / +30%）
          applyEnemyVuln(e, b.bladeArc >= 2 ? 0.30 : 0.20, 3.5, '震裂破防!');
        } else if (hid === 'dihu' && isFinisher) {
          // 地虎三段双爪猛撕：轻微向内拉扯 + 破甲
          applyEnemyVuln(e, 0.20, 2.5);
        }
        hitCount++;
      }
    }
    for (const r of rifts) {
      if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= (hid === 'heixi' ? lanceLen : reach) + 1.2) {
        damageRift(r, dmg);
        hitCount++;
      }
    }
    if (fieldEvents && fieldEvents.hitPropsInRadius(p.x + dirX * 1.4, p.z + dirZ * 1.4, (hid === 'heixi' ? lanceLen : reach) + 0.6, dmg)) {
      hitCount++;
    }

    // 风鹰侠普攻命中叠加「疾风印记」（最多 5 层 / 升卡 8 层，每层 +4% 移速 & +4% 暴击）
    if (hid === 'fengying' && hitCount > 0) {
      const maxStacks = b.bladeArc >= 1 ? 8 : 5;
      p.windStacks = Math.min(maxStacks, (p.windStacks || 0) + 1);
      p.windStackTimer = 3.2;
    }
    // 雪獒侠第 3 斧自带天雷轰落！
    if (hid === 'xueao' && isFinisher && firstHitEnemy && firstHitEnemy.hp > 0) {
      spawnFirePillarVfx(firstHitEnemy.x, firstHitEnemy.z, 1.45, '#ffe570', '#ffffff');
      damageEnemy(firstHitEnemy, dmg * 0.45, 2.5, true, false, true);
      triggerChainLightning(firstHitEnemy.x, firstHitEnemy.z, firstHitEnemy, 2, dmg * 0.4);
    }

    if (hitCount > 0) {
      // 普攻不再触发全局 hitstop 冻帧（避免边走边打一顿一顿！顿帧仅留给 Q/防反/必杀/封印高潮）
      state.shake = Math.max(state.shake, hid === 'xueao' ? 0.22 : isFinisher ? 0.18 : 0.09);
      sfx.hit(isFinisher || hid === 'xueao');
    }
  }

  function startDihuLeap(targetX, targetZ, duration, peakY, onLand) {
    const p = state.player;
    const tx = clamp(targetX, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
    const tz = clamp(targetZ, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
    p.leap = {
      timer: 0, duration,
      startX: p.x, startZ: p.z,
      targetX: tx, targetZ: tz,
      peakY, onLand
    };
    p.invuln = Math.max(p.invuln, duration + 0.16);
    p.pose = 'punch';
    p.poseTimer = duration + 0.18;
  }

  function startFengyingBlink(targetX, targetZ, duration = 0.085, poseName = 'run', onArrive = null) {
    const p = state.player;
    const tx = clamp(targetX, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
    const tz = clamp(targetZ, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
    const startX = p.x, startZ = p.z;
    p.blink = {
      timer: 0, duration,
      startX, startZ, targetX: tx, targetZ: tz,
      poseName, ghostSpawned: 0, onArrive
    };
    p.invuln = Math.max(p.invuln, duration + 0.34);
    p.pose = poseName;
    p.poseTimer = Math.max(p.poseTimer, duration + 0.14);
    state.camFocus.softTimer = Math.max(state.camFocus.softTimer, 0.42);
  }

  function triggerDash() {
    const p = state.player;
    const b = state.build;
    const cfg = heroCfg();
    if (state.mode !== 'playing' || p.dashCd > 0 || p.blink || p.leap || p.ramCharge || p.chargePunch || p.kickChain) return;
    const mv = readMoveInput();
    if (mv.len > 0.05) { p.dashDx = mv.x; p.dashDz = mv.z; }
    else { p.dashDx = Math.cos(p.aimAngle); p.dashDz = Math.sin(p.aimAngle); }
    if (Math.abs(p.dashDx) > 0.08) p.facingSign = p.dashDx >= 0 ? 1 : -1;
    p.dashCd = cfg.dashCd * (b.woodWind >= 1 ? 0.78 : 1.0) * getStats().cdMult;

    if (state.heroId === 'fengying') {
      // 风鹰侠 Space：0.085s 可视疾风瞬移（丝滑追踪轨迹 + 落地羽纹信标 + 平滑镜头防晕！）
      const oldX = p.x, oldZ = p.z;
      const blinkDist = 5.4 + b.woodWind * 0.6;
      const dstX = clamp(p.x + p.dashDx * blinkDist, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      const dstZ = clamp(p.z + p.dashDz * blinkDist, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      const dashAng = Math.atan2(p.dashDz, p.dashDx);

      spawnRingVfx(oldX, oldZ, 1.85, '#38d9a9', 0.3);
      spawnPhantomDashLine(oldX, oldZ, dstX, dstZ, '#45c8ff');

      // Leave exploding blue-cyan decoy ghost at origin!
      const gGeo = new T.PlaneGeometry(heroRig.baseHeight, heroRig.baseHeight);
      gGeo.translate(0, heroRig.baseHeight * 0.44, 0);
      const gMat = new T.MeshBasicMaterial({
        map: heroTex('attack'), color: '#45c8ff', transparent: true, opacity: 0.76,
        blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false
      });
      const gMesh = new T.Mesh(gGeo, gMat);
      gMesh.position.set(oldX, 0.03, oldZ);
      gMesh.rotation.x = -0.36;
      gMesh.scale.set(p.facingSign * state.heroScale, state.heroScale, 1);
      scene.add(gMesh);
      decoyGhosts.push({
        x: oldX, z: oldZ, life: 0.55, maxLife: 0.55,
        angle: dashAng,
        mesh: gMesh, geo: gGeo, mat: gMat
      });
      if (b.resWoodFire) spawnBurnZone(oldX, oldZ, 2.4, 3.6);

      startFengyingBlink(dstX, dstZ, 0.085, 'run', () => {
        // Clear bright arrival beacon ring + emerald-cyan flash so player immediately sees landing spot!
        spawnRingVfx(p.x, p.z, 2.35, '#72f5ff', 0.34);
        spawnRingVfx(p.x, p.z, 1.35, '#e8ffff', 0.24, 0.22);
        spawnSparks(p.x, p.z, '#72f5ff', 6);
      });
      sfx.dash();
      return;
    }

    if (state.heroId === 'dihu') {
      // 地虎侠 Space：轻盈高速「腾空虎跃」（越过弹幕与怪群的灵动位移，与 Q 扎马裂地掌形成鲜明区分！）
      const leapDist = 5.6;
      const landX = p.x + p.dashDx * leapDist;
      const landZ = p.z + p.dashDz * leapDist;
      spawnRingVfx(p.x, p.z, 1.9, '#ffc145', 0.28);
      spawnSparks(p.x, p.z, '#ffd257', 6);
      sfx.dash();
      startDihuLeap(landX, landZ, 0.30, 2.55, () => {
        const rad = 3.8 + b.earthQuake * 0.4;
        spawnRingVfx(p.x, p.z, rad, '#f5a623', 0.34);
        spawnRingVfx(p.x, p.z, rad * 0.55, '#fff6b8', 0.24);
        state.shake = Math.max(state.shake, 0.22);
        sfx.slam();
        for (const e of enemies) {
          if (e.hp > 0 && !e.weakened) {
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d <= rad + e.radius) {
              if (!e.isBoss && d > 0.6) {
                e.vx += ((p.x - e.x) / d) * 5.6;
                e.vz += ((p.z - e.z) / d) * 5.6;
              }
              damageEnemy(e, 24 + b.earthQuake * 6, 0, false, false, true);
            }
          }
        }
        if (b.evoRanged) {
          addEnergy(12);
          const alive = enemies.filter(e => e.hp > 0);
          for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 1);
        }
        if (b.resWoodFire) spawnBurnZone(p.x, p.z, 2.3, 3.6);
      });
      return;
    }

    // 炎龙 / 黑犀 / 雪獒：短距瞬步（各自保留特色特效）
    p.dashTimer = state.heroId === 'xueao' ? 0.18 : 0.21;
    p.invuln = Math.max(p.invuln, state.heroId === 'heixi' ? 0.46 : 0.38);
    p.pose = 'run'; p.poseTimer = 0.22; p.dashGhostTimer = 0;
    spawnRingVfx(p.x, p.z, 1.45, cfg.glowColor, 0.28);

    // 跨行风鹰帖依然可在瞬步时射出穿风刃
    if (b.woodWind > 0) {
      const baseAng = Math.atan2(p.dashDz, p.dashDx);
      const count = b.woodWind >= 2 ? 5 : 3;
      const spread = 0.24;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * spread;
        spawnWindBlade(p.x, p.z, baseAng + off, 18 + b.woodWind * 8, b.resWoodFire);
      }
    }
    if (state.heroId === 'heixi') {
      spawnRingVfx(p.x, p.z, 3.5, '#45b8ff', 0.34);
      for (const e of enemies) {
        if (e.hp > 0 && !e.weakened && Math.hypot(e.x - p.x, e.z - p.z) <= 3.6 + e.radius) {
          e.slowTimer = 1.6;
          damageEnemy(e, 16, 4.8, false, false, true);
        }
      }
    }
    if (state.heroId === 'xueao') {
      spawnRingVfx(p.x, p.z, 3.6, '#ffe570', 0.34);
      triggerChainLightning(p.x, p.z, null, 3, 24);
    }
    if (b.resWoodFire) spawnBurnZone(p.x, p.z, 2.2, 3.6);
    sfx.dash();
  }

  function triggerBoomerang() {
    const p = state.player;
    const b = state.build;
    if (state.mode !== 'playing' || p.boomCd > 0 || p.blink || p.leap || p.ramCharge || p.chargePunch || p.kickChain) return;
    if (!b.unlockedE) {
      showToast(`升级召唤【E · ${heroCfg().skills.e.name}】后即可释放！`, 1.8);
      return;
    }
    const cdFactor = getStats().cdMult;
    const angle = getSkillAimAngle();
    p.aimAngle = angle;
    p.facingSign = Math.cos(angle) >= 0 ? 1 : -1;

    if (state.heroId === 'fengying') {
      // 风鹰侠 E：亲自换手举起「风鹰弩」移动中不减速穿风箭齐射！
      p.boomCd = (b.boomRank >= 1 ? 2.1 : 2.7) * cdFactor;
      p.pose = 'bow'; p.poseTimer = 0.42;
      heroGlow.intensity = 6.0;
      const bolts = b.boomRank >= 2 ? 8 : b.boomRank >= 1 ? 6 : 5;
      for (let i = 0; i < bolts; i++) {
        const off = (i - (bolts - 1) / 2) * 0.14;
        spawnWindBlade(p.x, p.z, angle + off, 24 + b.boomRank * 8, b.resWoodFire);
      }
      if (b.boomRank >= 3) {
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(2, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 1);
      }
      if (b.resWaterWood) state.hp = Math.min(state.maxHp, state.hp + 6);
      spawnRingVfx(p.x + p.facingSign * 0.8, p.z, 1.5, '#42f2a8', 0.26, 1.1);
      sfx.bow();
      return;
    }

    if (state.heroId === 'heixi') {
      // 黑犀侠 E：亲自换手举起「水甲盾」进入 1.2s 主动格挡防反架势！
      // 期间挡下任意敌方攻击或弹幕立即引爆 7.2m 狂瀑反震并回复 25%~30% 必杀能量
      p.boomCd = (b.boomRank >= 1 ? 2.9 : 3.7) * cdFactor;
      p.guardTimer = 1.2;
      p.guardTriggered = false;
      p.pose = 'bow'; p.poseTimer = 1.2;
      heroGlow.intensity = 6.2;
      spawnRingVfx(p.x, p.z, 2.3, '#45c8ff', 0.34);
      spawnFloatText(p.x, 2.35, p.z, '水甲防反架势!', 'is-heal');
      sfx.perfectEvade();
      return;
    }

    if (state.heroId === 'dihu') {
      // 地虎侠 E：亲自换手「裂地爪」近身疾扑 + 宽幅双爪交叉猛撕 + 勾扯拉怪与破甲！
      p.boomCd = (b.boomRank >= 1 ? 2.35 : 3.05) * cdFactor;
      p.pose = 'bow'; p.poseTimer = 0.46;
      p.invuln = Math.max(p.invuln, 0.26);
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const lunge = 2.6 + b.boomRank * 0.35;
      spawnAfterimage(p.x, p.z, p.facingSign, heroTex('bow'));
      p.x += dx * lunge;
      p.z += dz * lunge;
      World.resolveCollision(p, 0.72, arena);
      heroGlow.intensity = 6.8;
      const clawReach = (5.2 + b.boomRank * 0.65) * getStats().area;
      const clawDmg = 34 + b.boomRank * 11;
      const vulnAmt = b.boomRank >= 3 ? 0.45 : b.boomRank >= 1 ? 0.35 : 0.25;
      spawnClawCrossVfx(p.x, p.z, angle, clawReach * 0.72, '#ffc145');
      spawnRingVfx(p.x + dx * 1.8, p.z + dz * 1.8, 3.0, '#f5a623', 0.32);

      let clawed = 0;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - p.x, ez = e.z - p.z;
        const d = Math.hypot(ex, ez);
        if (d > clawReach + e.radius) continue;
        const dot = (ex * dx + ez * dz) / (d || 1);
        if (dot > 0.25 || d < 1.8) {
          // 狠狠将敌人勾扯拉到地虎身前 1.5m 处！
          if (!e.isBoss && d > 1.55) {
            const pull = Math.min(d - 1.45, 3.4);
            e.x -= (ex / d) * pull;
            e.z -= (ez / d) * pull;
            World.resolveCollision(e, e.radius * 0.7, arena);
          }
          applyEnemyVuln(e, vulnAmt, 4.0, `破甲 +${Math.round(vulnAmt * 100)}%!`);
          damageEnemy(e, clawDmg, 0.8, true, false, false, 'skillE');
          clawed++;
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= clawReach + 1.0) damageRift(r, clawDmg);
      }
      if (b.boomRank >= 2 && clawed > 0) {
        triggerEarthQuake(p.x + dx * 1.6, p.z + dz * 1.6);
        state.hp = Math.min(state.maxHp, state.hp + 8);
      }
      if (b.evoRanged) {
        addEnergy(12);
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 1);
      }
      if (clawed > 0) { state.hitstop = Math.max(state.hitstop, 0.048); state.shake = Math.max(state.shake, 0.28); }
      sfx.slash(2);
      return;
    }

    if (state.heroId === 'xueao') {
      // 雪獒侠 E：亲自换手「震雷棍」展开 360° 霸体大风车旋风（弹飞弹幕 + 高频绞杀 + 劈落连锁天雷）！
      p.boomCd = (b.boomRank >= 1 ? 3.2 : 4.1) * cdFactor;
      p.whirlTimer = 1.4 + b.boomRank * 0.16;
      p.whirlTick = 0;
      p.whirlLightningTick = 0.2;
      p.whirlArrowTick = 0.28;
      p.pose = 'punch'; p.poseTimer = p.whirlTimer;
      heroGlow.intensity = 7.2;
      spawnRingVfx(p.x, p.z, (4.0 + b.boomRank * 0.45) * getStats().area, '#ffe570', 0.36);
      sfx.boomerangThrow();
      return;
    }

    // 炎龙侠 E：真·弧线折返烈焰回旋镖！
    p.boomCd = (b.boomRank >= 1 ? 2.45 : 3.15) * cdFactor;
    p.pose = 'attack'; p.poseTimer = 0.28;
    heroGlow.intensity = 5.4;

    if (b.boomRank >= 2 || b.evoRanged) {
      launchBoomerang(p.x, p.z, angle - 0.26, 1, false);
      launchBoomerang(p.x, p.z, angle + 0.26, -1, false);
    } else {
      launchBoomerang(p.x, p.z, angle, 1, false);
    }
    spawnRingVfx(p.x, p.z, 1.5, '#ff7d26', 0.25);
    sfx.boomerangThrow();
  }

  function executeFengyingKickStep() {
    const p = state.player;
    const b = state.build;
    const kc = p.kickChain;
    if (!kc || kc.stepsLeft <= 0) {
      p.kickChain = null;
      state.camFocus.softTimer = 0.48;
      return;
    }

    const searchR = 10.5 + b.punchRank * 1.4;
    let target = null, bestScore = Infinity;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > searchR) continue;
      const penalty = kc.visited.has(e) ? 20 : 0;
      if (d + penalty < bestScore) { bestScore = d + penalty; target = e; }
    }

    const oldX = p.x, oldZ = p.z;
    const kickDmg = 34 + b.punchRank * 11;
    let dstX, dstZ;
    if (target) {
      kc.visited.add(target);
      const ang = Math.atan2(target.z - p.z, target.x - p.x);
      const stopD = Math.max(0.8, Math.hypot(target.x - p.x, target.z - p.z) + 1.15);
      dstX = clamp(p.x + Math.cos(ang) * stopD, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      dstZ = clamp(p.z + Math.sin(ang) * stopD, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      p.facingSign = Math.cos(ang) >= 0 ? 1 : -1;
      // Gently blend camera centroid instead of snapping wildly back and forth!
      kc.camX = kc.camX * 0.65 + target.x * 0.35;
      kc.camZ = kc.camZ * 0.65 + target.z * 0.35;
    } else {
      const ang = p.aimAngle;
      dstX = clamp(p.x + Math.cos(ang) * 3.6, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
      dstZ = clamp(p.z + Math.sin(ang) * 3.6, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
    }

    spawnPhantomDashLine(oldX, oldZ, dstX, dstZ, '#45c8ff');
    spawnAfterimage(oldX, oldZ, p.facingSign, heroTex('punch'));

    startFengyingBlink(dstX, dstZ, 0.072, 'punch', () => {
      if (target && target.hp > 0) {
        const spinR = 2.6 + b.punchRank * 0.42;
        spawnRingVfx(target.x, target.z, spinR, '#45c8ff', 0.3);
        spawnSlashVfx(target.x, target.z, Math.atan2(target.z - oldZ, target.x - oldX), spinR * 0.9, 1.8, false, '#45c8ff', '#e8ffff');
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - target.x, e.z - target.z) <= spinR + e.radius) {
            if (e.state === 'windup') {
              if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
              e.state = 'recover'; e.stateTimer = e.isBoss ? 1.15 : 0.95;
              spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '风鹰破招!', 'is-heal');
              if (b.punchRank >= 2) {
                state.hp = Math.min(state.maxHp, state.hp + 12);
                spawnFloatText(p.x, 2.3, p.z, '+12 铠甲', 'is-heal');
              }
            }
            e.slowTimer = 1.5;
            damageEnemy(e, kickDmg, 5.5, true, false, false, 'skillQ');
          }
        }
        sfx.slash(2);
      } else {
        spawnRingVfx(p.x, p.z, 2.5, '#72f5ff', 0.28);
        sfx.dash();
      }
    });

    p.pose = 'punch'; p.poseTimer = 0.24;
    p.invuln = Math.max(p.invuln, 0.3);
    kc.stepsLeft--;
    kc.timer = 0.145;
    if (kc.stepsLeft <= 0) {
      scheduleEvent(0.08, () => {
        if (b.earthQuake > 0) triggerEarthQuake(p.x, p.z);
        p.kickChain = null;
        state.camFocus.softTimer = 0.5;
      });
    }
  }

  function detonateXueaoThunderPunch(angle) {
    const p = state.player;
    const b = state.build;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    p.pose = 'attack'; p.poseTimer = 0.36;
    heroGlow.intensity = 9.0;
    state.shake = Math.max(state.shake, 0.48);

    const blastR = (6.2 + b.punchRank * 0.85) * getStats().area;
    const coneCos = Math.cos(1.18); // ~135° wide cone
    spawnSlashVfx(p.x, p.z, angle, blastR, 2.35, true, '#ffe570', '#ffffff');
    spawnRingVfx(p.x + dx * 2.2, p.z + dz * 2.2, blastR * 0.72, '#ffe570', 0.42);
    sfx.flamePunch();

    // 震碎前方扇形内的敌方弹幕！
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      const px = pr.x - p.x, pz = pr.z - p.z;
      const d = Math.hypot(px, pz);
      if (d <= blastR + 0.5 && (d < 1.8 || (px * dx + pz * dz) / d > coneCos)) {
        scene.remove(pr.mesh);
        projectiles.splice(i, 1);
      }
    }

    // 升卡在正面连劈冲天金雷柱
    const pillars = b.punchRank > 0 ? 1 + b.punchRank : 0;
    for (let k = 1; k <= pillars; k++) {
      spawnFirePillarVfx(p.x + dx * (k * 2.2), p.z + dz * (k * 2.2), 2.1, '#ffe570', '#ffffff');
    }

    const baseDmg = 72 + b.punchRank * 20;
    const breakMult = b.punchRank >= 2 ? 2.0 : 1.6;
    let hits = 0;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x - p.x, ez = e.z - p.z;
      const d = Math.hypot(ex, ez);
      if (d > blastR + e.radius) continue;
      const dot = (ex * dx + ez * dz) / (d || 1);
      if (dot > coneCos || d < 2.0) {
        let mult = 1.0;
        if (e.state === 'windup' || e.isBoss) {
          mult = breakMult;
          if (e.state === 'windup') {
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.state = 'recover'; e.stateTimer = e.isBoss ? 1.3 : 1.1;
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '震雷破招重创!', 'is-heal');
            if (b.punchRank >= 2) {
              state.hp = Math.min(state.maxHp, state.hp + 14);
              spawnFloatText(p.x, 2.3, p.z, '+14 铠甲', 'is-heal');
            }
          }
        } else {
          e.state = 'recover';
          e.stateTimer = Math.max(e.stateTimer, b.punchRank >= 3 ? 1.15 : 0.75);
        }
        damageEnemy(e, baseDmg * mult, 13.0, true, false, false, 'skillQ');
        hits++;
      }
    }
    for (const r of rifts) {
      if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= blastR + 1.2) damageRift(r, baseDmg);
    }
    triggerChainLightning(p.x + dx * 2.4, p.z + dz * 2.4, null, b.evoRanged ? 5 : (b.punchRank >= 2 ? 4 : 3), 38 + b.punchRank * 10);
    if (b.earthQuake > 0) triggerEarthQuake(p.x + dx * 2.0, p.z + dz * 2.0);
    if (hits > 0) { state.hitstop = Math.max(state.hitstop, 0.072); sfx.hit(true); }
  }

  function triggerFlamePunch() {
    const p = state.player;
    const b = state.build;
    if (state.mode !== 'playing' || p.punchCd > 0 || p.blink || p.leap || p.ramCharge || p.chargePunch || p.kickChain || p.guardTimer > 0 || p.whirlTimer > 0) return;
    if (!b.unlockedQ) {
      showToast(`升级觉醒【Q · ${heroCfg().skills.q.name}】后即可释放！`, 1.8);
      return;
    }
    const cdFactor = getStats().cdMult;
    const angle = getSkillAimAngle();
    const dx = Math.cos(angle), dz = Math.sin(angle);
    p.aimAngle = angle;
    p.facingSign = dx >= 0 ? 1 : -1;

    if (state.heroId === 'fengying') {
      // 风鹰侠 Q：原作封印技「风鹰腿」——3~5 段极速折返穿梭踢击（锚定战区中心防镜头猛甩！）
      p.punchCd = (b.punchRank >= 1 ? 3.2 : 4.1) * cdFactor;
      const steps = b.punchRank >= 2 ? 5 : b.punchRank >= 1 ? 4 : 3;
      p.kickChain = { stepsLeft: steps, timer: 0, visited: new Set(), camX: p.x, camZ: p.z };
      executeFengyingKickStep();
      return;
    }

    if (state.heroId === 'heixi') {
      // 黑犀侠 Q：还原剧版「双手平举流星枪冲刺贯阵」！霸体螺旋水钻穿刺推怪并炸裂狂瀑水柱
      p.punchCd = (b.punchRank >= 1 ? 3.4 : 4.2) * cdFactor;
      p.pose = 'punch'; p.poseTimer = 0.62;
      p.ramCharge = {
        timer: 0.44 + (b.punchRank >= 3 ? 0.1 : 0),
        dx, dz, angle, speed: 16.4, hit: new Set(), isUltCharge: false
      };
      spawnRingVfx(p.x, p.z, 2.5, '#45c8ff', 0.32);
      spawnLinearThrustVfx(p.x, p.z, angle, 5.2, 1.4, '#45c8ff', '#ffffb8');
      sfx.dash();
      return;
    }

    if (state.heroId === 'dihu') {
      // 地虎侠 Q：还原剧版「扎马双掌轰地 · 裂地掌」！完全不再跳跃，正面连续涌出 3~5 段金岩尖刺地裂波！
      p.punchCd = (b.punchRank >= 1 ? 3.4 : 4.3) * cdFactor;
      p.pose = 'punch'; p.poseTimer = 0.46;
      p.invuln = Math.max(p.invuln, 0.34);
      heroGlow.intensity = 8.4;

      const ox = p.x, oz = p.z;
      const waves = b.punchRank >= 2 ? 5 : b.punchRank >= 1 ? 4 : 3;
      const totalLen = 2.6 + waves * 2.15 + (b.punchRank >= 3 ? 1.4 : 0);
      const baseDmg = 42 + b.punchRank * 12;
      const hitWave = new Set();
      const healedBreaks = new Set();

      spawnRingVfx(ox, oz, 3.0, '#ffc145', 0.36);
      spawnFissureCanyonVfx(ox, oz, angle, totalLen, 3.1 + (b.punchRank >= 3 ? 0.9 : 0));
      state.shake = Math.max(state.shake, 0.44);
      sfx.flamePunch();

      for (let w = 0; w < waves; w++) {
        scheduleEvent(w * 0.085, () => {
          const stepDist = 2.2 + w * 2.1;
          const wx = clamp(ox + dx * stepDist, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
          const wz = clamp(oz + dz * stepDist, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2);
          const rad = 2.4 + (b.punchRank >= 3 ? 0.65 : 0) + w * 0.14;
          spawnEarthSpikeVfx(wx, wz, 0.88 + w * 0.12);
          if (w === 0 || w === waves - 1) sfx.slam();

          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - wx, e.z - wz);
            if (d <= rad + e.radius) {
              if (e.state === 'windup') {
                if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
                e.state = 'recover'; e.stateTimer = e.isBoss ? 1.25 : 1.05;
                spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '裂地破招!', 'is-heal');
                if (b.punchRank >= 2 && !healedBreaks.has(e)) {
                  healedBreaks.add(e);
                  state.hp = Math.min(state.maxHp, state.hp + 14);
                  spawnFloatText(p.x, 2.3, p.z, '+14 铠甲', 'is-heal');
                }
              } else if (!e.isBoss && !hitWave.has(e)) {
                e.state = 'recover'; e.stateTimer = Math.max(e.stateTimer, 0.85);
              }
              e.slowTimer = 2.2;
              const waveDmg = hitWave.has(e) ? baseDmg * 0.35 : baseDmg;
              hitWave.add(e);
              damageEnemy(e, waveDmg, 4.8, w === 0, false, false, 'skillQ');
            }
          }
          for (const r of rifts) {
            if (r.hp > 0 && Math.hypot(r.x - wx, r.z - wz) <= rad + 1.0) damageRift(r, baseDmg * 0.55);
          }
        });
      }
      if (b.earthQuake > 0) triggerEarthQuake(ox + dx * 2.4, oz + dz * 2.4);
      if (b.evoRanged) {
        addEnergy(12);
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(ox, oz, alive[k], 1);
      }
      return;
    }

    if (state.heroId === 'xueao') {
      // 雪獒侠 Q：原作封印技「震雷拳」——原地 0.28s 霸体蓄力后轰出毁灭性扇形雷爆！
      p.punchCd = (b.punchRank >= 1 ? 3.5 : 4.4) * cdFactor;
      p.chargePunch = { timer: 0.28, angle };
      p.pose = 'punch'; p.poseTimer = 0.52;
      spawnRingVfx(p.x, p.z, 2.6, '#ffe570', 0.28);
      spawnFloatText(p.x, 2.4, p.z, '震雷蓄力!', 'is-crit');
      sfx.ultCharge();
      return;
    }

    // 炎龙侠 Q：原作封印技「火焰拳」——直线破招突进 + 冲天爆炎火柱！
    p.punchCd = (b.punchRank >= 1 ? 3.3 : 4.1) * cdFactor;
    p.pose = 'punch'; p.poseTimer = 0.44;
    p.invuln = Math.max(p.invuln, 0.36);

    const startX = p.x, startZ = p.z;
    const dashDist = 3.5 + (b.punchRank >= 3 ? 1.0 : 0);
    for (let s = 0; s < 3; s++) {
      spawnAfterimage(startX + dx * s * (dashDist / 3), startZ + dz * s * (dashDist / 3), p.facingSign, heroTex('punch'));
    }
    p.x += dx * dashDist;
    p.z += dz * dashDist;
    World.resolveCollision(p, 0.72, arena);

    heroGlow.intensity = 7.8;
    const isLavaPunch = b.resFireEarth;
    state.shake = Math.max(state.shake, isLavaPunch ? 0.5 : 0.38);
    spawnFlamePunchVfx(startX, startZ, angle, isLavaPunch);
    spawnRingVfx(p.x, p.z, isLavaPunch ? 3.8 : 2.2, '#ffe066', 0.3);
    sfx.flamePunch();

    const pillarCount = b.punchRank > 0 ? 1 + b.punchRank : 0;
    for (let k = 1; k <= pillarCount; k++) {
      const px = startX + dx * (k * 2.1);
      const pz = startZ + dz * (k * 2.1);
      spawnFirePillarVfx(px, pz, b.punchRank >= 3 ? 2.35 : 1.85);
    }

    const halfW = isLavaPunch ? 3.1 : 2.1;
    const maxLen = 7.8 + b.punchRank * 0.9;
    const punchDmg = (48 + b.punchRank * 14) * (isLavaPunch ? 1.3 : 1.0);
    let hitCount = 0;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x - startX, ez = e.z - startZ;
      const along = ex * dx + ez * dz;
      const side = Math.abs(-ex * dz + ez * dx);
      if (along >= -0.6 && along <= maxLen + e.radius && side <= halfW + e.radius) {
        if (e.state === 'windup') {
          if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
          e.state = 'recover';
          e.stateTimer = e.isBoss ? 1.2 : 0.95;
          spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '破招打断!', 'is-heal');
          if (b.punchRank >= 2) {
            state.hp = Math.min(state.maxHp, state.hp + 12);
            spawnFloatText(p.x, 2.3, p.z, '+12 铠甲', 'is-heal');
          }
        }
        damageEnemy(e, punchDmg, 11.5, true, false, false, 'skillQ');
        hitCount++;
      }
    }

    if (hitCount > 0) {
      state.hitstop = Math.max(state.hitstop, 0.056);
      sfx.hit(true);
    }
    for (const r of rifts) {
      if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= 5.2) damageRift(r, punchDmg);
    }
    if (b.earthQuake > 0) triggerEarthQuake(p.x, p.z);
  }

  function triggerUltimate() {
    const p = state.player;
    if (state.mode !== 'playing' || state.energy < state.maxEnergy || state.ultPending > 0 || p.leap) return;
    state.energy = 0;
    p.guardTimer = 0; p.whirlTimer = 0; p.blink = null; p.chargePunch = null; p.ramCharge = null; p.kickChain = null;
    p.pose = 'ult'; p.poseTimer = 0.85; p.invuln = 1.25;
    state.slowMoTimer = 0.36;
    state.ultPending = 0.36;
    heroGlow.intensity = 9.2;

    const cfg = heroCfg();
    spawnSealFloorVfx(p.x, p.z, 10.8);
    spawnSealCardVfx(p.x, p.z, p.facingSign);
    spawnRingVfx(p.x, p.z, 3.8, cfg.glowColor, 0.48);
    triggerBanner(state.bossSealMode ? `${cfg.ultName} · 封 印 ！` : cfg.ultName, 0.95);
    sfx.ultCharge();
  }

  function executeUltimateBlast() {
    const p = state.player;
    const hid = state.heroId;
    state.shake = 0.74;
    state.hitstop = 0.068;
    heroGlow.intensity = 10.8;

    // 必杀释放后刷新小技能冷却，维持爽快连招节奏
    p.dashCd = 0; p.boomCd = Math.min(p.boomCd, 0.5); p.punchCd = Math.min(p.punchCd, 0.5);

    const aimAng = getSkillAimAngle();

    if (hid === 'fengying') {
      // 风鹰侠 R「穿风刺 · 止于瞬间」：1.1s 全场风压定身 + 8 段青蓝幻影极速折线瞬斩 + 苍穹风暴收尾！
      p.ultFreezeTimer = 1.1;
      p.invuln = Math.max(p.invuln, 1.15);
      spawnRingVfx(p.x, p.z, 12.0, '#45c8ff', 0.65);
      sfx.ultBoom();
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;

      const anchorX = p.x, anchorZ = p.z;
      let prevX = anchorX, prevZ = anchorZ;
      for (let s = 0; s < 8; s++) {
        scheduleEvent(s * 0.075, () => {
          const alive = enemies.filter(e => e.hp > 0 && Math.hypot(e.x - anchorX, e.z - anchorZ) <= 13.5);
          if (alive.length > 0) {
            const t = alive[s % alive.length];
            spawnPhantomDashLine(prevX, prevZ, t.x, t.z, '#45c8ff');
            spawnAfterimage(t.x, t.z, t.x >= prevX ? 1 : -1, heroTex('attack'));
            spawnRingVfx(t.x, t.z, 2.2, '#72e6ff', 0.24);
            damageEnemy(t, 34, 2.5, true, true);
            prevX = t.x; prevZ = t.z;
            sfx.slash(2);
          } else {
            const a = (s / 8) * Math.PI * 2;
            const nx = anchorX + Math.cos(a) * 6.5, nz = anchorZ + Math.sin(a) * 6.5;
            spawnPhantomDashLine(prevX, prevZ, nx, nz, '#45c8ff');
            prevX = nx; prevZ = nz;
          }
        });
      }
      scheduleEvent(0.64, () => {
        spawnCrossSlashVfx(anchorX, anchorZ, 11.5);
        spawnRingVfx(anchorX, anchorZ, 11.5, '#72e6ff', 0.55);
        state.shake = Math.max(state.shake, 0.55);
        sfx.ultBoom();
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (e.weakened || Math.hypot(e.x - anchorX, e.z - anchorZ) <= 12.0 + e.radius) {
            damageEnemy(e, 140, 10.0, true, true);
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - anchorX, r.z - anchorZ) <= 12.2) damageRift(r, 175);
        }
      });
      return;
    }

    if (hid === 'heixi') {
      // 黑犀侠 R「狂瀑扎 · 灭于狂瀑」：还原剧版双手举流星枪直刺冲刺！裹挟螺旋水钻贯阵突进并轰出怒海狂瀑巨浪！
      const dx = Math.cos(aimAng), dz = Math.sin(aimAng);
      p.facingSign = dx >= 0 ? 1 : -1;
      p.pose = 'punch'; p.poseTimer = 0.65;
      p.invuln = Math.max(p.invuln, 0.85);
      p.ramCharge = {
        timer: 0.34, dx, dz, angle: aimAng, speed: 21.5, hit: new Set(), isUltCharge: true
      };
      spawnTidalWave(p.x, p.z, aimAng, 185, 5.8, 15.0);
      spawnLinearThrustVfx(p.x, p.z, aimAng, 8.8, 2.2, '#45c8ff', '#ffffad');
      spawnRingVfx(p.x, p.z, 6.2, '#45c8ff', 0.5);
      spawnRingVfx(p.x, p.z, 4.0, '#e8eb38', 0.4);
      sfx.ultBoom();
      // 保证近身及虚弱 Boss 直接被必杀判定封印
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (e.weakened || Math.hypot(e.x - p.x, e.z - p.z) <= 5.4 + e.radius) {
          damageEnemy(e, 95, 11.0, true, true);
        }
      }
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;
      return;
    }

    if (hid === 'dihu') {
      // 地虎侠 R「裂地劈 · 毁于怒土」：腾空劈出长 15m 贯穿金色地裂峡谷 + 连环喷发 5 道冲天金岩柱与裂土带！
      const dx = Math.cos(aimAng), dz = Math.sin(aimAng);
      const ox = p.x, oz = p.z;
      spawnFissureCanyonVfx(ox, oz, aimAng, 15.0, 4.8);
      spawnRingVfx(ox, oz, 5.5, '#ffc145', 0.5);
      sfx.ultBoom();
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;

      // 虚弱目标无论方位直接封印判定
      for (const e of enemies) {
        if (e.hp > 0 && e.weakened) damageEnemy(e, 195, 8.0, true, true);
      }

      const canyonHit = new Set();
      for (let k = 0; k < 5; k++) {
        scheduleEvent(k * 0.085, () => {
          const cx = clamp(ox + dx * (2.2 + k * 2.8), -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          const cz = clamp(oz + dz * (2.2 + k * 2.8), -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          spawnFirePillarVfx(cx, cz, 2.6, '#f59e24', '#fff6b8');
          spawnEarthSpikeVfx(cx, cz, 1.15);
          spawnBurnZone(cx, cz, 2.5, 4.0);
          state.shake = Math.max(state.shake, 0.36);
          sfx.slam();
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - cx, e.z - cz);
            if (d <= 3.6 + e.radius) {
              if (!e.isBoss && d > 0.6) {
                e.vx += ((cx - e.x) / d) * 6.0;
                e.vz += ((cz - e.z) / d) * 6.0;
                e.state = 'recover'; e.stateTimer = Math.max(e.stateTimer, 1.0);
              }
              const hitD = canyonHit.has(e) ? 45 : 195;
              canyonHit.add(e);
              damageEnemy(e, hitD, 4.0, true, true);
            }
          }
          for (const r of rifts) {
            if (r.hp > 0 && Math.hypot(r.x - cx, r.z - cz) <= 4.0) damageRift(r, 195);
          }
        });
      }
      return;
    }

    if (hid === 'xueao') {
      // 雪獒侠 R「震雷削 · 破恶绝煞」：高耗能全队最高爆发！先连续锁劈 5 道九霄天雷柱，再轰然斩落巨型天雷竖劈！
      const ox = p.x, oz = p.z;
      spawnRingVfx(ox, oz, 11.8, '#ffe570', 0.65);
      sfx.ultBoom();
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;

      for (let k = 0; k < 5; k++) {
        scheduleEvent(k * 0.08, () => {
          const alive = enemies.filter(e => e.hp > 0);
          alive.sort((a, b2) => (b2.isBoss ? 99999 : b2.hp) - (a.isBoss ? 99999 : a.hp));
          if (alive.length > 0) {
            const t = alive[k % Math.min(alive.length, 3)];
            spawnFirePillarVfx(t.x, t.z, 2.2, '#ffe570', '#ffffff');
            spawnLightningBolt(ox, oz, t.x, t.z);
            damageEnemy(t, 68, 4.0, true, true);
            sfx.slam();
          }
        });
      }
      scheduleEvent(0.46, () => {
        spawnSkyAxeCleaveVfx(ox, oz, aimAng, 13.5, 4.8);
        spawnRingVfx(ox, oz, 11.8, '#ffffff', 0.55);
        state.shake = Math.max(state.shake, 0.75);
        sfx.ultBoom();
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (e.weakened || Math.hypot(e.x - ox, e.z - oz) <= 12.2 + e.radius) {
            damageEnemy(e, 235, 14.0, true, true);
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - ox, r.z - oz) <= 12.5) damageRift(r, 235);
        }
      });
      return;
    }

    // 炎龙侠 R「封魔斩」：巨幅炎阵十字烈焰斩 + 留下 5 片持续灼烧烈焰焦土！
    spawnCrossSlashVfx(p.x, p.z, 11.2);
    spawnRingVfx(p.x, p.z, 11.2, '#ff4626', 0.56);
    spawnRingVfx(p.x, p.z, 7.8, '#ffe170', 0.46);
    spawnBurnZone(p.x, p.z, 3.8, 4.5);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      spawnBurnZone(p.x + Math.cos(a) * 5.2, p.z + Math.sin(a) * 5.2, 2.8, 4.5);
    }
    sfx.ultBoom();

    const ultDmg = 170;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (e.weakened || Math.hypot(e.x - p.x, e.z - p.z) <= 11.8 + e.radius) {
        damageEnemy(e, ultDmg, 12.5, true, true);
      }
    }
    for (const r of rifts) {
      if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= 12.2) damageRift(r, ultDmg);
    }
    for (const pr of projectiles) scene.remove(pr.mesh);
    projectiles.length = 0;
  }

  function finishRun(won) {
    state.mode = 'ended';
    const bonusKillStones = Math.floor(state.kills / 120);
    if (bonusKillStones > 0) save.stones += bonusKillStones;
    save.runsPlayed++;
    if (won) save.runsWon++;
    if (state.maxCombo > (save.bestCombo || 0)) save.bestCombo = state.maxCombo;
    if (state.kills > (save.bestKills || 0)) save.bestKills = state.kills;
    if (state.runMode === 'endless' && state.elapsed > (save.bestEndlessSec || 0)) save.bestEndlessSec = Math.floor(state.elapsed);
    Base.writeSave(save);
    $('zen-overlay').hidden = true;
    $('combo-badge').hidden = true;
    $('pause-overlay').hidden = true;
    $('recipe-overlay').hidden = true;
    hideWorldHudPools();
    syncBgmState();
    if ($('touch-zone-left')) $('touch-zone-left').hidden = true;
    $('touch-stick').hidden = true;
    syncStoneDisplays();

    const totalEarned = (state.runStonesBanked || 0) + bonusKillStones;
    const secs = Math.floor(state.elapsed);
    const timeStr = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    const bossNote = state.bossFightSec > 0 ? `首领战用时 ${Math.round(state.bossFightSec)} 秒。` : '';
    const winTitle = state.runMode === 'bossrush'
      ? '影界车轮战 · 三首领全制霸！'
      : `${arenaCfg().finalBossName || '黑魔兽'}已封印！`;
    $('result-title').textContent = won ? winTitle : '铠甲耗尽能量';
    $('result-copy').textContent = won
      ? `魔灵石归位！${bossNote}本局共入库 +${totalEarned} 颗魔灵石（基地总计 ${save.stones} 颗），去光影基地点亮图鉴与永久天赋吧！`
      : `本局收集入库 +${totalEarned} 颗魔灵石（基地总计 ${save.stones} 颗）。可去光影基地升级永久天赋或换一位铠甲再战！`;
    $('res-level').textContent = `LV.${state.level}`;
    $('res-kills').textContent = `${state.kills} / ${state.sealedStones}石`;
    $('res-time').textContent = `${timeStr} / ${state.evades}闪`;

    const dpsHost = $('result-dps');
    if (dpsHost) {
      dpsHost.replaceChildren();
      const rows = dmgTracker ? dmgTracker.getSummary(state.elapsed) : [];
      if (rows.length > 0) {
        const title = document.createElement('div');
        title.className = 'dps-head';
        title.textContent = '本局伤害构成（含全局乘区与异常）';
        dpsHost.appendChild(title);
        for (const r of rows) {
          const row = document.createElement('div');
          row.className = 'dps-row';
          row.innerHTML = `
            <span class="dps-label">${r.label}</span>
            <div class="dps-track"><i style="width:${Math.max(4, r.pct)}%;background:${r.color}"></i></div>
            <b class="dps-val">${r.damage} <em>${r.pct}%</em></b>
          `;
          dpsHost.appendChild(row);
        }
      }
    }

    const rb = $('result-build');
    rb.replaceChildren();
    for (const item of Upgrades.CATALOG) {
      const rank = state.build.ranks[item.id] || 0;
      if (!rank) continue;
      const chip = document.createElement('span');
      chip.className = 'build-chip' + (item.isEvolution ? ' is-evo' : '');
      chip.innerHTML = `<b>${item.icon}</b>${item.name}${item.maxRank > 1 ? ` Lv.${rank}` : ''}`;
      rb.appendChild(chip);
    }

    $('result-overlay').hidden = false;
    if (won) sfx.victory();
  }

  // ---- Input Handling ----
  function readMoveInput() {
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + touchStick.x;
    let z = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + touchStick.y;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    return { x, z, len };
  }

  function setControlMode(nextMode) {
    state.controlMode = nextMode;
    document.body.classList.toggle('mode-auto', nextMode === 'auto');
    const btn = $('btn-control-mode');
    btn.classList.toggle('is-manual', nextMode === 'manual');
    $('control-mode-label').textContent = nextMode === 'auto' ? '操控：自动挥刀' : '操控：手动鼠标挥刀';
    if (state.mode === 'playing') {
      showToast(nextMode === 'auto'
        ? '已切换：自动挥刀（专注走位、升级构筑与躲预警）'
        : '已切换：手动挥刀（鼠标指向方向，左键点击或按住劈斩）', 2.4);
    }
  }

  window.addEventListener('keydown', e => {
    if (state.mode === 'shrine') {
      if (e.code === 'Digit1' && fieldEvents) fieldEvents.chooseShrineOption('trial');
      else if (e.code === 'Digit2' && fieldEvents) fieldEvents.chooseShrineOption('bless');
      return;
    }
    if (state.mode === 'upgrade') {
      if (e.code === 'Digit1') pickUpgrade(0);
      else if (e.code === 'Digit2') pickUpgrade(1);
      else if (e.code === 'Digit3') pickUpgrade(2);
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      setControlMode(state.controlMode === 'auto' ? 'manual' : 'auto');
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.mode === 'recipe') { closeRecipeModal(); return; }
      if (state.mode === 'base') { closeBaseModal(); return; }
      if (state.mode === 'playing') { openPauseModal(); return; }
      if (state.mode === 'paused') { closePauseModal(); return; }
      return;
    }
    keys.add(e.code);
    if (state.mode !== 'playing') return;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      triggerDash();
    } else if (e.code === 'KeyE') {
      triggerBoomerang();
    } else if (e.code === 'KeyQ') {
      triggerFlamePunch();
    } else if (e.code === 'KeyR') {
      triggerUltimate();
    }
  });

  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  canvas.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  });

  canvas.addEventListener('pointerdown', e => {
    ensureAudio();
    if (state.mode !== 'playing') return;
    if (e.button === 0) {
      mouse.down = true;
      const p = state.player;
      const canSlash = p.attackCd <= 0 && p.dashTimer <= 0 && !p.leap && !p.ramCharge && !p.chargePunch && !p.kickChain && p.guardTimer <= 0 && p.whirlTimer <= 0;
      if (state.controlMode === 'manual' && canSlash) {
        updateMouseWorld();
        performSlash(Math.atan2(mouse.worldZ - p.z, mouse.worldX - p.x));
      }
    } else if (e.button === 2) {
      triggerBoomerang();
    }
  });

  window.addEventListener('pointerup', e => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function updateMouseWorld() {
    raycaster.setFromCamera({ x: mouse.ndcX, y: mouse.ndcY }, camera);
    if (raycaster.ray.intersectPlane(groundPlane, rayHit)) {
      mouse.worldX = rayHit.x;
      mouse.worldZ = rayHit.z;
    }
  }

  // ---- Main Combat Update ----
  function updateCombat(rawDt) {
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - rawDt);
      return;
    }

    const scale = state.slowMoTimer > 0 ? 0.16 : 1;
    if (state.slowMoTimer > 0) state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
    const dt = rawDt * scale;

    if (state.ultPending > 0) {
      state.ultPending -= rawDt;
      if (state.ultPending <= 0) executeUltimateBlast();
    }

    state.elapsed += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= rawDt;
      if (state.comboTimer <= 0) state.comboHits = 0;
    }
    if (state.zenTimer > 0) {
      state.zenTimer = Math.max(0, state.zenTimer - rawDt);
      $('zen-overlay').hidden = state.zenTimer <= 0;
      if (state.zenTimer <= 0) syncBgmState();
    }
    if (state.vacuumTimer > 0) {
      state.vacuumTimer = Math.max(0, state.vacuumTimer - rawDt);
    }
    if (state.crystalStreakTimer > 0) {
      state.crystalStreakTimer -= rawDt;
      if (state.crystalStreakTimer <= 0) state.crystalStreak = 0;
    }

    // Periodic Field Power-ups: 禅定印 (4.2s time-freeze) & 光影磁吸核 (map-wide crystal vacuum!)
    state.fieldItemTimer -= dt;
    if (state.fieldItemTimer <= 0 && fieldItems.length < 2) {
      state.fieldItemTimer = 28;
      const pt = World.findClearSpawn(state.player.x, state.player.z, 9, 20, 2.0, arena);
      spawnFieldItem(Math.random() < 0.55 ? 'zen' : 'vacuum', pt.x, pt.z);
    }

    const p = state.player;
    const b = state.build;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dashCleaveTimer = Math.max(0, p.dashCleaveTimer - dt);
    p.boomCd = Math.max(0, p.boomCd - dt);
    p.punchCd = Math.max(0, p.punchCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.poseTimer = Math.max(0, p.poseTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - rawDt);
    p.ultFreezeTimer = Math.max(0, (p.ultFreezeTimer || 0) - rawDt);
    if (p.windStackTimer > 0) {
      p.windStackTimer -= dt;
      if (p.windStackTimer <= 0) p.windStacks = 0;
    }

    // 帧同步延时事件队列（多段必杀、地虎三层地裂波、雪獒锁敌落雷等）
    const dueEvents = [];
    for (let i = delayedEvents.length - 1; i >= 0; i--) {
      delayedEvents[i].timer -= dt;
      if (delayedEvents[i].timer <= 0) {
        dueEvents.push(delayedEvents[i].fn);
        delayedEvents.splice(i, 1);
      }
    }
    for (const fn of dueEvents) {
      if (state.mode === 'playing') fn();
    }

    // Movement / Special Skill State Machines (track real velocity p.vx/p.vz & smooth move-while-attacking!)
    const mv = readMoveInput();
    p.isMoving = mv.len > 0.08;
    const prevX = p.x, prevZ = p.z;
    if (p.blink) {
      // 风鹰侠 0.07~0.085s 可视疾风瞬移滑步（带多道青蓝残影，杜绝瞬间消失感！）
      const bl = p.blink;
      bl.timer += dt;
      const rawT = clamp(bl.timer / bl.duration, 0, 1);
      const ease = 1 - Math.pow(1 - rawT, 2.4);
      p.x = bl.startX + (bl.targetX - bl.startX) * ease;
      p.z = bl.startZ + (bl.targetZ - bl.startZ) * ease;
      if (bl.ghostSpawned < 2 && rawT >= (bl.ghostSpawned + 1) * 0.34) {
        bl.ghostSpawned++;
        spawnAfterimage(p.x, p.z, p.facingSign, heroTex(bl.poseName || 'run'));
      }
      if (rawT >= 1) {
        const cb = bl.onArrive;
        p.blink = null;
        World.resolveCollision(p, 0.72, arena);
        if (cb) cb();
      }
    } else if (p.leap) {
      // 地虎侠抛物线腾空虎跃
      const lp = p.leap;
      lp.timer += dt;
      const t = clamp(lp.timer / lp.duration, 0, 1);
      p.x = lp.startX + (lp.targetX - lp.startX) * t;
      p.z = lp.startZ + (lp.targetZ - lp.startZ) * t;
      p.jumpY = 4 * lp.peakY * t * (1 - t);
      if (Math.random() < 0.35) spawnSparks(p.x, p.z, '#ffc145', 1);
      if (t >= 1) {
        p.jumpY = 0;
        const cb = lp.onLand;
        p.leap = null;
        World.resolveCollision(p, 0.72, arena);
        if (cb) cb();
      }
    } else if (p.ramCharge) {
      // 黑犀侠 Q 狂瀑贯冲 / R 狂瀑扎：双手平举流星枪冲刺穿阵！
      const rc = p.ramCharge;
      rc.timer -= dt;
      p.pose = 'punch';
      p.x += rc.dx * rc.speed * dt;
      p.z += rc.dz * rc.speed * dt;
      World.resolveCollision(p, 0.72, arena);
      if (Math.random() < 0.5) spawnAfterimage(p.x, p.z, p.facingSign, heroTex('punch'));
      if (Math.random() < 0.45) spawnSparks(p.x + rc.dx * 1.4, p.z + rc.dz * 1.4, '#66d9ff', 2);
      for (const e of enemies) {
        if (e.hp <= 0 || e.weakened) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= (rc.isUltCharge ? 2.6 : 2.25) + e.radius) {
          if (!e.isBoss) {
            e.x = clamp(p.x + rc.dx * (1.45 + e.radius * 0.5), -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
            e.z = clamp(p.z + rc.dz * (1.45 + e.radius * 0.5), -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
            World.resolveCollision(e, e.radius * 0.7, arena);
          }
          if (!rc.hit.has(e)) {
            rc.hit.add(e);
            damageEnemy(e, rc.isUltCharge ? 65 : (26 + b.punchRank * 8), 2.0, rc.isUltCharge, rc.isUltCharge, false, rc.isUltCharge ? 'skillR' : 'skillQ');
          }
        }
      }
      if (rc.timer <= 0) {
        const wasUlt = rc.isUltCharge;
        p.ramCharge = null;
        p.pose = 'punch'; p.poseTimer = 0.34;
        const boomR = (wasUlt ? 5.6 : 4.8) + b.punchRank * 0.7;
        const slamDmg = wasUlt ? 72 : (56 + b.punchRank * 16);
        spawnRingVfx(p.x, p.z, boomR, '#45c8ff', 0.44);
        spawnRingVfx(p.x, p.z, boomR * 0.6, '#ffffad', 0.32);
        state.shake = Math.max(state.shake, 0.45);
        sfx.slam();
        const pillars = wasUlt ? 3 : (b.punchRank > 0 ? 1 + b.punchRank : 1);
        for (let k = 0; k < pillars; k++) {
          const a = (k / Math.max(1, pillars)) * Math.PI * 2;
          spawnFirePillarVfx(p.x + Math.cos(a) * 1.8, p.z + Math.sin(a) * 1.8, 1.85, '#45b8ff', '#e8fbff');
        }
        let broke = false;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= boomR + e.radius) {
            if (e.state === 'windup') {
              if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
              e.state = 'recover'; e.stateTimer = e.isBoss ? 1.25 : 1.05;
              spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '狂瀑破招!', 'is-heal');
              broke = true;
            }
            e.slowTimer = 2.0;
            damageEnemy(e, slamDmg, 10.5, true, wasUlt, false, wasUlt ? 'skillR' : 'skillQ');
          }
        }
        if (broke && b.punchRank >= 2) {
          state.hp = Math.min(state.maxHp, state.hp + 15);
          spawnFloatText(p.x, 2.3, p.z, '+15 铠甲', 'is-heal');
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= boomR + 1.2) damageRift(r, slamDmg);
        }
        if (b.earthQuake > 0) triggerEarthQuake(p.x, p.z);
      }
    } else if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.x += p.dashDx * 15.8 * dt;
      p.z += p.dashDz * 15.8 * dt;
      p.dashGhostTimer -= dt;
      if (p.dashGhostTimer <= 0) {
        p.dashGhostTimer = 0.055;
        spawnAfterimage(p.x, p.z, p.facingSign, heroTex('run'));
        if (b.resWoodFire) spawnBurnZone(p.x, p.z, 1.9, 3.2);
      }
    } else if (!p.kickChain) {
      const stanceMult = p.chargePunch ? 0.15 : p.guardTimer > 0 ? 0.62 : p.whirlTimer > 0 ? 0.74 : 1.0;
      const moveSpeed = getStats().moveSpeed * stanceMult;
      p.x += mv.x * moveSpeed * dt;
      p.z += mv.z * moveSpeed * dt;
      if (mv.len > 0.08 && p.poseTimer <= 0) {
        if (Math.abs(mv.x) > 0.08) p.facingSign = mv.x > 0 ? 1 : -1;
        p.aimAngle = Math.atan2(mv.z, mv.x);
      }
    }
    if (dt > 0.0001) {
      p.vx = (p.x - prevX) / dt;
      p.vz = (p.z - prevZ) / dt;
    }

    // 风鹰侠 Q 风鹰腿多段折返穿梭推进
    if (p.kickChain) {
      p.kickChain.timer -= dt;
      if (p.kickChain.timer <= 0) executeFengyingKickStep();
    }

    // 雪獒侠 Q 震雷拳蓄力倒计时
    if (p.chargePunch) {
      p.chargePunch.timer -= dt;
      if (p.chargePunch.timer <= 0) {
        const ang = p.chargePunch.angle;
        p.chargePunch = null;
        detonateXueaoThunderPunch(ang);
      }
    }

    // 黑犀侠 E 水甲盾 1.2s 主动防反架势倒计时（若未挨打则结束释放常规寒水波）
    if (p.guardTimer > 0) {
      p.guardTimer -= dt;
      if (p.guardTimer <= 0 && !p.guardTriggered) {
        triggerHeixiGuardCounter(false);
      }
    }

    // 雪獒侠 E 震雷棍 360° 霸体大风车旋风持续更新
    if (p.whirlTimer > 0) {
      p.whirlTimer -= dt;
      const whirlR = (3.8 + b.boomRank * 0.48) * getStats().area;
      // 弹飞/摧毁一切飞入旋风范围的敌方弹幕！
      for (let i = projectiles.length - 1; i >= 0; i--) {
        if (Math.hypot(projectiles[i].x - p.x, projectiles[i].z - p.z) <= whirlR) {
          spawnSparks(projectiles[i].x, projectiles[i].z, '#ffe570', 3);
          scene.remove(projectiles[i].mesh);
          projectiles.splice(i, 1);
        }
      }
      p.whirlTick -= dt;
      if (p.whirlTick <= 0) {
        p.whirlTick = 0.22;
        const wDmg = 20 + b.boomRank * 7;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= whirlR + e.radius) {
            damageEnemy(e, wDmg, 5.2, false, false, false, 'skillE');
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= whirlR + 1.0) damageRift(r, wDmg);
        }
        sfx.slash(1);
      }
      p.whirlLightningTick -= dt;
      if (p.whirlLightningTick <= 0) {
        p.whirlLightningTick = 0.45;
        triggerChainLightning(p.x, p.z, null, b.boomRank >= 2 ? 4 : 2, 26 + b.boomRank * 8);
        if (b.boomRank >= 3) addEnergy(6);
      }
      if (b.evoRanged) {
        p.whirlArrowTick -= dt;
        if (p.whirlArrowTick <= 0) {
          p.whirlArrowTick = 0.26;
          const alive = enemies.filter(e => e.hp > 0);
          if (alive.length > 0) spawnFlameArrow(p.x, p.z, alive[Math.floor(Math.random() * alive.length)], 0);
        }
      }
    }

    // Black-Rhino Water Shield Recharge (also innate for 黑犀侠!)
    if ((b.waterShield > 0 || state.heroId === 'heixi') && !p.shieldReady) {
      p.shieldCd -= dt;
      if (p.shieldCd <= 0) {
        p.shieldReady = true;
        spawnRingVfx(p.x, p.z, 2.2, '#45b8ff', 0.34);
        if (b.evoFortress) {
          // 改前：每次刷新回 10 血（冷却 3.25s 时约 3 HP/s）；现在冷却下限 6s，回血降到 5
          state.hp = Math.min(state.maxHp, state.hp + 5);
          const alive = enemies.filter(e => e.hp > 0);
          for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 0);
        }
        if (b.resMetalWater) triggerChainLightning(p.x, p.z, null, 5, 38);
      }
    }

    if (!p.leap && !p.blink) World.resolveCollision(p, 0.72, arena);

    if (p.poseTimer <= 0) p.pose = mv.len > 0.1 ? 'run' : 'idle';

    // Auto vs Manual Slash (paused while blinking, leaping, guarding, whirling, charging, or mid-kick-chain)
    const canBasicSlash = p.attackCd <= 0 && p.dashTimer <= 0 && !p.blink && !p.leap && !p.ramCharge && !p.chargePunch && !p.kickChain && p.guardTimer <= 0 && p.whirlTimer <= 0;
    updateMouseWorld();
    if (state.controlMode === 'manual') {
      const aimAng = Math.atan2(mouse.worldZ - p.z, mouse.worldX - p.x);
      aimGroup.visible = true;
      aimGroup.position.set(p.x, 0, p.z);
      aimGroup.rotation.y = -aimAng;
      if (mouse.down && canBasicSlash) performSlash(aimAng);
    } else {
      aimGroup.visible = false;
      if (canBasicSlash) {
        const autoReach = (state.heroId === 'heixi' ? 5.2 : 4.0) + b.bladeArc * 0.45;
        let best = null, bestD = autoReach;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z) - e.radius * 0.5;
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) performSlash(Math.atan2(best.z - p.z, best.x - p.x));
      }
    }

    // Option 2: 烈焰弓 — Yanlong himself switches into drawn Flame Bow pose & fires homing arrows!
    if (b.bowRank > 0 && enemies.length > 0) {
      state.bowTimer -= dt;
      if (state.bowTimer <= 0) {
        state.bowTimer = Math.max(1.15, 2.35 - b.bowRank * 0.35);
        const count = 1 + b.bowRank;
        const alive = enemies.filter(e => e.hp > 0);
        if (alive.length > 0) {
          const primary = alive[0];
          if (p.pose !== 'ult') {
            p.facingSign = primary.x >= p.x ? 1 : -1;
            p.pose = 'bow';
            p.poseTimer = Math.max(p.poseTimer, 0.46);
          }
          sfx.bow();
          const bx = p.x + p.facingSign * 0.95;
          const bz = p.z;
          spawnRingVfx(bx, bz, 1.25, '#ffe066', 0.24, 1.15);
          for (let k = 0; k < count; k++) {
            const target = alive[k % alive.length];
            spawnFlameArrow(bx, bz, target, b.bowRank >= 3 ? 1 : 0);
          }
        }
      }
    }

    // Wind-Eagle Passive Weapon: 双银风鹰环自动投掷 (fy_ring 或 风鹰超进化 evo_fy_sky!)
    if ((b.fyRingRank > 0 || (state.heroId === 'fengying' && b.evoRanged)) && enemies.length > 0) {
      state.fyRingTimer -= dt;
      if (state.fyRingTimer <= 0) {
        state.fyRingTimer = Math.max(1.85, 3.2 - Math.max(1, b.fyRingRank) * 0.45);
        const angle = getSkillAimAngle();
        if (b.fyRingRank >= 2 || b.evoRanged) {
          launchBoomerang(p.x, p.z, angle - 0.28, 1, false, true);
          launchBoomerang(p.x, p.z, angle + 0.28, -1, false, true);
        } else {
          launchBoomerang(p.x, p.z, angle, 1, false, true);
        }
        sfx.boomerangThrow();
      }
    }

    // Passive Weapon: 焚影护体火环 / 怒海寒涡 (fire_aura / hx_aura)
    if (b.auraRank > 0) {
      const auraR = (2.6 + b.auraRank * 0.55) * getStats().area;
      state.auraTick -= dt;
      if (state.auraTick <= 0) {
        state.auraTick = b.auraRank >= 3 ? 0.32 : 0.46;
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= auraR + e.radius) {
            damageEnemy(e, 7 + b.auraRank * 4, 0.5, false, false, false, 'passive');
            if (b.auraRank >= 2) e.slowTimer = 0.6;
          }
        }
      }
    }

    // Pack B: ERP Tactical Side Missions, 神山老人试炼碑 & Arena Destructible Props!
    if (fieldEvents) fieldEvents.update(dt);

    // Timed Events, Chests, Rifts, Elites & Horde Wave Director (skipped in Boss Rush pure duel mode!)
    if (state.radarJamTimer > 0) {
      state.radarJamTimer = Math.max(0, state.radarJamTimer - rawDt);
      if (state.radarJamTimer <= 0 && $('radar-jam-mask')) $('radar-jam-mask').hidden = true;
    }
    if (state.eclipseTimer > 0) {
      state.eclipseTimer = Math.max(0, state.eclipseTimer - dt);
    }

    if (state.runMode !== 'bossrush') {
      // Supply Chests at 45s & 105s
      if (state.chestIdx < state.chestMarks.length && state.elapsed >= state.chestMarks[state.chestIdx]) {
        state.chestIdx++;
        spawnSupplyChest();
      }

      // Shadow Rifts at 28s, 72s, 118s
      if (state.riftIdx < state.riftMarks.length && state.elapsed >= state.riftMarks[state.riftIdx]) {
        state.riftIdx++;
        spawnShadowRift();
      }

      // Elite Yineng Beasts at 55s & 110s (can be sealed into Shadow Stones!)
      if (state.eliteIdx < state.eliteMarks.length && state.elapsed >= state.eliteMarks[state.eliteIdx].time) {
        const em = state.eliteMarks[state.eliteIdx++];
        spawnEliteEnemy(em.kind, em.name);
      }

      // Timed Pressure Events (35s Encirclement Hunt, 75s Chapter Event / Mid-Boss, 115s Dark Eclipse!)
      if (state.eventIdx < state.eventMarks.length && state.elapsed >= state.eventMarks[state.eventIdx] && !state.bossSpawned) {
        triggerTimedPressureEvent(state.eventIdx++);
      }

      // Boss Spawn (at 150s in Standard Campaign, and cycling every 75s in Endless Mode!)
      if (!state.bossSpawned && state.elapsed >= state.nextBossTime) {
        spawnBoss();
      }

      // Dynamic Wave Director: High-Density Swarm Mowing + Tactical Threat Archetypes!
      const diff = diffCfg();
      const wave = state.bossSpawned ? 4 : state.elapsed < 40 ? 1 : state.elapsed < 85 ? 2 : 3;
      const eclipseMult = state.eclipseTimer > 0 ? 1.32 : 1.0;
      state.spawnTimer -= dt;
      const baseCap = state.bossSpawned ? 22 : wave === 1 ? 28 : wave === 2 ? 44 : 60;
      const maxCap = Math.min(76, Math.round(baseCap * diff.hordeMult * (state.eclipseTimer > 0 ? 1.18 : 1.0)));
      if (state.spawnTimer <= 0 && enemies.length < maxCap && !state.bossSealMode) {
        const roll = Math.random();
        if (roll < (wave === 1 ? 0.5 : 0.36)) {
          const clusterSz = Math.min(wave === 1 ? 6 : 8, Math.max(2, maxCap - enemies.length));
          spawnSwarmCluster(clusterSz);
        } else {
          let kind = 'grunt';
          if (wave === 1 && roll > 0.78) kind = 'splitter';
          else if (wave === 2) {
            if (roll < 0.56) kind = 'ranger';
            else if (roll < 0.74) kind = 'splitter';
            else if (roll < 0.88) kind = 'shielder';
          } else if (wave >= 3) {
            if (roll < 0.52) kind = 'ranger';
            else if (roll < 0.68) kind = 'splitter';
            else if (roll < 0.84) kind = 'shielder';
            else kind = 'brute';
          }
          spawnEnemy(kind);
          if (wave >= 2 && enemies.length < maxCap - 2 && Math.random() < 0.45) spawnEnemy('grunt');
        }
        const baseCd = state.bossSpawned ? 2.1 : wave === 1 ? 1.05 : wave === 2 ? 0.82 : 0.65;
        state.spawnTimer = baseCd / (diff.hordeMult * eclipseMult);
      }
    }

    // Populate O(N) SpatialHashGrid once per frame for fast 60+ enemy separation!
    if (spatialGrid) {
      spatialGrid.clear();
      for (const e of enemies) {
        if (e.hp > 0) spatialGrid.insert(e);
      }
    }

    // Update Enemies & Boss AI (FROZEN SOLID during 禅定印 or 风鹰穿风刺风压定身!)
    const enemyDt = (state.zenTimer > 0 || p.ultFreezeTimer > 0) ? 0 : dt;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      e.flashTimer = Math.max(0, e.flashTimer - rawDt);
      e.squash = Math.max(0, e.squash - rawDt * 2.4);
      e.slowTimer = Math.max(0, e.slowTimer - enemyDt);
      e.shockTimer = Math.max(0, (e.shockTimer || 0) - rawDt);
      e.vulnTimer = Math.max(0, (e.vulnTimer || 0) - rawDt);
      if (e.vulnTimer <= 0) e.vulnMult = 0;
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick = (e.burnTick || 0.45) - dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.5;
          damageEnemy(e, 7 + state.passiveTier * 4, 0, false, false, true, 'element');
          if (e.hp <= 0) continue;
        }
      }
      e.attackCd = Math.max(0, e.attackCd - enemyDt);
      e.contactCd = Math.max(0, (e.contactCd || 0) - enemyDt);

      e.x += e.vx * dt; e.z += e.vz * dt;
      e.vx *= Math.exp(-dt * 8); e.vz *= Math.exp(-dt * 8);

      const dx = p.x - e.x, dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;

      if (e.weakened) {
        e.facingSign = dx >= 0 ? 1 : -1;
        World.resolveCollision(e, e.radius * 0.7, arena);
        if (e.isElite && dist < 2.9) {
          sealEliteBeast(e);
        }
        continue;
      }

      if (enemyDt <= 0) {
        World.resolveCollision(e, e.radius * 0.7, arena);
        continue;
      }

      if (e.state !== 'windup') e.facingSign = dx >= 0 ? 1 : -1;

      if (e.isBoss) {
        updateBossBehavior(e, enemyDt, dx, dz, dist);
      } else {
        updateRegularEnemy(e, enemyDt, dx, dz, dist);
      }

      // Physical swarm contact threat: letting hordes surround and press onto you deals real damage!
      if (!p.leap && p.dashTimer <= 0 && !p.blink && e.contactCd <= 0 && dist < 0.68 + e.radius * 0.48) {
        e.contactCd = 0.65;
        const contactDmg = e.isBoss ? 18 : (e.kind === 'brute' || e.kind === 'shielder') ? 15 : e.kind === 'swarm' ? 8 : 11;
        hurtPlayer(contactDmg);
      }

      World.resolveCollision(e, e.radius * 0.7, arena);
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (en.hp > 0) continue;
      // 兜底：任何路径下 hp 归零但模型还挂在场景里的敌人，一律清掉模型，
      // 否则会留下一个打不了、不会动的僵尸怪
      try {
        if (en.rig && en.rig.root && en.rig.root.parent) {
          scene.remove(en.rig.root);
          en.rig.dispose();
        }
        if (en.telegraph) { en.telegraph.dispose(); en.telegraph = null; }
        if (en.eliteHalo) { en.eliteHalo.geo.dispose(); en.eliteHalo.mat.dispose(); en.eliteHalo = null; }
      } catch (err) { /* 清理失败不影响主循环 */ }
      enemies.splice(i, 1);
    }

    // Update Wood Wind Blades (风鹰穿风刃)
    for (let i = windBlades.length - 1; i >= 0; i--) {
      const wb = windBlades[i];
      wb.life -= dt;
      wb.x += wb.vx * dt; wb.z += wb.vz * dt;
      wb.group.position.set(wb.x, 0.82, wb.z);
      wb.mat.opacity = clamp(wb.life / wb.maxLife, 0, 1) * 0.92;
      for (const e of enemies) {
        if (e.hp <= 0 || wb.hit.has(e)) continue;
        if (Math.hypot(e.x - wb.x, e.z - wb.z) <= 1.15 + e.radius) {
          wb.hit.add(e);
          damageEnemy(e, wb.dmg, 2.0, false, false, false, state.heroId === 'fengying' ? 'skillE' : 'passive');
          if (wb.fiery) spawnRingVfx(e.x, e.z, 1.8, '#ff7a26', 0.24);
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && !wb.hit.has(r) && Math.hypot(r.x - wb.x, r.z - wb.z) <= 1.6) {
          wb.hit.add(r);
          damageRift(r, wb.dmg);
        }
      }
      if (fieldEvents) fieldEvents.hitPropsInRadius(wb.x, wb.z, 1.35, wb.dmg);
      if (wb.life <= 0) {
        scene.remove(wb.group); wb.geo.dispose(); wb.mat.dispose(); windBlades.splice(i, 1);
      }
    }

    // Update Shadow Rifts & Jiewang Floating Shadow Turrets!
    for (let i = rifts.length - 1; i >= 0; i--) {
      const r = rifts[i];
      if (r.hp <= 0) { rifts.splice(i, 1); continue; }
      if (r.isTurret) {
        r.portal.rotation.y += dt * 3.5;
        r.portal.position.y = 1.32 + Math.sin(state.elapsed * 5 + i) * 0.12;
      } else {
        r.portal.rotation.z -= dt * 2.2;
      }
      r.base.rotation.z += dt * 1.4;
      r.flash = Math.max(0, r.flash - rawDt);
      r.portal.scale.setScalar(1 + (r.flash > 0 ? 0.18 : Math.sin(state.elapsed * 5 + i) * 0.06));
      r.spawnCd -= dt;
      if (r.isTurret) {
        if (r.spawnCd <= 0 && state.zenTimer <= 0 && p.ultFreezeTimer <= 0 && !state.bossSealMode) {
          r.spawnCd = 1.9;
          const ang = Math.atan2(p.z - r.z, p.x - r.x);
          spawnEnemyBolt(r.x, r.z, Math.cos(ang), Math.sin(ang), 8.2);
          spawnRingVfx(r.x, r.z, 1.4, '#c084fc', 0.25);
        }
      } else if (r.spawnCd <= 0 && enemies.length < 16 && !state.bossSealMode) {
        r.spawnCd = 4.6;
        const spawned = spawnEnemy(Math.random() < 0.35 ? 'ranger' : 'grunt');
        spawned.x = r.x + (Math.random() - 0.5) * 1.4;
        spawned.z = r.z + (Math.random() - 0.5) * 1.4;
        spawnRingVfx(r.x, r.z, 2.2, '#d946ef', 0.32);
      }
    }

    // Update Flying Sealed Shadow Stones (魔灵石飞入炎龙腰带!)
    for (let i = sealOrbs.length - 1; i >= 0; i--) {
      const orb = sealOrbs[i];
      orb.timer += dt;
      orb.mesh.rotation.y += dt * 7;
      orb.mesh.rotation.x += dt * 4;
      if (orb.timer > 0.28) {
        const dx = p.x - orb.x, dz = p.z - orb.z;
        const d = Math.hypot(dx, dz) || 0.001;
        const sp = 18 * dt;
        orb.x += (dx / d) * sp;
        orb.z += (dz / d) * sp;
        orb.y += (1.0 - orb.y) * Math.min(1, dt * 8);
        if (d < 0.9 || orb.timer > 1.8) {
          spawnRingVfx(p.x, p.z, 2.6, '#ffe266', 0.38);
          sfx.crystal(10);
          const cb = orb.onAbsorb;
          scene.remove(orb.mesh); orb.geo.dispose(); orb.mat.dispose();
          sealOrbs.splice(i, 1);
          if (cb) cb();
          return;
        }
      } else {
        orb.y += dt * 1.8;
      }
      orb.mesh.position.set(orb.x, orb.y, orb.z);
    }

    // Update Piercing Sword Waves
    for (let i = swordWaves.length - 1; i >= 0; i--) {
      const w = swordWaves[i];
      w.life -= dt;
      w.x += w.vx * dt; w.z += w.vz * dt;
      w.group.position.set(w.x, 0.78, w.z);
      w.mat.opacity = clamp(w.life / w.maxLife, 0, 1) * 0.95;
      for (const e of enemies) {
        if (e.hp <= 0 || w.hit.has(e)) continue;
        if (Math.hypot(e.x - w.x, e.z - w.z) <= w.radius + e.radius) {
          w.hit.add(e);
          damageEnemy(e, w.dmg, 2.2, false);
        }
      }
      if (w.life <= 0) {
        scene.remove(w.group); w.geo.dispose(); w.mat.dispose(); swordWaves.splice(i, 1);
      }
    }

    // Update Homing Flame Bow Arrows
    for (let i = arrows.length - 1; i >= 0; i--) {
      const ar = arrows[i];
      ar.life -= dt;
      if (!ar.target || ar.target.hp <= 0) {
        let best = null, bestD = 18;
        for (const e of enemies) {
          if (e.hp <= 0 || ar.hit.has(e)) continue;
          const d = Math.hypot(e.x - ar.x, e.z - ar.z);
          if (d < bestD) { bestD = d; best = e; }
        }
        ar.target = best;
      }
      if (ar.target) {
        const desired = Math.atan2(ar.target.z - ar.z, ar.target.x - ar.x);
        let diff = desired - ar.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ar.angle += clamp(diff, -dt * 7.5, dt * 7.5);
      }
      ar.x += Math.cos(ar.angle) * ar.speed * dt;
      ar.z += Math.sin(ar.angle) * ar.speed * dt;
      ar.group.position.set(ar.x, 0.95, ar.z);
      ar.group.rotation.y = -ar.angle;

      for (const e of enemies) {
        if (e.hp <= 0 || ar.hit.has(e)) continue;
        if (Math.hypot(e.x - ar.x, e.z - ar.z) <= 0.75 + e.radius) {
          ar.hit.add(e);
          damageEnemy(e, 15 + state.build.bowRank * 5, 1.5, false, false, false, 'passive');
          spawnSparks(ar.x, ar.z, '#ffe066', 3);
          if (ar.pierce > 0) { ar.pierce--; ar.target = null; }
          else { ar.life = 0; break; }
        }
      }
      if (ar.life <= 0) {
        scene.remove(ar.group); ar.geos.forEach(g => g.dispose()); ar.mats.forEach(m => m.dispose()); arrows.splice(i, 1);
      }
    }

    // Update Burn Zones
    for (let i = burnZones.length - 1; i >= 0; i--) {
      const bz = burnZones[i];
      bz.life -= dt;
      bz.tick -= dt;
      bz.mat.opacity = clamp(bz.life / bz.maxLife, 0, 1) * 0.42;
      if (bz.tick <= 0) {
        bz.tick = 0.42;
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - bz.x, e.z - bz.z) <= bz.radius + e.radius) {
            damageEnemy(e, 11, 0.2, false, false, false, 'passive');
          }
        }
      }
      if (bz.life <= 0) {
        scene.remove(bz.mesh); bz.geo.dispose(); bz.mat.dispose(); burnZones.splice(i, 1);
      }
    }

    // Update Supply Chests
    for (let i = chests.length - 1; i >= 0; i--) {
      const ch = chests[i];
      ch.group.rotation.y += dt * 1.4;
      if (Math.hypot(p.x - ch.x, p.z - ch.z) < 1.55) {
        spawnRingVfx(ch.x, ch.z, 3.4, '#ffe266', 0.45);
        spawnSparks(ch.x, ch.z, '#ffe266', 14);
        state.hp = Math.min(state.maxHp, state.hp + 30);
        scene.remove(ch.group); ch.geos.forEach(g => g.dispose()); ch.mats.forEach(m => m.dispose());
        chests.splice(i, 1);
        openUpgradePanel('光影宝箱开启 · 额外武装强化！');
        return;
      }
    }

    // Update Field Power-ups (禅定印 4.2s Time-Freeze & 光影磁吸核 Map-wide Crystal Vacuum!)
    for (let i = fieldItems.length - 1; i >= 0; i--) {
      const fi = fieldItems[i];
      fi.core.rotation.y += dt * 3.2;
      fi.ring.rotation.z -= dt * 2.5;
      fi.core.position.y = 0.95 + Math.sin(state.elapsed * 4 + i) * 0.14;
      if (Math.hypot(p.x - fi.x, p.z - fi.z) < 1.5) {
        if (fi.kind === 'zen') {
          state.zenTimer = 4.2;
          $('zen-overlay').hidden = false;
          syncBgmState();
          triggerBanner('禅 定 印 · 时 间 静 止', 1.15);
          spawnRingVfx(p.x, p.z, 14, '#72e6ff', 0.6);
          sfx.evolution();
        } else {
          state.vacuumTimer = 3.2;
          triggerBanner('光 影 磁 吸 · 全 图 晶 石', 1.0);
          spawnRingVfx(p.x, p.z, 12, '#6df5eb', 0.52);
          sfx.levelUp();
        }
        scene.remove(fi.group); fi.geos.forEach(g => g.dispose()); fi.mats.forEach(m => m.dispose());
        fieldItems.splice(i, 1);
      }
    }

    // Update Wind-Eagle Teleport Decoy Ghosts (风鹰瞬移残影延时自爆十字风斩!)
    for (let i = decoyGhosts.length - 1; i >= 0; i--) {
      const dg = decoyGhosts[i];
      dg.life -= dt;
      dg.mat.opacity = 0.45 + Math.sin(dg.life * 26) * 0.25;
      if (dg.life <= 0) {
        const rad = 3.4 + b.woodWind * 0.65;
        spawnCrossSlashVfx(dg.x, dg.z, rad);
        spawnRingVfx(dg.x, dg.z, rad, '#45c8ff', 0.34);
        const dmg = 26 + b.woodWind * 10;
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - dg.x, e.z - dg.z) <= rad + e.radius) {
            damageEnemy(e, dmg, 4.5, false, false, false, 'passive');
          }
        }
        const blades = b.woodWind >= 2 ? 6 : b.woodWind >= 1 ? 4 : 2;
        for (let k = 0; k < blades; k++) {
          const a = dg.angle + (k / blades) * Math.PI * 2;
          spawnWindBlade(dg.x, dg.z, a, 18 + b.woodWind * 8, b.resWoodFire);
        }
        if (b.resWaterWood) state.hp = Math.min(state.maxHp, state.hp + 6);
        sfx.slash(2);
        scene.remove(dg.mesh); dg.geo.dispose(); dg.mat.dispose();
        decoyGhosts.splice(i, 1);
      }
    }

    // Update Black-Rhino Tidal Waves (黑犀 R 狂瀑扎奔涌巨浪!)
    for (let i = tidalWaves.length - 1; i >= 0; i--) {
      const tw = tidalWaves[i];
      const step = tw.speed * dt;
      tw.x += tw.dx * step;
      tw.z += tw.dz * step;
      tw.traveled += step;
      tw.group.position.set(tw.x, 0.85, tw.z);
      if (Math.random() < 0.35) spawnRingVfx(tw.x, tw.z, tw.width * 0.48, '#5ad4ff', 0.22);

      // 卷碎沿途所有敌方弹幕！
      for (let j = projectiles.length - 1; j >= 0; j--) {
        if (Math.hypot(projectiles[j].x - tw.x, projectiles[j].z - tw.z) <= tw.width * 0.6) {
          scene.remove(projectiles[j].mesh);
          projectiles.splice(j, 1);
        }
      }
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - tw.x, e.z - tw.z) <= tw.width * 0.56 + e.radius) {
          if (!e.isBoss && !e.weakened) {
            e.x = clamp(e.x + tw.dx * step * 0.88, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
            e.z = clamp(e.z + tw.dz * step * 0.88, -ARENA_RADIUS + 1, ARENA_RADIUS - 1);
            World.resolveCollision(e, e.radius * 0.7, arena);
          }
          e.slowTimer = 2.6;
          if (!tw.hit.has(e)) {
            tw.hit.add(e);
            damageEnemy(e, tw.dmg, 10.5, true, true);
          }
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && !tw.hit.has(r) && Math.hypot(r.x - tw.x, r.z - tw.z) <= tw.width * 0.65) {
          tw.hit.add(r);
          damageRift(r, tw.dmg);
        }
      }
      if (tw.traveled >= tw.range || Math.abs(tw.x) >= ARENA_RADIUS - 1.2 || Math.abs(tw.z) >= ARENA_RADIUS - 1.2) {
        // 终点炸裂巨型怒海水龙卷！
        spawnFirePillarVfx(tw.x, tw.z, 3.6, '#38b6ff', '#e8fbff');
        spawnRingVfx(tw.x, tw.z, 6.5, '#45c8ff', 0.55);
        state.shake = Math.max(state.shake, 0.5);
        sfx.slam();
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - tw.x, e.z - tw.z) <= 6.5 + e.radius) {
            e.slowTimer = 3.0;
            damageEnemy(e, 75, 11.5, true, true);
          }
        }
        scene.remove(tw.group); tw.geos.forEach(g => g.dispose()); tw.mats.forEach(m => m.dispose());
        tidalWaves.splice(i, 1);
      }
    }

    // Update Dark Yanlong Returning Shadow Boomerangs (黑暗炎龙往返暗影烈焰镖!)
    for (let i = enemyBoomerangs.length - 1; i >= 0; i--) {
      const eb = enemyBoomerangs[i];
      if (state.zenTimer <= 0 && p.ultFreezeTimer <= 0) {
        eb.timer += dt;
        eb.hitCd = Math.max(0, eb.hitCd - dt);
        eb.disc.rotation.z -= dt * 22 * eb.curveSign;
        eb.halo.rotation.z += dt * 11 * eb.curveSign;
        if (eb.phase === 'out') {
          const t = clamp(eb.timer / eb.outDuration, 0, 1);
          const sp = 18.5 * (1 - t * 0.68);
          const curve = Math.cos(t * Math.PI) * 4.8;
          eb.x += (eb.dirX * sp + eb.perpX * curve) * dt;
          eb.z += (eb.dirZ * sp + eb.perpZ * curve) * dt;
          if (eb.timer >= eb.outDuration) { eb.phase = 'hover'; eb.timer = 0; }
        } else if (eb.phase === 'hover') {
          if (eb.timer >= eb.hoverDuration) { eb.phase = 'return'; eb.timer = 0; }
        } else {
          const tx = (eb.owner && eb.owner.hp > 0) ? eb.owner.x : p.x;
          const tz = (eb.owner && eb.owner.hp > 0) ? eb.owner.z : p.z;
          const dx = tx - eb.x, dz = tz - eb.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          const retSp = Math.min(20, 10.5 + eb.timer * 15);
          eb.x += (dx / dist) * retSp * dt;
          eb.z += (dz / dist) * retSp * dt;
          if (dist < 1.3 || eb.timer > 2.2) {
            scene.remove(eb.group); eb.geos.forEach(g => g.dispose()); eb.mats.forEach(m => m.dispose());
            enemyBoomerangs.splice(i, 1);
            continue;
          }
        }
        eb.group.position.set(eb.x, 0.92, eb.z);
        const pd = Math.hypot(eb.x - p.x, eb.z - p.z);
        if (p.guardTimer > 0 && !p.guardTriggered && pd < 1.9) {
          triggerHeixiGuardCounter(true);
          scene.remove(eb.group); eb.geos.forEach(g => g.dispose()); eb.mats.forEach(m => m.dispose());
          enemyBoomerangs.splice(i, 1);
          continue;
        } else if (!p.leap && eb.hitCd <= 0 && pd < 1.15) {
          eb.hitCd = 0.55;
          hurtPlayer(17);
        }
      }
    }

    // Update Jiewang Lingering Cobra Venom Pools (界王兽持续剧毒地带!)
    for (let i = enemyHazards.length - 1; i >= 0; i--) {
      const hz = enemyHazards[i];
      hz.life -= dt;
      hz.tick -= dt;
      hz.mat.opacity = clamp(hz.life / hz.maxLife, 0, 1) * 0.58;
      if (hz.tick <= 0) {
        hz.tick = 0.48;
        if (!p.leap && Math.hypot(p.x - hz.x, p.z - hz.z) <= hz.radius) {
          hurtPlayer(10);
        }
      }
      if (hz.life <= 0) {
        scene.remove(hz.mesh); hz.geo.dispose(); hz.mat.dispose(); enemyHazards.splice(i, 1);
      }
    }

    // Update Enemy Projectiles (also frozen during 禅定印 or 风鹰风压定身!)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (pr.life > 0) {
        if (state.zenTimer <= 0 && p.ultFreezeTimer <= 0) {
          pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.life -= dt;
        }
        pr.mesh.position.set(pr.x, 0.85, pr.z);
        const hitDist = Math.hypot(pr.x - p.x, pr.z - p.z);
        if (p.guardTimer > 0 && !p.guardTriggered && hitDist < 1.55) {
          pr.life = 0;
          triggerHeixiGuardCounter(true);
        } else if (!p.leap && hitDist < 0.72) {
          hurtPlayer(16);
          pr.life = 0;
        }
      }
      if (pr.life <= 0) { scene.remove(pr.mesh); projectiles.splice(i, 1); }
    }

    // Update Cyan XP Crystals (includes Permanent Magnet & Global Vacuum!)
    const bonuses = Base.getTalentBonuses(save);
    const magnetR = state.vacuumTimer > 0 ? 90 : getStats().magnetR;
    const eclipseXpMult = state.eclipseTimer > 0 ? 1.35 : 1.0;
    for (let i = crystals.length - 1; i >= 0; i--) {
      const c = crystals[i];
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d < magnetR) {
        const pull = dt * (state.vacuumTimer > 0 ? 28 : (8.0 + (magnetR - d) * 2.2));
        c.x += (dx / (d || 1)) * pull;
        c.z += (dz / (d || 1)) * pull;
      }
      c.mesh.position.set(c.x, 0.36 + Math.sin(state.elapsed * 4.5 + i) * 0.09, c.z);
      c.mesh.rotation.y += dt * 3;
      if (d < 0.85) {
        state.xp += c.xp * bonuses.xpMult * b.riskXpMult * eclipseXpMult;
        addEnergy(c.energy);
        state.crystalStreak = Math.min(14, state.crystalStreak + 1);
        state.crystalStreakTimer = 0.9;
        sfx.crystal(state.crystalStreak);
        scene.remove(c.mesh);
        crystals.splice(i, 1);
      }
    }

    checkLevelUp();
  }

  function updateRegularEnemy(e, dt, dx, dz, dist) {
    const p = state.player;
    const diff = diffCfg();
    const riskSpd = state.build.riskEnemySpeedMult || 1;
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      const prog = clamp(1 - e.stateTimer / e.windupDuration, 0.05, 1);
      if (e.telegraph) e.telegraph.update(prog);
      if (e.stateTimer <= 0) {
        if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
        e.state = 'recover'; e.stateTimer = 0.42;
        e.attackCd = e.kind === 'brute' ? 2.0 : e.kind === 'ranger' ? 1.85 : 1.15;
        if (e.kind === 'ranger') {
          // 魔蛛兽：预判玩家移动提前量 + 60 秒后（或困难/噩梦开局）三连扇形封路散射！
          const boltSpeed = diff.id === 'nightmare' ? 9.4 : 8.4;
          const leadT = clamp(dist / boltSpeed, 0.1, 0.48);
          const aimX = p.x + (p.vx || 0) * leadT - e.x;
          const aimZ = p.z + (p.vz || 0) * leadT - e.z;
          const baseAng = Math.atan2(aimZ, aimX);
          const spread = (diff.rangerSpreadFromStart || state.elapsed >= 45) ? [-0.24, 0, 0.24] : [0];
          for (const off of spread) {
            const a = baseAng + off;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), boltSpeed);
          }
          spawnRingVfx(e.x, e.z, 1.0, '#e048ff', 0.24);
        } else if (e.kind === 'brute') {
          spawnRingVfx(e.slamX, e.slamZ, e.slamRadius, '#ff2e63', 0.36);
          state.shake = Math.max(state.shake, 0.28);
          sfx.slam();
          if (Math.hypot(p.x - e.slamX, p.z - e.slamZ) <= e.slamRadius) hurtPlayer(28);
        } else {
          // 鳄鱼兽/岩石兽/恶参兽：顺着目标落点快速扑咬，逼出闪避与完美闪避！
          const ldx = e.slamX - e.x, ldz = e.slamZ - e.z;
          const lLen = Math.hypot(ldx, ldz) || 1;
          e.vx += (ldx / lLen) * 7.4; e.vz += (ldz / lLen) * 7.4;
          spawnRingVfx(e.slamX, e.slamZ, e.slamRadius, '#ff4c7b', 0.22);
          if (Math.hypot(p.x - e.slamX, p.z - e.slamZ) <= e.slamRadius + 0.25) hurtPlayer(15);
        }
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'move';
    } else {
      const triggerDist = e.kind === 'ranger' ? 10.6 : e.kind === 'brute' ? 3.5 : 2.15;
      if (dist <= triggerDist && e.attackCd <= 0) {
        e.state = 'windup';
        const lateFast = state.elapsed >= 85 ? 0.85 : 1.0;
        e.windupDuration = (e.kind === 'brute' ? 0.92 : e.kind === 'ranger' ? 0.6 : 0.36) * lateFast;
        e.stateTimer = e.windupDuration;
        if (e.kind === 'brute') {
          e.slamX = p.x * 0.55 + e.x * 0.45 + (p.vx || 0) * 0.3;
          e.slamZ = p.z * 0.55 + e.z * 0.45 + (p.vz || 0) * 0.3;
        } else {
          e.slamX = e.x + (dx / dist) * 0.85 + (p.vx || 0) * 0.2;
          e.slamZ = e.z + (dz / dist) * 0.85 + (p.vz || 0) * 0.2;
        }
        if (e.kind !== 'ranger') e.telegraph = createCircleTelegraph(e.slamX, e.slamZ, e.slamRadius);
        else spawnRingVfx(e.x, e.z, 1.15, '#ff48a4', 0.45);
      } else {
        let sepX = 0, sepZ = 0;
        const pool = spatialGrid ? spatialGrid.queryNeighbors(e.x, e.z, neighborScratch) : enemies;
        for (const other of pool) {
          if (other === e || other.hp <= 0) continue;
          const ox = e.x - other.x, oz = e.z - other.z;
          const od = Math.hypot(ox, oz);
          const minGap = (e.kind === 'swarm' && other.kind === 'swarm') ? 0.92 : 1.35;
          if (od > 0.01 && od < minGap) { sepX += (ox / od) * (minGap - od); sepZ += (oz / od) * (minGap - od); }
        }
        const slowMult = e.slowTimer > 0 ? 0.65 : 1;
        const keepFar = e.kind === 'ranger' && dist < 5.5 ? -0.6 : 1;
        const rawDirX = (dx / dist) * keepFar;
        const rawDirZ = (dz / dist) * keepFar;
        const steered = World.steerAroundObstacles(e.x, e.z, rawDirX, rawDirZ, e.radius * 0.8, arena);
        e.x += (steered.x * e.speed * slowMult * riskSpd + sepX * 1.4) * dt;
        e.z += (steered.z * e.speed * slowMult * riskSpd + sepZ * 1.4) * dt;
      }
    }
  }

  function updateBossBehavior(e, dt, dx, dz, dist) {
    const p = state.player;
    const bs = bossSpec(e.kind);
    // 二阶段：血量降到 50% 以下进入狂暴，招式加速、弹幕加密、顺序随机
    if (!e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase2 = true;
      triggerBanner(`${bs.name} · 狂 暴 ！`, 1.4);
      $('boss-state-tag').textContent = `${bs.name}狂暴！招式加速 · 威压倍增`;
      spawnRingVfx(e.x, e.z, 8.2, bs.glowColor || '#ff2e63', 0.65);
      state.shake = Math.max(state.shake, 0.55);
      sfx.bossSpawn();
      e.attackCd = Math.min(e.attackCd, 0.55);
    }
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      const prog = clamp(1 - e.stateTimer / e.windupDuration, 0.05, 1);
      if (e.telegraph) e.telegraph.update(prog);
      if (e.stateTimer <= 0) {
        if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
        e.state = 'recover';
        e.stateTimer = e.phase2 ? 0.5 : 0.78;
        e.attackCd = e.kind === 'dark_yanlong' ? (e.phase2 ? 0.95 : 1.55) : (e.phase2 ? 1.15 : 1.85);

        // ---- 界王兽 独立招式：蛇口剧毒光束（留毒池） / 毒晶炮塔 / 眼镜蛇噬咬毒环 ----
        if (e.bossAttackKind === 'jw_venom_beam') {
          const angles = e.phase2 ? [-0.22, 0.22] : [0];
          for (const off of angles) {
            const ang = e.bossAngle + off;
            const bdx = Math.cos(ang), bdz = Math.sin(ang);
            spawnLinearThrustVfx(e.x, e.z, ang, 12.5, 2.35, '#84cc16', '#f0fdf4');
            spawnEnemyBolt(e.x, e.z, bdx, bdz, 10.2);
            for (let k = 1; k <= 3; k++) {
              spawnEnemyHazard(e.x + bdx * (k * 3.4), e.z + bdz * (k * 3.4), 2.35, 4.8, '#84cc16');
            }
            const px = p.x - e.x, pz = p.z - e.z;
            const along = px * bdx + pz * bdz;
            const side = Math.abs(-px * bdz + pz * bdx);
            if (along >= 0 && along <= 12.5 && side <= 1.45) hurtPlayer(e.phase2 ? 30 : 24);
          }
          state.shake = Math.max(state.shake, 0.44);
          sfx.flamePunch();
        } else if (e.bossAttackKind === 'jw_turret') {
          spawnRingVfx(e.x, e.z, 4.4, '#eab308', 0.42);
          const perp = e.bossAngle + Math.PI / 2;
          spawnShadowTurret(e.x + Math.cos(perp) * 4.5, e.z + Math.sin(perp) * 4.5);
          spawnShadowTurret(e.x - Math.cos(perp) * 4.5, e.z - Math.sin(perp) * 4.5);
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 4.4) hurtPlayer(20);
          sfx.bossSpawn();
        } else if (e.bossAttackKind === 'jw_fang_ring') {
          spawnRingVfx(e.x, e.z, 5.8, '#84cc16', 0.5);
          spawnRingVfx(e.x, e.z, 3.4, '#eab308', 0.36);
          state.shake = Math.max(state.shake, 0.45);
          sfx.slam();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 5.8) hurtPlayer(e.phase2 ? 30 : 24);
          if (enemies.length < 16) {
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * Math.PI * 2 + e.bossAngle;
              spawnEnemy('swarm', a, { x: e.x + Math.cos(a) * 3.0, z: e.z + Math.sin(a) * 3.0 });
            }
          }
        // ---- 黑暗炎龙 全套黑化炎龙武装：烈焰镖 / 烈焰弓 / 火焰拳 / 二阶段封魔斩！----
        } else if (e.bossAttackKind === 'dy_boomerang') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.45;
          spawnSlashVfx(e.x, e.z, e.bossAngle, 4.4, 1.8, false, '#e11d48', '#fde8ff');
          spawnEnemyBoomerang(e, e.bossAngle - 0.24, 1);
          spawnEnemyBoomerang(e, e.bossAngle + 0.24, -1);
          if (e.phase2) spawnEnemyBoomerang(e, e.bossAngle, 1);
          sfx.boomerangThrow();
        } else if (e.bossAttackKind === 'dy_bow') {
          e.bossPose = 'bow';
          e.bossPoseTimer = 0.55;
          spawnRingVfx(e.x, e.z, 2.2, '#f43f5e', 0.32, 1.1);
          const fan = e.phase2 ? [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42] : [-0.3, -0.15, 0, 0.15, 0.3];
          for (const off of fan) {
            const a = e.bossAngle + off;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), e.phase2 ? 10.6 : 9.5);
          }
          sfx.bow();
        } else if (e.bossAttackKind === 'dy_punch') {
          e.bossPose = 'punch';
          e.bossPoseTimer = 0.52;
          const doDarkPunch = (ang) => {
            if (e.hp <= 0 || e.weakened) return;
            const cdx = Math.cos(ang), cdz = Math.sin(ang);
            const sx = e.x, sz = e.z;
            spawnFlamePunchVfx(sx, sz, ang, false);
            e.x = clamp(e.x + cdx * 8.6, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
            e.z = clamp(e.z + cdz * 8.6, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
            for (let k = 1; k <= 3; k++) {
              spawnFirePillarVfx(sx + cdx * (k * 2.7), sz + cdz * (k * 2.7), 2.1, '#e11d48', '#ffe066');
            }
            state.shake = Math.max(state.shake, 0.42);
            sfx.flamePunch();
            const px = p.x - sx, pz = p.z - sz;
            const along = px * cdx + pz * cdz;
            const side = Math.abs(-px * cdz + pz * cdx);
            if (along >= -0.5 && along <= 9.2 && side <= 1.75) hurtPlayer(e.phase2 ? 30 : 24);
          };
          doDarkPunch(e.bossAngle);
          if (e.phase2) {
            scheduleEvent(0.36, () => {
              if (e.hp > 0 && !e.weakened) doDarkPunch(Math.atan2(p.z - e.z, p.x - e.x));
            });
          }
        } else if (e.bossAttackKind === 'dy_ult') {
          e.bossPose = 'ult';
          e.bossPoseTimer = 0.65;
          spawnCrossSlashVfx(e.x, e.z, 6.2);
          spawnRingVfx(e.x, e.z, 6.0, '#e11d48', 0.52);
          state.shake = Math.max(state.shake, 0.52);
          sfx.ultBoom();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 6.0) hurtPlayer(34);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 8.6);
          }
        // ---- 黑魔兽 经典招式：暗影重劈 / 影界冲锋 / 暗影新星 ----
        } else if (e.bossAttackKind === 'cone') {
          spawnSlashVfx(e.x, e.z, e.bossAngle, 6.8, 1.95, true);
          state.shake = Math.max(state.shake, 0.36);
          sfx.slam();
          const dNow = Math.hypot(p.x - e.x, p.z - e.z);
          const dot = ((p.x - e.x) * Math.cos(e.bossAngle) + (p.z - e.z) * Math.sin(e.bossAngle)) / (dNow || 1);
          if (dNow <= 6.9 && dot > Math.cos(1.0)) hurtPlayer(e.phase2 ? 30 : 24);
        } else if (e.bossAttackKind === 'charge') {
          const cdx = Math.cos(e.bossAngle), cdz = Math.sin(e.bossAngle);
          const startX = e.x, startZ = e.z;
          e.x += cdx * 9.5;
          e.z += cdz * 9.5;
          spawnRingVfx(e.x, e.z, 3.4, '#ff2e63', 0.42);
          state.shake = Math.max(state.shake, 0.42);
          sfx.slam();
          const px = p.x - startX, pz = p.z - startZ;
          const along = px * cdx + pz * cdz;
          const side = Math.abs(-px * cdz + pz * cdx);
          if (along >= -0.5 && along <= 10.2 && side <= 1.8) hurtPlayer(e.phase2 ? 32 : 26);
        } else {
          spawnRingVfx(e.x, e.z, 4.6, '#d946ef', 0.45);
          sfx.bossSpawn();
          const boltCount = e.phase2 ? 16 : 10;
          for (let k = 0; k < boltCount; k++) {
            const a = (k / boltCount) * Math.PI * 2 + state.elapsed;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), e.phase2 ? 7.6 : 6.8);
          }
          if (enemies.length < 9 && state.runMode !== 'bossrush') {
            spawnEnemy('grunt', e.bossAngle + 1.2);
            spawnEnemy('grunt', e.bossAngle - 1.2);
            if (e.phase2) spawnEnemy('ranger', e.bossAngle + Math.PI);
          }
        }
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'move';
    } else {
      if (e.attackCd <= 0 && dist < 13.5) {
        const patterns = e.kind === 'jiewang'
          ? ['jw_venom_beam', 'jw_turret', 'jw_fang_ring']
          : e.kind === 'dark_yanlong'
            ? (e.phase2 ? ['dy_boomerang', 'dy_bow', 'dy_punch', 'dy_ult'] : ['dy_boomerang', 'dy_bow', 'dy_punch'])
            : ['cone', 'charge', 'nova'];
        if (e.phase2) {
          let next = patterns[Math.floor(Math.random() * patterns.length)];
          if (next === e.bossAttackKind) next = patterns[(patterns.indexOf(next) + 1) % patterns.length];
          e.bossAttackKind = next;
        } else {
          e.bossAttackKind = patterns[e.bossPatternIdx % patterns.length];
        }
        e.bossPatternIdx++;
        e.bossAngle = Math.atan2(dz, dx);
        e.state = 'windup';
        const haste = e.phase2 ? 0.78 : 1;

        if (e.bossAttackKind === 'jw_venom_beam') {
          e.windupDuration = 0.92 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 12.5, 2.4);
          $('boss-state-tag').textContent = '界王兽蛇口剧毒光束锁定！（侧闪避开毒液地带）';
        } else if (e.bossAttackKind === 'jw_turret') {
          e.windupDuration = 0.85 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 4.4);
          $('boss-state-tag').textContent = '界王兽召唤影界毒晶炮塔！';
        } else if (e.bossAttackKind === 'jw_fang_ring') {
          e.windupDuration = 1.02 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.8);
          $('boss-state-tag').textContent = '眼镜蛇噬咬毒环 + 细菌兽群突袭！';
        } else if (e.bossAttackKind === 'dy_boomerang') {
          e.bossPose = 'attack';
          e.windupDuration = 0.72 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 7.2, 1.5);
          $('boss-state-tag').textContent = '黑暗炎龙 · 暗影烈焰镖（注意折返轨迹）！';
        } else if (e.bossAttackKind === 'dy_bow') {
          e.bossPose = 'bow';
          e.windupDuration = 0.82 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 8.2, 1.35);
          $('boss-state-tag').textContent = '黑暗炎龙 · 暗影烈焰弓齐射预警！';
        } else if (e.bossAttackKind === 'dy_punch') {
          e.bossPose = 'punch';
          e.windupDuration = 0.82 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 9.2, 2.4);
          $('boss-state-tag').textContent = '黑暗炎龙 · 暗影火焰拳突刺（可用 Q 破招打断）！';
        } else if (e.bossAttackKind === 'dy_ult') {
          e.bossPose = 'ult';
          e.windupDuration = 1.08 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 6.0);
          spawnSealFloorVfx(e.x, e.z, 6.0);
          $('boss-state-tag').textContent = '黑暗炎龙 · 暗影封魔斩蓄力！快撤出炎阵！';
        } else if (e.bossAttackKind === 'cone') {
          e.windupDuration = 1.05 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 6.8, 1.95);
          $('boss-state-tag').textContent = '暗影扇形重劈预警！';
        } else if (e.bossAttackKind === 'charge') {
          e.windupDuration = 0.95 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 10.5, 2.8);
          $('boss-state-tag').textContent = '影界直线冲锋！（可用 Q 破招打断）';
        } else {
          e.windupDuration = 0.85 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 4.2);
          $('boss-state-tag').textContent = '召唤影潮与暗影弹幕！';
        }
        e.stateTimer = e.windupDuration;
      } else {
        if (e.kind === 'dark_yanlong') {
          e.bossPoseTimer = Math.max(0, (e.bossPoseTimer || 0) - dt);
          if (e.bossPoseTimer <= 0) e.bossPose = 'run';
        }
        const spd = e.speed * (e.phase2 ? 1.25 : 1) * (state.build.riskEnemySpeedMult || 1);
        const steered = World.steerAroundObstacles(e.x, e.z, dx / dist, dz / dist, e.radius * 0.8, arena);
        e.x += steered.x * spd * dt;
        e.z += steered.z * spd * dt;
      }
    }
  }

  // ---- Visual Animation, Boomerangs, Camera & HUD Sync ----
  const desiredCamPos = new T.Vector3();
  const projVec = new T.Vector3();

  function updateVisuals(dt, nowSec) {
    const emberPos = arena.embers.geometry.attributes.position;
    for (let i = 0; i < emberPos.count; i++) {
      let y = emberPos.getY(i) + dt * 0.65;
      if (y > 7.5) y = 0.2;
      emberPos.setY(i, y);
    }
    emberPos.needsUpdate = true;

    const p = state.player;
    const b = state.build;
    const activePose = state.mode === 'studio' ? state.studio.pose : p.pose;
    const targetFlip = state.mode === 'studio' ? state.studio.facingSign : p.facingSign;
    p.visualFlip += (targetFlip - p.visualFlip) * (1 - Math.exp(-dt * 24));
    const safeFlip = Math.abs(p.visualFlip) < 0.08 ? (targetFlip >= 0 ? 0.08 : -0.08) : p.visualFlip;

    heroRig.setTexture(heroTex(activePose));
    heroRig.root.position.set(p.x, 0, p.z);

    let sx = safeFlip * state.heroScale;
    let sy = state.heroScale;
    let bobY = 0, tiltZ = 0;
    if (activePose === 'idle') {
      sy *= 1 + Math.sin(nowSec * 3.4) * 0.022;
      sx *= 1 - Math.sin(nowSec * 3.4) * 0.012;
    } else if (activePose === 'run') {
      bobY = Math.abs(Math.sin(nowSec * 14)) * 0.14;
      tiltZ = -targetFlip * 0.07 + Math.sin(nowSec * 14) * 0.04;
      sy *= 1 + Math.sin(nowSec * 14) * 0.04;
    } else if (activePose === 'attack') {
      sx *= 1.07; sy *= 0.96;
      if (state.mode === 'playing' && p.isMoving) {
        bobY = Math.abs(Math.sin(nowSec * 14)) * 0.11;
        tiltZ = -targetFlip * 0.06 + Math.sin(nowSec * 14) * 0.03;
      }
    } else if (activePose === 'bow') {
      sx *= 1.04; sy *= 0.99;
      if (state.mode === 'playing' && p.isMoving) {
        bobY = Math.abs(Math.sin(nowSec * 14)) * 0.1;
        tiltZ = -targetFlip * 0.05;
      }
    } else if (activePose === 'punch') {
      sx *= 1.1; sy *= 0.95;
    } else if (activePose === 'ult') {
      sy *= 1.06 + Math.sin(nowSec * 18) * 0.02;
    }

    const jumpY = p.jumpY || 0;
    const airShrink = 1 / (1 + jumpY * 0.28);
    heroRig.sprite.position.y = bobY + jumpY;
    heroRig.sprite.scale.set(sx, sy, 1);
    heroRig.sprite.rotation.z = tiltZ;
    heroRig.flashMesh.position.y = bobY + jumpY;
    heroRig.flashMesh.scale.set(sx, sy, 1);
    heroRig.flashMesh.rotation.z = tiltZ;
    heroRig.flashMat.opacity = p.flashTimer > 0 ? 0.9 : 0;
    heroRig.shadow.scale.set(0.8 * state.heroScale * airShrink * (1 - bobY * 0.4), 0.52 * state.heroScale * airShrink * (1 - bobY * 0.4), 1);

    heroGlow.position.set(p.x, 1.5 + jumpY, p.z + 0.4);
    heroGlow.intensity += (2.4 - heroGlow.intensity) * (1 - Math.exp(-dt * 8));

    // Fire / Water / Earth / Metal Aura Visual Ring (adapts color to current Armor Hero!)
    if (state.mode === 'playing' && b.auraRank > 0) {
      auraGroup.visible = true;
      auraRingOuter.material.color.set(
        state.heroId === 'heixi' ? '#e8eb38' : state.heroId === 'dihu' ? '#f59e24' : state.heroId === 'xueao' ? '#ffe570' : '#ff6e24'
      );
      auraRingInner.material.color.set(
        state.heroId === 'heixi' ? '#ffffad' : state.heroId === 'dihu' ? '#fff4b2' : state.heroId === 'xueao' ? '#ffffff' : '#ffe16e'
      );
      const auraR = (2.6 + b.auraRank * 0.55) * getStats().area;
      auraGroup.position.set(p.x, 0.09, p.z);
      auraGroup.scale.setScalar(auraR);
      auraGroup.rotation.y += dt * 2.2;
    } else {
      auraGroup.visible = false;
    }

    // Black-Rhino Water Shield Visual
    waterShieldMesh.visible = state.mode === 'playing' && (b.waterShield > 0 || state.heroId === 'heixi') && p.shieldReady;
    if (waterShieldMesh.visible) {
      waterShieldMesh.position.set(p.x, 1.15 + Math.sin(nowSec * 4) * 0.08, p.z);
      waterShieldMesh.rotation.z += dt * 2.4;
      waterShieldMesh.scale.setScalar(1 + Math.sin(nowSec * 6) * 0.04);
    }

    // Black-Rhino Active Guard Counter Dome Visual (黑犀 E 1.2s 举盾防反)
    heixiGuardMesh.visible = state.mode === 'playing' && p.guardTimer > 0;
    if (heixiGuardMesh.visible) {
      heixiGuardMesh.position.set(p.x, 0, p.z);
      heixiGuardMesh.rotation.y += dt * 3.8;
      heixiGuardMesh.scale.setScalar(1 + Math.sin(nowSec * 18) * 0.06);
    }

    // Black-Rhino Meteor Spear Charging Hydro-Drill Cone Visual (黑犀 Q/R 举枪冲刺螺旋水钻!)
    heixiChargeMesh.visible = state.mode === 'playing' && !!p.ramCharge;
    if (heixiChargeMesh.visible) {
      const rc = p.ramCharge;
      const sc = rc.isUltCharge ? 1.32 : 1.0;
      heixiChargeMesh.position.set(p.x, 0.92, p.z);
      heixiChargeMesh.rotation.y = -rc.angle;
      heixiChargeMesh.scale.setScalar(sc);
      hcOuter.rotation.x += dt * 20;
      hcInner.rotation.x -= dt * 28;
      hcRing.rotation.z += dt * 14;
    }

    // Snow-Mastiff HOLLOW-CENTER Whirlwind Thunder Staff Visual (雪獒 E 震雷棍空心雷环 — 中央绝不挡人!)
    xueaoWhirlMesh.visible = state.mode === 'playing' && p.whirlTimer > 0;
    if (xueaoWhirlMesh.visible) {
      const whirlR = (3.8 + b.boomRank * 0.48) * getStats().area;
      xueaoWhirlMesh.position.set(p.x, 0.36, p.z);
      xueaoWhirlMesh.scale.setScalar(whirlR);
      xwArcMain.rotation.z -= dt * 16.5;
      xwArcSub.rotation.z += dt * 11.2;
      xwGround.rotation.z -= dt * 4.5;
    }

    // Remove obsolete cleaveHalo visibility check
    cleaveHalo.visible = false;

    if (studioDummy.root.visible) {
      studioDummy.sprite.scale.set(-1, 1 + Math.sin(nowSec * 2.6) * 0.025, 1);
    }

    // Update Enemies
    for (const e of enemies) {
      e.visualFlip += (e.facingSign - e.visualFlip) * (1 - Math.exp(-dt * 18));
      const ef = Math.abs(e.visualFlip) < 0.1 ? (e.facingSign >= 0 ? 0.1 : -0.1) : e.visualFlip;
      const bank = sprites.enemies[e.kind] || (e.isBoss ? sprites.enemies.boss : sprites.enemies.grunt);
      let tex;
      if (e.isBoss) {
        if (e.weakened) tex = bank.weakened || bank.idle;
        else if (e.kind === 'dark_yanlong' && e.bossPose && bank[e.bossPose]) tex = bank[e.bossPose];
        else tex = e.state === 'windup' ? bank.windup : bank.idle;
      } else {
        tex = e.state === 'windup' ? bank.windup : bank.idle;
      }
      e.rig.setTexture(tex);
      e.rig.root.position.set(e.x, 0, e.z);
      const bob = e.state === 'move' ? Math.abs(Math.sin(nowSec * 10 + e.x)) * 0.1 : 0;
      const sqX = 1 + e.squash * 0.35, sqY = 1 - e.squash * 0.25;
      const pulse = (e.state === 'windup' || e.weakened) ? 1 + Math.sin(nowSec * 24) * 0.045 : 1;
      e.rig.sprite.position.y = bob;
      e.rig.sprite.scale.set(ef * sqX * pulse, sqY * pulse, 1);
      e.rig.flashMesh.position.y = bob;
      e.rig.flashMesh.scale.set(ef * sqX * pulse, sqY * pulse, 1);
      e.rig.flashMat.opacity = e.flashTimer > 0 ? 0.95 : 0;
    }

    // Update Spinning Curved Flame Boomerangs (Combat & Studio!)
    if (state.mode === 'playing' || state.mode === 'studio') {
      for (let i = boomerangs.length - 1; i >= 0; i--) {
        const bm = boomerangs[i];
        bm.timer += dt;
        bm.disc.rotation.z -= dt * 24 * bm.curveSign;
        bm.halo.rotation.z += dt * 12 * bm.curveSign;

        bm.trailTimer -= dt;
        if (bm.trailTimer <= 0) {
          bm.trailTimer = 0.036;
          spawnBoomerangTrail(bm.x, bm.z, bm.isThunderAxe ? '#ffe570' : state.heroId === 'fengying' ? '#45c8ff' : '#ff8a2e');
        }

        // Evolved Boomerang sprays homing flame arrows while flying!
        if (!bm.studioPreview && b.evoRanged && enemies.length > 0) {
          bm.evoArrowTimer -= dt;
          if (bm.evoArrowTimer <= 0) {
            bm.evoArrowTimer = 0.22;
            const alive = enemies.filter(e => e.hp > 0);
            if (alive.length) spawnFlameArrow(bm.x, bm.z, alive[Math.floor(Math.random() * alive.length)], 0);
          }
        }

        if (bm.phase === 'out') {
          const t = clamp(bm.timer / bm.outDuration, 0, 1);
          const speed = 24 * (1 - t * 0.72);
          const curve = Math.cos(t * Math.PI) * 5.2;
          bm.x += (bm.dirX * speed + bm.perpX * curve) * dt;
          bm.z += (bm.dirZ * speed + bm.perpZ * curve) * dt;

          if (!bm.studioPreview) {
            const bmRank = Math.max(b.boomRank, b.fyRingRank);
            for (const e of enemies) {
              if (e.hp <= 0 || bm.hitOut.has(e)) continue;
              if (Math.hypot(e.x - bm.x, e.z - bm.z) <= bm.hitRadius + e.radius) {
                bm.hitOut.add(e);
                const pm = bm.isPassiveRing ? 0.82 : 1.0;
                damageEnemy(e, (26 + bmRank * 6) * pm, 2.4, false, false, false, bm.isPassiveRing ? 'passive' : 'skillE');
                sfx.hit(false);
              }
            }
          }
          if (bm.timer >= bm.outDuration) {
            bm.phase = 'hover'; bm.timer = 0; bm.hoverTick = 0;
            spawnRingVfx(bm.x, bm.z, 2.1, bm.isThunderAxe ? '#ffe570' : '#ff942e', 0.28);
            if (!bm.studioPreview && bm.isThunderAxe) triggerChainLightning(bm.x, bm.z, null, 3, 28 + b.boomRank * 8);
            sfx.boomerangSpin();
          }
        } else if (bm.phase === 'hover') {
          bm.hoverTick -= dt;
          if (bm.hoverTick <= 0) {
            bm.hoverTick = 0.13;
            spawnSparks(bm.x, bm.z, '#ffbe42', 4);
            if (!bm.studioPreview) {
              const bmRank = Math.max(b.boomRank, b.fyRingRank);
              for (const e of enemies) {
                if (e.hp <= 0) continue;
                if (Math.hypot(e.x - bm.x, e.z - bm.z) <= bm.hitRadius * 1.3 + e.radius) {
                  const pm = bm.isPassiveRing ? 0.82 : 1.0;
                  damageEnemy(e, (16 + bmRank * 4) * pm, 0.8, false, false, false, bm.isPassiveRing ? 'passive' : 'skillE');
                  sfx.hit(false);
                }
              }
            }
          }
          if (bm.timer >= bm.hoverDuration) {
            bm.phase = 'return'; bm.timer = 0;
            sfx.boomerangThrow();
          }
        } else {
          const tx = state.player.x, tz = state.player.z;
          const dx = tx - bm.x, dz = tz - bm.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          const retSpeed = Math.min(28, 13.5 + bm.timer * 24);
          const bend = Math.max(0, 1 - bm.timer * 1.6) * 6.5 * bm.curveSign;
          const rPerpX = -dz / dist, rPerpZ = dx / dist;
          bm.x += ((dx / dist) * retSpeed + rPerpX * bend) * dt;
          bm.z += ((dz / dist) * retSpeed + rPerpZ * bend) * dt;

          if (!bm.studioPreview) {
            const bmRank = Math.max(b.boomRank, b.fyRingRank);
            for (const e of enemies) {
              if (e.hp <= 0 || bm.hitBack.has(e)) continue;
              if (Math.hypot(e.x - bm.x, e.z - bm.z) <= bm.hitRadius * 1.1 + e.radius) {
                bm.hitBack.add(e);
                const pm = bm.isPassiveRing ? 0.82 : 1.0;
                damageEnemy(e, (34 + bmRank * 8) * pm, -2.5, true, false, false, bm.isPassiveRing ? 'passive' : 'skillE');
                if (bmRank >= 3) { spawnRingVfx(e.x, e.z, 2.2, '#ffe066', 0.26); addEnergy(4); }
                sfx.hit(true);
              }
            }
          }
          if (dist < 1.0 || bm.timer > 2.2) {
            spawnRingVfx(tx, tz, 1.15, '#ffe078', 0.2);
            sfx.boomerangCatch();
            scene.remove(bm.group); bm.geos.forEach(g => g.dispose()); bm.mats.forEach(m => m.dispose());
            boomerangs.splice(i, 1);
            continue;
          }
        }
        bm.group.position.set(bm.x, 0.92, bm.z);
      }
    }

    // Update VFX meshes
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i];
      v.life -= dt;
      const t = clamp(1 - v.life / v.maxLife, 0, 1);
      if (v.vx !== undefined) {
        v.mesh.position.x += v.vx * dt;
        v.mesh.position.y += v.vy * dt;
        v.mesh.position.z += v.vz * dt;
        v.vy -= v.gravity * dt;
        if (v.isStarSpark) v.mesh.rotation.z += dt * 6;
        else { v.mesh.rotation.x += dt * 9; v.mesh.rotation.y += dt * 7; }
      } else {
        if (v.spinSpeed) v.mesh.rotation.y += v.spinSpeed * dt;
        if (v.spinZ) v.mesh.rotation.z += v.spinZ * dt;
        const sc = v.scaleStart + (v.scaleEnd - v.scaleStart) * (1 - Math.pow(1 - t, 3));
        v.mesh.scale.setScalar(sc);
      }
      for (const m of v.mats) m.opacity = v.isSealCard ? (t < 0.72 ? 0.96 : (1 - t) / 0.28) : (1 - t) * 0.92;
      if (v.life <= 0) {
        scene.remove(v.mesh); v.geos.forEach(g => g.dispose()); v.mats.forEach(m => m.dispose());
        vfxList.splice(i, 1);
      }
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      const a = afterimages[i];
      a.life -= dt;
      a.mat.opacity = Math.max(0, (a.life / a.maxLife) * 0.56);
      if (a.life <= 0) {
        scene.remove(a.mesh);
        if (a.geo && a.geo !== sharedAfterimageGeo) a.geo.dispose();
        a.mat.dispose();
        afterimages.splice(i, 1);
      }
    }

    // Decoupled Smooth Camera Follow + Shake (eliminates jarring snaps during Fengying multi-blinks!)
    state.shake = Math.max(0, state.shake - dt * 2.4);
    const shakeX = (Math.random() - 0.5) * state.shake * 0.65;
    const shakeY = (Math.random() - 0.5) * state.shake * 0.45;
    if (state.camFocus.softTimer > 0) state.camFocus.softTimer = Math.max(0, state.camFocus.softTimer - dt);

    let camDist = 13.0, pitchRad = (48 * Math.PI) / 180;
    let focusX = p.x, focusY = 0.85, focusZ = p.z;
    if (state.mode === 'studio') {
      camDist = state.studio.closeup ? 6.4 : 13.0;
      pitchRad = state.studio.closeup ? (22 * Math.PI) / 180 : (48 * Math.PI) / 180;
      focusX = 1.25; focusY = state.studio.closeup ? 1.2 : 0.95; focusZ = 0;
      state.camFocus.x = focusX; state.camFocus.z = focusZ;
    } else if (state.mode === 'menu') {
      camDist = 9.4; pitchRad = (34 * Math.PI) / 180; focusX = 0; focusY = 1.0; focusZ = 0;
      state.camFocus.x = 0; state.camFocus.z = 0;
    } else {
      // During Fengying multi-step kickChain, keep camera anchored softly on combat centroid instead of jerking!
      const targetFocusX = p.kickChain ? p.kickChain.camX : p.x;
      const targetFocusZ = p.kickChain ? p.kickChain.camZ : p.z;
      const focusRate = p.kickChain ? 3.2 : (state.camFocus.softTimer > 0 || p.blink) ? 4.2 : 8.5;
      const k = 1 - Math.exp(-dt * focusRate);
      state.camFocus.x += (targetFocusX - state.camFocus.x) * k;
      state.camFocus.z += (targetFocusZ - state.camFocus.z) * k;
      focusX = state.camFocus.x;
      focusZ = state.camFocus.z;
    }

    desiredCamPos.set(
      focusX + shakeX,
      focusY + Math.sin(pitchRad) * camDist + shakeY,
      focusZ + Math.cos(pitchRad) * camDist
    );
    const camLerp = (state.mode === 'playing' && (p.kickChain || state.camFocus.softTimer > 0)) ? 5.5 : 10.5;
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-dt * camLerp));
    camera.lookAt(focusX, focusY, focusZ);

    renderer.render(scene, camera);

    // Draw Tactical Radar Minimap during gameplay
    const mmWrap = $('minimap-wrap');
    if (mmWrap) {
      mmWrap.hidden = state.mode !== 'playing' && state.mode !== 'paused' && state.mode !== 'upgrade' && state.mode !== 'recipe';
      if (!mmWrap.hidden) {
        World.drawMinimap(minimapCanvas, arena, state.player, heroCfg().accentColor, enemies, rifts, chests);
      }
    }

    // Stage viewport size (uses .stage-root so mobile soft-landscape projects accurately!)
    const vw = (stageRoot && stageRoot.clientWidth) || window.innerWidth;
    const vh = (stageRoot && stageRoot.clientHeight) || window.innerHeight;

    // Low-HP Danger Vignette (pulses gently when <= 28% HP during active play)
    if (lowHpVignette) {
      lowHpVignette.hidden = !(state.mode === 'playing' && state.hp > 0 && state.hp / state.maxHp <= 0.28);
    }

    // World-Space Compact HP Bars & Off-Screen Edge Tactical Pointers
    if (state.mode === 'playing' || state.mode === 'paused') {
      let barIdx = 0;
      const showHpBar = (wx, wy, wz, ratio, cls, tagText) => {
        if (barIdx >= 12) return;
        projVec.set(wx, wy, wz).project(camera);
        if (projVec.z > 1 || Math.abs(projVec.x) > 1.04 || Math.abs(projVec.y) > 1.04) return;
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh;
        const node = ensureHpBarNode(barIdx++);
        node.el.hidden = false;
        node.el.className = 'world-hpbar ' + cls;
        node.el.style.left = `${sx}px`;
        node.el.style.top = `${sy}px`;
        node.fill.style.width = `${clamp(ratio, 0, 1) * 100}%`;
        node.tag.textContent = tagText || '';
        node.tag.hidden = !tagText;
      };

      for (const e of enemies) {
        if (e.hp <= 0 || e.isBoss) continue;
        if (e.isElite) {
          showHpBar(e.x, e.rig.baseHeight * 1.48, e.z, e.hp / e.maxHp, e.weakened ? 'is-weakened' : 'is-elite', e.weakened ? '虚弱 · 靠近封印' : (e.eliteName || '精英异能兽'));
        } else if (e.kind === 'shielder' && (e.shieldHp > 0 || e.hp < e.maxHp)) {
          showHpBar(e.x, e.rig.baseHeight * 1.18, e.z, e.hp / e.maxHp, 'is-brute', e.shieldHp > 0 ? '岩盾' : '');
        } else if (e.kind === 'brute' && e.hp < e.maxHp) {
          showHpBar(e.x, e.rig.baseHeight * 1.15, e.z, e.hp / e.maxHp, 'is-brute', '');
        }
      }
      for (const r of rifts) {
        if (r.hp <= 0) continue;
        showHpBar(r.x, r.isTurret ? 2.55 : 3.05, r.z, r.hp / r.maxHp, 'is-rift', r.isTurret ? '暗影炮塔' : '影界裂隙');
      }
      if (fieldEvents) {
        for (const hb of fieldEvents.getHpBars()) {
          showHpBar(hb.x, hb.y, hb.z, hb.ratio, hb.cls, hb.tag);
        }
      }
      for (let i = barIdx; i < hpBarPool.length; i++) hpBarPool[i].el.hidden = true;

      // Off-Screen Edge Tactical Pointers (Boss > Elite > Rift > Chest > Field Powerup)
      let ptrIdx = 0;
      const padX = Math.min(54, vw * 0.08);
      const padTop = Math.min(82, vh * 0.14);
      const padBot = Math.min(86, vh * 0.15);
      const cx = vw * 0.5, cy = vh * 0.5;
      const halfW = Math.max(40, vw * 0.5 - padX);
      const halfH = Math.max(40, vh * 0.5 - Math.max(padTop, padBot));

      const tryPointer = (wx, wz, label, cls) => {
        if (ptrIdx >= 8) return;
        projVec.set(wx, 1.1, wz).project(camera);
        const behind = projVec.z > 1;
        let nx = behind ? -projVec.x : projVec.x;
        let ny = behind ? -projVec.y : projVec.y;
        if (!behind && Math.abs(nx) <= 0.94 && Math.abs(ny) <= 0.92) return; // already visible on screen

        const dx = nx * (vw * 0.5);
        const dy = -ny * (vh * 0.5);
        const scale = Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH, 0.001);
        const ex = clamp(cx + dx / scale, padX, vw - padX);
        const ey = clamp(cy + dy / scale, padTop, vh - padBot);
        const angDeg = Math.atan2(dy, dx) * (180 / Math.PI);
        const distM = Math.round(Math.hypot(wx - p.x, wz - p.z));

        const node = ensureOffscreenNode(ptrIdx++);
        node.el.hidden = false;
        node.el.className = 'edge-pointer ' + cls;
        node.el.style.left = `${ex}px`;
        node.el.style.top = `${ey}px`;
        node.arrow.style.transform = `rotate(${angDeg.toFixed(1)}deg)`;
        node.badge.textContent = label;
        node.dist.textContent = `${distM}m`;
      };

      if (state.bossRef && state.bossRef.hp > 0) {
        const bTag = state.bossRef.weakened ? '封!' : (state.bossRef.kind === 'jiewang' ? '界王' : state.bossRef.kind === 'dark_yanlong' ? '暗龙' : '魔兽');
        tryPointer(state.bossRef.x, state.bossRef.z, bTag, state.bossRef.weakened ? 'ep-gold' : 'ep-boss');
      }
      for (const e of enemies) {
        if (e.hp > 0 && e.isElite) {
          tryPointer(e.x, e.z, e.weakened ? '封!' : '精英', e.weakened ? 'ep-gold' : 'ep-elite');
        }
      }
      for (const r of rifts) {
        if (r.hp > 0) tryPointer(r.x, r.z, r.isTurret ? '炮塔' : '裂隙', 'ep-rift');
      }
      for (const ch of chests) {
        tryPointer(ch.x, ch.z, '宝箱', 'ep-chest');
      }
      for (const fi of fieldItems) {
        tryPointer(fi.x, fi.z, fi.kind === 'zen' ? '禅定' : '磁吸', 'ep-item');
      }
      if (fieldEvents) {
        for (const mk of fieldEvents.getEdgeMarkers()) {
          tryPointer(mk.x, mk.z, mk.label, mk.cls);
        }
      }
      for (let i = ptrIdx; i < offscreenPool.length; i++) offscreenPool[i].el.hidden = true;
    } else {
      for (const bar of hpBarPool) bar.el.hidden = true;
      for (const ptr of offscreenPool) ptr.el.hidden = true;
    }

    // Floating Damage Text Projection (Pooled DOM nodes!)
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt; f.y += f.vy * dt; f.vy *= Math.exp(-dt * 3.5);
      projVec.set(f.x, f.y, f.z).project(camera);
      f.el.style.left = `${(projVec.x * 0.5 + 0.5) * vw}px`;
      f.el.style.top = `${(-projVec.y * 0.5 + 0.5) * vh}px`;
      f.el.style.opacity = String(clamp(f.life / (f.maxLife * 0.45), 0, 1));
      if (f.life <= 0) { releaseFloaterEl(f.el); floaters.splice(i, 1); }
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $('toast-banner').classList.add('is-hidden');
    }
  }

  function syncHud() {
    const p = state.player;
    $('hud-level').textContent = `LV.${state.level}`;
    $('hp-text').textContent = `${Math.ceil(state.hp)} / ${state.maxHp}`;
    $('hp-fill').style.width = `${(state.hp / state.maxHp) * 100}%`;
    $('xp-fill').style.width = `${clamp(state.xp / state.xpNeed, 0, 1) * 100}%`;

    const pct = Math.floor((state.energy / state.maxEnergy) * 100);
    $('energy-text').textContent = `${pct}%`;
    const eFill = $('energy-fill');
    eFill.style.width = `${pct}%`;
    eFill.classList.toggle('is-full', pct >= 100);

    const secs = Math.floor(state.elapsed);
    const mm = Math.floor(secs / 60), ss = secs % 60;
    $('clock-time').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    if (state.bossSpawned && state.bossRef) {
      const bName = bossSpec(state.bossRef.kind).name;
      $('clock-meta').textContent = state.bossSealMode
        ? `按 R 封印${bName}！`
        : state.runMode === 'bossrush'
          ? `车轮战 ${state.bossRushIdx + 1}/3 · ${bName}`
          : `${bName}决战 · 杀 ${state.kills}`;
    } else if (state.runMode === 'bossrush') {
      $('clock-meta').textContent = `Boss 车轮战 · 整备中`;
    } else if (state.radarJamTimer > 0) {
      $('clock-meta').textContent = `ERP 卫星干扰 ${Math.ceil(state.radarJamTimer)}s · 杀 ${state.kills}`;
    } else if (state.eclipseTimer > 0) {
      $('clock-meta').textContent = `暗影日蚀 ${Math.ceil(state.eclipseTimer)}s · 经验+35% · 杀 ${state.kills}`;
    } else {
      const left = Math.max(0, Math.ceil(state.nextBossTime - state.elapsed));
      const wave = 1 + Math.floor(state.elapsed / 40);
      const tag = state.runMode === 'endless' ? '无尽' : `波次 ${wave}`;
      const targetBoss = state.runMode === 'endless' ? '强敌' : (arenaCfg().finalBossName || '黑魔兽');
      $('clock-meta').textContent = `${tag} · ${left}s ${targetBoss} · 杀 ${state.kills}`;
    }

    // Dynamic Combo Rank Badge (A / S / SS / SSS)
    const cBadge = $('combo-badge');
    const cTier = getComboTier();
    if (cBadge) {
      cBadge.hidden = state.mode !== 'playing' || state.comboHits < 10;
      if (!cBadge.hidden) {
        $('combo-grade').textContent = cTier.grade;
        $('combo-count').textContent = `${state.comboHits} HIT`;
        $('combo-bonus').textContent = cTier.bonus;
        cBadge.classList.toggle('rank-sss', cTier.isSSS);
      }
    }

    if (state.bossRef && state.bossRef.hp > 0) {
      $('boss-hp-fill').style.width = `${clamp(state.bossRef.hp / state.bossRef.maxHp, 0, 1) * 100}%`;
    }

    const dashSlot = $('slot-dash');
    dashSlot.classList.toggle('on-cd', p.dashCd > 0.05);
    dashSlot.querySelector('.cd-mask').textContent = p.dashCd > 0.05 ? `${p.dashCd.toFixed(1)}s` : '';

    const boomSlot = $('slot-boom');
    const boomLocked = !state.build.unlockedE;
    boomSlot.classList.toggle('is-locked', boomLocked);
    boomSlot.classList.toggle('on-cd', boomLocked || p.boomCd > 0.05);
    boomSlot.querySelector('.cd-mask').textContent = boomLocked ? (state.level < 2 ? '🔒 LV.2 解锁' : '🔒 升级解锁') : p.boomCd > 0.05 ? `${p.boomCd.toFixed(1)}s` : '';

    const punchSlot = $('slot-punch');
    const punchLocked = !state.build.unlockedQ;
    punchSlot.classList.toggle('is-locked', punchLocked);
    punchSlot.classList.toggle('on-cd', punchLocked || p.punchCd > 0.05);
    punchSlot.querySelector('.cd-mask').textContent = punchLocked ? (state.level < 4 ? '🔒 LV.4 解锁' : '🔒 升级解锁') : p.punchCd > 0.05 ? `${p.punchCd.toFixed(1)}s` : '';

    const ultSlot = $('slot-ult');
    const ultReady = state.energy >= state.maxEnergy;
    ultSlot.classList.toggle('is-ready', ultReady);
    ultSlot.classList.toggle('on-cd', !ultReady);
    ultSlot.querySelector('.cd-mask').textContent = ultReady ? '' : `${pct}%`;

    const ultRing = $('ult-ring-progress');
    if (ultRing) {
      const circ = 238.76;
      ultRing.style.strokeDashoffset = String(circ * (1 - clamp(state.energy / state.maxEnergy, 0, 1)));
    }
  }

  // ---- Wire UI Buttons & Studio Controls ----
  document.querySelectorAll('[data-hero]').forEach(btn => {
    btn.addEventListener('click', () => { ensureAudio(); selectHero(btn.dataset.hero); sfx.crystal(4); });
  });
  document.querySelectorAll('[data-run-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.runMode = btn.dataset.runMode;
      document.querySelectorAll('[data-run-mode]').forEach(b => b.classList.toggle('is-selected', b === btn));
      sfx.crystal(3);
    });
  });

  // Mobile floating joystick, portrait rotate prompt, and circular Ultimate ring are handled cleanly by src/mobile.js
  document.querySelectorAll('[data-studio-hero]').forEach(btn => {
    btn.addEventListener('click', () => { ensureAudio(); selectHero(btn.dataset.studioHero); sfx.crystal(4); });
  });

  $('btn-start-play').addEventListener('click', () => { ensureAudio(); resetRun('playing'); });
  $('btn-start-base').addEventListener('click', () => { ensureAudio(); openBaseModal('bestiary'); });
  $('btn-start-studio').addEventListener('click', () => { ensureAudio(); enterStudio(); });
  $('btn-replay').addEventListener('click', () => { ensureAudio(); resetRun('playing'); });
  if ($('btn-result-menu')) $('btn-result-menu').addEventListener('click', () => { ensureAudio(); resetRun('menu'); });
  $('btn-result-base').addEventListener('click', () => { ensureAudio(); openBaseModal('talents'); });
  $('btn-result-studio').addEventListener('click', () => { ensureAudio(); enterStudio(); });
  $('btn-base').addEventListener('click', () => { ensureAudio(); if (state.mode === 'base') closeBaseModal(); else openBaseModal('bestiary'); });
  $('btn-base-close').addEventListener('click', closeBaseModal);
  document.querySelectorAll('[data-base-tab]').forEach(btn => {
    btn.addEventListener('click', () => setBaseTab(btn.dataset.baseTab));
  });
  $('btn-control-mode').addEventListener('click', () => setControlMode(state.controlMode === 'auto' ? 'manual' : 'auto'));
  $('btn-studio').addEventListener('click', () => { if (state.mode === 'studio') resetRun('playing'); else enterStudio(); });
  $('btn-restart').addEventListener('click', () => resetRun('playing'));

  const togglePauseAction = () => {
    if (state.mode === 'playing') openPauseModal();
    else if (state.mode === 'paused') closePauseModal();
  };
  if ($('btn-pause')) $('btn-pause').addEventListener('click', togglePauseAction);
  if ($('btn-pause-quick')) $('btn-pause-quick').addEventListener('click', togglePauseAction);
  if ($('btn-pause-resume')) $('btn-pause-resume').addEventListener('click', closePauseModal);
  if ($('btn-pause-resume-x')) $('btn-pause-resume-x').addEventListener('click', closePauseModal);
  if ($('btn-pause-restart')) $('btn-pause-restart').addEventListener('click', () => { ensureAudio(); resetRun('playing'); });
  if ($('btn-pause-menu')) $('btn-pause-menu').addEventListener('click', () => resetRun('menu'));
  if ($('btn-pause-control')) {
    $('btn-pause-control').addEventListener('click', () => {
      setControlMode(state.controlMode === 'auto' ? 'manual' : 'auto');
      $('btn-pause-control').textContent = state.controlMode === 'auto' ? '操控：自动挥刀' : '操控：手动挥刀';
    });
  }

  const toggleSfxAction = () => {
    if (!Audio) return;
    Audio.setSfxEnabled(!Audio.isSfxEnabled());
    syncAudioButtons();
    if (Audio.isSfxEnabled()) { ensureAudio(); sfx.crystal(2); }
  };
  const toggleBgmAction = () => {
    if (!Audio) return;
    Audio.setBgmEnabled(!Audio.isBgmEnabled());
    syncAudioButtons();
    syncBgmState();
    if (Audio.isBgmEnabled()) ensureAudio();
  };
  $('btn-sound').addEventListener('click', toggleSfxAction);
  if ($('btn-bgm')) $('btn-bgm').addEventListener('click', toggleBgmAction);
  if ($('btn-pause-sfx')) $('btn-pause-sfx').addEventListener('click', toggleSfxAction);
  if ($('btn-pause-bgm')) $('btn-pause-bgm').addEventListener('click', toggleBgmAction);

  if ($('wuxing-bar')) $('wuxing-bar').addEventListener('click', openRecipeModal);
  if ($('btn-upgrade-recipes')) $('btn-upgrade-recipes').addEventListener('click', openRecipeModal);
  if ($('btn-recipe-close')) $('btn-recipe-close').addEventListener('click', closeRecipeModal);

  $('btn-reroll').addEventListener('click', () => {
    if (state.mode !== 'upgrade' || state.rerollsLeft <= 0) return;
    state.rerollsLeft--;
    state.banishMode = false;
    state.upgradeOffers = Upgrades.rollChoices(state.build, 3, heroCfg().element, state.heroId, state.banishedIds);
    drawUpgradeCards();
    sfx.crystal(3);
  });

  if ($('btn-banish-mode')) {
    $('btn-banish-mode').addEventListener('click', () => {
      if (state.mode !== 'upgrade') return;
      if (!state.banishMode && state.banishesLeft <= 0) return;
      state.banishMode = !state.banishMode;
      drawUpgradeCards();
      sfx.crystal(2);
    });
  }

  if ($('btn-skip-upgrade')) {
    $('btn-skip-upgrade').addEventListener('click', skipUpgrade);
  }

  $('slot-dash').addEventListener('click', triggerDash);
  $('slot-boom').addEventListener('click', triggerBoomerang);
  $('slot-punch').addEventListener('click', triggerFlamePunch);
  $('slot-ult').addEventListener('click', triggerUltimate);

  document.querySelectorAll('[data-studio-pose]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.studio.pose = btn.dataset.studioPose;
      document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b === btn));
    });
  });

  $('studio-cam-combat').addEventListener('click', () => {
    state.studio.closeup = false;
    $('studio-cam-combat').classList.add('is-active');
    $('studio-cam-close').classList.remove('is-active');
  });
  $('studio-cam-close').addEventListener('click', () => {
    state.studio.closeup = true;
    $('studio-cam-close').classList.add('is-active');
    $('studio-cam-combat').classList.remove('is-active');
  });
  $('studio-flip').addEventListener('click', () => { state.studio.facingSign *= -1; });

  $('studio-slash').addEventListener('click', () => {
    state.studio.pose = 'attack';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'attack'));
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    if (state.heroId === 'heixi') spawnLinearThrustVfx(0, 0, dir, 5.2, 1.4, '#45c8ff', '#ffffad');
    else if (state.heroId === 'dihu') spawnClawCrossVfx(0, 0, dir, 3.8, '#ffc145');
    else if (state.heroId === 'xueao') spawnSlashVfx(0, 0, dir, 4.4, 3.6, true);
    else spawnSlashVfx(0, 0, dir, 3.8, 2.2, true);
    heroGlow.intensity = 6; sfx.slash(2);
  });
  $('studio-boom').addEventListener('click', () => {
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    state.studio.pose = state.heroId === 'yanlong' ? 'attack' : state.heroId === 'xueao' ? 'punch' : 'bow';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === state.studio.pose));
    if (state.heroId === 'heixi') spawnRingVfx(0, 0, 5.2, '#45c8ff', 0.45);
    else if (state.heroId === 'dihu') spawnClawCrossVfx(0, 0, dir, 4.4, '#ffc145');
    else if (state.heroId === 'xueao') spawnRingVfx(0, 0, 4.4, '#ffe570', 0.45);
    else launchBoomerang(0, 0, dir, 1, true, state.heroId === 'fengying');
    sfx.boomerangThrow();
  });
  $('studio-punch').addEventListener('click', () => {
    state.studio.pose = 'punch';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'punch'));
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    if (state.heroId === 'dihu') {
      spawnFissureCanyonVfx(0, 0, dir, 7.5, 3.0);
      spawnEarthSpikeVfx(Math.cos(dir) * 2.2, 0, 1.0);
      spawnEarthSpikeVfx(Math.cos(dir) * 4.4, 0, 1.12);
    } else if (state.heroId === 'heixi') {
      spawnLinearThrustVfx(0, 0, dir, 6.8, 1.8, '#45c8ff', '#ffffb8');
      spawnFirePillarVfx(Math.cos(dir) * 3.8, 0, 1.9, '#45b8ff', '#e8fbff');
    } else if (state.heroId === 'xueao') {
      spawnSlashVfx(0, 0, dir, 5.2, 2.3, true, '#ffe570', '#ffffff');
      spawnFirePillarVfx(Math.cos(dir) * 2.2, 0, 1.8, '#ffe570', '#ffffff');
    } else spawnFlamePunchVfx(0, 0, dir, true);
    heroGlow.intensity = 7.2; sfx.flamePunch();
  });
  $('studio-bow-fire').addEventListener('click', () => {
    state.studio.pose = 'bow';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'bow'));
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    spawnRingVfx(state.studio.facingSign * 0.95, 0, 1.3, '#ffe066', 0.26, 1.15);
    [-0.18, 0, 0.18].forEach(off => {
      const a = dir + off;
      const g = new T.Group();
      g.position.set(state.studio.facingSign * 0.95, 1.15, 0);
      g.rotation.y = -a;
      const c1 = new T.ConeGeometry(0.14, 1.25, 8); c1.rotateZ(-Math.PI / 2);
      const m1 = new T.MeshBasicMaterial({ color: '#ffe570', transparent: true, opacity: 1 });
      g.add(new T.Mesh(c1, m1));
      scene.add(g);
      vfxList.push({ mesh: g, vx: Math.cos(a) * 14, vy: 0, vz: Math.sin(a) * 14, gravity: 0, life: 0.45, maxLife: 0.45, geos: [c1], mats: [m1] });
    });
    sfx.bow();
  });
  $('studio-ult').addEventListener('click', () => {
    state.studio.pose = 'ult';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'ult'));
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    spawnSealFloorVfx(0, 0, 6.2);
    spawnSealCardVfx(0, 0, state.studio.facingSign);
    if (state.heroId === 'dihu') spawnFissureCanyonVfx(0, 0, dir, 9.5, 3.6);
    else if (state.heroId === 'xueao') spawnSkyAxeCleaveVfx(0, 0, dir, 9.5, 3.8);
    else if (state.heroId === 'heixi') {
      spawnLinearThrustVfx(0, 0, dir, 9.0, 3.8, '#38b6ff', '#e8fbff');
      spawnFirePillarVfx(Math.cos(dir) * 4.2, 0, 2.6, '#38b6ff', '#e8fbff');
    } else if (state.heroId === 'fengying') {
      spawnPhantomDashLine(-3.2, -1.8, 3.2, 1.8, '#45c8ff');
      spawnPhantomDashLine(3.2, -1.8, -3.2, 1.8, '#45c8ff');
      spawnCrossSlashVfx(0, 0, 6.4);
    } else spawnCrossSlashVfx(0, 0, 6.4);
    sfx.ultBoom();
  });
  $('studio-flash').addEventListener('click', () => { state.player.flashTimer = 0.14; sfx.hit(false); });

  const STUDIO_MONSTERS = [
    { key: 'boss', label: '异能兽：黑魔兽', scale: 1.0 },
    { key: 'jiewang', label: '首领：界王兽', scale: 0.96 },
    { key: 'dark_yanlong', label: '宿敌：黑暗炎龙', scale: 0.68 },
    { key: 'brute', label: '异能兽：魔牛兽', scale: 0.65 },
    { key: 'shielder', label: '异能兽：岩石兽', scale: 0.58 },
    { key: 'ranger', label: '异能兽：魔蛛兽', scale: 0.55 },
    { key: 'splitter', label: '异能兽：恶参兽', scale: 0.52 },
    { key: 'grunt', label: '异能兽：鳄鱼兽', scale: 0.5 },
    { key: 'swarm', label: '异能兽：细菌兽', scale: 0.44 },
    { key: null, label: '隐藏对比怪物', scale: 1.0 }
  ];

  $('studio-dummy-toggle').addEventListener('click', () => {
    state.studio.dummyKindIdx = (state.studio.dummyKindIdx + 1) % STUDIO_MONSTERS.length;
    const item = STUDIO_MONSTERS[state.studio.dummyKindIdx];
    $('studio-dummy-toggle').textContent = item.label;
    if (!item.key) {
      state.studio.showDummy = false;
      studioDummy.root.visible = false;
      $('studio-dummy-toggle').classList.remove('is-active');
    } else {
      state.studio.showDummy = true;
      studioDummy.setTexture(sprites.enemies[item.key].idle);
      studioDummy.root.scale.setScalar(item.scale);
      studioDummy.root.visible = true;
      $('studio-dummy-toggle').classList.add('is-active');
    }
  });

  $('studio-scale').addEventListener('input', e => {
    state.heroScale = parseFloat(e.target.value);
    $('studio-scale-val').textContent = `${state.heroScale.toFixed(2)}×`;
  });

  const dropZone = $('studio-drop');
  const fileInput = $('studio-file-input');
  function handlePngFile(file) {
    if (!file) return;
    const pose = state.studio.pose;
    sprites.loadCustomHeroPng(state.heroId, pose, file, (_tex, name) => {
      $('studio-status').textContent = `已将「${name}」载入 ${heroCfg().name} [${pose}] 姿势，进入实战也会生效！`;
      sfx.crystal(4);
    });
  }
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', e => { handlePngFile(e.target.files[0]); fileInput.value = ''; });
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('is-dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('is-dragover'));
  dropZone.addEventListener('drop', e => { e.preventDefault(); dropZone.classList.remove('is-dragover'); handlePngFile(e.dataTransfer.files[0]); });
  $('studio-reset-art').addEventListener('click', () => { sprites.resetHeroPose(state.heroId, 'all'); $('studio-status').textContent = `已恢复 ${heroCfg().name} 默认 2.5 头身 Q 版立绘。`; });
  $('studio-go-play').addEventListener('click', () => { ensureAudio(); resetRun('playing'); });

  // ---- Resize & RAF Loop ----
  function handleResize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', handleResize);
  handleResize();

  // ---- Initialize Pack B: ERP Missions, 神山老人试炼碑 & Arena Environmental Props ----
  if (window.ArmorFieldEvents) {
    fieldEvents = window.ArmorFieldEvents.createFieldEvents({
      scene, World,
      getArena: () => arena,
      getArenaId: () => save.selectedArena || 'plaza',
      getState: () => state,
      getEnemies: () => enemies,
      getProjectiles: () => projectiles,
      spawnRingVfx, spawnSparks, spawnBurnZone, spawnCrystal, spawnFloatText,
      triggerChainLightning, damageEnemy, spawnEnemy, spawnSwarmCluster,
      spawnShadowRift, addEnergy, showToast, triggerBanner, openUpgradePanel,
      queueUpgrades(count, title) {
        if (count <= 0) return;
        state.pendingUpgrades = Math.max(0, count - 1);
        state.pendingUpgradeTitle = title;
        openUpgradePanel(title);
      },
      grantStone(n = 1) {
        state.sealedStones += n;
        state.runStonesBanked = (state.runStonesBanked || 0) + n;
        save.stones += n;
        Base.writeSave(save);
        syncStoneDisplays();
      },
      sfx,
      onPauseForShrine() {
        state.mode = 'shrine';
        keys.clear();
        mouse.down = false;
        syncBgmState();
      },
      onResumeFromShrine() {
        state.mode = 'playing';
        syncBgmState();
        canvas.focus({ preventScroll: true });
      }
    });
  }
  if ($('btn-shrine-trial')) $('btn-shrine-trial').addEventListener('click', () => { if (fieldEvents) fieldEvents.chooseShrineOption('trial'); });
  if ($('btn-shrine-bless')) $('btn-shrine-bless').addEventListener('click', () => { if (fieldEvents) fieldEvents.chooseShrineOption('bless'); });

  renderHeroStrip();
  selectHero('yanlong');
  renderArenaStrip();
  renderDifficultyStrip();
  syncStoneDisplays();
  syncAudioButtons();
  setControlMode('auto');
  syncHud();

  let lastTs = performance.now();
  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state.mode === 'playing') {
      updateCombat(dt);
      syncHud();
    }
    updateVisuals(dt, ts / 1000);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
