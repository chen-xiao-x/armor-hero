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
  const dueEventsScratch = [];
  const dmgTracker = Combat ? Combat.createDamageTracker() : null;
  let fieldEvents = null;

  // 同一帧内复用属性结果：避免 getStats() 每帧被多处调用反复新建对象
  let frameStamp = 0;
  let _statsCacheStamp = -1;
  let _statsCacheValue = null;
  function getStats() {
    if (_statsCacheStamp === frameStamp && _statsCacheValue) return _statsCacheValue;
    const s = Combat
      ? Combat.computeStats(heroCfg(), state.build, state, Base.getTalentBonuses(save, state.heroId), getComboTier())
      : {
          power: 1, slashPower: 1, haste: 1,
          cdMult: Math.max(0.95, 1.65 * (state.build.skillCdMult || 1)),
          area: 1, moveSpeed: heroCfg().speed,
          critChance: 0, critMult: 1.75, damageReduction: 0, energyMult: 1, magnetR: 5.4, passiveTier: 1,
          isOverclocked: false, overclockThreshold: 70, fusionMult: 1.0
        };
    if (fieldEvents) {
      const fb = fieldEvents.getBuffs();
      if (fb.powerMult !== 1) s.power = Math.min(Combat ? Combat.CAPS.power + 0.6 : 3.8, s.power * fb.powerMult);
      if (fb.moveMult !== 1) s.moveSpeed *= fb.moveMult;
      if (fb.hasteMult !== 1) s.haste = Math.max(0.45, s.haste * fb.hasteMult);
    }
    _statsCacheStamp = frameStamp;
    _statsCacheValue = s;
    return s;
  }

  // 分技能冷却系数（合计封顶 35%）
  function skillCdFactor(kind) {
    return 1 - (Upgrades.getCooldownCut ? Upgrades.getCooldownCut(state.build, kind) : 0);
  }

  function invalidateStatsCache() { _statsCacheStamp = -1; }

  const save = Base.loadSave();

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ARENA_RADIUS = World.WORLD_HALF;
  const BOSS_SPAWN_TIME = 150;
  // 极端战况兜底上限（正常波次远达不到，仅防长局/叠层异常膨胀）
  const ENEMY_HARD_CAP = 48;
  const MAX_ENEMY_PROJECTILES = 90;
  const MAX_HAZARDS = 6;
  const MAX_BURN_ZONES = 10;

  // ---- 统一从 ArmorCombat.CAPS 读取数值上限，避免多套上限冲突 ----
  const COMBAT_CAPS = (Combat && Combat.CAPS) || {
    power: 1.95,
    hasteFloor: 0.78,
    area: 1.48,
    damageReduction: 0.38,
    activeArmorDrCap: 0.70,
    shieldCdFloor: 7.0,
    shieldAbsorbBase: 36,
    shieldAbsorbPerRank: 12
  };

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
    victory() { if (Audio) Audio.sfx.victory(); },
    emperorShield() { if (Audio && Audio.sfx.emperorShield) Audio.sfx.emperorShield(); },
    emperorLaser() { if (Audio && Audio.sfx.emperorLaser) Audio.sfx.emperorLaser(); },
    emperorSpear(idx = 0) { if (Audio && Audio.sfx.emperorSpear) Audio.sfx.emperorSpear(idx); },
    emperorFiveSaints(idx = 0) { if (Audio && Audio.sfx.emperorFiveSaints) Audio.sfx.emperorFiveSaints(idx); },
    emperorFinalSlash() { if (Audio && Audio.sfx.emperorFinalSlash) Audio.sfx.emperorFinalSlash(); },
    henshinLock() { if (Audio && Audio.sfx.henshinLock) Audio.sfx.henshinLock(); },
    henshinBeam() { if (Audio && Audio.sfx.henshinBeam) Audio.sfx.henshinBeam(); },
    henshinComplete(heroId) { if (Audio && Audio.sfx.henshinComplete) Audio.sfx.henshinComplete(heroId || (state ? state.heroId : 'yanlong')); }
  };

  function syncAudioButtons() {
    const sfxOn = Audio ? Audio.isSfxEnabled() : true;
    const bgmOn = Audio ? Audio.isBgmEnabled() : true;
    if ($('btn-sound')) $('btn-sound').textContent = sfxOn ? '音效开' : '音效关';
    if ($('btn-bgm')) $('btn-bgm').textContent = bgmOn ? '音乐开' : '音乐关';
    if ($('btn-pause-sfx')) $('btn-pause-sfx').textContent = sfxOn ? '音效：开' : '音效：关';
    if ($('btn-pause-bgm')) $('btn-pause-bgm').textContent = bgmOn ? '音乐：开' : '音乐：关';
  }

  let _lastBgmMode = '';
  let _lastBgmMuffled = false;
  function resolveDynamicBgmMode() {
    if (state.mode === 'menu' || state.mode === 'base' || state.mode === 'studio') {
      if (state.mode === 'base' && modeBeforeBase === 'playing') return state.bossSpawned ? 'boss' : 'combat';
      return 'lobby';
    }
    if (state.mode === 'ended') return 'idle';
    const hpRatio = state.maxHp > 0 ? (state.hp / state.maxHp) : 1;
    if (state.emperorActive || state.bossSealMode) return 'climax';
    if (state.bossSpawned && state.bossRef && state.bossRef.hp > 0) {
      return state.bossRef.phase2 ? 'climax' : 'boss';
    }
    if (hpRatio <= 0.30) return 'crisis';
    const aliveCount = enemies.length;
    const hasElite = enemies.some(e => e.isElite && e.hp > 0);
    if (state.eclipseTimer > 0 || hasElite || aliveCount >= 18) return 'intense';
    return 'combat';
  }

  function syncBgmState() {
    if (!Audio) return;
    const targetMode = resolveDynamicBgmMode();
    const muffled = state.mode === 'paused' || state.mode === 'upgrade' || state.mode === 'recipe'
      || (state.mode === 'base' && modeBeforeBase === 'playing')
      || state.zenTimer > 0 || (state.zenSlowTimer || 0) > 0;
    if (targetMode === _lastBgmMode && muffled === _lastBgmMuffled) return;
    _lastBgmMode = targetMode;
    _lastBgmMuffled = muffled;
    Audio.setBgmState(targetMode, muffled);
  }

  // ---- Three.js Scene Setup ----
  const _isCoarsePtr = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const renderer = new T.WebGLRenderer({ canvas, antialias: !_isCoarsePtr, powerPreference: 'high-performance' });
  // Keep touch devices within a predictable fill-rate budget. High-DPI phones
  // otherwise render several million extra pixels every frame with little
  // visible benefit on a moving game scene.
  renderer.setPixelRatio(Math.min(_isCoarsePtr ? 1.25 : 2, window.devicePixelRatio || 1));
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

  // ---- Dynamic 4-Theme Open-World 3D Arena Builder (3 Story Chapters + Standalone Shenshan Cloud-Sea Arena!) ----
  let arena = null;
  let currentArenaThemeId = null;
  let shenshanNpcRig = null;
  let shenshanNpcHalo = null;
  function switchArena(arenaId, persist = true) {
    const targetId = arenaId === 'virtual_room'
      ? 'virtual_room'
      : ((Base.ARENAS.find(a => a.id === arenaId) || Base.ARENAS[0]).id);
    if (arena && arena.dispose) arena.dispose();
    arena = World.buildWorld(scene, renderer, hemiLight, moonLight, targetId);
    currentArenaThemeId = targetId;
    if (persist) {
      save.selectedArena = targetId;
      Base.writeSave(save);
    }
    if (shenshanNpcRig) {
      shenshanNpcRig.root.visible = targetId === 'virtual_room' && state.trialStage !== 3;
    }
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

  // ---- HD-2D Standee Rig (Real Pose-Silhouette Cast Shadow + 2.5D Edge Depth + Backlight Rim) ----
  const ARENA_HD2D_LIGHT = {
    plaza:        { sunX: 0.22, sunZ: -0.28, castOpacity: 0.30, tint: '#ffffff' },
    harbor:       { sunX: -0.32, sunZ: 0.24, castOpacity: 0.34, tint: '#fff5e6' },
    ruin:         { sunX: 0.24, sunZ: -0.22, castOpacity: 0.36, tint: '#f2ebff' },
    virtual_room: { sunX: 0.08, sunZ: -0.26, castOpacity: 0.26, tint: '#f3fcff' }
  };
  function getArenaLightCfg() {
    return ARENA_HD2D_LIGHT[currentArenaThemeId] || ARENA_HD2D_LIGHT.plaza;
  }

  function createBillboardRig(tex, height = 2.55, shadowRadius = 0.8, opts = {}) {
    const root = new T.Group();
    const shadow = new T.Mesh(shadowGeo, shadowMatBase.clone());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.024;
    shadow.scale.set(shadowRadius, shadowRadius * 0.62, 1);
    root.add(shadow);

    const geo = new T.PlaneGeometry(height, height);
    geo.translate(0, height * 0.44, 0);

    // 1. Real Projected Pose-Silhouette Cast Shadow on the 3D Arena Floor!
    const castShadowMat = new T.MeshBasicMaterial({
      map: tex,
      color: '#070b16',
      transparent: true,
      alphaTest: 0.36,
      opacity: 0.30,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      fog: false
    });
    const castShadow = new T.Mesh(geo, castShadowMat);
    castShadow.rotation.x = -Math.PI / 2;
    castShadow.position.set(0.18, 0.032, -0.22);
    castShadow.scale.set(1, 0.56, 1);
    root.add(castShadow);

    // 2. Subtle 2.5D Sculpted Standee Depth Edge (eliminates paper-thin look during leans/turns)
    let depthMesh = null;
    let depthMat = null;
    if (opts.standeeDepth) {
      depthMat = new T.MeshBasicMaterial({
        map: tex,
        color: '#090e1a',
        transparent: false,
        alphaTest: 0.42,
        side: T.DoubleSide,
        depthWrite: true,
        toneMapped: false,
        fog: false
      });
      depthMesh = new T.Mesh(geo, depthMat);
      depthMesh.rotation.x = -0.36;
      depthMesh.position.set(-0.026, -0.012, -0.048);
      root.add(depthMesh);
    }

    // 3. Dynamic Tokusatsu Backlight Rim Aura (strictly behind opaque sprite so it never washes out armor on mobile GPUs)
    let rimMesh = null;
    let rimMat = null;
    if (opts.rimColor) {
      rimMat = new T.MeshBasicMaterial({
        map: tex,
        color: opts.rimColor,
        transparent: true,
        alphaTest: 0.32,
        opacity: opts.rimOpacity ?? 0.22,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        fog: false
      });
      rimMesh = new T.Mesh(geo, rimMat);
      rimMesh.rotation.x = -0.36;
      rimMesh.position.set(0, 0.012, -0.11);
      rimMesh.renderOrder = 2;
      root.add(rimMesh);
    }

    // Main sprite uses opaque alpha-cutout + toneMapped:false + fog:false for 100% vivid SVG armor colors on PC & mobile
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: false,
      alphaTest: 0.42,
      side: T.DoubleSide,
      depthWrite: true,
      toneMapped: false,
      fog: false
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
      depthWrite: false,
      toneMapped: false,
      fog: false
    });
    const flashMesh = new T.Mesh(geo, flashMat);
    flashMesh.rotation.x = -0.36;
    flashMesh.position.z = 0.036;
    flashMesh.renderOrder = 4;
    flashMesh.visible = false;
    root.add(flashMesh);

    const extraDisposables = [];

    return {
      root, sprite, flashMesh, depthMesh, rimMesh, castShadow, shadow,
      mat, flashMat, depthMat, rimMat, castShadowMat, geo, baseHeight: height,
      trackDisposable(obj) {
        if (obj && typeof obj.dispose === 'function') extraDisposables.push(obj);
      },
      setTexture(newTex) {
        if (mat.map !== newTex) {
          mat.map = newTex; mat.needsUpdate = true;
          flashMat.map = newTex; flashMat.needsUpdate = true;
          castShadowMat.map = newTex; castShadowMat.needsUpdate = true;
          if (depthMat) { depthMat.map = newTex; depthMat.needsUpdate = true; }
          if (rimMat) { rimMat.map = newTex; rimMat.needsUpdate = true; }
        }
      },
      setRimColor(hex) {
        if (rimMat) rimMat.color.set(hex);
      },
      syncPose({ x = 0, y = 0, z = 0, sx = 1, sy = 1, rotX = -0.36, rotY = 0, rotZ = 0, flash = 0, rimOpacity = 0.2, jumpY = 0 }) {
        const lcfg = getArenaLightCfg();
        const airShrink = 1 / (1 + jumpY * 0.30);
        mat.color.set(lcfg.tint);

        sprite.position.set(x, y, z);
        sprite.scale.set(sx, sy, 1);
        sprite.rotation.set(rotX, rotY, rotZ);

        const hasFlash = flash > 0.005;
        flashMesh.visible = hasFlash;
        if (hasFlash) {
          flashMesh.position.set(x, y, z + 0.036);
          flashMesh.scale.set(sx, sy, 1);
          flashMesh.rotation.set(rotX, rotY, rotZ);
          flashMat.opacity = flash;
        }

        if (depthMesh) {
          depthMesh.position.set(x - 0.026 * (sx >= 0 ? 1 : -1), y - 0.012, z - 0.048);
          depthMesh.scale.set(sx * 1.012, sy * 1.008, 1);
          depthMesh.rotation.set(rotX, rotY, rotZ);
        }
        if (rimMesh && rimMat) {
          rimMesh.position.set(x, y + 0.014, z - 0.11);
          rimMesh.scale.set(sx * 1.052, sy * 1.042, 1);
          rimMesh.rotation.set(rotX, rotY, rotZ);
          rimMat.opacity = rimOpacity;
        }

        // Project real pose silhouette flat on the ground along arena sun vector!
        const lift = 1 + jumpY * 0.55;
        castShadow.position.set(x + lcfg.sunX * lift, 0.032, z + lcfg.sunZ * lift);
        castShadow.scale.set(sx * airShrink, Math.abs(sy) * 0.56 * airShrink, 1);
        castShadow.rotation.set(-Math.PI / 2, 0, -rotZ * 0.55 - lcfg.sunX * 0.35);
        castShadowMat.opacity = lcfg.castOpacity * airShrink;
      },
      dispose() {
        geo.dispose(); mat.dispose(); flashMat.dispose(); castShadowMat.dispose();
        if (depthMat) depthMat.dispose();
        if (rimMat) rimMat.dispose();
        shadow.material.dispose();
        for (const d of extraDisposables) {
          if (d && typeof d.dispose === 'function') d.dispose();
        }
        extraDisposables.length = 0;
      }
    };
  }

  const heroRig = createBillboardRig(sprites.hero.idle, 2.55, 0.8, {
    standeeDepth: true,
    rimColor: '#ff7b33',
    rimOpacity: 0.24
  });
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

  // Standalone Master Shenshan 3D NPC sitting on the North Cloud-Sea Jade Dais in virtual_room!
  if (sprites.enemies && sprites.enemies.shenshan_master) {
    shenshanNpcRig = createBillboardRig(sprites.enemies.shenshan_master.idle, 3.45, 1.25, {
      standeeDepth: true,
      rimColor: '#fde047',
      rimOpacity: 0.24
    });
    shenshanNpcRig.root.position.set(0, 1.22, -23.5);
    const haloGeo = new T.RingGeometry(1.5, 1.85, 36);
    const haloMat = new T.MeshBasicMaterial({
      color: '#fde047', transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    shenshanNpcHalo = new T.Mesh(haloGeo, haloMat);
    shenshanNpcHalo.rotation.x = -Math.PI / 2;
    shenshanNpcHalo.position.y = 0.08;
    shenshanNpcRig.root.add(shenshanNpcHalo);
    shenshanNpcRig.root.visible = currentArenaThemeId === 'virtual_room';
    scene.add(shenshanNpcRig.root);
  }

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

  // 3D Rotating Emperor Five-Element Taiji Aurora Shield Dome (帝皇 E · 五行太极极光护盾穹顶!)
  const emperorDome = (Vfx && Vfx.createEmperorTaijiDome) ? Vfx.createEmperorTaijiDome() : null;
  if (emperorDome) scene.add(emperorDome.group);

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
  const studioDummy = createBillboardRig(sprites.enemies.boss.idle, 4.1, 1.4, {
    standeeDepth: true,
    rimColor: '#ff3b6b',
    rimOpacity: 0.22
  });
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
  const earthFissures = [];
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
  const fallingSpears = [];   // 帝皇 Q/R 从天贯地的 3D 五行圣枪（实战与检视台通用！）
  const emperorSealFlights = []; // R 必杀帖由铠甲人向五行星位飞出（3D GLSL 全息符门）
  const emperorDragonEffects = []; // 五行合一后的 3D 帝皇光龙虚影俯冲演出
  const shaderVfxPool = []; // 托管 3D GLSL Shader 特效池（战戟虚影 / FBM 斩击弧 / 马赫锥 / SDF 符文环）
  const delayedEvents = []; // 帧同步定时事件队列（重开自动清空，杜绝泄露）
  const studioDelayedEvents = []; // 角色检视台专属多段技能演出队列

  function addShaderVfx({ obj, geos = [], mats = [], life = 0.5, update = null }) {
    scene.add(obj);
    shaderVfxPool.push({ obj, geos, mats, age: 0, life, update });
  }

  function spawnEmperorRunicRing(x, z, startRadius, endRadius, color = '#f5b82e', life = 0.45, order = 5.0, y = 0.10, normalBlend = true) {
    if (!Vfx || !Vfx.createRunicRingMaterial) {
      spawnRingVfx(x, z, endRadius * 0.5, color, life);
      return;
    }
    const geo = new T.PlaneGeometry(2.0, 2.0);
    const mat = Vfx.createRunicRingMaterial(color, order, normalBlend);
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startRadius);
    addShaderVfx({
      obj: mesh, geos: [geo], mats: [mat], life,
      update(dt, age, t) {
        const ease = 1 - Math.pow(1 - t, 3);
        mesh.scale.setScalar(startRadius + (endRadius - startRadius) * ease);
        mat.uniforms.uTime.value += dt * 2.4;
        mat.uniforms.uFlash.value = Math.max(0, 1 - t * 2.4);
        mat.uniforms.uOpacity.value = (t < 0.22 ? t / 0.22 : 1 - (t - 0.22) / 0.78) * 0.94;
      }
    });
  }

  function scheduleEvent(delay, fn, realTime = false) {
    delayedEvents.push({ timer: delay, fn, realTime });
  }

  function scheduleCinematic(delay, fn, isStudioPreview = false) {
    if (isStudioPreview) studioDelayedEvents.push({ timer: delay, fn });
    else delayedEvents.push({ timer: delay, fn, realTime: true });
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
    const emperorSlash = state.heroId === 'emperor';
    const swingDir = (state.comboStage % 2 === 0) ? 1 : -1;
    const size = radius * 2.18;
    const outerColor = colorOverride || (heavy ? cfg.accentColor : cfg.slashColor);
    const innerColor = coreOverride || cfg.slashCore;
    const key = `slash|${outerColor}|${innerColor}|${emperorSlash ? 'n' : 'a'}`;
    const fx = acquirePooledFx(key, () => {
      const group = new T.Group();
      const outerMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.slashArc : null,
        color: outerColor,
        transparent: true, opacity: 0.96, side: T.DoubleSide,
        blending: emperorSlash ? T.NormalBlending : T.AdditiveBlending, depthWrite: false
      });
      const outer = new T.Mesh(sharedFxQuadGeo, outerMat);
      outer.rotation.x = -Math.PI / 2;
      group.add(outer);

      const innerMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.slashArc : null,
        color: innerColor,
        transparent: true, opacity: heavy ? 0.98 : 0.84, side: T.DoubleSide,
        blending: emperorSlash ? T.NormalBlending : T.AdditiveBlending, depthWrite: false
      });
      const inner = new T.Mesh(sharedFxQuadGeo, innerMat);
      inner.rotation.x = -Math.PI / 2;
      inner.position.y = 0.05;
      group.add(inner);
      return { mesh: group, mats: [outerMat, innerMat], outer, inner };
    });
    const group = fx.mesh;
    group.position.set(x, 0.78, z);
    group.rotation.y = -angle - swingDir * 0.42;
    group.scale.setScalar(0.72);
    fx.outer.scale.set(size, swingDir < 0 ? -size : size, 1);
    fx.inner.scale.set(size * 0.96, swingDir < 0 ? -size * 0.96 : size * 0.96, 1);
    fx.inner.rotation.z = swingDir * 0.1;
    fx.inner.position.y = 0.05;

    scene.add(group);
    vfxList.push({
      mesh: group, life: heavy ? 0.25 : 0.18, maxLife: heavy ? 0.25 : 0.18,
      spinSpeed: swingDir * (heavy ? 6.2 : 5.2), scaleStart: 0.72, scaleEnd: 1.16,
      fadeOpacities: emperorSlash ? [0.8, 0.5] : undefined,
      mats: fx.mats, geos: [], poolKey: key
    });
  }

  function spawnRingVfx(x, z, radius, color, life = 0.34, y = 0.08) {
    const emperorRing = state.heroId === 'emperor';
    const size = radius * 2.15;
    const key = `ring|${color}|${emperorRing ? 'n' : 'a'}`;
    const fx = acquirePooledFx(key, () => {
      const mat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.shockRing : null,
        color, transparent: true, opacity: emperorRing ? 0.68 : 0.8, side: T.DoubleSide,
        blending: emperorRing ? T.NormalBlending : T.AdditiveBlending, depthWrite: false
      });
      const mesh = new T.Mesh(sharedFxQuadGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      return { mesh, mats: [mat] };
    });
    const mesh = fx.mesh;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size * 0.3);
    scene.add(mesh);
    vfxList.push({
      mesh, life, maxLife: life, spinSpeed: 0, spinZ: 1.8,
      scaleStart: 0.3 * size, scaleEnd: 1.08 * size,
      fadeOpacity: emperorRing ? 0.68 : 0.8, mats: fx.mats, geos: [], poolKey: key
    });
  }

  function spawnSealCardVfx(x, z, facingSign, isCapture = false) {
    const isEmpCard = !isCapture && state.heroId === 'emperor';
    const geo = new T.PlaneGeometry(isCapture ? 1.55 : isEmpCard ? 2.45 : 1.85, isCapture ? 2.3 : isEmpCard ? 3.65 : 2.75);
    const cardTex = isCapture ? sprites.sealCaptureCard : (sprites.heroSealCards[state.heroId] || sprites.sealCard);
    const mat = new T.MeshBasicMaterial({
      map: cardTex,
      transparent: true, opacity: isEmpCard ? 0.82 : 0.98, side: T.DoubleSide, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x + (isCapture ? 0 : isEmpCard ? -facingSign * 0.45 : facingSign * 1.45), isCapture ? 1.85 : isEmpCard ? 2.45 : 1.62, z + (isEmpCard ? -0.95 : 0.55));
    mesh.rotation.set(-0.22, isCapture ? 0 : isEmpCard ? 0 : -facingSign * 0.22, 0);
    scene.add(mesh);
    vfxList.push({
      mesh, life: isCapture ? 0.62 : isEmpCard ? 1.25 : 0.72, maxLife: isCapture ? 0.62 : isEmpCard ? 1.25 : 0.72,
      spinSpeed: 0, scaleStart: 0.45, scaleEnd: isEmpCard ? 1.36 : 1.28,
      isSealCard: true, sealOpacity: isEmpCard ? 0.82 : 0.96, mats: [mat], geos: [geo]
    });
  }

  function spawnEmperorSaintSealFlight(index, startX, startZ, targetX, targetZ, isStudioPreview = false, corridorAngle = 0) {
    if (Vfx && Vfx.createEmperorSealGate) {
      const gate = Vfx.createEmperorSealGate(index, isStudioPreview ? 0.92 : 1.12);
      gate.group.position.set(startX, 1.38, startZ);
      // Slight tilt toward the elevated isometric camera so sacred calligraphy & SDF runic ring stay crisp
      gate.group.rotation.set(-0.22, 0, 0);
      gate.group.scale.setScalar(0.58);
      gate.update(0, 0.08, 0.55, 0.0, 0.96);
      scene.add(gate.group);
      emperorSealFlights.push({
        group: gate.group, geos: gate.geos, mats: gate.mats, gate,
        index, color: gate.color, corridorAngle,
        startX, startZ, targetX, targetZ,
        startY: 1.38, targetY: isStudioPreview ? 2.02 : 2.18,
        age: 0, flight: 0.30, hold: 1.12, life: 1.82,
        flash: 0.55, dissolve: 0.0, pierced: false, pierceAge: 0
      });
      return;
    }
    const texture = vfxTex && vfxTex.emperorSaintSeals ? vfxTex.emperorSaintSeals[index % 5] : null;
    const geo = new T.PlaneGeometry(isStudioPreview ? 0.82 : 1.02, isStudioPreview ? 1.25 : 1.55);
    const mat = new T.MeshBasicMaterial({
      map: texture, color: '#ffffff', transparent: true, opacity: 0.92,
      side: T.DoubleSide, depthWrite: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(startX, 1.85, startZ);
    mesh.rotation.set(-0.18, 0, 0);
    mesh.scale.setScalar(0.52);
    scene.add(mesh);
    emperorSealFlights.push({
      mesh, geo, mat, index, startX, startZ, targetX, targetZ,
      startY: 1.45, targetY: 2.05,
      age: 0, flight: 0.34, hold: 1.02, life: 1.68
    });
  }

  function igniteEmperorSealGate(index, boost = 1.0) {
    for (let i = emperorSealFlights.length - 1; i >= 0; i--) {
      const seal = emperorSealFlights[i];
      if (seal.index === index && !seal.pierced) {
        seal.flash = Math.max(seal.flash || 0, boost);
        break;
      }
    }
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

  // 闪电配色：白芯固定，外沿按英雄五行取色（雪獒金雷、帝皇白金）
  function heroBoltColor() {
    const hid = state.emperorActive ? 'emperor' : state.heroId;
    return ({
      yanlong: '#ff7a3d',
      fengying: '#5ff0b4',
      heixi: '#5cc8ff',
      dihu: '#f5a623',
      xueao: '#ffe570',
      emperor: '#fff3b0'
    })[hid] || '#ffe570';
  }

  function spawnLightningBolt(x1, z1, x2, z2, color = null, width = 0.24) {
    const boltColor = color || heroBoltColor();
    if (Vfx && Vfx.createLightningRibbon) {
      const bolt = Vfx.createLightningRibbon(x1, z1, x2, z2, boltColor, width);
      scene.add(bolt.group);
      vfxList.push({
        mesh: bolt.group, life: 0.26, maxLife: 0.26, spinSpeed: 0, scaleStart: 1.14, scaleEnd: 1.0,
        mats: bolt.mats, geos: bolt.geos, fadeOpacities: [0.36, 0.92, 1.0]
      });
      // 命中反馈：落点冲击环 + 白色火花（受击闪白由 damageEnemy 负责）
      spawnRingVfx(x2, z2, 1.15, boltColor, 0.2);
      spawnSparks(x2, z2, '#ffffff', 4);
      return;
    }
    const pts = [new T.Vector3(x1, 1.05, z1), new T.Vector3(x2, 1.05, z2)];
    const geo = new T.BufferGeometry().setFromPoints(pts);
    const mat = new T.LineBasicMaterial({ color: boltColor, transparent: true, opacity: 1 });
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
    if (jumped > 0) {
      playTone(980, 420, 0.11, 'sawtooth', 0.05);
      state.shake = Math.max(state.shake, 0.08 + Math.min(0.12, jumped * 0.03));
    }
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
    const cleanPillar = state.heroId === 'emperor' || state.heroId === 'dihu' || state.heroId === 'xueao';
    const height = cleanPillar ? 3.4 : 5.8;
    const group = new T.Group();
    group.position.set(x, 0, z);
    const mats = [], geos = [];

    const colGeo = new T.CylinderGeometry(radius * 0.48, radius * 0.78, height, 20, 1, true);
    colGeo.translate(0, height * 0.5, 0);
    const colMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: outerColor || cfg.slashColor, transparent: true, opacity: cleanPillar ? 0.46 : 0.88,
      side: T.DoubleSide, blending: cleanPillar ? T.NormalBlending : T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(colGeo, colMat));
    mats.push(colMat); geos.push(colGeo);

    const innerGeo = new T.CylinderGeometry(radius * 0.20, radius * 0.34, height * 0.88, 14, 1, true);
    innerGeo.translate(0, height * 0.44, 0);
    const innerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: innerColor || cfg.slashCore, transparent: true, opacity: cleanPillar ? 0.52 : 0.95,
      side: T.DoubleSide, blending: cleanPillar ? T.NormalBlending : T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(innerGeo, innerMat));
    mats.push(innerMat); geos.push(innerGeo);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.38, maxLife: 0.38, spinSpeed: 5.5, scaleStart: 0.65, scaleEnd: 1.12,
      fadeOpacities: cleanPillar ? [0.46, 0.52] : undefined,
      mats, geos
    });
    spawnRingVfx(x, z, radius * 1.25, outerColor || cfg.glowColor, 0.32);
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
    group.position.set(x, 0.16, z);
    group.rotation.y = -angle;
    const outerGeo = new T.PlaneGeometry(length, width * 1.12);
    outerGeo.translate(length * 0.46, 0, 0);
    const outerMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.beamSlash : null,
      color: '#f5b82e', transparent: true, opacity: 0.74, side: T.DoubleSide, depthWrite: false
    });
    const m1 = new T.Mesh(outerGeo, outerMat);
    m1.rotation.x = -Math.PI / 2;
    group.add(m1);

    const coreGeo = new T.PlaneGeometry(length * 1.02, width * 0.38);
    coreGeo.translate(length * 0.46, 0, 0);
    const coreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.beamSlash : null,
      color: '#fff8d6', transparent: true, opacity: 0.86, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const m2 = new T.Mesh(coreGeo, coreMat);
    m2.rotation.x = -Math.PI / 2;
    m2.position.y = 0.03;
    group.add(m2);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.52, maxLife: 0.52, spinSpeed: 0, scaleStart: 0.62, scaleEnd: 1.12,
      fadeOpacities: [0.74, 0.86],
      mats: [outerMat, coreMat], geos: [outerGeo, coreGeo]
    });
  }

  // ---- Bespoke Emperor Armor Five-Element Cinematic VFX Suite (帝皇侠专属电影级特效组!) ----
  const EMPEROR_FIVE_SAINTS = [
    { key: 'metal', char: '金', seal: '金 · 震雷圣印', color: '#ffe066', core: '#ffffff' },
    { key: 'wood',  char: '木', seal: '木 · 穿风圣印', color: '#36dfa0', core: '#e8fff5' },
    { key: 'water', char: '水', seal: '水 · 狂瀑圣印', color: '#42b8ff', core: '#e8faff' },
    { key: 'fire',  char: '火', seal: '火 · 封魔圣印', color: '#ff5238', core: '#fff2cc' },
    { key: 'earth', char: '土', seal: '土 · 裂地圣印', color: '#f5a623', core: '#fff8d6' }
  ];

  // Thick 3D dual-plane Aurora Laser / Gold-Lightning Warp Beam
  function spawnEmperorAuroraBeam(x1, z1, x2, z2, color = '#ffe066', width = 1.15, life = 0.42, yH = 1.02) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;
    const ang = Math.atan2(dz, dx);
    const group = new T.Group();
    group.position.set((x1 + x2) * 0.5, yH, (z1 + z2) * 0.5);
    group.rotation.y = -ang;
    const geos = [], mats = [];

    const beamTex = vfxTex ? vfxTex.emperorBeam : null;
    const outerGeo = new T.PlaneGeometry(len + 0.3, width * 1.05);
    const outerMat = new T.MeshBasicMaterial({
      map: beamTex, color, transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const mHoriz = new T.Mesh(outerGeo, outerMat);
    mHoriz.rotation.x = -Math.PI / 2;
    group.add(mHoriz);
    const mVert = new T.Mesh(outerGeo, outerMat);
    group.add(mVert);
    geos.push(outerGeo); mats.push(outerMat);

    const coreGeo = new T.PlaneGeometry(len + 0.24, width * 0.2);
    const coreMat = new T.MeshBasicMaterial({
      color: '#fff3ce', transparent: true, opacity: 0.84, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const cHoriz = new T.Mesh(coreGeo, coreMat);
    cHoriz.rotation.x = -Math.PI / 2;
    cHoriz.position.y = 0.04;
    group.add(cHoriz);
    const cVert = new T.Mesh(coreGeo, coreMat);
    group.add(cVert);
    geos.push(coreGeo); mats.push(coreMat);

    // Impact starburst flare at destination endpoint
    const flareGeo = new T.PlaneGeometry(width * 1.28, width * 1.28);
    const flareMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.sparkStar : null,
      color: '#fff0bd', transparent: true, opacity: 0.7, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const flare = new T.Mesh(flareGeo, flareMat);
    flare.position.set(len * 0.5, 0.05, 0);
    flare.rotation.x = -Math.PI * 0.35;
    group.add(flare);
    geos.push(flareGeo); mats.push(flareMat);

    scene.add(group);
    vfxList.push({
      mesh: group, life, maxLife: life, spinSpeed: 0, scaleStart: 0.96, scaleEnd: 1.06,
      fadeOpacities: [0.56, 0.78, 0.62], mats, geos
    });
  }

  function spawnEmperorGoldenDragon(x, z, angle, distance, isStudioPreview = false) {
    if (Vfx && Vfx.createEmperorDragonPhantom) {
      const baseScale = isStudioPreview ? 0.84 : 1.08;
      const phantom = Vfx.createEmperorDragonPhantom(1.0);
      phantom.group.position.set(x, 2.08, z);
      phantom.group.rotation.y = -angle;
      phantom.group.scale.setScalar(baseScale * 0.28);
      phantom.update(0, 0.98);
      scene.add(phantom.group);
      emperorDragonEffects.push({
        group: phantom.group, geos: phantom.geos, mats: phantom.mats, phantom,
        x, z, angle, distance, elapsed: 0, growTime: 0.20, travelTime: 0.82, life: 1.18,
        isStudioPreview, baseScale, wakeTimer: 0
      });
      return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
    }
    const tex = vfxTex && vfxTex.emperorDragonSilhouette;
    const length = isStudioPreview ? 9.2 : 12.8;
    const height = isStudioPreview ? 2.25 : 3.1;
    if (!tex) return null;

    const group = new T.Group();
    const haloGeo = new T.PlaneGeometry(length, height * 1.5);
    const haloMat = new T.MeshBasicMaterial({
      map: tex, color: '#f6bd3c', transparent: true, opacity: 0.32,
      side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.position.z = -0.035;
    group.add(halo);

    const bodyGeo = new T.PlaneGeometry(length, height);
    const bodyMat = new T.MeshBasicMaterial({
      map: tex, color: '#ffffff', transparent: true, opacity: 0.98,
      side: T.DoubleSide, depthWrite: false
    });
    const body = new T.Mesh(bodyGeo, bodyMat);
    body.position.z = 0.015;
    group.add(body);

    const edgeGeo = new T.PlaneGeometry(length * 0.99, height * 0.8);
    const edgeMat = new T.MeshBasicMaterial({
      map: tex, color: '#ffe8a0', transparent: true, opacity: 0.32,
      side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const edge = new T.Mesh(edgeGeo, edgeMat);
    edge.position.z = 0.045;
    group.add(edge);

    group.position.set(x, 2.05, z);
    group.rotation.y = -angle;
    group.scale.set(0.14, 0.14, 0.14);
    scene.add(group);
    emperorDragonEffects.push({
      group, geos: [haloGeo, bodyGeo, edgeGeo], mats: [haloMat, bodyMat, edgeMat],
      x, z, angle, distance, elapsed: 0, growTime: 0.22, travelTime: 0.82, life: 1.12,
      isStudioPreview, baseScale: isStudioPreview ? 0.72 : 0.95
    });
    return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
  }

  // Upgraded E Counter: Razor-Sharp High-Contrast Five-Element Aurora Sword-Wave (月牙极光剑气 — 深墨描边 + 饱和元素刃 + 弯弧追踪!)
  function spawnEmperorShieldShard(x1, z1, x2, z2, color = '#f5b82e') {
    const group = new T.Group();
    group.position.set(x1, 1.18, z1);
    const waveTex = vfxTex ? vfxTex.emperorSwordWave : null;
    const geos = [], mats = [];

    const mainGeo = new T.PlaneGeometry(1.95, 2.25);
    const mainMat = new T.MeshBasicMaterial({
      map: waveTex, color, transparent: true, opacity: 0.98,
      side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const mainBlade = new T.Mesh(mainGeo, mainMat);
    mainBlade.rotation.x = -Math.PI * 0.42;
    group.add(mainBlade);
    geos.push(mainGeo); mats.push(mainMat);

    // Crisp angled vertical fin so the crescent sword-wave reads volumetrically from 48° camera
    const coreGeo = new T.PlaneGeometry(1.65, 1.45);
    const coreMat = new T.MeshBasicMaterial({
      map: waveTex, color: '#fff8d6', transparent: true, opacity: 0.88,
      side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const coreBlade = new T.Mesh(coreGeo, coreMat);
    coreBlade.rotation.x = -0.28;
    coreBlade.position.set(0.14, 0.10, 0);
    group.add(coreBlade);
    geos.push(coreGeo); mats.push(coreMat);

    const dx = x2 - x1, dz = z2 - z1;
    const dist = Math.max(0.5, Math.hypot(dx, dz));
    const nx = -dz / dist, nz = dx / dist;
    const side = ((state.player.emperorShieldAbsorbed || 0) + Math.round(x1 * 10 + z1 * 10)) % 2 === 0 ? 1 : -1;
    const curveAmp = Math.min(1.65, dist * 0.22) * side;

    let prevX = x1, prevZ = z1;
    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.30, maxLife: 0.30, scaleStart: 0.72, scaleEnd: 1.16,
      fadeOpacities: [0.98, 0.88], mats, geos,
      animate(t) {
        const ease = 1 - Math.pow(1 - t, 2.2);
        const arc = Math.sin(ease * Math.PI) * curveAmp;
        const cx = x1 + dx * ease + nx * arc;
        const cz = z1 + dz * ease + nz * arc;
        const cy = 1.12 + Math.sin(ease * Math.PI) * 0.42;
        group.position.set(cx, cy, cz);
        const vx = cx - prevX, vz = cz - prevZ;
        if (Math.hypot(vx, vz) > 0.005) {
          group.rotation.y = -Math.atan2(vz, vx);
        } else {
          group.rotation.y = -Math.atan2(dz, dx);
        }
        prevX = cx; prevZ = cz;
      }
    });
  }

  function spawnEmperorWarpTrail(x1, z1, x2, z2, facingSign = 1) {
    for (let i = 0; i < 3; i++) {
      const t = (i + 1) / 4;
      spawnAfterimage(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, facingSign, heroTex('run'));
    }
    spawnRingVfx(x1, z1, 1.5, '#c99735', 0.3);
    spawnRingVfx(x2, z2, 2.1, '#dfbb64', 0.32);
    spawnSparks(x2, z2, '#e9bf61', 7);
  }

  // Rotating 3D Five-Element Taiji Bagua Star Domain on Ground
  function spawnEmperorBaguaDomain(x, z, radius = 13.5, life = 1.55) {
    const group = new T.Group();
    group.position.set(x, 0.075, z);
    const geos = [], mats = [];

    const baguaGeo = new T.PlaneGeometry(radius * 2, radius * 2);
    const baguaMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.emperorBagua : (sprites.heroFloorSeals.emperor || sprites.sealFloor),
      color: '#d7ad55', transparent: true, opacity: 0.68, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const baguaM = new T.Mesh(baguaGeo, baguaMat);
    baguaM.rotation.x = -Math.PI / 2;
    group.add(baguaM);
    geos.push(baguaGeo); mats.push(baguaMat);

    const rimGeo = new T.PlaneGeometry(radius * 2.24, radius * 2.24);
    const rimMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.shockRing : null,
      color: '#b98732', transparent: true, opacity: 0.32, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const rimM = new T.Mesh(rimGeo, rimMat);
    rimM.rotation.x = -Math.PI / 2;
    rimM.position.y = 0.02;
    group.add(rimM);
    geos.push(rimGeo); mats.push(rimMat);

    scene.add(group);
    vfxList.push({
      mesh: group, life, maxLife: life, spinSpeed: 0.65, scaleStart: 0.25, scaleEnd: 1.05,
      isSealCard: true, sealOpacities: [0.68, 0.34], mats, geos
    });
  }

  // Falling 3D Sculpted Five-Element Holy Spear (drops from y=14.5 -> y=0, embeds & triggers impact!)
  function spawnEmperorFallingSpear(tx, tz, color = '#ffe066', scale = 1.05, onImpact = null) {
    if (!Vfx || !Vfx.createEmperorHolySpear) {
      if (onImpact) onImpact();
      return;
    }
    const spear = Vfx.createEmperorHolySpear(color, scale);
    const tiltX = (Math.random() - 0.5) * 0.22;
    const tiltZ = (Math.random() - 0.5) * 0.22;
    spear.group.rotation.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
    spear.group.position.set(tx, 11.5, tz);
    scene.add(spear.group);

    // Ground targeting rune circle so player tracks the incoming skyfall spear
    spawnRingVfx(tx, tz, 2.5 * scale, color, 0.26);

    fallingSpears.push({
      group: spear.group,
      geos: spear.geos,
      mats: spear.mats,
      tx, tz, color, scale,
      startY: 11.5,
      fallTime: 0.22,
      holdTime: 0.42,
      elapsed: 0,
      impacted: false,
      onImpact
    });
  }

  // Grand Finale: Super White-Gold Taiji Cross Cleave + Sky-Piercing Central Aurora Pillar!
  function spawnEmperorCrossExecution(x, z, radius = 15.0) {
    const group = new T.Group();
    group.position.set(x, 0.28, z);
    const geos = [], mats = [];

    // Two dark-core red-gold space cuts cross over a narrow central pillar.
    const angles = [Math.PI / 4, -Math.PI / 4];
    for (let i = 0; i < angles.length; i++) {
      const rot = angles[i];
      const len = radius * 1.55;
      const wOuter = radius * 0.17;
      const wCore = radius * 0.018;

      const oGeo = new T.PlaneGeometry(len, wOuter);
      const oMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.emperorRiftSlash : null,
        color: '#ffffff',
        transparent: true, opacity: 0.88, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
      });
      const oMesh = new T.Mesh(oGeo, oMat);
      oMesh.rotation.set(-Math.PI / 2, 0, rot);
      group.add(oMesh);
      geos.push(oGeo); mats.push(oMat);

      const cGeo = new T.PlaneGeometry(len * 0.98, wCore);
      const cMat = new T.MeshBasicMaterial({
        color: '#fff0b4', transparent: true, opacity: 0.78, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
      });
      const cMesh = new T.Mesh(cGeo, cMat);
      cMesh.rotation.set(-Math.PI / 2, 0, rot);
      cMesh.position.y = 0.06;
      group.add(cMesh);
      geos.push(cGeo); mats.push(cMat);
    }

    // A compact colored pillar keeps the finisher readable around the hero.
    const skyOuterGeo = new T.CylinderGeometry(radius * 0.085, radius * 0.12, 6.5, 20, 1, true);
    skyOuterGeo.translate(0, 3.2, 0);
    const skyOuterMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#d99c28', transparent: true, opacity: 0.38, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    group.add(new T.Mesh(skyOuterGeo, skyOuterMat));
    geos.push(skyOuterGeo); mats.push(skyOuterMat);

    const skyCoreGeo = new T.CylinderGeometry(radius * 0.018, radius * 0.03, 6.7, 16, 1, true);
    skyCoreGeo.translate(0, 3.3, 0);
    const skyCoreMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.pillarFlow : null,
      color: '#fff0b4', transparent: true, opacity: 0.52, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    group.add(new T.Mesh(skyCoreGeo, skyCoreMat));
    geos.push(skyCoreGeo); mats.push(skyCoreMat);

    // Radiant central starburst flash
    const starGeo = new T.PlaneGeometry(radius * 0.48, radius * 0.48);
    const starMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.sparkStar : null,
      color: '#ffe08a', transparent: true, opacity: 0.58, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const star = new T.Mesh(starGeo, starMat);
    star.rotation.x = -Math.PI / 2;
    star.position.y = 0.12;
    group.add(star);
    geos.push(starGeo); mats.push(starMat);

    scene.add(group);
    vfxList.push({
      mesh: group, life: 0.72, maxLife: 0.72, spinSpeed: 1.4, scaleStart: 0.36, scaleEnd: 1.12, fadeOpacity: 0.76,
      mats, geos
    });
    spawnRingVfx(x, z, radius * 1.08, '#ffd94a', 0.76);
    spawnRingVfx(x, z, radius * 0.72, '#fff0b4', 0.44);
    spawnSparks(x, z, '#fff7c2', 16);
    spawnSparks(x, z, '#ffd84a', 8);
  }

  function activateEmperorDomainOverlay(duration = 1.35) {
    state.emperorDomainTimer = Math.max(state.emperorDomainTimer || 0, duration);
    const overlay = $('zen-overlay');
    if (overlay) {
      overlay.classList.add('is-emperor-domain');
      const sp = overlay.querySelector('span');
      if (sp) sp.textContent = '五 行 必 杀 帖 · 帝 皇 战 龙';
      overlay.hidden = false;
    }
  }

  // Emperor E Shield Finale / Counter Volley: Taiji Repulse SDF Ring + 5 High-Contrast Five-Element Aurora Sword-Waves!
  function fireEmperorShieldVolley(ox, oz, isStudioPreview = false, absorbedCount = 0) {
    const rad = (isStudioPreview ? 6.2 : 8.2 * getStats().area);
    spawnEmperorBaguaDomain(ox, oz, rad * 0.58, 0.68);
    spawnEmperorRunicRing(ox, oz, 1.4, rad * 0.92, '#f5b82e', 0.46, 5.0, 0.12, true);
    spawnRingVfx(ox, oz, rad * 0.78, '#d7ad55', 0.38);
    spawnSparks(ox, oz, '#ffd84a', 12);
    sfx.emperorLaser();
    state.shake = Math.max(state.shake, 0.36);

    if (isStudioPreview) {
      // Studio: fire all 5 Five-Element Aurora Sword-Waves into the Studio Dummy (or fan out around hero if hidden)
      const hasDummy = studioDummy.root.visible;
      for (let i = 0; i < 5; i++) {
        const st = EMPEROR_FIVE_SAINTS[i];
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
        const sx = ox + Math.cos(a) * 2.35;
        const sz = oz + Math.sin(a) * 2.35;
        const tx = hasDummy ? studioDummy.root.position.x + (i - 2) * 0.32 : ox + Math.cos(a) * 6.8;
        const tz = hasDummy ? studioDummy.root.position.z + ((i % 2) ? 0.32 : -0.32) : oz + Math.sin(a) * 6.8;
        scheduleCinematic(i * 0.048, () => {
          spawnEmperorShieldShard(sx, sz, tx, tz, st.color);
          spawnEmperorRunicRing(tx, tz, 0.45, 1.85, st.color, 0.32, 5.0, 0.11, true);
          spawnSparks(tx, tz, st.color, 6);
          sfx.emperorLaser();
        }, true);
      }
      return;
    }

    // Combat: clear bullets + Taiji shockwave damage + 5 Five-Element homing sword-waves!
    for (let j = projectiles.length - 1; j >= 0; j--) {
      if (Math.hypot(projectiles[j].x - ox, projectiles[j].z - oz) <= rad + 1.8) projectiles[j].life = 0;
    }
    for (const e of enemies) {
      if (e.hp > 0 && Math.hypot(e.x - ox, e.z - oz) <= rad + e.radius) {
        damageEnemy(e, 78 + absorbedCount * 8, 10.5, true, false, false, 'skillE');
      }
    }
    const alive = enemies.filter(e => e.hp > 0).sort((a, b2) => {
      const da = Math.hypot(a.x - ox, a.z - oz) - (a.isBoss ? 8 : 0);
      const db = Math.hypot(b2.x - ox, b2.z - oz) - (b2.isBoss ? 8 : 0);
      return da - db;
    });
    for (let i = 0; i < 5; i++) {
      const st = EMPEROR_FIVE_SAINTS[i];
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      const sx = ox + Math.cos(a) * 2.35;
      const sz = oz + Math.sin(a) * 2.35;
      const target = alive.length > 0 ? alive[i % alive.length] : null;
      scheduleCinematic(i * 0.048, () => {
        const tx = (target && target.hp > 0) ? target.x : ox + Math.cos(a) * 8.5;
        const tz = (target && target.hp > 0) ? target.z : oz + Math.sin(a) * 8.5;
        spawnEmperorShieldShard(sx, sz, tx, tz, st.color);
        spawnEmperorRunicRing(tx, tz, 0.5, 2.05, st.color, 0.34, 5.0, 0.11, true);
        spawnSparks(tx, tz, st.color, 6);
        if (target && target.hp > 0) {
          damageEnemy(target, 54 + absorbedCount * 5, 5.5, true, false, false, 'skillE');
        }
        sfx.emperorLaser();
      }, false);
    }
    addEnergy(18 + Math.min(12, absorbedCount * 2));
    spawnFloatText(ox, 2.75, oz, absorbedCount > 0 ? `太极剑气反震 ×${absorbedCount + 5}!` : '极光盾·五行剑气反击!', 'is-crit');
  }

  // Emperor Q: 帝皇·五铠必杀轮换 (100% 电视剧原作复现五铠招牌招式 — 零卡片门，彻底与 R 五圣必杀帖区分!)
  // Cycle: 0 火·帝皇封魔斩 → 1 木·帝皇穿风刺 → 2 水·帝皇狂瀑扎 → 3 土·帝皇裂地劈 → 4 金·帝皇震雷削
  function executeEmperorHalberdSkyfall(ox, oz, angle, isStudioPreview = false) {
    const holder = isStudioPreview ? state.studio : state.player;
    const styleIdx = (holder.emperorQCycle || 0) % 5;
    holder.emperorQCycle = (styleIdx + 1) % 5;

    const dx = Math.cos(angle), dz = Math.sin(angle);
    const rx = -dz, rz = dx; // Right perpendicular vector
    const areaMult = isStudioPreview ? 1.0 : getStats().area;
    const clampArena = (vx, vz) => isStudioPreview
      ? { x: vx, z: vz }
      : { x: clamp(vx, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2), z: clamp(vz, -ARENA_RADIUS + 1.2, ARENA_RADIUS - 1.2) };

    const spawnCelCrescent = ({
      cx = ox, cz = oz, ang = angle, reverse = false, tiltZ = 0,
      inkColor = '#180c05', shadowColor, midColor, highColor, radius, width, y = 1.18, life = 0.34
    }) => {
      if (Vfx && Vfx.createShaderSlashRibbon) {
        const rib = Vfx.createShaderSlashRibbon({
          radius, width, arcRad: Math.PI * 1.42, inkColor, shadowColor, midColor, highColor, normalBlend: true
        });
        rib.mesh.position.set(cx, y, cz);
        rib.mesh.rotation.order = 'YXZ';
        rib.mesh.rotation.set(0, -ang, tiltZ);
        if (reverse) rib.mesh.scale.z = -1;
        addShaderVfx({
          obj: rib.mesh, geos: [rib.geo], mats: [rib.mat], life,
          update(dt, age, t) {
            rib.mat.uniforms.uTime.value += dt * 1.9;
            rib.mat.uniforms.uProgress.value = clamp(t * 1.24, 0, 1);
            rib.mat.uniforms.uOpacity.value = (t < 0.72 ? 1.0 : 1 - (t - 0.72) / 0.28) * 0.98;
          }
        });
      } else {
        spawnSlashVfx(cx, cz, ang, radius, width, true, midColor, highColor);
      }
    };

    const damageArc = (reach, dmg, kb, breakLabel, cx = ox, cz = oz) => {
      if (isStudioPreview) return;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - cx, ez = e.z - cz;
        const dist = Math.hypot(ex, ez);
        if (dist > reach + e.radius) continue;
        const dot = dist > 0.01 ? (ex * dx + ez * dz) / dist : 1;
        if (dist <= 2.4 + e.radius || dot >= -0.28) {
          if (e.state === 'windup') {
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.state = 'recover'; e.stateTimer = 1.4;
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, breakLabel, 'is-heal');
            onQBreakWindup(e);
          }
          damageEnemy(e, dmg, kb, true, false, false, 'skillQ');
        }
      }
      for (const r of rifts) {
        if (r.hp > 0 && Math.hypot(r.x - (cx + dx * 2.5), r.z - (cz + dz * 2.5)) <= reach) damageRift(r, dmg);
      }
    };

    const damageCorridor = (len, halfW, dmg, kb, breakLabel, x0 = ox, z0 = oz, dirX = dx, dirZ = dz) => {
      if (isStudioPreview) return;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - x0, ez = e.z - z0;
        const along = ex * dirX + ez * dirZ;
        const side = Math.abs(-ex * dirZ + ez * dirX);
        if (along >= -0.6 && along <= len + 0.8 + e.radius && side <= halfW + e.radius) {
          if (e.state === 'windup') {
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.state = 'recover'; e.stateTimer = 1.4;
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, breakLabel, 'is-heal');
            onQBreakWindup(e);
          }
          damageEnemy(e, dmg, kb, true, false, false, 'skillQ');
        }
      }
      for (const r of rifts) {
        if (r.hp <= 0) continue;
        const rx2 = r.x - x0, rz2 = r.z - z0;
        const along = rx2 * dirX + rz2 * dirZ;
        const side = Math.abs(-rx2 * dirZ + rz2 * dirX);
        if (along >= -0.6 && along <= len + 1.0 && side <= halfW + 0.8) damageRift(r, dmg);
      }
    };

    // -------------------------------------------------------------------------
    // 0. 火 · 帝皇封魔斩 (炎龙必杀强化: 巨型黑金烈焰斩弧 + 烈焰地裂 + 三连焚天火柱!)
    // -------------------------------------------------------------------------
    if (styleIdx === 0) {
      const reach = isStudioPreview ? 5.2 : 6.8 * areaMult;
      const len = isStudioPreview ? 8.2 : 11.8 * areaMult;
      spawnFloatText(ox, 2.75, oz, '火 · 帝皇封魔斩!', 'is-crit');
      spawnCelCrescent({
        cx: ox + dx * 0.4, cz: oz + dz * 0.4, tiltZ: -0.15,
        inkColor: '#1b0704', shadowColor: '#b91c1c', midColor: '#f59e0b', highColor: '#fff7cc',
        radius: reach, width: isStudioPreview ? 2.1 : 2.6, y: 1.20, life: 0.38
      });
      spawnEmperorRunicRing(ox, oz, 1.1, isStudioPreview ? 3.8 : 4.8 * areaMult, '#ff4d24', 0.42, 5.0, 0.10, true);
      spawnSparks(ox + dx * 2.8, oz + dz * 2.8, '#ff5d2e', isStudioPreview ? 10 : 14);
      state.shake = Math.max(state.shake, 0.46);
      heroGlow.intensity = 10.2;
      sfx.flamePunch();
      damageArc(reach + 0.5, 135, 9.5, '封魔破招!');

      scheduleCinematic(0.14, () => {
        if (Vfx && Vfx.createEmperorRiftBlade) {
          const rift = Vfx.createEmperorRiftBlade(len, isStudioPreview ? 2.25 : 2.9);
          rift.group.position.set(ox + dx * 0.9, 0, oz + dz * 0.9);
          rift.group.rotation.y = -angle;
          addShaderVfx({
            obj: rift.group, geos: rift.geos, mats: rift.mats, life: 0.54,
            update(dt, age, t) {
              const prog = clamp(t / 0.24, 0, 1);
              const dissolve = t > 0.56 ? clamp((t - 0.56) / 0.44, 0, 1) : 0;
              rift.update(dt, prog, dissolve, t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1.0);
            }
          });
        }
        for (let k = 0; k < 3; k++) {
          scheduleCinematic(k * 0.075, () => {
            const pPt = clampArena(ox + dx * (2.6 + k * (len * 0.28)), oz + dz * (2.6 + k * (len * 0.28)));
            spawnFirePillarVfx(pPt.x, pPt.z, isStudioPreview ? 1.55 : 2.1 * areaMult, '#ff3b1f', '#ffe885');
            spawnEmperorRunicRing(pPt.x, pPt.z, 0.65, isStudioPreview ? 2.35 : 3.2 * areaMult, '#f59e0b', 0.36, 5.0, 0.11, true);
            spawnSparks(pPt.x, pPt.z, '#ff6b2c', 8);
            state.shake = Math.max(state.shake, 0.38);
            sfx.emperorSpear(3);
            if (!isStudioPreview) {
              for (const e of enemies) {
                if (e.hp > 0 && Math.hypot(e.x - pPt.x, e.z - pPt.z) <= 3.4 * areaMult + e.radius) {
                  damageEnemy(e, 75, 8.5, true, false, false, 'skillQ');
                }
              }
              for (const r of rifts) {
                if (r.hp > 0 && Math.hypot(r.x - pPt.x, r.z - pPt.z) <= 3.6 * areaMult) damageRift(r, 75);
              }
            }
          }, isStudioPreview);
        }
        damageCorridor(len, 2.5, 95, 11.0, '封魔破招!');
        if (!isStudioPreview) {
          state.hitstop = Math.max(state.hitstop, 0.045);
          triggerPostQFusion(ox, oz, angle);
        }
      }, isStudioPreview);
      return;
    }

    // -------------------------------------------------------------------------
    // 1. 木 · 帝皇穿风刺 (风鹰必杀强化: 三段青金残影 Z 字极速折线穿刺 + 翡翠旋风十字斩!)
    // -------------------------------------------------------------------------
    if (styleIdx === 1) {
      const len = isStudioPreview ? 7.6 : 11.4 * areaMult;
      const lat = isStudioPreview ? 2.35 : 3.2;
      const p0 = { x: ox, z: oz };
      const p1 = clampArena(ox + dx * (len * 0.42) + rx * lat, oz + dz * (len * 0.42) + rz * lat);
      const p2 = clampArena(ox + dx * (len * 0.74) - rx * lat, oz + dz * (len * 0.74) - rz * lat);
      const p3 = clampArena(ox + dx * len, oz + dz * len);
      const segs = [[p0, p1], [p1, p2], [p2, p3]];

      spawnFloatText(ox, 2.75, oz, '木 · 帝皇穿风刺!', 'is-heal');
      spawnEmperorRunicRing(ox, oz, 0.9, isStudioPreview ? 3.0 : 3.8 * areaMult, '#00d97e', 0.34, 5.0, 0.10, true);

      segs.forEach(([a, bPt], idx) => {
        scheduleCinematic(idx * 0.095, () => {
          const sdx = bPt.x - a.x, sdz = bPt.z - a.z;
          const slen = Math.max(0.5, Math.hypot(sdx, sdz));
          const sang = Math.atan2(sdz, sdx);
          spawnAfterimage(a.x, a.z, sdx >= 0 ? 1 : -1, heroTex('attack'));
          spawnEmperorAuroraBeam(a.x, a.z, bPt.x, bPt.z, '#00e676', isStudioPreview ? 1.15 : 1.48, 0.38, 1.05);
          spawnPhantomDashLine(a.x, a.z, bPt.x, bPt.z, '#34d399');
          spawnEmperorRunicRing(bPt.x, bPt.z, 0.55, isStudioPreview ? 2.1 : 2.8, '#00e676', 0.34, 5.0, 0.11, true);
          spawnSparks(bPt.x, bPt.z, '#52ffb8', 8);
          state.shake = Math.max(state.shake, 0.34);
          heroGlow.intensity = 9.6;
          sfx.dash();
          damageCorridor(slen, 2.4, 82, 6.5, '穿风破招!', a.x, a.z, sdx / slen, sdz / slen);
        }, isStudioPreview);
      });

      // Terminal Emerald-Gold Twin Cross Wind Cleave at p3
      scheduleCinematic(0.30, () => {
        spawnCelCrescent({
          cx: p3.x - dx * 1.4, cz: p3.z - dz * 1.4, tiltZ: -0.22,
          inkColor: '#052014', shadowColor: '#059669', midColor: '#34d399', highColor: '#fff9d6',
          radius: isStudioPreview ? 3.8 : 4.8 * areaMult, width: 1.75, y: 1.22, life: 0.34
        });
        spawnCelCrescent({
          cx: p3.x - dx * 1.4, cz: p3.z - dz * 1.4, reverse: true, tiltZ: 0.26,
          inkColor: '#052014', shadowColor: '#10b981', midColor: '#f5b82e', highColor: '#ffffff',
          radius: isStudioPreview ? 4.0 : 5.0 * areaMult, width: 1.75, y: 1.26, life: 0.34
        });
        spawnEmperorRunicRing(p3.x, p3.z, 0.9, isStudioPreview ? 3.6 : 4.8 * areaMult, '#00e676', 0.44, 5.0, 0.12, true);
        sfx.emperorFinalSlash();
        if (!isStudioPreview) {
          damageArc(5.2 * areaMult, 110, 9.5, '穿风破招!', p3.x - dx * 1.2, p3.z - dz * 1.2);
          state.hitstop = Math.max(state.hitstop, 0.045);
          triggerPostQFusion(ox, oz, angle);
        }
      }, isStudioPreview);
      return;
    }

    // -------------------------------------------------------------------------
    // 2. 水 · 帝皇狂瀑扎 (黑犀必杀强化: 苍蓝金涛狂瀑怒浪推进清弹 + 末端三连水金巨柱!)
    // -------------------------------------------------------------------------
    if (styleIdx === 2) {
      const waveLen = isStudioPreview ? 7.8 : 12.2 * areaMult;
      const waveW = isStudioPreview ? 4.4 : 5.8 * areaMult;
      const endPt = clampArena(ox + dx * waveLen, oz + dz * waveLen);
      spawnFloatText(ox, 2.75, oz, '水 · 帝皇狂瀑扎!', 'is-crit');
      spawnEmperorRunicRing(ox, oz, 1.0, isStudioPreview ? 3.4 : 4.2 * areaMult, '#00a8ff', 0.38, 5.0, 0.10, true);
      state.shake = Math.max(state.shake, 0.44);
      heroGlow.intensity = 9.8;
      sfx.emperorLaser();

      // High-Contrast NormalBlending 3D Royal-Azure & Gold Surging Wave Wall
      const waveGroup = new T.Group();
      waveGroup.position.set(ox + dx * 0.9, 0.0, oz + dz * 0.9);
      waveGroup.rotation.y = -angle;
      const wGeos = [], wMats = [];

      // Curved ocean-ink + azure outer surging wave wall
      const wallGeo = new T.CylinderGeometry(waveW * 0.48, waveW * 0.56, 2.35, 22, 1, true, -Math.PI * 0.46, Math.PI * 0.92);
      const wallMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.tidalCrest : null,
        color: '#0284c7', transparent: true, opacity: 0.92,
        side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
      });
      const wallMesh = new T.Mesh(wallGeo, wallMat);
      wallMesh.position.y = 1.12;
      waveGroup.add(wallMesh);
      wGeos.push(wallGeo); wMats.push(wallMat);

      // Leading dark-bordered golden-white surf crest on ground
      const crestGeo = new T.PlaneGeometry(3.4, waveW * 1.18);
      const crestMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.emperorSwordWave : (vfxTex ? vfxTex.tidalCrest : null),
        color: '#38bdf8', transparent: true, opacity: 0.95,
        side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
      });
      const crestMesh = new T.Mesh(crestGeo, crestMat);
      crestMesh.rotation.x = -Math.PI / 2;
      crestMesh.position.set(0.65, 0.16, 0);
      waveGroup.add(crestMesh);
      wGeos.push(crestGeo); wMats.push(crestMat);

      // Royal gold leading trim arc crowning the wave crest
      const goldTrimGeo = new T.PlaneGeometry(2.4, waveW * 1.05);
      const goldTrimMat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.emperorSwordWave : null,
        color: '#ffd84a', transparent: true, opacity: 0.88,
        side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
      });
      const goldTrim = new T.Mesh(goldTrimGeo, goldTrimMat);
      goldTrim.rotation.x = -Math.PI * 0.36;
      goldTrim.position.set(0.95, 1.35, 0);
      waveGroup.add(goldTrim);
      wGeos.push(goldTrimGeo); wMats.push(goldTrimMat);

      const waveHit = new Set();
      let wakeT = 0;
      addShaderVfx({
        obj: waveGroup, geos: wGeos, mats: wMats, life: 0.46,
        update(dt, age, t) {
          const ease = 1 - Math.pow(1 - t, 2.2);
          const curDist = 0.9 + (waveLen - 1.2) * ease;
          const cx = ox + dx * curDist, cz = oz + dz * curDist;
          waveGroup.position.set(cx, 0, cz);
          const s = 0.72 + ease * 0.45;
          waveGroup.scale.set(0.9 + ease * 0.25, 0.85 + Math.sin(t * Math.PI) * 0.35, s);
          const alpha = t < 0.72 ? 1.0 : 1 - (t - 0.72) / 0.28;
          wallMat.opacity = alpha * 0.92;
          crestMat.opacity = alpha * 0.95;
          goldTrimMat.opacity = alpha * 0.86;
          wakeT += dt;
          if (wakeT >= 0.08 && t < 0.92) {
            wakeT = 0;
            spawnSparks(cx, cz, '#38bdf8', 4);
          }
          if (!isStudioPreview) {
            // Wipe enemy projectiles & surge enemies back!
            for (let j = projectiles.length - 1; j >= 0; j--) {
              if (Math.hypot(projectiles[j].x - cx, projectiles[j].z - cz) <= waveW * 0.62) {
                projectiles[j].life = 0;
              }
            }
            for (const e of enemies) {
              if (e.hp <= 0 || waveHit.has(e)) continue;
              if (Math.hypot(e.x - cx, e.z - cz) <= waveW * 0.58 + e.radius) {
                waveHit.add(e);
                if (e.state === 'windup') {
                  if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
                  e.state = 'recover'; e.stateTimer = 1.45;
                  spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '狂瀑破招!', 'is-heal');
                  onQBreakWindup(e);
                }
                damageEnemy(e, 135, 14.5, true, false, false, 'skillQ');
              }
            }
          }
        }
      });

      // Terminal Water-Gold Geyser Climax
      scheduleCinematic(0.32, () => {
        spawnFirePillarVfx(endPt.x, endPt.z, isStudioPreview ? 1.9 : 2.6 * areaMult, '#0095ff', '#e8fbff');
        spawnEmperorRunicRing(endPt.x, endPt.z, 1.0, isStudioPreview ? 4.0 : 5.4 * areaMult, '#00a8ff', 0.48, 5.0, 0.12, true);
        spawnSparks(endPt.x, endPt.z, '#7dd3fc', 12);
        state.shake = Math.max(state.shake, 0.54);
        sfx.emperorFinalSlash();
        if (!isStudioPreview) {
          for (const e of enemies) {
            if (e.hp > 0 && Math.hypot(e.x - endPt.x, e.z - endPt.z) <= 4.4 * areaMult + e.radius) {
              damageEnemy(e, 110, 12.0, true, false, false, 'skillQ');
            }
          }
          for (const r of rifts) {
            if (r.hp > 0 && Math.hypot(r.x - endPt.x, r.z - endPt.z) <= 4.6 * areaMult) damageRift(r, 145);
          }
          state.hitstop = Math.max(state.hitstop, 0.05);
          triggerPostQFusion(ox, oz, angle);
        }
      }, isStudioPreview);
      return;
    }

    // -------------------------------------------------------------------------
    // 3. 土 · 帝皇裂地劈 (地虎必杀强化: 极光重劈黑金裂谷 + 5 簇 3D 金曜玄岩尖刺连环破土!)
    // -------------------------------------------------------------------------
    if (styleIdx === 3) {
      const len = isStudioPreview ? 8.2 : 12.2 * areaMult;
      const endPt = clampArena(ox + dx * len, oz + dz * len);
      spawnFloatText(ox, 2.75, oz, '土 · 帝皇裂地劈!', 'is-crit');
      spawnCelCrescent({
        cx: ox + dx * 0.5, cz: oz + dz * 0.5, tiltZ: 0.35,
        inkColor: '#1a0f05', shadowColor: '#b45309', midColor: '#f59e0b', highColor: '#fff7cc',
        radius: isStudioPreview ? 4.6 : 5.8 * areaMult, width: 1.95, y: 1.32, life: 0.32
      });
      spawnFissureCanyonVfx(ox + dx * 0.7, oz + dz * 0.7, angle, len * 0.96, isStudioPreview ? 3.2 : 4.2);
      if (Vfx && Vfx.createEmperorRiftBlade) {
        const rift = Vfx.createEmperorRiftBlade(len * 0.96, isStudioPreview ? 2.15 : 2.75);
        rift.group.position.set(ox + dx * 0.7, 0.02, oz + dz * 0.7);
        rift.group.rotation.y = -angle;
        addShaderVfx({
          obj: rift.group, geos: rift.geos, mats: rift.mats, life: 0.62,
          update(dt, age, t) {
            const prog = clamp(t / 0.24, 0, 1);
            const dissolve = t > 0.58 ? clamp((t - 0.58) / 0.42, 0, 1) : 0;
            rift.update(dt, prog, dissolve, t > 0.74 ? 1 - (t - 0.74) / 0.26 : 1.0);
          }
        });
      }
      state.shake = Math.max(state.shake, 0.56);
      heroGlow.intensity = 10.0;
      sfx.flamePunch();
      damageCorridor(len, 2.6, 115, 11.5, '裂地破招!');

      // 5 Sequential 3D Erupting Obsidian-Gold Earth Spike Clusters bursting along the fissure!
      for (let k = 0; k < 5; k++) {
        scheduleCinematic(0.06 + k * 0.06, () => {
          const dist = 1.9 + k * ((len - 2.0) / 4);
          const spPt = clampArena(ox + dx * dist, oz + dz * dist);
          spawnEarthSpikeVfx(spPt.x, spPt.z, (isStudioPreview ? 0.92 : 1.15) + k * 0.08);
          spawnEmperorRunicRing(spPt.x, spPt.z, 0.55, isStudioPreview ? 2.0 : 2.7 * areaMult, '#f59e0b', 0.36, 5.0, 0.11, true);
          spawnSparks(spPt.x, spPt.z, '#ffb838', 7);
          state.shake = Math.max(state.shake, 0.36);
          sfx.emperorSpear(4);
          if (!isStudioPreview) {
            for (const e of enemies) {
              if (e.hp > 0 && Math.hypot(e.x - spPt.x, e.z - spPt.z) <= 3.2 * areaMult + e.radius) {
                damageEnemy(e, 58, 9.5, true, false, false, 'skillQ');
              }
            }
          }
        }, isStudioPreview);
      }
      scheduleCinematic(0.36, () => {
        spawnEmperorRunicRing(endPt.x, endPt.z, 1.0, isStudioPreview ? 3.8 : 5.2 * areaMult, '#ff9500', 0.48, 5.0, 0.12, true);
        sfx.emperorFinalSlash();
        if (!isStudioPreview) {
          state.hitstop = Math.max(state.hitstop, 0.055);
          triggerPostQFusion(ox, oz, angle);
        }
      }, isStudioPreview);
      return;
    }

    // -------------------------------------------------------------------------
    // 4. 金 · 帝皇震雷削 (雪獒必杀强化: 耀金紫电 X 十字雷刃斩 + 5 道连锁高压落雷轰炸!)
    // -------------------------------------------------------------------------
    const thunderR = isStudioPreview ? 5.2 : 6.8 * areaMult;
    spawnFloatText(ox, 2.75, oz, '金 · 帝皇震雷削!', 'is-crit');
    spawnCelCrescent({
      cx: ox + dx * 0.35, cz: oz + dz * 0.35, tiltZ: -0.22,
      inkColor: '#1b0e36', shadowColor: '#7c3aed', midColor: '#ffd84a', highColor: '#ffffff',
      radius: thunderR, width: isStudioPreview ? 2.0 : 2.45, y: 1.22, life: 0.36
    });
    spawnEmperorRunicRing(ox, oz, 1.1, isStudioPreview ? 4.0 : 5.2 * areaMult, '#ffe14d', 0.44, 5.0, 0.10, true);
    state.shake = Math.max(state.shake, 0.48);
    heroGlow.intensity = 10.8;
    sfx.flamePunch();
    damageArc(thunderR + 0.5, 115, 8.5, '震雷破招!');

    scheduleCinematic(0.14, () => {
      spawnCelCrescent({
        cx: ox + dx * 0.35, cz: oz + dz * 0.35, reverse: true, tiltZ: 0.26,
        inkColor: '#1b0e36', shadowColor: '#9333ea', midColor: '#ffe14d', highColor: '#ffffff',
        radius: thunderR * 1.06, width: isStudioPreview ? 2.05 : 2.5, y: 1.28, life: 0.36
      });
      damageArc(thunderR + 0.9, 105, 9.5, '震雷破招!');

      // Pick 5 lightning strike nodes (auto-target enemies in combat, or surround dummy in Studio)
      const nodes = [];
      if (isStudioPreview) {
        const cx = studioDummy.root.visible ? studioDummy.root.position.x : ox + dx * 4.2;
        const cz = studioDummy.root.visible ? studioDummy.root.position.z : oz + dz * 4.2;
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
          nodes.push({ x: cx + Math.cos(a) * 1.85, z: cz + Math.sin(a) * 1.85 });
        }
      } else {
        const alive = enemies.filter(e => e.hp > 0).sort((a, b2) => Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b2.x - ox, b2.z - oz));
        for (let k = 0; k < 5; k++) {
          if (alive.length > 0) {
            const tgt = alive[k % alive.length];
            nodes.push(clampArena(tgt.x + (k >= alive.length ? Math.cos(k * 2.0) * 1.2 : 0), tgt.z + (k >= alive.length ? Math.sin(k * 2.0) * 1.2 : 0)));
          } else {
            const a = angle + (k - 2) * 0.32;
            const d = 3.5 + (k % 2) * 2.4;
            nodes.push(clampArena(ox + Math.cos(a) * d, oz + Math.sin(a) * d));
          }
        }
      }

      nodes.forEach((pt, k) => {
        scheduleCinematic(k * 0.055, () => {
          spawnLightningBolt(k === 0 ? ox : nodes[k - 1].x, k === 0 ? oz : nodes[k - 1].z, pt.x, pt.z, '#ffe14d', 0.34);
          if (k === 4) spawnLightningBolt(pt.x, pt.z, nodes[0].x, nodes[0].z, '#c084fc', 0.30);
          spawnFirePillarVfx(pt.x, pt.z, isStudioPreview ? 1.2 : 1.65, '#ffe14d', '#ffffff');
          spawnEmperorRunicRing(pt.x, pt.z, 0.5, isStudioPreview ? 2.1 : 2.9 * areaMult, '#ffe14d', 0.36, 5.0, 0.11, true);
          spawnSparks(pt.x, pt.z, '#ffe875', 8);
          state.shake = Math.max(state.shake, 0.40);
          sfx.emperorSpear(0);
          if (!isStudioPreview) {
            for (const e of enemies) {
              if (e.hp > 0 && Math.hypot(e.x - pt.x, e.z - pt.z) <= 3.2 * areaMult + e.radius) {
                damageEnemy(e, 65, 7.5, true, false, false, 'skillQ');
              }
            }
            for (const r of rifts) {
              if (r.hp > 0 && Math.hypot(r.x - pt.x, r.z - pt.z) <= 3.4 * areaMult) damageRift(r, 65);
            }
          }
        }, isStudioPreview);
      });

      if (!isStudioPreview) {
        state.hitstop = Math.max(state.hitstop, 0.05);
        triggerPostQFusion(ox, oz, angle);
      }
    }, isStudioPreview);
  }

  // Emperor R: 五圣必杀 · 帝皇降魔歼灭斩 (1.35s Time-Stop Multi-Stage Cinematic!)
  function executeEmperorFiveSaintsUlt(ox, oz, facingSign = 1, isStudioPreview = false) {
    const domainR = isStudioPreview ? 8.2 : 14.2;
    let targetX = ox + facingSign * (isStudioPreview ? 4.2 : 11.5);
    let targetZ = oz;
    if (isStudioPreview && studioDummy.root.visible) {
      targetX = studioDummy.root.position.x;
      targetZ = studioDummy.root.position.z;
    } else if (!isStudioPreview) {
      const target = enemies.filter(e => e.hp > 0).sort((a, b2) => {
        if (a.isBoss !== b2.isBoss) return a.isBoss ? -1 : 1;
        return Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b2.x - ox, b2.z - oz);
      })[0];
      if (target) { targetX = target.x; targetZ = target.z; }
    }
    const targetDistance = Math.hypot(targetX - ox, targetZ - oz);
    const angle = targetDistance > 0.1 ? Math.atan2(targetZ - oz, targetX - ox) : (facingSign > 0 ? 0 : Math.PI);
    const flightDistance = isStudioPreview ? Math.max(3.6, targetDistance) : clamp(targetDistance, 8.0, 13.5);
    const anchors = EMPEROR_FIVE_SAINTS.map((saint, k) => {
      const along = flightDistance * (0.16 + k * 0.16);
      const lateral = (k - 2) * 0.22;
      return {
        x: ox + Math.cos(angle) * along - Math.sin(angle) * lateral,
        z: oz + Math.sin(angle) * along + Math.cos(angle) * lateral,
        saint
      };
    });

    // Stage 1 (0.00s): freeze the field and send five upright talisman seals down the dragon's path.
    activateEmperorDomainOverlay(1.86);
    spawnEmperorBaguaDomain(ox, oz, domainR, 1.72);
    spawnRingVfx(ox, oz, domainR * 0.86, '#d7ad55', 0.52);
    for (let k = 0; k < 5; k++) {
      const anchor = anchors[k];
      const lateral = (k - 2) * 0.42;
      const startX = ox - Math.sin(angle) * lateral;
      const startZ = oz + Math.cos(angle) * lateral;
      scheduleCinematic(0.06 + k * 0.07, () => {
        spawnEmperorSaintSealFlight(k, startX, startZ, anchor.x, anchor.z, isStudioPreview, angle);
      }, isStudioPreview);
    }
    heroGlow.intensity = 8.0;
    state.shake = Math.max(state.shake, 0.45);
    sfx.ultCharge();

    if (!isStudioPreview) {
      state.player.ultFreezeTimer = Math.max(state.player.ultFreezeTimer || 0, 1.76);
      state.player.invuln = Math.max(state.player.invuln, 2.05);
      state.player.pose = 'ult';
      state.player.poseTimer = 1.76;
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;
    }

    // Stage 2: the five seals light up in order; each hit is a short colored crescent.
    for (let k = 0; k < 5; k++) {
      const cur = anchors[k];
      scheduleCinematic(0.16 + k * 0.12, () => {
        const st = cur.saint;
        heroGlow.intensity = 7.2;
        state.shake = Math.max(state.shake, 0.22);
        sfx.emperorFiveSaints(k);

        igniteEmperorSealGate(k, 1.0);
        spawnEmperorRunicRing(cur.x, cur.z, 0.7, isStudioPreview ? 2.1 : 2.9, st.color, 0.36, 5.0);
        spawnRingVfx(cur.x, cur.z, isStudioPreview ? 0.92 : 1.25, st.color, 0.32);
        spawnSparks(cur.x, cur.z, st.color, 5);

        if (isStudioPreview) {
          const tgtX = studioDummy.root.visible ? studioDummy.root.position.x : cur.x;
          const tgtZ = studioDummy.root.visible ? studioDummy.root.position.z : cur.z;
          spawnSlashVfx(tgtX, tgtZ, angle, 1.25, 2.0, true, st.color, '#fff0b4');
        } else {
          const alive = enemies.filter(e => e.hp > 0);
          alive.sort((a, b2) => (b2.isBoss ? 99999 : b2.hp) - (a.isBoss ? 99999 : a.hp));
          if (alive.length > 0) {
            const tgt = alive[k % Math.min(alive.length, 3)];
            const hitAngle = Math.atan2(tgt.z - cur.z, tgt.x - cur.x);
            spawnSlashVfx(tgt.x, tgt.z, hitAngle, 1.5, 2.1, true, st.color, '#fff0b4');
            spawnRingVfx(tgt.x, tgt.z, 1.25, st.color, 0.26);
            spawnSparks(tgt.x, tgt.z, st.color, 5);
            damageEnemy(tgt, 52, 3.0, true, true, false, 'skillR');
          }
          // Domain pulse tick hitting enemies inside the Five-Element star array
          for (const e of enemies) {
            if (e.hp > 0 && Math.hypot(e.x - ox, e.z - oz) <= domainR + e.radius) {
              damageEnemy(e, 24, 1.5, false, true, false, 'skillR');
            }
          }
        }
      }, isStudioPreview);
    }

    // Stage 3 (0.88s): the golden Emperor Battle Dragon flies straight through all five seals.
    scheduleCinematic(0.88, () => {
      spawnRingVfx(ox, oz, isStudioPreview ? 2.5 : 3.8, '#d8aa38', 0.38);
      spawnSparks(ox, oz, '#f4cc63', 14);
      const impact = spawnEmperorGoldenDragon(ox, oz, angle, flightDistance, isStudioPreview) || { x: targetX, z: targetZ };
      heroGlow.intensity = 7.2;
      state.shake = 0.62;
      sfx.emperorLaser();

      scheduleCinematic(0.82, () => {
        spawnRingVfx(impact.x, impact.z, isStudioPreview ? 4.4 : 6.2, '#d7ad55', 0.56);
        spawnSparks(impact.x, impact.z, '#f8d575', 22);
        state.shake = Math.max(state.shake, 0.72);
        sfx.emperorFinalSlash();
        sfx.ultBoom();

        if (isStudioPreview) {
          spawnFloatText(impact.x, 3.0, impact.z, '帝皇战龙 · 五行归一!', 'is-crit');
        } else {
          state.hitstop = Math.max(state.hitstop, 0.095);
          for (const pr of projectiles) scene.remove(pr.mesh);
          projectiles.length = 0;
          const empFinalDmg = 340;
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            if (e.weakened || Math.hypot(e.x - ox, e.z - oz) <= 16.5 + e.radius) {
              damageEnemy(e, empFinalDmg, 17.5, true, true, false, 'skillR');
            }
          }
          for (const r of rifts) {
            if (r.hp > 0 && Math.hypot(r.x - ox, r.z - oz) <= 16.5) damageRift(r, empFinalDmg);
          }
        }
      }, isStudioPreview);
    }, isStudioPreview);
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
    if (burnZones.length >= MAX_BURN_ZONES) {
      const old = burnZones.shift();
      scene.remove(old.mesh); old.geo.dispose(); old.mat.dispose();
    }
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

  function spawnSwordWave(x, z, angle, dmg, scale = 1.0, golden = false, colorOverride = null) {
    const cfg = heroCfg();
    const group = new T.Group();
    group.position.set(x + Math.cos(angle) * 0.9, 0.78, z + Math.sin(angle) * 0.9);
    group.rotation.y = -angle;
    const arcGeo = new T.PlaneGeometry(3.2 * scale, 3.2 * scale);
    const arcMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.slashArc : null,
      color: colorOverride || (golden ? cfg.slashCore : cfg.slashColor), transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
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
    const geos = [discGeo, haloGeo];
    const mats = [discMat, haloMat, shMat];
    let chainOuter = null, chainCore = null;
    if (isAxe) {
      const segs = 12;
      const posOuter = new Float32Array((segs + 1) * 3);
      const posCore = new Float32Array((segs + 1) * 3);
      const cGeo1 = new T.BufferGeometry();
      cGeo1.setAttribute('position', new T.BufferAttribute(posOuter, 3));
      const cMat1 = new T.LineBasicMaterial({ color: '#ffe570', transparent: true, opacity: 0.92, blending: T.AdditiveBlending });
      chainOuter = new T.Line(cGeo1, cMat1);
      scene.add(chainOuter);

      const cGeo2 = new T.BufferGeometry();
      cGeo2.setAttribute('position', new T.BufferAttribute(posCore, 3));
      const cMat2 = new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.96, blending: T.AdditiveBlending });
      chainCore = new T.Line(cGeo2, cMat2);
      scene.add(chainCore);
      geos.push(cGeo1, cGeo2);
      mats.push(cMat1, cMat2);
    }
    boomerangs.push({
      group, disc, halo, geos, mats, chainOuter, chainCore,
      x: originX + dirX * 0.6, z: originZ + dirZ * 0.6,
      dirX, dirZ, perpX, perpZ, curveSign, hitRadius: (isAxe ? 1.65 : 1.38) * scale,
      isThunderAxe: isAxe, isPassiveRing: isEagle,
      phase: 'out', timer: 0,
      outDuration: studioPreview ? 0.48 : (isAxe ? 0.42 : 0.44),
      hoverDuration: (isAxe ? 0.34 : 0.28) + state.build.boomRank * 0.08,
      hoverTick: 0, trailTimer: 0, evoArrowTimer: 0.18,
      hitOut: new Set(), hitBack: new Set(), studioPreview
    });
  }

  function spawnSupplyChest(overridePos = null, label = '光影补给箱') {
    const pt = overridePos || World.findClearSpawn(state.player.x, state.player.z, 10, 22, 2.2, arena);
    const x = pt.x, z = pt.z;

    const group = new T.Group();
    group.position.set(x, 0, z);
    const boxGeo = new T.BoxGeometry(1.08, 0.78, 0.86);
    const boxMat = new T.MeshStandardMaterial({ color: '#1b263d', metalness: 0.72, roughness: 0.25, emissive: '#1e3a5f', emissiveIntensity: 0.35 });
    const box = new T.Mesh(boxGeo, boxMat);
    box.position.y = 0.42;
    group.add(box);

    const trimGeo = new T.BoxGeometry(1.16, 0.16, 0.92);
    const trimMat = new T.MeshBasicMaterial({ color: '#fde047' });
    const trim = new T.Mesh(trimGeo, trimMat);
    trim.position.y = 0.56;
    group.add(trim);

    const coreGeo = new T.OctahedronGeometry(0.32, 0);
    const coreMat = new T.MeshBasicMaterial({ color: '#5eead4' });
    const core = new T.Mesh(coreGeo, coreMat);
    core.position.y = 1.25;
    group.add(core);

    // Tall golden sky-beam so the player spots the Evolution Box instantly across the arena!
    const beamGeo = new T.CylinderGeometry(0.22, 0.68, 10, 16, 1, true);
    beamGeo.translate(0, 5.0, 0);
    const beamMat = new T.MeshBasicMaterial({
      color: '#fde047', transparent: true, opacity: 0.36, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    group.add(new T.Mesh(beamGeo, beamMat));

    scene.add(group);
    chests.push({ x, z, label, core, group, geos: [boxGeo, trimGeo, coreGeo, beamGeo], mats: [boxMat, trimMat, coreMat, beamMat] });
    showToast(`【${label}】降临战场！靠近开启进化三选一。`, 3.4);
    sfx.evolution();
  }

  // ---- Shared Reusable Geometries & Pooled DOM Layers (60 FPS under Heavy Swarms!) ----
  const sharedSparkGeo = new T.PlaneGeometry(0.46, 0.46);
  const sharedFxQuadGeo = new T.PlaneGeometry(1, 1);
  const sharedAfterimageGeo = new T.PlaneGeometry(1, 1);
  sharedAfterimageGeo.translate(0, 0.44, 0);
  const MAX_ACTIVE_VFX = 145;
  const MAX_FLOATERS = 32;
  const floaterPool = [];

  // 高频 VFX 对象池：按外观键复用 mesh + material（配合共享几何体），挥刀/受击/火花不再每次新建销毁
  const vfxPool = new Map();
  const VFX_POOL_LIMIT = 28;
  function acquirePooledFx(key, factory) {
    const bucket = vfxPool.get(key);
    if (bucket && bucket.length > 0) return bucket.pop();
    return factory();
  }
  function releasePooledFx(v) {
    const bucket = vfxPool.get(v.poolKey);
    if (bucket && bucket.length < VFX_POOL_LIMIT) {
      bucket.push({ mesh: v.mesh, mats: v.mats, outer: v.outer, inner: v.inner });
    } else if (v.mats) {
      v.mats.forEach(m => m.dispose());
    }
  }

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

  function acquireSparkFx(color) {
    const key = `spark|${color}`;
    const fx = acquirePooledFx(key, () => {
      const mat = new T.MeshBasicMaterial({
        map: vfxTex ? vfxTex.sparkStar : null,
        color, transparent: true, opacity: 1, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      return { mesh: new T.Mesh(sharedSparkGeo, mat), mats: [mat] };
    });
    return { fx, key };
  }

  function spawnFootstepDust(x, z, color = '#ffbe42') {
    if (vfxList.length >= MAX_ACTIVE_VFX - 6) return;
    for (let i = 0; i < 2; i++) {
      const { fx, key } = acquireSparkFx(color);
      const mesh = fx.mesh;
      const offX = (Math.random() - 0.5) * 0.45;
      const offZ = (Math.random() - 0.5) * 0.28;
      mesh.position.set(x + offX, 0.14 + Math.random() * 0.12, z + offZ);
      mesh.rotation.set(-0.6, 0, Math.random() * Math.PI);
      mesh.scale.setScalar(0.38 + Math.random() * 0.34);
      scene.add(mesh);
      vfxList.push({
        mesh, vx: offX * 2.1, vy: 1.15 + Math.random() * 1.1, vz: offZ * 2.1,
        gravity: 4.5, life: 0.24 + Math.random() * 0.1, maxLife: 0.34, isStarSpark: true,
        mats: fx.mats, geos: [], poolKey: key
      });
    }
  }

  function spawnSparks(x, z, color = '#ffbe42', count = 6) {
    if (vfxList.length >= MAX_ACTIVE_VFX) return;
    const allowed = Math.min(count, Math.max(1, MAX_ACTIVE_VFX - vfxList.length));
    for (let i = 0; i < allowed; i++) {
      const { fx, key } = acquireSparkFx(color);
      const mesh = fx.mesh;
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
        mats: fx.mats, geos: [], poolKey: key
      });
    }
  }

  function spawnAfterimage(x, z, facingSign, tex) {
    const color = heroCfg().afterimageColor;
    const key = `after|${color}|${tex ? tex.id : 0}`;
    const fx = acquirePooledFx(key, () => {
      const mat = new T.MeshBasicMaterial({
        map: tex, color, transparent: true, opacity: 0.58, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, toneMapped: false, fog: false
      });
      const mesh = new T.Mesh(sharedAfterimageGeo, mat);
      mesh.rotation.x = -0.36;
      return { mesh, mats: [mat] };
    });
    const mesh = fx.mesh;
    mesh.position.set(x, 0.02, z);
    const h = heroRig.baseHeight * state.heroScale;
    mesh.scale.set(facingSign * h, h, 1);
    scene.add(mesh);
    afterimages.push({ mesh, mat: fx.mats[0], life: 0.24, maxLife: 0.24, poolKey: key });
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

  // ---- Flexible Telegraphs (Circle, Cone Sector, Charge Corridor; supports Red Uninterruptible vs Gold Parry-Break) ----
  function createCircleTelegraph(x, z, radius, color = '#ff2e63') {
    const group = new T.Group();
    group.position.set(x, 0.04, z);
    const ringGeo = new T.RingGeometry(radius - 0.14, radius, 40);
    const ringMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.94, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const fillGeo = new T.CircleGeometry(radius, 36);
    const fillMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.30, side: T.DoubleSide, depthWrite: false });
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

  function createConeTelegraph(x, z, angle, radius, arcRad, color = '#ff2e63') {
    const group = new T.Group();
    group.position.set(x, 0.045, z);
    group.rotation.y = -angle;
    const outGeo = new T.RingGeometry(radius - 0.16, radius, 28, 1, -arcRad / 2, arcRad);
    const outMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false });
    const out = new T.Mesh(outGeo, outMat);
    out.rotation.x = -Math.PI / 2;
    group.add(out);

    const fillGeo = new T.CircleGeometry(radius, 28, -arcRad / 2, arcRad);
    const fillMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false });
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

  function createRectTelegraph(x, z, angle, length, width, color = '#ff2e63') {
    const group = new T.Group();
    group.position.set(x, 0.045, z);
    group.rotation.y = -angle;
    const outGeo = new T.PlaneGeometry(length, width);
    outGeo.translate(length / 2, 0, 0);
    const outMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false });
    const out = new T.Mesh(outGeo, outMat);
    out.rotation.x = -Math.PI / 2;
    group.add(out);

    const fillGeo = new T.PlaneGeometry(length, width);
    fillGeo.translate(length / 2, 0, 0);
    const fillMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.46, side: T.DoubleSide, depthWrite: false });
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

  // ---- Delayed Bombs (自爆细菌兽), Priest Tethers (光环祭司连线), Boss Arena Barrier (Boss 结界) ----
  const delayedBombs = [];
  const priestTethers = [];
  let bossBarrier = null;

  function clearBossBarrier() {
    if (!bossBarrier) return;
    scene.remove(bossBarrier.group);
    bossBarrier.geos.forEach(g => g.dispose());
    bossBarrier.mats.forEach(m => m.dispose());
    bossBarrier = null;
  }

  function createBossBarrier(cx = 0, cz = 0, radius = 20.5, color = '#ff2e63') {
    clearBossBarrier();
    const group = new T.Group();
    group.position.set(cx, 0, cz);
    const ringGeo = new T.RingGeometry(radius - 0.35, radius + 0.15, 64);
    const ringMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const wallGeo = new T.CylinderGeometry(radius, radius, 2.2, 64, 1, true);
    const wallMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.14, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const wall = new T.Mesh(wallGeo, wallMat);
    wall.position.y = 1.1;
    group.add(wall);
    scene.add(group);
    bossBarrier = { cx, cz, radius, group, wallMat, ringMat, geos: [ringGeo, wallGeo], mats: [ringMat, wallMat] };
  }

  function spawnDelayedBomb(x, z, radius = 3.2, delay = 1.25, dmg = 26, color = '#ff3b30', label = '自爆倒计时!') {
    const telegraph = createCircleTelegraph(x, z, radius, color);
    const coreGeo = new T.SphereGeometry(0.42, 12, 12);
    const coreMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const core = new T.Mesh(coreGeo, coreMat);
    core.position.set(x, 0.55, z);
    scene.add(core);
    if (label) spawnFloatText(x, 1.5, z, label, 'is-crit');
    delayedBombs.push({ x, z, radius, timer: delay, maxTimer: delay, dmg, color, telegraph, core, coreGeo, coreMat });
  }

  function clearPriestTethers() {
    for (const l of priestTethers) {
      scene.remove(l.line);
      l.geo.dispose();
      l.mat.dispose();
    }
    priestTethers.length = 0;
  }

  function updateDelayedBombs(dt) {
    const p = state.player;
    for (let i = delayedBombs.length - 1; i >= 0; i--) {
      const b = delayedBombs[i];
      b.timer -= dt;
      const prog = clamp(1 - b.timer / b.maxTimer, 0.05, 1);
      b.telegraph.update(prog);
      const pulse = 0.85 + Math.sin(prog * 22) * 0.25 + prog * 0.45;
      b.core.scale.setScalar(pulse);
      if (b.timer <= 0) {
        b.telegraph.dispose();
        scene.remove(b.core);
        b.coreGeo.dispose();
        b.coreMat.dispose();
        spawnRingVfx(b.x, b.z, b.radius, b.color, 0.42);
        spawnSparks(b.x, b.z, '#ffaa44', 12);
        state.shake = Math.max(state.shake, 0.32);
        sfx.slam();
        if (Math.hypot(p.x - b.x, p.z - b.z) <= b.radius) {
          hurtPlayer(b.dmg);
        }
        delayedBombs.splice(i, 1);
      }
    }
  }

  function updatePriestTethers() {
    clearPriestTethers();
    for (const e of enemies) {
      if (e.hp <= 0 || e.kind !== 'priest') continue;
      const targets = [];
      for (const other of enemies) {
        if (other === e || other.hp <= 0 || other.kind === 'priest' || other.isBoss) continue;
        const d = Math.hypot(other.x - e.x, other.z - e.z);
        if (d <= 9.5) targets.push({ other, d });
      }
      targets.sort((a, b) => a.d - b.d);
      const linked = targets.slice(0, 3);
      for (const item of linked) {
        item.other.priestBuffTimer = 0.25;
        const pts = [new T.Vector3(e.x, 1.35, e.z), new T.Vector3(item.other.x, 1.1, item.other.z)];
        const geo = new T.BufferGeometry().setFromPoints(pts);
        const mat = new T.LineBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.85 });
        const line = new T.Line(geo, mat);
        scene.add(line);
        priestTethers.push({ line, geo, mat });
      }
    }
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
    mode: 'menu', // 'menu' | 'playing' | 'paused' | 'ended' | 'studio' | 'base'
    runSeq: 0,
    pendingVictoryTimer: 0,
    pendingVictorySeq: -1,
    runMode: save.selectedArena === 'virtual_room' ? 'trial' : 'standard', // 'standard' | 'trial' | 'bossrush' | 'endless'
    lastNonTrialMode: 'standard',
    selectedSkillNodeId: 'qk_t1',
    difficultyId: save.selectedDifficulty || 'standard',
    trialTier: save.selectedTrialTier || 1,
    trialStage: 0,
    trialStageTimer: 0,
    trialStageGoal: 0,
    trialStageProgress: 0,
    bloodlineTrialElement: null,
    stoneContest: null,
    stoneContestChecked: false,
    trialNextWaveTimer: 0,
    trialRewardNote: '',
    heroId: 'yanlong',
    baseHeroId: 'yanlong',
    emperorActive: false,
    controlMode: 'auto',
    elapsed: 0,
    hp: 110,
    maxHp: 110,
    level: 1,
    xp: 0,
    xpNeed: 24,
    pendingUpgrades: [],
    activeUpgrade: null,
    energy: 15,
    maxEnergy: 150,
    solar: 50,
    solarDecayDelay: 0,
    kills: 0,
    sealedStones: 0,
    evades: 0,
    hitsTaken: 0,
    comboHits: 0,
    comboTimer: 0,
    maxCombo: 0,
    zenTimer: 0,
    zenSlowTimer: 0,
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
    chestMarks: [68],
    chestIdx: 0,
    riftMarks: [28, 72, 118],
    riftIdx: 0,
    eliteMarks: [{ time: 55, kind: 'grunt', name: '精英鳄鱼兽王' }, { time: 110, kind: 'brute', name: '精英魔牛兽王' }],
    eliteIdx: 0,
    eventMarks: [35, 75, 115],
    eventIdx: 0,
    eclipseTimer: 0,
    bossRushIdx: 0,
    passiveTier: 1,
    fyHitCounter: 0,
    bossSpawned: false,
    bossRef: null,
    bossSealMode: false,
    heroScale: 1.0,
    emperorDomainTimer: 0,
    camFocus: { x: 0, z: 0, softTimer: 0 },
    build: Upgrades.createEmptyBuild(),
    player: {
      x: 0, z: 0, vx: 0, vz: 0, facingSign: 1, visualFlip: 1, aimAngle: 0,
      pose: 'idle', poseTimer: 0, jumpY: 0,
      attackCd: 0, dashCd: 0, dashTimer: 0, dashDx: 1, dashDz: 0, dashGhostTimer: 0,
      dashCharges: 1, dashMaxCharges: 1,
      dashCleaveTimer: 0, boomCd: 0, punchCd: 0, ultCd: 0, invuln: 0, flashTimer: 0,
      shieldReady: false, shieldCd: 0,
      guardTimer: 0, guardTriggered: false,
      emperorShieldTimer: 0, emperorShieldBeamCd: 0, emperorShieldAbsorbed: 0,
      heixiIceBoost: 0,
      whirlTimer: 0, whirlTick: 0, whirlLightningTick: 0, whirlArrowTick: 0,
      blink: null, leap: null, ramCharge: null, chargePunch: null, kickChain: null,
      windStacks: 0, windStackTimer: 0, ultFreezeTimer: 0,
      sealChainTimer: 0, qSealBoost: 1, qSealEnergyGranted: false
    },
    studio: {
      pose: 'idle', closeup: false, showDummy: true, dummyKindIdx: 0, facingSign: 1,
      emperorShieldTimer: 0, slashStage: 0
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
    return kind === 'boss' || kind === 'jiewang' || kind === 'dark_yanlong' || kind === 'shenshan_master' || kind.indexOf('trial_') === 0;
  }

  // 多姿态立绘 Boss（黑暗炎龙 + 血脉试炼四副暗紫幻影）共用出招姿态切换逻辑
  function isPhantomKind(kind) {
    return kind === 'dark_yanlong' || kind.indexOf('trial_') === 0;
  }

  function trialTierCfg(tier = state.trialTier) {
    const list = Base.TRIAL_TIERS || [];
    return list.find(t => t.tier === tier) || list[0] || {
      tier: 1, name: '初境 · 禅定身法', tag: '推荐新手', firstInsight: 2, repeatInsight: 1, repeatStones: 0, enemyScale: 0.85, unlockNote: '', desc: ''
    };
  }

  function renderTrialTierStrip() {
    const host = $('trial-tier-row');
    if (!host) return;
    host.replaceChildren();
    for (const tr of (Base.TRIAL_TIERS || [])) {
      const cleared = (save.trialClearedTier || 0) >= tr.tier;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-pill' + (state.trialTier === tr.tier ? ' is-selected' : '');
      btn.title = tr.desc;
      btn.innerHTML = `<strong>${tr.name}</strong><span>${cleared ? '已通关 · 可重复刷悟性' : tr.tag}</span>`;
      btn.addEventListener('click', () => {
        ensureAudio();
        state.trialTier = tr.tier;
        save.selectedTrialTier = tr.tier;
        Base.writeSave(save);
        renderTrialTierStrip();
        syncLobbyStartCta();
        sfx.crystal(3);
      });
      host.appendChild(btn);
    }
  }

  function syncLobbyStartCta() {
    const isTrial = save.selectedArena === 'virtual_room' || state.runMode === 'trial';
    if (isTrial) state.runMode = 'trial';
    else if (state.runMode === 'trial') state.runMode = state.lastNonTrialMode || 'standard';
    if ($('mode-select-group')) $('mode-select-group').hidden = isTrial;
    if ($('diff-select-group')) $('diff-select-group').hidden = isTrial;
    if ($('trial-tier-group')) $('trial-tier-group').hidden = !isTrial;
    document.querySelectorAll('[data-run-mode]').forEach(b => b.classList.toggle('is-selected', b.dataset.runMode === state.runMode));
    const cfg = heroCfg();
    const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, state.heroId) : { unlocked: true };
    const btn = $('btn-start-play');
    if (btn) {
      btn.classList.toggle('is-locked-cta', !lockInfo.unlocked);
      if (!lockInfo.unlocked) {
        btn.textContent = lockInfo.isEmperor
          ? '帝皇侠未解锁 · 前往光影基地查看条件'
          : `${cfg.name}未解锁 · ${!lockInfo.hasBloodline ? '需先通过血脉试炼' : `需前往【${lockInfo.bloodline.arenaName}】夺回${lockInfo.bloodline.stoneName}`}`;
      } else {
        btn.textContent = `${cfg.name} · 下一步：选择战场 →`;
      }
    }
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

  function applySkillSlotInfo(cfg) {
    const bindSlot = (id, keyTag, skill, extraTip) => {
      const el = $(id);
      if (!el || !skill) return;
      el.querySelector('strong').textContent = skill.name;
      el.querySelector('small').textContent = keyTag;
      el.dataset.tipTitle = `${skill.name}（${keyTag}）`;
      el.dataset.tipMeta = cfg.name;
      el.dataset.tip = extraTip ? `${skill.sub}。${extraTip}` : skill.sub;
    };
    bindSlot('slot-dash', 'Space', cfg.skills.dash, '闪避期间短暂无敌，极限闪避可削减首领韧性并回能');
    bindSlot('slot-boom', 'E / 右键', cfg.skills.e, '副武装技能，升级三选一后解锁并提升阶数');
    bindSlot('slot-punch', 'Q', cfg.skills.q, '封印技，可打断首领金光蓄力并大幅削韧');
    bindSlot('slot-ult', 'R', cfg.skills.ult, '满能量释放，可终结虚弱精英与首领；释放后进入调息冷却');
  }

  function selectHero(id) {
    if (!Roster.HEROES[id]) return;
    state.heroId = id;
    if (id !== 'emperor') state.baseHeroId = id;
    const cfg = heroCfg();
    heroRig.setTexture(heroTex(state.mode === 'studio' ? state.studio.pose : 'idle'));
    heroRig.setRimColor(cfg.glowColor);
    heroGlow.color.set(cfg.glowColor);

    $('hud-emblem').textContent = cfg.emblem;
    $('hud-emblem').style.background = `linear-gradient(135deg, ${cfg.accentColor}, #141a26)`;
    $('hud-hero-name').textContent = cfg.name;
    $('hero-hud-card').style.borderLeftColor = cfg.accentColor;
    syncLobbyStartCta();
    $('start-overlay').style.setProperty('--h-accent', cfg.accentColor);
    $('start-overlay').style.setProperty('--h-glow', cfg.glowColor);
    if (window.ArmorUI && typeof window.ArmorUI.setActiveHero === 'function') {
      window.ArmorUI.setActiveHero(id);
    }

    applySkillSlotInfo(cfg);

    document.querySelectorAll('[data-hero]').forEach(b => b.classList.toggle('is-selected', b.dataset.hero === id));
    document.querySelectorAll('[data-studio-hero]').forEach(b => b.classList.toggle('is-active', b.dataset.studioHero === id));
    if ($('studio-bow-fire')) {
      $('studio-bow-fire').textContent = id === 'emperor' ? '预览 Space 光影折跃' : '预览换手拉弓';
    }
    if (state.mode === 'studio') {
      studioDelayedEvents.length = 0;
      state.studio.emperorShieldTimer = 0;
      if (emperorDome) emperorDome.group.visible = false;
    }
    const bonuses = Base.getTalentBonuses(save, id);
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
      btn.dataset.tipTitle = cfg.name;
      btn.dataset.tipMeta = cfg.shortTitle;
      btn.dataset.tip = `${cfg.tagline}｜武器：${cfg.skills.e.name}｜封印技：${cfg.skills.q.name}`;
      const img = btn.querySelector('img');
      if (img) img.src = heroArtUrl(id);
      const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, id) : { unlocked: true, hasBloodline: true, hasLightStone: true };
      btn.classList.toggle('is-locked', !lockInfo.unlocked);
      let locksEl = btn.querySelector('.hp-dual-locks');
      if (!locksEl) {
        locksEl = document.createElement('span');
        locksEl.className = 'hp-dual-locks';
        btn.appendChild(locksEl);
      }
      if (lockInfo.unlocked) {
        locksEl.innerHTML = '';
        locksEl.hidden = true;
      } else if (lockInfo.isEmperor) {
        locksEl.hidden = false;
        locksEl.innerHTML = `<i class="${lockInfo.canEmperorTrial ? 'is-ok' : ''}">五脉石</i><i>终极试炼</i>`;
      } else {
        locksEl.hidden = false;
        locksEl.innerHTML = `<i class="${lockInfo.hasBloodline ? 'is-ok' : ''}">${lockInfo.hasBloodline ? '✓' : '🔒'}血脉</i><i class="${lockInfo.hasLightStone ? 'is-ok' : ''}">${lockInfo.hasLightStone ? '✓' : '🔒'}光影石</i>`;
      }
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
    const stoneMeta = (() => {
      const bl = (Base.BLOODLINES || []).find(b => b.heroId === cfg.id);
      if (bl) return { glyph: bl.elementLabel, name: bl.stoneName, color: bl.color };
      return { glyph: '帝', name: '五行光影石', color: '#ffd866' };
    })();
    host.style.setProperty('--hp-accent', cfg.accentColor);
    host.style.setProperty('--hp-on-accent', onAccentColor(cfg.accentColor));
    host.innerHTML = `
      <div class="hp-stage">
        <span class="hp-glyph" aria-hidden="true">${cfg.emblem}</span>
        <div class="hero-floating-stone" style="--stone-c:${stoneMeta.color}" aria-hidden="true">
          <div class="stone-crystal"><span>${stoneMeta.glyph}</span></div>
          <div class="stone-orbit-ring"></div>
          <small>${stoneMeta.name}</small>
        </div>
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
          <span data-tip-title="${cfg.skills.dash.name}（Space）" data-tip="${cfg.skills.dash.sub}"><b>Space</b>${cfg.skills.dash.name}</span>
          <span data-tip-title="${cfg.skills.e.name}（E）" data-tip="${cfg.skills.e.sub}"><b>E</b>${cfg.skills.e.name}</span>
          <span data-tip-title="${cfg.skills.q.name}（Q）" data-tip="${cfg.skills.q.sub}"><b>Q</b>${cfg.skills.q.name}</span>
          <span data-tip-title="${cfg.skills.ult.name}（R）" data-tip="${cfg.skills.ult.sub}"><b>R</b>${cfg.skills.ult.name}</span>
        </div>
        ${(() => {
          const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, cfg.id) : { unlocked: true };
          if (lockInfo.unlocked) return '';
          if (lockInfo.isEmperor) {
            return `<div class="hp-lock-banner"><strong>双锁终极条件：</strong>${lockInfo.reason}</div>`;
          }
          return `<div class="hp-lock-banner">
            <span class="${lockInfo.hasBloodline ? 'is-ok' : ''}">① ${lockInfo.bloodline.name}：${lockInfo.hasBloodline ? '已觉醒 ✓' : '未解锁（血脉树达里程碑开启试炼）'}</span>
            <span class="${lockInfo.hasLightStone ? 'is-ok' : ''}">② ${lockInfo.bloodline.stoneName}：${lockInfo.hasLightStone ? '已入库 ✓' : `未夺回（${lockInfo.bloodline.arenaName}实战争夺）`}</span>
          </div>`;
        })()}
      </div>
    `;
  }

  // ---- Light-Shadow Base (魔灵石图鉴 / 光影天赋 / 特摄战场切换) ----
  let modeBeforeBase = 'menu';

  function syncStoneDisplays() {
    if ($('hud-stones')) $('hud-stones').textContent = `${save.stones}石`;
    if ($('base-stones')) $('base-stones').textContent = String(save.stones);
    if ($('lobby-stone-badge')) $('lobby-stone-badge').textContent = `${save.stones}石`;
  }

  function isArenaUnlockedNow(arenaId) {
    return Base.isArenaUnlocked ? Base.isArenaUnlocked(save, arenaId) : save.unlockedArenas.includes(arenaId);
  }

  function isArenaClearedNow(arenaId) {
    return Base.isArenaCleared ? Base.isArenaCleared(save, arenaId) : false;
  }

  function renderStageCoverSvg(ar) {
    const c1 = ar.accent || '#38bdf8';
    const c2 = ar.accent2 || '#ef4444';
    if (ar.id === 'plaza') {
      return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sg-plaza" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0c4a6e"/><stop offset="100%" stop-color="#090d1a"/></linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#sg-plaza)"/>
        <circle cx="255" cy="42" r="24" fill="${c1}" fill-opacity="0.22"/>
        <circle cx="255" cy="42" r="12" fill="#e0f2fe" fill-opacity="0.88"/>
        <g fill="#0f172a" stroke="${c1}" stroke-opacity="0.32" stroke-width="1">
          <rect x="14" y="76" width="38" height="104"/><rect x="58" y="54" width="34" height="126"/>
          <rect x="98" y="88" width="42" height="92"/><rect x="148" y="42" width="46" height="138"/>
          <rect x="202" y="68" width="36" height="112"/><rect x="246" y="80" width="58" height="100"/>
        </g>
        <path d="M0 144 L320 144" stroke="${c1}" stroke-width="2" stroke-opacity="0.55"/>
        <path d="M40 180 L130 144 M280 180 L190 144 M160 180 L160 144" stroke="${c1}" stroke-opacity="0.45"/>
        <polygon points="160,18 168,144 152,144" fill="${c2}" fill-opacity="0.28"/>
      </svg>`;
    }
    if (ar.id === 'harbor') {
      return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sg-harbor" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7c2d12"/><stop offset="58%" stop-color="#3b1d45"/><stop offset="100%" stop-color="#0a0e1b"/></linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#sg-harbor)"/>
        <circle cx="160" cy="112" r="44" fill="${c1}" fill-opacity="0.34"/>
        <circle cx="160" cy="112" r="24" fill="#fed7aa" fill-opacity="0.82"/>
        <g stroke="${c1}" stroke-width="2.2" fill="none" stroke-opacity="0.72">
          <path d="M36 146 L52 44 L122 68"/><path d="M284 146 L264 48 L198 70"/>
        </g>
        <g fill="#111827" stroke="${c2}" stroke-opacity="0.38">
          <rect x="18" y="114" width="66" height="32"/><rect x="90" y="122" width="54" height="24"/>
          <rect x="196" y="118" width="62" height="28"/><rect x="262" y="110" width="44" height="36"/>
        </g>
        <rect y="146" width="320" height="34" fill="#09111f"/>
        <path d="M18 160 Q84 152 160 160 T302 160" stroke="${c1}" stroke-opacity="0.55" fill="none"/>
      </svg>`;
    }
    if (ar.id === 'shadow_realm') {
      return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="sg-shadow" cx="50%" cy="38%" r="65%"><stop offset="0%" stop-color="#9f1239"/><stop offset="60%" stop-color="#2a0a1e"/><stop offset="100%" stop-color="#06070f"/></radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#sg-shadow)"/>
        <circle cx="160" cy="64" r="32" fill="#09070d" stroke="${c1}" stroke-width="3"/>
        <circle cx="160" cy="64" r="46" fill="none" stroke="${c2}" stroke-opacity="0.45" stroke-dasharray="6 5"/>
        <polygon points="0,180 56,96 108,180" fill="#140814" stroke="${c1}" stroke-opacity="0.35"/>
        <polygon points="210,180 264,90 320,180" fill="#140814" stroke="${c1}" stroke-opacity="0.35"/>
        <polygon points="116,180 160,114 204,180" fill="#1b0918" stroke="${c2}" stroke-opacity="0.55"/>
        <path d="M160 98 L160 180" stroke="${c2}" stroke-width="2" stroke-opacity="0.65"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sg-trial" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f294a"/><stop offset="100%" stop-color="#0b1324"/></linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#sg-trial)"/>
      <circle cx="160" cy="66" r="34" fill="none" stroke="${c1}" stroke-width="2.4" stroke-opacity="0.85"/>
      <path d="M160 32 A34 34 0 0 1 160 100 A17 17 0 0 1 160 66 A17 17 0 0 0 160 32 Z" fill="${c1}" fill-opacity="0.45"/>
      <circle cx="160" cy="49" r="4" fill="#0b1324"/><circle cx="160" cy="83" r="4" fill="${c1}"/>
      <ellipse cx="160" cy="144" rx="116" ry="22" fill="#132238" stroke="${c2}" stroke-width="2" stroke-opacity="0.72"/>
      <ellipse cx="160" cy="144" rx="74" ry="12" fill="none" stroke="${c1}" stroke-opacity="0.55"/>
      <path d="M18 134 Q68 118 118 132 T218 130 T308 134" stroke="#e2e8f0" stroke-opacity="0.28" stroke-width="6" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  function renderArenaStrip() {
    const host = $('arena-select-strip');
    if (!host) return;
    host.replaceChildren();
    for (const a of Base.ARENAS) {
      const unlocked = isArenaUnlockedNow(a.id);
      const cleared = isArenaClearedNow(a.id);
      const selected = save.selectedArena === a.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.arena = a.id;
      btn.className = 'arena-pill' + (selected ? ' is-selected' : '') + (unlocked ? '' : ' is-locked') + (a.isTrialMap ? ' is-shenshan-map' : '');
      const subText = !unlocked
        ? (a.unlockReq || '完成前置章节解锁')
        : (cleared ? `${a.tag} · 已通关 ✓` : a.tag);
      btn.innerHTML = `<strong>${a.name}</strong><span>${subText}</span>`;
      btn.addEventListener('click', () => {
        ensureAudio();
        if (!unlocked) {
          showToast(a.unlockReq || `需先通关前置章节，才能解锁「${a.name}」！`, 2.6);
          sfx.hurt();
          return;
        }
        switchArena(a.id);
        state.runMode = a.isTrialMap ? 'trial' : (state.lastNonTrialMode || 'standard');
        renderArenaStrip();
        renderTrialTierStrip();
        syncLobbyStartCta();
        renderBasePanels();
        renderMapSelectOverlay();
        if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
        sfx.crystal(3);
      });
      host.appendChild(btn);
    }
    if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
  }

  function renderMapSelectOverlay() {
    const cardsHost = $('map-stage-cards');
    if (!cardsHost) return;

    const prog = Base.getStoryArenaProgress
      ? Base.getStoryArenaProgress(save)
      : { total: 3, clearedCount: 0, unlockedCount: 1 };
    const pill = $('map-progress-pill');
    if (pill) {
      pill.textContent = `主线解锁 ${prog.unlockedCount} / ${prog.total} · 已通关 ${prog.clearedCount}`;
    }
    const heroPill = $('map-selected-hero-pill');
    if (heroPill) {
      const cfg = heroCfg();
      heroPill.textContent = `出战铠甲：${cfg.name}`;
    }

    cardsHost.replaceChildren();
    for (const ar of Base.ARENAS) {
      const unlocked = isArenaUnlockedNow(ar.id);
      const cleared = isArenaClearedNow(ar.id);
      const selected = save.selectedArena === ar.id;
      const pendingStone = (!ar.isTrialMap && Base.getPendingLightStoneForArena)
        ? Base.getPendingLightStoneForArena(save, ar.id)
        : null;

      const card = document.createElement('button');
      card.type = 'button';
      card.dataset.mapStage = ar.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', selected ? 'true' : 'false');
      card.className = 'map-stage-card'
        + (selected ? ' is-selected' : '')
        + (!unlocked ? ' is-locked' : '')
        + (cleared ? ' is-cleared' : '');
      card.style.setProperty('--stage-c1', ar.accent || '#38bdf8');
      card.style.setProperty('--stage-c2', ar.accent2 || '#ef4444');

      const stateClass = !unlocked
        ? 'map-state-pill is-locked-pill'
        : cleared
          ? 'map-state-pill is-cleared'
          : 'map-state-pill';
      const stateLabel = !unlocked
        ? '🔒 未解锁'
        : ar.isTrialMap
          ? `已破第 ${save.trialClearedTier || 0}/3 境`
          : cleared
            ? '★ 已通关'
            : (selected ? '已选定' : '可出击');

      const lockCurtain = !unlocked
        ? `<div class="map-lock-curtain">
            <div class="map-lock-icon">🔒</div>
            <strong>战区尚未解封</strong>
            <span>${ar.unlockReq || '完成前置章节即可逐步解锁'}</span>
          </div>`
        : '';

      card.innerHTML = `
        <div class="map-card-art">
          ${renderStageCoverSvg(ar)}
          <div class="map-card-badges">
            <span class="map-stage-no">${ar.stageNo || 'STAGE'}</span>
            <span class="${stateClass}">${stateLabel}</span>
          </div>
        </div>
        <div class="map-card-body">
          <span class="map-card-tag">${ar.tag}</span>
          <h3 class="map-card-title">${ar.name}</h3>
          <p class="map-card-desc">${ar.desc}</p>
          <div class="map-card-meta">
            <div class="map-boss-row">
              <span>关底首领</span>
              <strong>${ar.finalBossName || '黑魔兽'}</strong>
            </div>
            <div class="map-event-chip">⚡ ${ar.eventBadge || ar.rewardHint || '特摄高燃战役'}</div>
            ${pendingStone ? `<div class="map-stone-drop-chip">💎 可夺回【${pendingStone.stoneName}】</div>` : ''}
          </div>
        </div>
        ${lockCurtain}
      `;

      card.addEventListener('click', () => {
        ensureAudio();
        if (!unlocked) {
          showToast(ar.unlockReq || `需先通关前置战场才能解锁「${ar.name}」！`, 2.6);
          sfx.hurt();
          return;
        }
        switchArena(ar.id);
        state.runMode = ar.isTrialMap ? 'trial' : (state.lastNonTrialMode || 'standard');
        renderArenaStrip();
        renderTrialTierStrip();
        syncLobbyStartCta();
        renderBasePanels();
        renderMapSelectOverlay();
        if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
        sfx.crystal(3);
      });
      cardsHost.appendChild(card);
    }

    // Sync footer controls: Mode / Trial Tier / Difficulty
    const isTrial = save.selectedArena === 'virtual_room';
    const modeWrap = $('map-foot-mode-wrap');
    const trialWrap = $('map-foot-trial-wrap');
    const diffWrap = $('map-foot-diff-wrap');
    if (modeWrap) modeWrap.hidden = isTrial;
    if (trialWrap) trialWrap.hidden = !isTrial;
    if (diffWrap) diffWrap.hidden = isTrial;

    const modesHost = $('map-foot-modes');
    if (modesHost && !isTrial) {
      modesHost.replaceChildren();
      const modeOpts = [
        { id: 'standard', label: '章节战役' },
        { id: 'bossrush', label: 'Boss 车轮战' },
        { id: 'endless', label: '无尽影潮' }
      ];
      for (const m of modeOpts) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'map-foot-pill' + (state.runMode === m.id ? ' is-selected' : '');
        b.textContent = m.label;
        b.addEventListener('click', () => {
          ensureAudio();
          state.runMode = m.id;
          state.lastNonTrialMode = m.id;
          syncLobbyStartCta();
          renderMapSelectOverlay();
          if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
          sfx.crystal(3);
        });
        modesHost.appendChild(b);
      }
    }

    const trialsHost = $('map-foot-trials');
    if (trialsHost && isTrial) {
      trialsHost.replaceChildren();
      for (const tr of (Base.TRIAL_TIERS || [])) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'map-foot-pill' + (state.trialTier === tr.tier ? ' is-selected' : '');
        b.textContent = tr.name.split(' · ')[0] || tr.name;
        b.title = tr.desc;
        b.addEventListener('click', () => {
          ensureAudio();
          state.trialTier = tr.tier;
          save.selectedTrialTier = tr.tier;
          Base.writeSave(save);
          renderTrialTierStrip();
          syncLobbyStartCta();
          renderMapSelectOverlay();
          if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
          sfx.crystal(3);
        });
        trialsHost.appendChild(b);
      }
    }

    const diffsHost = $('map-foot-diffs');
    if (diffsHost && !isTrial) {
      diffsHost.replaceChildren();
      for (const d of (Base.DIFFICULTIES || [])) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'map-foot-pill' + (state.difficultyId === d.id ? ' is-selected' : '');
        b.textContent = d.name;
        b.title = d.desc;
        b.addEventListener('click', () => {
          ensureAudio();
          state.difficultyId = d.id;
          save.selectedDifficulty = d.id;
          Base.writeSave(save);
          renderDifficultyStrip();
          renderMapSelectOverlay();
          if (window.ArmorUIShell && window.ArmorUIShell.updateDeploySummary) window.ArmorUIShell.updateDeploySummary();
          sfx.crystal(3);
        });
        diffsHost.appendChild(b);
      }
    }

    const launchBtn = $('btn-map-launch');
    if (launchBtn) {
      const cfg = heroCfg();
      const ar = arenaCfg();
      launchBtn.textContent = isTrial
        ? `${cfg.name} · 登神山练武台（${(trialTierCfg().name || '').split(' · ')[0] || '初境'}） →`
        : state.runMode === 'bossrush'
          ? `${cfg.shortTitle} · Boss 车轮战出击 →`
          : state.runMode === 'endless'
            ? `${cfg.shortTitle} · 无尽影潮出击 →`
            : `${cfg.shortTitle} · 合体出击（${ar.name}） →`;
    }
  }

  function launchTrialFromUi(tier = state.trialTier) {
    save.selectedArena = 'virtual_room';
    state.runMode = 'trial';
    state.trialTier = tier;
    save.selectedTrialTier = tier;
    Base.writeSave(save);
    switchArena('virtual_room');
    renderArenaStrip();
    renderTrialTierStrip();
    syncLobbyStartCta();
    $('base-overlay').hidden = true;
    resetRun('playing');
  }

  function renderBasePanels() {
    syncStoneDisplays();
    const devBtn = $('btn-dev-unlock-all');
    if (devBtn) {
      devBtn.classList.toggle('is-active', !!save.devUnlockAll);
      devBtn.textContent = save.devUnlockAll ? '测试：已全解锁 ✓' : '测试：一键全解锁';
    }
    const rb = $('base-records-bar');
    if (rb) {
      const m = Math.floor((save.bestEndlessSec || 0) / 60);
      const s = Math.floor((save.bestEndlessSec || 0) % 60);
      const tStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const brSec = save.bestBossRushSec || 0;
      const brStr = brSec > 0 ? `${String(Math.floor(brSec / 60)).padStart(2, '0')}:${String(brSec % 60).padStart(2, '0')}` : '--:--';
      const tierLabel = save.trialClearedTier >= 3 ? '宗师圆满' : save.trialClearedTier === 2 ? '精进已破' : save.trialClearedTier === 1 ? '初境已破' : '未闯神山';
      rb.innerHTML = `<span>神山境界 <b>${tierLabel}</b></span><span>武学已投 <b>${save.skillTreeSpent || 0} 石</b></span><span>累计封印 <b>${save.totalSealed || 0} 石</b></span><span>最高连击 <b>${save.bestCombo || 0} HIT</b></span><span>车轮最快 <b>${brStr}</b></span><span>无尽最长 <b>${tStr}</b></span>`;
    }

    // 1. 「铠甲」页：悬浮五行光影石血脉共鸣祭坛（6 槽）
    const tHost = $('base-panel-talents');
    if (tHost) {
      tHost.replaceChildren();
      // ---- 紧凑悬浮光影石祭坛（6槽横向悬浮条） ----
      if (Base.getBloodlineMilestoneState && Base.BLOODLINES) {
        const ms = Base.getBloodlineMilestoneState(save);
        const altar = document.createElement('section');
        altar.className = 'ls-altar-bar';
        const msChips = ms.milestones.map((m, idx) => {
          const reached = ms.invested >= m;
          return `<span class="ls-ms-chip ${reached ? 'is-reached' : ''}">里程碑 ${idx + 1} · ${m}石${reached ? ' ✓' : ''}</span>`;
        }).join('');
        altar.innerHTML = `
          <div class="ls-altar-top">
            <div class="ls-altar-title">
              <strong>悬浮五行光影石 · 血脉共鸣祭坛</strong>
              <small>武学已投 <b>${ms.invested}</b> 石 · 可试炼名额 <b>${ms.availableChoices}</b>${ms.nextMilestone ? ` · 下一里程碑 ${ms.nextMilestone} 石` : ' · 全里程碑已达成'}</small>
            </div>
            <div class="ls-altar-milestones">${msChips}</div>
          </div>
        `;
        const row = document.createElement('div');
        row.className = 'ls-stones-row';

        Base.BLOODLINES.forEach((bl, idx) => {
          const hasBl = !!(save.devUnlockAll || (save.bloodlines && save.bloodlines.includes(bl.id)));
          const hasSt = !!(save.devUnlockAll || (save.lightStones && save.lightStones.includes(bl.id)));
          const trialCheck = Base.canStartBloodlineTrial(save, bl.id);
          const complete = hasBl && hasSt;
          const actionable = !hasBl && trialCheck.ok;
          const dormant = !hasBl && !hasSt && !actionable;

          const slot = document.createElement('button');
          slot.type = 'button';
          slot.className = 'ls-stone-slot'
            + (complete ? ' is-complete' : '')
            + (actionable ? ' is-actionable' : '')
            + (dormant ? ' is-dormant' : '');
          slot.style.setProperty('--stone-c', bl.color);
          slot.style.setProperty('--gem-delay', `${(idx * 0.35).toFixed(2)}s`);

          const statusLine = complete
            ? `${bl.stoneName}已归位 ✓`
            : actionable
              ? `点击开启血脉试炼 →`
              : hasBl
                ? `去${bl.arenaName.slice(0, 4)}夺石`
                : `待里程碑 (${ms.invested}/${ms.nextMilestone || 36}石)`;

          slot.title = complete
            ? `${bl.armorName}（${bl.name} + ${bl.stoneName}）已双锁解锁，可随时出战`
            : actionable
              ? `点击进入虚拟战斗室 1v1 镜像考核，觉醒【${bl.name}】`
              : hasBl
                ? `已觉醒${bl.name}，前往【${bl.arenaName}】击败守护精英夺回${bl.stoneName}`
                : (trialCheck.reason || `继续在「加点」页点亮星图达到里程碑即可开启试炼`);

          slot.innerHTML = `
            <span class="ls-mini-gem"><span>${bl.elementLabel}</span></span>
            <span class="ls-stone-info">
              <strong>${bl.armorName} · ${bl.stoneName}</strong>
              <small>${statusLine}</small>
            </span>
          `;

          slot.addEventListener('click', () => {
            ensureAudio();
            if (actionable) {
              launchBloodlineTrial(bl.id);
            } else if (complete) {
              selectHero(bl.heroId);
              showToast(`已切换出战铠甲：${bl.armorName}（${bl.stoneName}共鸣）`, 2.0);
              sfx.crystal(4);
            } else if (hasBl && !hasSt) {
              showToast(`前往【${bl.arenaName}】击败守护精英，即可夺回${bl.stoneName}！`, 2.8);
              sfx.crystal(2);
            } else {
              showToast(trialCheck.reason || `继续在「加点」页星图投入魔灵石达 ${ms.nextMilestone || 36} 石，开启${bl.name}试炼！`, 2.6);
              sfx.crystal(1);
            }
          });
          row.appendChild(slot);
        });

        // 第6槽：帝皇侠终极光影核心
        const blCnt = (save.bloodlines || ['fire']).length;
        const stCnt = (save.lightStones || ['fire']).length;
        const empActionable = !ms.emperorUnlocked && ms.canEmperorTrial;
        const empSlot = document.createElement('button');
        empSlot.type = 'button';
        empSlot.className = 'ls-stone-slot'
          + (ms.emperorUnlocked ? ' is-complete' : '')
          + (empActionable ? ' is-actionable' : '')
          + (!ms.emperorUnlocked && !empActionable ? ' is-dormant' : '');
        empSlot.style.setProperty('--stone-c', '#ffd866');
        empSlot.style.setProperty('--gem-delay', '1.75s');
        empSlot.innerHTML = `
          <span class="ls-mini-gem"><span>帝</span></span>
          <span class="ls-stone-info">
            <strong>帝皇侠 · 终极</strong>
            <small>${ms.emperorUnlocked ? '五行终极已解锁 ✓' : empActionable ? '点击开启终极试炼 →' : `血脉${blCnt}/5 · 石${stCnt}/5`}</small>
          </span>
        `;
        empSlot.addEventListener('click', () => {
          ensureAudio();
          if (empActionable) {
            launchBloodlineTrial('emperor');
          } else if (ms.emperorUnlocked) {
            selectHero('emperor');
            showToast('已切换终极铠甲：帝皇侠！', 2.2);
            sfx.evolution();
          } else {
            showToast(`需集齐五行血脉(${blCnt}/5)与五颗光影石(${stCnt}/5)，开启帝皇侠终极试炼！`, 2.8);
            sfx.crystal(1);
          }
        });
        row.appendChild(empSlot);
        altar.appendChild(row);
        tHost.appendChild(altar);
      }
    }

    // 2. 「加点」页：神山星图技能树 + 武学详情（独立页签，打开即可见，无需下滑）
    const addHost = $('base-panel-add');
    if (addHost) {
      addHost.replaceChildren();
      const allNodes = Base.SKILL_TREE || [];
      if (!allNodes.some(n => n.id === state.selectedSkillNodeId)) {
        state.selectedSkillNodeId = (allNodes[0] && allNodes[0].id) || 'qk_t1';
      }
      const layout = document.createElement('div');
      layout.className = 'st-split-v2';

      // LEFT: 炫酷星图技能树面板（3脉六角能量核心 + 发光导能管 + 底部五铠宗师星徽）
      const board = document.createElement('div');
      board.className = 'st-starboard';

      const cols = document.createElement('div');
      cols.className = 'st-constellation-cols';
      for (const br of (Base.SKILL_BRANCHES || [])) {
        const pillar = document.createElement('div');
        pillar.className = 'st-pillar';
        pillar.style.setProperty('--br-color', br.color);
        pillar.innerHTML = `<div class="st-pillar-head"><strong>${br.name}</strong><small>${br.subtitle}</small></div>`;

        const nodes = allNodes.filter(n => n.branch === br.id).sort((a, b2) => a.tier - b2.tier);
        nodes.forEach((node, idx) => {
          const lv = (save.skillTree && save.skillTree[node.id]) || 0;
          if (idx > 0) {
            const parentLv = (save.skillTree && save.skillTree[nodes[idx - 1].id]) || 0;
            const conduit = document.createElement('div');
            conduit.className = 'st-conduit' + (parentLv > 0 ? ' is-lit' : '');
            pillar.appendChild(conduit);
          }
          const check = Base.canUnlockSkillNode(save, node.id);
          const maxed = lv >= node.maxLevel;
          const selected = state.selectedSkillNodeId === node.id;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.skillNode = node.id;
          btn.className = 'st-node-card'
            + (lv > 0 ? ' is-owned' : '')
            + (!maxed && check.ok ? ' is-available' : '')
            + (!maxed && !check.ok && lv === 0 ? ' is-locked' : '')
            + (selected ? ' is-selected' : '');
          btn.innerHTML = `
            <span class="st-hex-core">${node.icon}</span>
            <span class="st-node-text">
              <b>${node.name}</b>
              <span class="st-node-sub">
                <span>TIER ${node.tier} · ${node.cost}石</span>
                <em class="st-lv-tag">${lv}/${node.maxLevel}</em>
              </span>
            </span>
          `;
          btn.addEventListener('click', () => {
            ensureAudio();
            state.selectedSkillNodeId = node.id;
            renderBasePanels();
            sfx.crystal(3);
          });
          pillar.appendChild(btn);
        });
        cols.appendChild(pillar);
      }
      board.appendChild(cols);

      // Bottom 五铠宗师奥义星徽坞
      const gmDock = document.createElement('div');
      gmDock.className = 'st-gm-dock';
      const gmUnlocked = (save.trialClearedTier || 0) >= 3;
      gmDock.innerHTML = `<div class="st-gm-dock-head"><strong>五铠本命宗师奥义</strong><small>${gmUnlocked ? '点击星徽查看并消耗魔灵石点亮' : '通关神山第 3 境「宗师印证」解锁'}</small></div>`;
      const gmMedals = document.createElement('div');
      gmMedals.className = 'st-gm-medals';
      for (const node of allNodes.filter(n => n.branch === 'master')) {
        const lv = (save.skillTree && save.skillTree[node.id]) || 0;
        const check = Base.canUnlockSkillNode(save, node.id);
        const maxed = lv >= node.maxLevel;
        const selected = state.selectedSkillNodeId === node.id;
        const isCurHero = node.heroOnly === (state.baseHeroId || state.heroId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.skillNode = node.id;
        btn.className = 'st-gm-medal'
          + (lv > 0 ? ' is-owned' : '')
          + (!maxed && check.ok ? ' is-available' : '')
          + (!maxed && !check.ok && lv === 0 ? ' is-locked' : '')
          + (selected ? ' is-selected' : '')
          + (isCurHero ? ' is-current-hero' : '');
        btn.innerHTML = `<em>${node.icon}</em><span>${node.name.replace('宗师 · ', '')}</span>`;
        btn.addEventListener('click', () => {
          ensureAudio();
          state.selectedSkillNodeId = node.id;
          renderBasePanels();
          sfx.crystal(3);
        });
        gmMedals.appendChild(btn);
      }
      gmDock.appendChild(gmMedals);
      board.appendChild(gmDock);

      // RIGHT: 独立清爽武学详情卡
      const inspector = document.createElement('aside');
      inspector.className = 'st-inspector-v2';
      const curNode = allNodes.find(n => n.id === state.selectedSkillNodeId) || allNodes[0];
      if (curNode) {
        const curLv = (save.skillTree && save.skillTree[curNode.id]) || 0;
        const maxed = curLv >= curNode.maxLevel;
        const check = Base.canUnlockSkillNode(save, curNode.id);
        const brObj = (Base.SKILL_BRANCHES || []).find(x => x.id === curNode.branch);
        const accent = brObj ? brObj.color : '#f5c542';
        inspector.style.setProperty('--ins-color', accent);

        const tierTitle = curNode.tier === 4 ? 'T4 · 本命宗师奥义' : curNode.tier === 3 ? 'T3 · 高阶绝学' : curNode.tier === 2 ? 'T2 · 机制质变' : 'T1 · 武学根基';
        const reqText = curNode.reqTrialTier > 0
          ? ((save.trialClearedTier || 0) >= curNode.reqTrialTier ? `已通过神山第 ${curNode.reqTrialTier} 境 ✓` : `需先通过神山第 ${curNode.reqTrialTier} 境`)
          : '无境界门槛 · 随时可点亮';

        inspector.innerHTML = `
          <div class="st-ins-v2-head">
            <span class="st-ins-v2-core">${curNode.icon}</span>
            <div>
              <small>${brObj ? brObj.name : '五铠宗师'} · ${tierTitle}</small>
              <h3>${curNode.name}</h3>
            </div>
            <span class="st-ins-v2-lv">LV.${curLv}/${curNode.maxLevel}</span>
          </div>
          <p class="st-ins-v2-desc">${curNode.desc(curLv)}</p>
          <div class="st-ins-v2-req ${check.ok || maxed ? 'is-ok' : ''}">${maxed ? '此武学已臻圆满境界' : reqText}</div>
        `;

        const actBtn = document.createElement('button');
        actBtn.type = 'button';
        actBtn.id = 'btn-skill-unlock';
        actBtn.className = maxed ? 'btn-secondary st-ins-v2-cta' : 'btn-primary st-ins-v2-cta';
        actBtn.disabled = maxed || !check.ok;
        actBtn.textContent = maxed ? '已满阶' : check.ok ? `消耗 ${curNode.cost} 颗魔灵石 · 点亮星核` : check.reason;
        actBtn.addEventListener('click', () => {
          ensureAudio();
          const res = Base.upgradeSkillNode(save, curNode.id);
          if (res.ok) {
            selectHero(state.baseHeroId || state.heroId);
            renderBasePanels();
            showToast(`已消耗 ${curNode.cost} 魔灵石点亮【${curNode.name}】！`, 2.4);
            sfx.evolution();
          }
        });
        inspector.appendChild(actBtn);

        const foot = document.createElement('div');
        foot.className = 'st-ins-v2-foot';

        const respecBtn = document.createElement('button');
        respecBtn.type = 'button';
        respecBtn.id = 'btn-skill-respec';
        respecBtn.className = 'hud-btn';
        respecBtn.disabled = (save.skillTreeSpent || 0) <= 0;
        respecBtn.textContent = (save.skillTreeSpent || 0) > 0
          ? `免费洗点（全额退还 ${save.skillTreeSpent} 石）`
          : '免费洗点（暂未加点）';
        respecBtn.addEventListener('click', () => {
          ensureAudio();
          const refunded = Base.respecSkillTree(save);
          if (refunded > 0) {
            selectHero(state.baseHeroId || state.heroId);
            renderBasePanels();
            showToast(`已免费洗点，全额退还 ${refunded} 颗魔灵石！`, 2.4);
            sfx.levelUp();
          }
        });

        const goShenshan = document.createElement('button');
        goShenshan.type = 'button';
        goShenshan.className = 'hud-btn is-gold-btn';
        goShenshan.textContent = '前往神山云海练武台 →';
        goShenshan.addEventListener('click', () => {
          ensureAudio();
          const nextTier = Math.min(3, (save.trialClearedTier || 0) + 1);
          launchTrialFromUi(nextTier);
        });

        foot.append(respecBtn, goShenshan);
        inspector.appendChild(foot);
      }

      layout.append(board, inspector);
      addHost.appendChild(layout);
    }

    // 3. Bestiary (魔灵石图鉴)
    const bHost = $('base-panel-bestiary');
    if (bHost) {
      bHost.replaceChildren();
      for (const item of Base.BESTIARY) {
        const rec = save.bestiary[item.id] || { seen: 0, sealed: 0 };
        const lit = rec.seen > 0 || rec.sealed > 0;
        const card = document.createElement('div');
        card.className = 'b-card ' + (lit ? 'is-lit' : 'is-unseen');
        card.innerHTML = `
          <img class="b-thumb" src="${sprites.enemyThumbs[item.spriteKey] || ''}" alt="${item.name}">
          <div class="b-card-head"><h3>${item.name}</h3><span class="b-tier">${item.tier}</span></div>
          <p>${item.desc}</p>
          <div class="b-meta">${lit ? `击败 ${rec.seen} 次 · 封印 ${rec.sealed} 颗` : '尚未遭遇 · 进入战场封印点亮'}</div>
        `;
        bHost.appendChild(card);
      }
    }

    // 3. Arenas (4 张独立出击地图：逐步通关解锁 + 独立神山云海练武台)
    const aHost = $('base-panel-arenas');
    if (aHost) {
      aHost.replaceChildren();
      for (const ar of Base.ARENAS) {
        const unlocked = isArenaUnlockedNow(ar.id);
        const cleared = isArenaClearedNow(ar.id);
        const selected = save.selectedArena === ar.id;
        const card = document.createElement('div');
        card.className = 'b-card' + (selected ? ' is-lit' : '') + (ar.isTrialMap ? ' is-shenshan-card' : '');
        card.innerHTML = `
          <div class="b-card-head"><h3>${ar.name}</h3><span class="b-tier">${cleared ? `${ar.tag} · 已通关 ✓` : ar.tag}</span></div>
          <p>${ar.desc}</p>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = selected ? 'btn-secondary' : 'btn-primary';
        if (!unlocked) {
          btn.disabled = true;
          btn.textContent = ar.unlockReq || '完成前置章节解锁';
        } else if (ar.isTrialMap) {
          btn.textContent = '直接进入神山练武台';
        } else {
          btn.textContent = selected ? '当前出战地图' : '切换至此地图';
        }
        btn.addEventListener('click', () => {
          ensureAudio();
          if (ar.isTrialMap) {
            launchTrialFromUi(Math.min(3, (save.trialClearedTier || 0) + 1));
            return;
          }
          if (!unlocked) {
            showToast(ar.unlockReq || '请先通关前置章节！', 2.6);
            return;
          }
          sfx.crystal(4);
          switchArena(ar.id);
          state.runMode = state.lastNonTrialMode || 'standard';
          renderArenaStrip();
          syncLobbyStartCta();
          renderBasePanels();
          renderMapSelectOverlay();
        });
        card.appendChild(btn);
        aHost.appendChild(card);
      }
    }
  }

  function openBaseModal(initialTab = 'add') {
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
    const raw = tab === 'armor' ? 'talents' : tab === 'trials' ? 'arenas' : tab;
    const key = ['add', 'talents', 'bestiary', 'arenas'].includes(raw) ? raw : 'add';
    document.querySelectorAll('[data-base-tab]').forEach(b => {
      const active = b.dataset.baseTab === key;
      b.classList.toggle('is-active', active);
      b.classList.toggle('is-selected', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if ($('base-panel-add')) $('base-panel-add').hidden = key !== 'add';
    if ($('base-panel-talents')) $('base-panel-talents').hidden = key !== 'talents';
    if ($('base-panel-bestiary')) $('base-panel-bestiary').hidden = key !== 'bestiary';
    if ($('base-panel-arenas')) $('base-panel-arenas').hidden = key !== 'arenas';
  }

  // ---- Pause Menu & Live Combat Stats ----
  function computeLiveCombatStats() {
    const cfg = heroCfg();
    const s = getStats();
    const effAttackCd = cfg.attackCd * s.haste;
    const passive = Combat ? Combat.getHeroPassive(state.heroId, state.level) : null;

    const cs = Upgrades.getCooldownSummary ? Upgrades.getCooldownSummary(state.build) : null;
    const cdrText = cs
      ? `E -${Math.round(cs.e * 100)}% Q -${Math.round(cs.q * 100)}% R -${Math.round(cs.r * 100)}% 闪 -${Math.round(cs.dash * 100)}%`
      : '—';

    return [
      { label: '铠甲强度', value: `${Math.ceil(state.hp)} / ${state.maxHp}`, capped: false },
      { label: '冷却缩减', value: cdrText, capped: !!(cs && cs.capped), capNote: '合计上限35%' },
      { label: '全局力量', value: `${s.power.toFixed(2)}×`, capped: s.powerCapped, capNote: `上限${COMBAT_CAPS.power.toFixed(2)}×` },
      { label: '挥斩速率', value: `${(1 / effAttackCd).toFixed(2)} 次/秒`, capped: s.hasteCapped, capNote: '攻速已满' },
      { label: '太阳光影', value: s.isOverclocked ? `${Math.round(state.solar)}% 超频` : `${Math.round(state.solar)}%`, capped: s.isOverclocked, capNote: '+10%伤' },
      { label: '移动速度', value: `${s.moveSpeed.toFixed(2)} m/s`, capped: false },
      { label: '暴击率', value: `${Math.round(s.critChance * 100)}%`, capped: s.critChance >= 1, capNote: '百暴' },
      { label: '连携倍率', value: `${Math.round((s.fusionMult || 1) * 100)}%`, capped: (s.fusionMult || 1) > 1.05, capNote: '神山增幅' },
      { label: passive ? `${passive.name}` : '必杀充能', value: passive ? `${passive.tier} 阶觉醒` : `${Math.round(s.energyMult * 100)}%`, capped: passive ? passive.tier >= 3 : false, capNote: '满阶' }
    ];
  }

  function renderRecipeCards(container) {
    if (!container) return;
    container.replaceChildren();
    const activeHero = state.emperorActive ? 'emperor' : state.heroId;
    const list = Upgrades.getAllResonanceStatuses(activeHero, state.build);
    for (const rec of list) {
      const card = document.createElement('div');
      card.className = `recipe-card is-${rec.status}`;
      card.style.setProperty('--rec-color', rec.color);
      const badge = rec.active ? '已激活' : rec.status === 'ready' ? '共鸣就绪' : `${rec.progress}/2`;
      card.innerHTML = `
        <div class="recipe-top">
          <span class="recipe-icon">${rec.icon}</span>
          <div class="recipe-titles">
            <strong>${rec.name}</strong>
            <small>${rec.reqLabel}</small>
          </div>
          <span class="recipe-state">${badge}</span>
        </div>
        <p>${rec.desc}</p>
      `;
      container.appendChild(card);
    }
  }

  function renderPauseModal() {
    const cfg = heroCfg();
    const secs = Math.floor(state.elapsed);
    const timeStr = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    if ($('pause-meta')) {
      const modeTag = state.runMode === 'trial' ? `神山试炼·${trialTierCfg().name}` : diffCfg().name;
      $('pause-meta').textContent = `${cfg.shortTitle} · LV.${state.level} · ${modeTag} · ${timeStr} · 杀 ${state.kills} · 最高连击 ${state.maxCombo}`;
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
      const activeHero = state.emperorActive ? 'emperor' : state.heroId;
      const ht = Upgrades.HERO_TRAINING[activeHero] || Upgrades.HERO_TRAINING.yanlong;
      if (ht && ht.play) {
        const tip = document.createElement('div');
        tip.className = 'pause-empty-note';
        tip.style.width = '100%';
        tip.textContent = `【实战打法】${ht.play}`;
        buildHost.appendChild(tip);
      }
      const picked = (state.build && state.build.pickedCards) || [];
      if (!picked.length) {
        const empty = document.createElement('div');
        empty.className = 'pause-empty-note';
        empty.textContent = '尚未选择强化（升级或拾取光影补给箱开启三选一）';
        buildHost.appendChild(empty);
      } else {
        for (const item of picked) {
          const chip = document.createElement('span');
          chip.className = 'build-chip' + (item.isEvolution || item.isResonance ? ' is-evo' : '');
          chip.title = `${item.tag} · ${item.effect}`;
          chip.innerHTML = `<b>${item.icon} [${item.tag}]</b>${item.name}${item.rank > 1 ? ` Lv.${item.rank}` : ''} · ${item.effect}`;
          buildHost.appendChild(chip);
        }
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

  // ---- Two-tier run messaging: bottom short toast (pickups/rewards) + center banner (key beats) ----
  // 短提示：同屏 1 条，排队最多 3 条，默认 2.2s 消失，相同文案去重
  const TOAST_DEFAULT_DURATION = 2.2;
  const TOAST_QUEUE_MAX = 3;
  const toastState = { text: '', remain: 0 };
  const toastQueue = [];

  function paintToast(text, duration) {
    toastState.text = text;
    toastState.remain = duration;
    const el = $('toast-banner');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('is-hidden');
  }

  function showToast(msg, duration = TOAST_DEFAULT_DURATION) {
    if (!msg) return;
    const text = String(msg);
    const dur = clamp(duration, 1.2, 2.8);
    if (toastState.remain > 0 && toastState.text === text) {
      toastState.remain = Math.max(toastState.remain, dur);
      return;
    }
    for (let i = 0; i < toastQueue.length; i++) {
      if (toastQueue[i].text === text) return;
    }
    if (toastState.remain <= 0) {
      paintToast(text, dur);
      return;
    }
    if (toastQueue.length >= TOAST_QUEUE_MAX) toastQueue.shift();
    toastQueue.push({ text, duration: dur });
  }

  function updateToastQueue(dt) {
    if (toastState.remain > 0) {
      toastState.remain -= dt;
      if (toastState.remain <= 0) {
        toastState.remain = 0;
        toastState.text = '';
        const el = $('toast-banner');
        if (el) el.classList.add('is-hidden');
      }
    }
    if (toastState.remain <= 0 && toastQueue.length > 0) {
      const next = toastQueue.shift();
      paintToast(next.text, next.duration);
    }
  }
  window.ArmorToast = showToast;

  function addSolar(amount) {
    state.solar = clamp((state.solar || 0) + amount, 0, 100);
    if (amount > 0) state.solarDecayDelay = 2.8;
  }

  // 中央横幅：单通道 + 优先级（3 关键节点 / 2 常规事件 / 1 必杀字样等即时反馈）
  // 同屏 1 条；高级打断低级（低级退回队首），低级不排队直接丢弃，避免刷屏
  const bannerState = { active: null, queue: [], timer: null };
  const BANNER_QUEUE_MAX = 3;

  function paintBanner(entry) {
    const el = $('ult-callout');
    if (!el) return;
    bannerState.active = entry;
    el.textContent = entry.text;
    el.classList.remove('is-visible');
    void el.offsetWidth;
    el.classList.add('is-visible');
    bannerState.timer = setTimeout(() => {
      bannerState.timer = null;
      bannerState.active = null;
      el.classList.remove('is-visible');
      flushBannerQueue();
    }, entry.duration * 1000);
  }

  function flushBannerQueue() {
    if (bannerState.active || bannerState.queue.length === 0) return;
    bannerState.queue.sort((a, b) => b.priority - a.priority);
    paintBanner(bannerState.queue.shift());
  }

  function clearBanner() {
    if (bannerState.timer !== null) {
      clearTimeout(bannerState.timer);
      bannerState.timer = null;
    }
    bannerState.active = null;
    bannerState.queue.length = 0;
    const el = $('ult-callout');
    if (el) el.classList.remove('is-visible');
  }

  function triggerBanner(text, duration = 0.9, priority = 2) {
    if (!text) return;
    const entry = { text: String(text), duration, priority };
    const active = bannerState.active;
    if (active) {
      if (active.text === entry.text) {
        if (bannerState.timer !== null) clearTimeout(bannerState.timer);
        paintBanner(entry);
        return;
      }
      if (priority > active.priority) {
        if (active.priority >= 2) {
          bannerState.queue.unshift(active);
          if (bannerState.queue.length > BANNER_QUEUE_MAX) bannerState.queue.pop();
        }
        if (bannerState.timer !== null) clearTimeout(bannerState.timer);
        paintBanner(entry);
        return;
      }
      if (priority <= 1) return;
      if (bannerState.queue.some(q => q.text === entry.text)) return;
      bannerState.queue.push(entry);
      if (bannerState.queue.length > BANNER_QUEUE_MAX) {
        bannerState.queue.sort((a, b) => a.priority - b.priority);
        bannerState.queue.shift();
      }
      return;
    }
    paintBanner(entry);
  }

  // ---- Module 1: High-Contrast 3-Slot Roguelite Card Modal (1/2/3 Quick-Pick + 2 Rerolls) ----
  function xpNeedForLevel(lv) {
    const table = [0, 24, 52, 92, 145, 215, 300];
    if (lv < table.length) return table[lv];
    return Math.round(300 + (lv - 6) * 115);
  }

  function renderFusionBar() {
    const host = $('fusion-bar');
    if (!host) return;
    host.replaceChildren();
    if (state.mode === 'studio' || state.mode === 'menu') {
      host.hidden = true;
      return;
    }
    const activeHero = state.emperorActive ? 'emperor' : state.heroId;
    const pills = [];

    // Show locked hero signature style pill if chosen
    if (state.build && state.build.signatureStyleLabel) {
      const hasEvo = (state.build.signatureEvoCount || 0) > 0;
      pills.push({
        icon: hasEvo ? '★' : '⚔',
        text: hasEvo ? `${state.build.signatureStyleLabel} · 升阶` : state.build.signatureStyleLabel,
        color: hasEvo ? '#facc15' : '#ff944d',
        active: true,
        title: `已主修兵器路数：${state.build.signatureStyleLabel}`
      });
    }

    // Show active & ready dual-element WuXing resonances
    const statuses = Upgrades.getAllResonanceStatuses(activeHero, state.build)
      .filter(f => f.active || f.status === 'ready');
    for (const f of statuses) {
      pills.push({
        icon: f.icon,
        text: f.active ? f.name : `${f.name} · 就绪`,
        color: f.color,
        active: f.active,
        title: `${f.name}（${f.reqLabel}）：${f.desc}`
      });
    }

    host.hidden = pills.length === 0;
    for (const p of pills) {
      const pill = document.createElement('span');
      pill.className = 'fusion-pill' + (p.active ? ' is-active' : ' is-ready');
      pill.style.setProperty('--f-color', p.color);
      pill.dataset.tipTitle = p.text;
      pill.dataset.tip = p.title;
      pill.innerHTML = `<em>${p.icon}</em><span>${p.text}</span>`;
      host.appendChild(pill);
    }
  }

  function renderBuildStrip() {
    renderFusionBar();
  }

  function renderUpgradeModal() {
    const overlay = $('upgrade-overlay');
    const active = state.activeUpgrade;
    if (!overlay || !active) return;

    const isEvo = active.source === 'evo_box';
    const meta = active.meta || Upgrades.LINE_META.mixed;

    const modalBox = overlay.querySelector('.rc-modal');
    if (modalBox) {
      modalBox.classList.remove('theme-signature', 'theme-wuxing', 'theme-tactical', 'theme-rescue');
      if (meta.themeClass) modalBox.classList.add(meta.themeClass);
      modalBox.classList.toggle('is-evo-box', isEvo);
    }

    if ($('upgrade-source-badge')) $('upgrade-source-badge').textContent = meta.badge;
    if ($('upgrade-title')) $('upgrade-title').textContent = meta.title;
    if ($('upgrade-subtitle')) {
      const b = state.build || {};
      const wx = b.wuxing || {};
      const elTxt = ['fire', 'wood', 'water', 'earth', 'metal']
        .map(el => `${Upgrades.ELEMENTS[el].name}${wx[el] || 0}`).join(' ');
      const activeHero = state.emperorActive ? 'emperor' : state.heroId;
      const resTxt = (Upgrades.getAllResonanceStatuses(activeHero, b) || [])
        .filter(r => r.active).map(r => r.name).join('、');
      const summary = `${b.artStyleLabel ? '流派 ' + b.artStyleLabel : '流派未定型'} · 五行 ${elTxt}${resTxt ? ' · 共鸣 ' + resTxt : ''}`;
      $('upgrade-subtitle').textContent = active.reason ? `${active.reason} · ${summary}` : summary;
    }
    if ($('upgrade-level-badge')) $('upgrade-level-badge').textContent = `LV.${state.level}`;
    const queueEl = $('upgrade-queue-badge');
    if (queueEl) {
      const totalWaiting = 1 + (state.pendingUpgrades ? state.pendingUpgrades.length : 0);
      queueEl.hidden = totalWaiting <= 1;
      queueEl.textContent = `待选 ${totalWaiting}`;
    }

    const cardsHost = $('upgrade-cards');
    if (cardsHost) {
      cardsHost.replaceChildren();
      active.choices.forEach((c, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const stateCls = c.isFull ? ' is-full'
          : c.isRisk ? ' is-risk'
            : (c.line === 'art' && c.tier === 3) ? ' is-evolution'
              : c.isStyleLock ? ' is-exclusive'
                : '';
        btn.className = `rc-card cat-${c.cssCat || c.category || 'wuxing'}${stateCls}`;
        btn.style.setProperty('--card-accent', c.color || meta.accent || '#ff944d');
        btn.dataset.index = String(idx);
        btn.dataset.category = c.category || '';
        btn.dataset.cardId = c.id || '';
        btn.setAttribute('role', 'listitem');
        if (c.isFull) {
          btn.disabled = true;
          btn.setAttribute('aria-disabled', 'true');
        }

        const lineLabel = c.isFull ? '本线已满'
          : c.line === 'art' ? (c.isStyleLock ? '武装 · 定型' : `武装 · ${c.tier === 3 ? '终极' : '进阶'}`)
            : c.line === 'wuxing' ? `五行 · ${c.nextRank}/${c.maxRank} 阶`
              : c.isRisk ? '支援 · 契约'
                : c.isSupply ? '支援 · 补给'
                  : '支援 · 机制';

        // 卡面只保留核心效果；作用对象 / 相生 / 冷却等次要词条收进长按（桌面悬停）详情浮层
        const tipParts = [];
        if (c.hook) tipParts.push(`作用：${c.hook}`);
        if (c.synergyHint) tipParts.push(c.synergyHint);
        btn.innerHTML = `
          <div class="rc-slot-bar">
            <span class="rc-slot-label"><span class="rc-key">${idx + 1}</span>${lineLabel}</span>
            <span class="rc-tag">${c.tag || ''}</span>
          </div>
          <div class="rc-title-row">
            <span class="rc-icon" aria-hidden="true">${c.icon || '✦'}</span>
            <h3 class="rc-name">${c.name}</h3>
          </div>
          <p class="rc-effect">${c.effectText || c.effect || ''}</p>
          ${c.shortHint ? `<p class="rc-hint">${c.shortHint}</p>` : ''}
        `;
        btn.dataset.tipTitle = c.name;
        btn.dataset.tipMeta = lineLabel;
        btn.dataset.tip = `${c.effectText || c.effect || ''}${tipParts.length ? ` · ${tipParts.join(' · ')}` : ''}`;
        btn.addEventListener('click', () => {
          ensureAudio();
          chooseUpgradeCard(idx);
        });
        cardsHost.appendChild(btn);
      });
    }

    const rerollBtn = $('btn-upgrade-reroll');
    const rerollCount = $('upgrade-reroll-count');
    const left = (state.build && state.build.rerollsLeft) || 0;
    const maxR = (state.build && state.build.rerollsMax) || Upgrades.MAX_REROLLS;
    if (rerollCount) rerollCount.textContent = `${left}/${maxR}`;
    if (rerollBtn) rerollBtn.disabled = left <= 0;
    scheduleUpgradeCardFit();
  }

  // 选卡零滚动兜底：渲染后实测是否溢出，仅溢出时逐级收紧（先间距/内边距，最后才降字号）
  let upgradeFitRaf = 0;
  function fitUpgradeCards() {
    upgradeFitRaf = 0;
    const modal = document.querySelector('#upgrade-overlay .rc-modal');
    const host = $('upgrade-cards');
    if (!modal || !host || modal.offsetParent === null) return;
    modal.classList.add('cards-measuring');
    modal.classList.remove('cards-tight', 'cards-tighter');
    const overflow = () => {
      if (host.scrollHeight > host.clientHeight + 1 || host.scrollWidth > host.clientWidth + 1) return true;
      for (const card of host.children) {
        if (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1) return true;
      }
      return false;
    };
    if (overflow()) {
      modal.classList.add('cards-tight');
      if (overflow()) modal.classList.add('cards-tighter');
    }
    modal.classList.remove('cards-measuring');
  }

  function scheduleUpgradeCardFit() {
    if (upgradeFitRaf) cancelAnimationFrame(upgradeFitRaf);
    upgradeFitRaf = requestAnimationFrame(fitUpgradeCards);
  }

  function closeUpgradeModalToPlay() {
    $('upgrade-overlay').hidden = true;
    state.mode = 'playing';
    const tz = $('touch-zone-left');
    if (tz) tz.hidden = !document.body.classList.contains('is-touch-ui');
    renderBuildStrip();
    syncBgmState();
    syncHud();
  }

  function openNextUpgradeModal() {
    if (!state.pendingUpgrades || state.pendingUpgrades.length === 0) return;
    if (state.mode !== 'playing' && state.mode !== 'upgrade') return;

    const req = state.pendingUpgrades.shift();
    const activeHero = state.emperorActive ? 'emperor' : state.heroId;
    const offer = Upgrades.rollOffer(activeHero, state.build, state, { source: req.source });

    // 三条线都没有可选卡：直接折算能量，不弹空窗
    if (offer.choices.every(c => !c || c.isFull)) {
      const res = Upgrades.skipOffer(state.build, state, 25);
      showToast(`本轮已无强化可取 · 必杀能量 +${res.energyGain}%`, 2.2);
      if (state.pendingUpgrades.length > 0) {
        openNextUpgradeModal();
        return;
      }
      if (state.mode === 'upgrade') closeUpgradeModalToPlay();
      return;
    }

    state.activeUpgrade = {
      source: req.source,
      reason: req.reason || '',
      mode: offer.mode,
      category: offer.category,
      meta: offer.meta,
      choices: offer.choices
    };
    state.mode = 'upgrade';
    keys.clear();
    mouse.down = false;
    const tz = $('touch-zone-left');
    if (tz) tz.hidden = true;
    $('touch-stick').hidden = true;

    renderUpgradeModal();
    $('upgrade-overlay').hidden = false;
    scheduleUpgradeCardFit();
    syncBgmState();
    if (req.source === 'evo_box') sfx.evolution();
    else sfx.levelUp();
  }

  function enqueueUpgrade(source = 'level', reason = '') {
    if (!state.pendingUpgrades) state.pendingUpgrades = [];
    state.pendingUpgrades.push({ source, reason });
    if (state.mode === 'playing') {
      openNextUpgradeModal();
    } else if (state.mode === 'upgrade') {
      renderUpgradeModal();
    }
  }

  function rerollUpgradeCards() {
    if (state.mode !== 'upgrade' || !state.activeUpgrade) return;
    const activeHero = state.emperorActive ? 'emperor' : state.heroId;
    const res = Upgrades.rerollOffer(
      activeHero,
      state.build,
      state,
      state.activeUpgrade,
      { source: state.activeUpgrade.source }
    );
    if (!res.ok) {
      showToast(res.reason === 'no-alternative' ? '本轮已无其他候选可换！' : '本局重抽次数已用完！', 1.8);
      return;
    }
    state.activeUpgrade.mode = res.offer.mode;
    state.activeUpgrade.category = res.offer.category;
    state.activeUpgrade.meta = res.offer.meta;
    state.activeUpgrade.choices = res.offer.choices;
    renderUpgradeModal();
    sfx.crystal(7);
  }

  function skipUpgradeCards() {
    if (state.mode !== 'upgrade' || !state.activeUpgrade) return;
    const res = Upgrades.skipOffer ? Upgrades.skipOffer(state.build, state, 25) : { ok: true, energyGain: 25 };
    if (!res.ok) return;
    const p = state.player;
    p.invuln = Math.max(p.invuln, 0.35);
    spawnRingVfx(p.x, p.z, 3.6, '#38bdf8', 0.35);
    spawnFloatText(p.x, 2.4, p.z, `跳过本轮 · 必杀能量 +${res.energyGain}%`, 'is-heal');
    state.activeUpgrade = null;
    sfx.crystal(5);
    if (state.pendingUpgrades && state.pendingUpgrades.length > 0) {
      openNextUpgradeModal();
      return;
    }
    closeUpgradeModalToPlay();
  }

  function chooseUpgradeCard(index) {
    if (state.mode !== 'upgrade' || !state.activeUpgrade) return;
    const activeSource = state.activeUpgrade.source;
    const card = state.activeUpgrade.choices[index];
    if (!card || card.isFull) return;

    const activeHero = state.emperorActive ? 'emperor' : state.heroId;
    const res = Upgrades.applyCardChoice(activeHero, card, state.build, state, { source: activeSource });
    if (!res.ok) {
      if (res.reason === 'maxed') showToast('该强化已满级', 1.4);
      return;
    }
    invalidateStatsCache();

    const p = state.player;
    p.invuln = Math.max(p.invuln, 0.45);
    spawnRingVfx(p.x, p.z, 4.6, card.color || '#fde047', 0.42);
    spawnSparks(p.x, p.z, card.color || '#fde047', 12);
    addSolar(12);

    const effectText = card.effectText || card.effect || '';
    if (res.isStyleLock) {
      triggerBanner(`流派定型 · ${card.styleLabel || card.name}！`, 1.35);
      showToast(`【本命定型】${card.name}：${effectText}`, 3.2);
      sfx.evolution();
    } else if (res.isArt && card.tier === 3) {
      triggerBanner(`终极质变 · ${card.name}！`, 1.45);
      showToast(`【终极质变】${card.name}：${effectText}`, 3.4);
      sfx.evolution();
    } else if (res.isSupply) {
      spawnFloatText(p.x, 2.7, p.z, `${card.name}！`, 'is-heal');
      showToast(`【${card.tag}】${card.name}：${effectText}`, 2.6);
      sfx.levelUp();
    } else {
      spawnFloatText(p.x, 2.7, p.z, `${card.name}！`, res.isRisk ? 'is-player' : 'is-crit');
      showToast(`【${card.tag}】${card.name}：${effectText}`, 2.8);
      sfx.levelUp();
    }

    // 两行相生 → 共鸣自动觉醒
    if (res.activatedResonances && res.activatedResonances.length > 0) {
      for (const r of res.activatedResonances) {
        triggerBanner(`五行共鸣觉醒 · ${r.name}！`, 1.45);
        showToast(`${r.cycleLabel}共鸣【${r.name}】觉醒：${r.effect}`, 2.6);
        spawnRingVfx(p.x, p.z, 6.2, r.color || '#38e8ff', 0.56);
      }
      sfx.evolution();
    }

    state.activeUpgrade = null;
    if (state.pendingUpgrades && state.pendingUpgrades.length > 0) {
      openNextUpgradeModal();
      return;
    }

    closeUpgradeModalToPlay();
    canvas.focus({ preventScroll: true });
    // If multi-level XP was banked, trigger the next level smoothly
    checkLevelUp();
  }

  // Compatibility wrapper used by events.js, trial/bossrush & mid-boss rewards
  function grantWheelCharge(amount = 1, reason = '') {
    if (amount <= 0) return;
    const p = state.player;
    // In standard mode, keep total upgrades tightly within 6~7 per run
    const totalScheduled = (state.build ? state.build.totalPicks : 0) + (state.pendingUpgrades ? state.pendingUpgrades.length : 0);
    if (state.runMode === 'standard' && totalScheduled >= 7) {
      state.hp = Math.min(state.maxHp, state.hp + 22 * amount);
      addEnergy(30 * amount);
      addSolar(25 * amount);
      spawnFloatText(p.x, 2.6, p.z, '光影超充! +回血+能量', 'is-heal');
      if (reason) showToast(`${reason}：战力已臻化境，转化为回血与能量超充！`, 2.8);
      return;
    }
    for (let i = 0; i < amount; i++) {
      enqueueUpgrade('evo_box', reason || '光影进化匣');
    }
  }

  function ascendToEmperor() {
    if (state.emperorActive || !Roster.HEROES.emperor) return;
    state.baseHeroId = state.heroId;
    state.heroId = 'emperor';
    state.emperorActive = true;
    const cfg = heroCfg();
    const bonuses = Base.getTalentBonuses(save, 'emperor');
    state.maxHp = Math.max(state.maxHp, cfg.maxHp + bonuses.bonusHp);
    state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.65));
    state.energy = state.maxEnergy;
    state.solar = 100;
    state.player.invuln = Math.max(state.player.invuln, 1.4);

    heroRig.setTexture(heroTex('ult'));
    heroGlow.color.set(cfg.glowColor);
    heroGlow.intensity = 10.5;
    $('hud-emblem').textContent = cfg.emblem;
    $('hud-emblem').style.background = `linear-gradient(135deg, ${cfg.accentColor}, #7d4804)`;
    $('hud-hero-name').textContent = cfg.name;
    $('hero-hud-card').style.borderLeftColor = cfg.accentColor;
    applySkillSlotInfo(cfg);

    const p = state.player;
    spawnEmperorBaguaDomain(p.x, p.z, 12.2, 1.45);
    spawnSealFloorVfx(p.x, p.z, 11.5);
    spawnRingVfx(p.x, p.z, 13.0, '#ffd94a', 0.78);
    spawnRingVfx(p.x, p.z, 8.0, '#ffffff', 0.56);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
      const st = EMPEROR_FIVE_SAINTS[k];
      spawnFirePillarVfx(p.x + Math.cos(a) * 4.8, p.z + Math.sin(a) * 4.8, 2.1, st.color, st.core);
      spawnEmperorAuroraBeam(p.x + Math.cos(a) * 4.8, p.z + Math.sin(a) * 4.8, p.x, p.z, st.color, 1.15, 0.52);
    }
    spawnSparks(p.x, p.z, '#fff7c2', 32);
    for (const pr of projectiles) scene.remove(pr.mesh);
    projectiles.length = 0;
    state.shake = 0.78;
    state.hitstop = 0.09;
    triggerBanner('光 影 汇 聚 · 帝 皇 侠 降 临 ！', 1.8, 3);
    showToast('终极必杀「五圣必杀 · 帝皇降魔歼灭斩」已就绪', 2.8);
    sfx.emperorFinalSlash();
    sfx.victory();
    renderBuildStrip();
    syncHud();
  }

  function checkLevelUp() {
    if (state.mode !== 'playing') return;
    if (state.xp < state.xpNeed) return;
    while (state.xp >= state.xpNeed) {
      state.xp -= state.xpNeed;
      state.level++;
      state.hp = Math.min(state.maxHp, state.hp + 10);
      addSolar(12);
      // 3-Tier Innate Elemental Passive Awakening (LV.4 -> Tier 2, LV.7 -> Tier 3!)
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
      // Paced XP curve targeting ~6-7 total upgrades (level-ups + 光影进化匣) in a 150s standard run
      state.xpNeed = xpNeedForLevel(state.level);
      enqueueUpgrade('level', `升至 LV.${state.level}`);
      break;
    }
  }

  // ---- Cleanup & Reset ----
  function clearStoneContestPillar() {
    if (state.stoneContest && state.stoneContest.pillarGroup) {
      scene.remove(state.stoneContest.pillarGroup);
      state.stoneContest.pillarGroup.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      state.stoneContest.pillarGroup = null;
    }
  }

  function startLightStoneContestEvent(bl) {
    if (!bl) return;
    clearStoneContestPillar();
    const p = state.player;
    const px = clamp(p.x + (p.x > 0 ? -8.0 : 8.0), -20, 20);
    const pz = clamp(p.z + (p.z > 0 ? -6.5 : 6.5), -20, 20);

    // 3D Golden Light Pillar Landmark
    const pillarGroup = new T.Group();
    pillarGroup.position.set(px, 0, pz);
    const beamGeo = new T.CylinderGeometry(0.95, 1.35, 18, 20, 1, true);
    const beamMat = new T.MeshBasicMaterial({
      color: '#ffd866', transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    });
    const beam = new T.Mesh(beamGeo, beamMat);
    beam.position.y = 9;
    pillarGroup.add(beam);

    const ringGeo = new T.RingGeometry(1.6, 2.35, 32);
    const ringMat = new T.MeshBasicMaterial({
      color: '#ffe066', transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
    });
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    pillarGroup.add(ring);

    const crystalGeo = new T.OctahedronGeometry(0.72, 0);
    const crystalMat = new T.MeshBasicMaterial({ color: bl.color || '#ffd866', wireframe: false });
    const crystal = new T.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 2.4;
    pillarGroup.add(crystal);
    scene.add(pillarGroup);

    const guardian = spawnEliteEnemy('brute', bl.guardianName);
    if (!guardian) {
      scene.remove(pillarGroup);
      pillarGroup.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      return;
    }
    guardian.x = px;
    guardian.z = pz;
    guardian.rig.root.position.set(px, 0, pz);
    guardian.isStoneGuardian = true;

    state.stoneContest = {
      bl,
      timer: 30.0,
      maxTimer: 30.0,
      guardian,
      pillarGroup,
      crystal,
      beamMat,
      x: px,
      z: pz,
      active: true
    };
    spawnRingVfx(px, pz, 8.5, '#ffd866', 0.75);
    triggerBanner(`光 影 石 争 夺 · 夺 回 【${bl.stoneName}】！`, 1.55, 3);
    showToast(`30 秒内击败【${bl.guardianName}】夺回${bl.stoneName}，解锁${bl.armorName}`, 2.8);
    sfx.bossSpawn();
  }

  function updateLightStoneContest(dt) {
    if (state.mode !== 'playing') return;
    if (!state.stoneContestChecked && state.runMode !== 'trial' && state.runMode !== 'bossrush' && state.elapsed >= 42 && !state.bossSpawned) {
      state.stoneContestChecked = true;
      const pending = Base.getPendingLightStoneForArena ? Base.getPendingLightStoneForArena(save, save.selectedArena) : null;
      if (pending) startLightStoneContestEvent(pending);
    }
    const sc = state.stoneContest;
    if (!sc || !sc.active) return;

    if (sc.crystal) {
      sc.crystal.rotation.y += dt * 2.8;
      sc.crystal.position.y = 2.35 + Math.sin(state.elapsed * 4.2) * 0.28;
    }
    if (sc.beamMat) {
      sc.beamMat.opacity = 0.34 + Math.sin(state.elapsed * 5.0) * 0.1;
    }

    const g = sc.guardian;
    if (!g || g.hp <= 0) {
      sc.active = false;
      Base.grantLightStone(save, sc.bl.id);
      renderHeroStrip();
      syncLobbyStartCta();
      spawnRingVfx(sc.x, sc.z, 10.0, '#ffd866', 0.85);
      triggerBanner(`【${sc.bl.stoneName}】永 久 入 库 ！正 式 解 锁 ${sc.bl.armorName} ！`, 1.8, 3);
      sfx.evolution();
      clearStoneContestPillar();
      state.stoneContest = null;
      if ($('erp-mission-bar')) $('erp-mission-bar').hidden = true;
      return;
    }

    sc.timer -= dt;
    const bar = $('erp-mission-bar');
    if (bar) {
      bar.hidden = false;
      $('erp-m-title').textContent = `光影石争夺 · ${sc.bl.stoneName}`;
      $('erp-m-timer').textContent = `${Math.max(0, Math.ceil(sc.timer))}s`;
      $('erp-m-desc').textContent = `前往金色光柱击败【${sc.bl.guardianName}】夺回光影石`;
      const pct = clamp(1 - g.hp / Math.max(1, g.maxHp), 0, 1);
      $('erp-m-fill').style.width = `${Math.round(pct * 100)}%`;
      $('erp-m-prog').textContent = `${Math.round(pct * 100)}%`;
    }

    if (sc.timer <= 0) {
      sc.active = false;
      if (g && g.hp > 0) {
        scene.remove(g.rig.root);
        g.rig.dispose();
        if (g.telegraph) { g.telegraph.dispose(); g.telegraph = null; }
        g.hp = 0;
      }
      clearStoneContestPillar();
      state.stoneContest = null;
      if ($('erp-mission-bar')) $('erp-mission-bar').hidden = true;
      showToast(`30 秒倒计时结束，【${sc.bl.stoneName}】被影界带离，下次出击可再争夺`, 2.8);
    }
  }

  function clearArenaEntities() {
    clearStoneContestPillar();
    state.stoneContest = null;
    state.stoneContestChecked = false;
    for (const e of enemies) {
      scene.remove(e.rig.root); e.rig.dispose();
      if (e.telegraph) e.telegraph.dispose();
      if (e.eliteHalo) { e.eliteHalo.geo.dispose(); e.eliteHalo.mat.dispose(); e.eliteHalo = null; }
    }
    enemies.length = 0;

    for (const b of delayedBombs) {
      b.telegraph.dispose();
      scene.remove(b.core); b.coreGeo.dispose(); b.coreMat.dispose();
    }
    delayedBombs.length = 0;
    clearPriestTethers();
    clearBossBarrier();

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

    for (const ef of earthFissures) {
      scene.remove(ef.group); ef.geos.forEach(g => g.dispose()); ef.mats.forEach(m => m.dispose());
    }
    earthFissures.length = 0;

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
      if (v.poolKey) { releasePooledFx(v); continue; }
      if (v.geos) v.geos.forEach(g => { if (g && g !== sharedSparkGeo && g !== sharedFxQuadGeo) g.dispose(); });
      if (v.mats) v.mats.forEach(m => { if (m) m.dispose(); });
    }
    vfxList.length = 0;

    for (const a of afterimages) {
      scene.remove(a.mesh);
      if (a.poolKey) { releasePooledFx(a); continue; }
      if (a.geo && a.geo !== sharedAfterimageGeo) a.geo.dispose();
      if (a.mat) a.mat.dispose();
    }
    afterimages.length = 0;

    for (const sp of fallingSpears) {
      scene.remove(sp.group);
      sp.geos.forEach(g => g.dispose());
      sp.mats.forEach(m => m.dispose());
    }
    fallingSpears.length = 0;

    for (const seal of emperorSealFlights) {
      scene.remove(seal.group || seal.mesh);
      if (seal.geos) seal.geos.forEach(g => g.dispose());
      else if (seal.geo) seal.geo.dispose();
      if (seal.mats) seal.mats.forEach(m => m.dispose());
      else if (seal.mat) seal.mat.dispose();
    }
    emperorSealFlights.length = 0;

    for (const dragon of emperorDragonEffects) {
      scene.remove(dragon.group);
      dragon.geos.forEach(g => g.dispose());
      dragon.mats.forEach(m => m.dispose());
    }
    emperorDragonEffects.length = 0;

    for (const sv of shaderVfxPool) {
      scene.remove(sv.obj);
      sv.geos.forEach(g => g.dispose());
      sv.mats.forEach(m => m.dispose());
    }
    shaderVfxPool.length = 0;

    delayedEvents.length = 0;
    studioDelayedEvents.length = 0;
    state.emperorDomainTimer = 0;
    if (state.studio) state.studio.emperorShieldTimer = 0;
    if (emperorDome) emperorDome.group.visible = false;
    const zo = $('zen-overlay');
    if (zo) {
      zo.classList.remove('is-emperor-domain');
      const sp = zo.querySelector('span');
      if (sp) sp.textContent = '禅 定 印 · 时 间 静 止';
      zo.hidden = true;
    }

    for (const f of floaters) releaseFloaterEl(f.el);
    floaters.length = 0;
    if (fieldEvents) fieldEvents.clearAll();
    hideWorldHudPools();
    clearBanner();
  }

  function launchBloodlineTrial(elementId) {
    const check = elementId === 'emperor'
      ? Base.canStartEmperorTrial(save)
      : Base.canStartBloodlineTrial(save, elementId);
    if (!check.ok) {
      showToast(check.reason || '尚未满足试炼条件', 2.6);
      return;
    }
    const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, state.heroId) : { unlocked: true };
    if (!lockInfo.unlocked) {
      selectHero('yanlong');
    }
    state.bloodlineTrialElement = elementId;
    save.selectedArena = 'virtual_room';
    Base.writeSave(save);
    state.runMode = 'trial';
    closeBaseModal();
    resetRun('playing');
  }

  function startBloodlineTrialDuel(elementId) {
    state.trialStage = 3;
    state.trialStageProgress = 0;
    state.trialStageTimer = 95.0;
    state.trialStageGoal = 1;
    state.hp = state.maxHp;
    state.energy = 60;
    if (shenshanNpcRig) shenshanNpcRig.root.visible = false;
    const isEmperor = elementId === 'emperor';
    const bl = !isEmperor && Base.getBloodlineById ? Base.getBloodlineById(elementId) : null;
    const title = isEmperor ? '帝皇侠终极试炼 · 五行合一' : `${bl ? bl.name : '血脉'}试炼 · 1v1 镜像考核`;
    const color = isEmperor ? '#ffd866' : (bl ? bl.color : '#ff5232');
    spawnRingVfx(0, -14.0, 6.8, color, 0.7);
    triggerBanner(title, 1.55, 3);
    // 血脉试炼 Boss 与所属血脉一一对应：木→风鹰幻影 / 水→黑犀幻影 / 土→地虎幻影 / 金→雪獒幻影（火血脉开局已觉醒不触发试炼，沿用黑暗炎龙）
    const bossKind = isEmperor ? 'shenshan_master' : ((Base.getTrialBossKind && Base.getTrialBossKind(elementId)) || 'dark_yanlong');
    const mirror = spawnBoss(bossKind, false);
    if (mirror) {
      mirror.x = 0;
      mirror.z = -14.0;
      mirror.rig.root.position.set(0, 0, -14.0);
      mirror.maxHp = Math.round(mirror.maxHp * (isEmperor ? 1.35 : 0.78));
      mirror.hp = mirror.maxHp;
      mirror.customName = isEmperor ? '帝皇镜像 · 五行宗师' : (bl ? bl.trialBossName : '血脉镜像');
      if ($('boss-name')) $('boss-name').textContent = mirror.customName;
    }
    const missionBar = $('erp-mission-bar');
    if (missionBar) missionBar.hidden = false;
  }

  function startTrialStage(stageNum) {
    const tr = trialTierCfg();
    const scale = tr.enemyScale || 1.0;
    state.trialStage = stageNum;
    state.trialStageProgress = 0;
    state.trialNextWaveTimer = 1.2;
    const p = state.player;
    const missionBar = $('erp-mission-bar');

    if (stageNum === 1) {
      // 第一境 · 禅定身法：躲避光阵与高速幻影突袭，精准闪避或存活 22 秒
      state.trialStageTimer = 22.0;
      state.trialStageGoal = 22.0;
      triggerBanner('第一境 · 禅定身法', 1.4, 3);
      spawnRingVfx(p.x, p.z, 7.5, '#38bdf8', 0.55);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const e = spawnEnemy(i % 2 === 0 ? 'ranger' : 'grunt', a);
        e.hp = Math.round(e.hp * scale); e.maxHp = e.hp;
      }
      sfx.bossSpawn();
    } else if (stageNum === 2) {
      // 第二境 · 乾坤破势：重甲与弹幕虚拟幻影，使用 Q 破招打断并清空场内幻影
      state.trialStageTimer = 42.0;
      state.trialStageGoal = 6 + tr.tier * 2;
      state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.35));
      grantWheelCharge(1, '第一境通过');
      triggerBanner('第二境 · 乾坤破势', 1.4, 3);
      spawnRingVfx(p.x, p.z, 8.0, '#fde047', 0.55);
      const count = 4 + tr.tier;
      for (let i = 0; i < count; i++) {
        const kind = i % 3 === 0 ? 'brute' : i % 3 === 1 ? 'shielder' : 'ranger';
        const e = spawnEnemy(kind, (i / count) * Math.PI * 2);
        e.hp = Math.round(e.hp * scale); e.maxHp = e.hp;
      }
      sfx.evolution();
    } else if (stageNum === 3) {
      // 第三境 · 宗师印证：神山老人从北侧云海玉台纵身跃下亲身印证！
      state.trialStageTimer = 90.0;
      state.trialStageGoal = 1;
      state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.5));
      addEnergy(45);
      grantWheelCharge(1, '第二境通过');
      if (shenshanNpcRig) shenshanNpcRig.root.visible = false;
      spawnRingVfx(0, -23.5, 6.5, '#fde047', 0.65);
      triggerBanner('第三境 · 宗师印证', 1.5, 3);
      const master = spawnBoss('shenshan_master', false);
      if (master) {
        master.x = 0; master.z = -15.5;
        master.rig.root.position.set(0, 0, -15.5);
        master.maxHp = Math.round(master.maxHp * scale);
        master.hp = master.maxHp;
      }
    }
    if (missionBar) missionBar.hidden = false;
  }

  function syncTrialHud() {
    const bar = $('erp-mission-bar');
    if (!bar) return;
    if (state.runMode !== 'trial' || state.mode !== 'playing' || state.trialStage <= 0) return;
    bar.hidden = false;
    const titles = ['', '神山第一境 · 禅定身法', '神山第二境 · 乾坤破势', '神山第三境 · 宗师印证'];
    const descs = [
      '',
      '躲避虚拟幻影与弹幕（完美闪避 -3s）',
      '使用 Q 破招打断红圈并清空虚拟幻影',
      '击败金色神山太极宗师并以 R 必杀印证'
    ];
    if (state.bloodlineTrialElement) {
      const isEmp = state.bloodlineTrialElement === 'emperor';
      const bl = !isEmp && Base.getBloodlineById ? Base.getBloodlineById(state.bloodlineTrialElement) : null;
      $('erp-m-title').textContent = isEmp ? '帝皇侠终极试炼 · 1v1' : `${bl ? bl.name : '血脉'}试炼 · 1v1 镜像考核`;
      $('erp-m-desc').textContent = isEmp ? '击败帝皇镜像宗师，永久解锁帝皇侠' : `击败【${bl ? bl.trialBossName : '镜像'}】觉醒【${bl ? bl.name : '血脉'}】资格`;
    } else {
      $('erp-m-title').textContent = titles[state.trialStage] || '神山试炼';
      $('erp-m-desc').textContent = descs[state.trialStage] || '';
    }
    $('erp-m-timer').textContent = `${Math.max(0, Math.ceil(state.trialStageTimer))}s`;
    const pct = state.trialStage === 1
      ? clamp((state.trialStageGoal - state.trialStageTimer) / Math.max(1, state.trialStageGoal), 0, 1)
      : state.trialStage === 2
        ? clamp(state.trialStageProgress / Math.max(1, state.trialStageGoal), 0, 1)
        : (state.bossRef ? clamp(1 - state.bossRef.hp / Math.max(1, state.bossRef.maxHp), 0, 1) : 0);
    $('erp-m-fill').style.width = `${Math.round(pct * 100)}%`;
    $('erp-m-prog').textContent = state.trialStage === 1
      ? `剩余 ${Math.max(0, Math.ceil(state.trialStageTimer))}s`
      : state.trialStage === 2
        ? `${state.trialStageProgress} / ${state.trialStageGoal}`
        : (state.bossSealMode ? '按 R 印证!' : `${Math.round(pct * 100)}%`);
  }

  function updateTrialDungeon(dt) {
    if (state.runMode !== 'trial' || state.trialStage <= 0) return;
    const tr = trialTierCfg();
    const scale = tr.enemyScale || 1.0;

    if (state.trialStage === 1) {
      state.trialStageTimer -= dt;
      state.trialNextWaveTimer -= dt;
      if (state.trialNextWaveTimer <= 0 && enemies.length < 10) {
        state.trialNextWaveTimer = 3.2;
        const e = spawnEnemy(Math.random() < 0.55 ? 'ranger' : 'grunt');
        e.hp = Math.round(e.hp * scale); e.maxHp = e.hp;
      }
      if (state.trialStageTimer <= 0) {
        // Clear lingering stage-1 phantoms cleanly
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (e.hp > 0) {
            scene.remove(e.rig.root); e.rig.dispose();
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.hp = 0;
          }
        }
        enemies.length = 0;
        startTrialStage(2);
      }
    } else if (state.trialStage === 2) {
      state.trialStageTimer = Math.max(0, state.trialStageTimer - dt);
      const aliveCount = enemies.filter(e => e.hp > 0).length;
      const needed = state.trialStageGoal - state.trialStageProgress;
      state.trialNextWaveTimer -= dt;
      if (aliveCount < Math.min(5, needed) && state.trialNextWaveTimer <= 0) {
        state.trialNextWaveTimer = 1.6;
        const kind = Math.random() < 0.4 ? 'brute' : Math.random() < 0.7 ? 'shielder' : 'ranger';
        const e = spawnEnemy(kind);
        e.hp = Math.round(e.hp * scale); e.maxHp = e.hp;
      }
      if (state.trialStageProgress >= state.trialStageGoal) {
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (e.hp > 0) {
            scene.remove(e.rig.root); e.rig.dispose();
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.hp = 0;
          }
        }
        enemies.length = 0;
        startTrialStage(3);
      }
    } else if (state.trialStage === 3) {
      state.trialStageTimer = Math.max(0, state.trialStageTimer - dt);
    }
    syncTrialHud();
  }

  function resetRun(nextMode = 'playing') {
    state.runSeq++;
    clearArenaEntities();

    // Always restore original armor if Emperor Easter Egg was active on previous run
    if (state.emperorActive && state.baseHeroId && Roster.HEROES[state.baseHeroId]) {
      state.emperorActive = false;
      state.heroId = state.baseHeroId;
      selectHero(state.baseHeroId);
    }
    state.emperorActive = (nextMode === 'playing' && state.heroId === 'emperor');

    // Sync runMode strictly with selected map (standalone Shenshan map vs 3 Shadow-Realm maps)
    const isTrialMap = save.selectedArena === 'virtual_room';
    if (isTrialMap) state.runMode = 'trial';
    else if (state.runMode === 'trial') state.runMode = state.lastNonTrialMode || 'standard';

    const desiredArena = save.selectedArena || 'plaza';
    if (currentArenaThemeId !== desiredArena) {
      switchArena(desiredArena, false);
    }
    if (shenshanNpcRig) {
      shenshanNpcRig.root.visible = currentArenaThemeId === 'virtual_room';
    }

    const cfg = heroCfg();
    const bonuses = Base.getTalentBonuses(save, state.heroId);
    state.mode = nextMode;
    state.elapsed = 0;
    state.maxHp = cfg.maxHp + bonuses.bonusHp;
    state.hp = state.maxHp;
    state.level = 1;
    state.xp = 0;
    state.xpNeed = xpNeedForLevel(1);
    state.pendingUpgrades = [];
    state.activeUpgrade = null;
    state.energy = Math.min(state.maxEnergy, 15 + bonuses.bonusStartEnergy);
    state.solar = 50;
    state.solarDecayDelay = 0;
    state.kills = 0;
    state.sealedStones = 0;
    state.runStonesBanked = 0;
    state.evades = 0;
    state.hitsTaken = 0;
    state.comboHits = 0;
    state.comboTimer = 0;
    state.maxCombo = 0;
    state.zenTimer = 0;
    state.zenSlowTimer = 0;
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
    state.bossRushIdx = 0;
    state.trialStage = 0;
    state.trialStageTimer = 0;
    state.trialStageGoal = 0;
    state.trialStageProgress = 0;
    state.trialRewardNote = '';
    state.passiveTier = 1;
    state.fyHitCounter = 0;
    state.bossSpawned = false;
    state.bossRef = null;
    state.bossSealMode = false;
    state.pendingVictoryTimer = 0;
    state.pendingVictorySeq = -1;
    state.build = Upgrades.createEmptyBuild();
    invalidateStatsCache();
    if (dmgTracker) dmgTracker.reset();
    if ($('erp-mission-bar')) $('erp-mission-bar').hidden = true;
    toastQueue.length = 0;
    toastState.text = '';
    toastState.remain = 0;
    if ($('toast-banner')) $('toast-banner').classList.add('is-hidden');

    const p = state.player;
    p.x = 0; p.z = 0; p.vx = 0; p.vz = 0; p.facingSign = 1; p.visualFlip = 1;
    p.pose = 'idle'; p.poseTimer = 0; p.jumpY = 0; p.attackCd = 0.15;
    p.dashCd = 0; p.dashTimer = 0; p.dashCleaveTimer = 0;
    p.dashMaxCharges = bonuses.gmFengying ? 2 : 1;
    p.dashCharges = p.dashMaxCharges;
    p.boomCd = 0; p.punchCd = 0; p.ultCd = 0; p.invuln = 0.8; p.flashTimer = 0;
    p.shieldReady = state.heroId === 'heixi'; p.shieldCd = 0;
    p.guardTimer = 0; p.guardTriggered = false;
    p.emperorShieldTimer = 0; p.emperorShieldBeamCd = 0; p.emperorShieldAbsorbed = 0;
    p.heixiIceBoost = 0;
    p.whirlTimer = 0; p.whirlTick = 0; p.whirlLightningTick = 0; p.whirlArrowTick = 0;
    p.blink = null; p.leap = null; p.ramCharge = null; p.chargePunch = null; p.kickChain = null;
    p.windStacks = 0; p.windStackTimer = 0; p.ultFreezeTimer = 0;
    p.sealChainTimer = 0; p.qSealBoost = 1; p.qSealEnergyGranted = false;
    p.qStanceTimer = 0; p.qBlastDone = false; p.dashCleaveTimer = 0; state.auraHits = 0;
    p.eHitCount = 0; p.qHitCount = 0; state.surgeCount = 0;
    state.camFocus.x = 0; state.camFocus.z = 0; state.camFocus.softTimer = 0;

    studioDummy.root.visible = false;
    auraGroup.visible = false;
    cleaveHalo.visible = false;
    waterShieldMesh.visible = false;
    heixiGuardMesh.visible = false;
    heixiChargeMesh.visible = false;
    xueaoWhirlMesh.visible = false;
    if (emperorDome) emperorDome.group.visible = false;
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
    $('result-overlay').hidden = true;
    $('studio-drawer').hidden = true;
    $('btn-studio').classList.remove('is-active');
    renderBuildStrip();
    syncBgmState();

    if (nextMode === 'menu') {
      state.bloodlineTrialElement = null;
    }
    if (nextMode === 'playing') {
      if (state.runMode === 'trial') {
        if (state.bloodlineTrialElement) {
          state.level = 5;
          state.xpNeed = 9999;
          state.energy = 50;
          renderBuildStrip();
          startBloodlineTrialDuel(state.bloodlineTrialElement);
          enqueueUpgrade('evo_box', '血脉试炼战前备战 (1/2)');
          enqueueUpgrade('evo_box', '血脉试炼战前备战 (2/2)');
        } else {
          const tr = trialTierCfg();
          state.level = 3 + tr.tier;
          state.xpNeed = 9999;
          state.energy = 45;
          renderBuildStrip();
          startTrialStage(1);
          const starterPicks = Math.min(3, 1 + tr.tier);
          for (let k = 0; k < starterPicks; k++) enqueueUpgrade('evo_box', `神山试炼战前备战 (${k + 1}/${starterPicks})`);
        }
      } else if (state.runMode === 'bossrush') {
        state.level = 4;
        state.xpNeed = 9999;
        state.energy = Math.min(state.maxEnergy, 50 + bonuses.bonusStartEnergy);
        renderBuildStrip();
        triggerBanner('Boss 车轮战 · 战前配装！', 1.3, 2);
        spawnRingVfx(0, 0, 5.0, cfg.glowColor, 0.55);
        for (let k = 0; k < 3; k++) enqueueUpgrade('evo_box', `车轮战前进化 (${k + 1}/3)`);
        const seq = state.runSeq;
        scheduleEvent(1.8, () => {
          if (state.runSeq === seq && state.mode === 'playing') spawnBoss(Base.BOSS_RUSH_ORDER[0], false);
        });
      } else {
        for (let i = 0; i < 4; i++) spawnEnemy('grunt', (i / 4) * Math.PI * 2 + 0.3);
        spawnSwarmCluster(7);
        const ar = arenaCfg();
        triggerBanner(`${cfg.shortTitle} · ${ar.chapterName || '合体！'}`, 1.15, 2);
        spawnRingVfx(0, 0, 4.5, cfg.glowColor, 0.55);
        if (bonuses.startCharges > 0) {
          spawnSupplyChest({ x: 3.4, z: 0 }, '开局光影补给箱');
        }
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
    if (emperorDome) emperorDome.group.visible = false;
    state.studio.emperorShieldTimer = 0;
    $('boss-hud').hidden = true;
    $('pause-overlay').hidden = true;
    $('upgrade-overlay').hidden = true;
    state.activeUpgrade = null;
    state.pendingUpgrades = [];
    $('start-overlay').hidden = true;
    $('result-overlay').hidden = true;
    if ($('fusion-bar')) $('fusion-bar').hidden = true;
    $('studio-drawer').hidden = false;
    $('btn-studio').classList.add('is-active');
    studioDummy.root.visible = state.studio.showDummy;
    syncBgmState();
    showToast('角色检视台：可预览全招式、帝皇侠与影界领主，或拖入自定义 PNG 立绘。', 3.4);
  }

  // ---- Enemy & Boss Spawning (6 Archetypes + Swarm Clusters + Timed Pressure Events!) ----
  function spawnEnemy(kind, angle = Math.random() * Math.PI * 2, overridePos = null) {
    const p = state.player;
    const isBoss = isBossKind(kind);
    if (!isBoss && enemies.length >= ENEMY_HARD_CAP) return null;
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
    const waveScale = (1 + (state.elapsed / 26) * 0.34 + Math.pow(state.elapsed / 80, 2) * 0.45) * diff.enemyHpMult;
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
      spec = { hp: Math.round(38 * waveScale), speed: 3.65 * spdScale, height: 1.38, shadow: 0.48, radius: 0.52, shield: 0 };
    } else if (kind === 'bomber') {
      spec = { hp: Math.round(78 * waveScale), speed: 3.6 * spdScale, height: 1.62, shadow: 0.56, radius: 0.62, shield: 0, rimColor: '#ff4d2e' };
    } else if (kind === 'priest') {
      spec = { hp: Math.round(125 * waveScale), speed: 2.3 * spdScale, height: 2.08, shadow: 0.68, radius: 0.72, shield: 0, rimColor: '#c084fc' };
    } else if (kind === 'splitter') {
      spec = { hp: Math.round(132 * waveScale), speed: 2.6 * spdScale, height: 1.92, shadow: 0.66, radius: 0.72, shield: 0 };
    } else if (kind === 'shielder') {
      spec = { hp: Math.round(205 * waveScale), speed: 2.1 * spdScale, height: 2.25, shadow: 0.82, radius: 0.88, shield: Math.round(145 * waveScale) };
    } else if (kind === 'brute') {
      spec = { hp: Math.round(330 * waveScale), speed: 1.92 * spdScale, height: 2.6, shadow: 0.96, radius: 1.05, shield: 0 };
    } else if (kind === 'ranger') {
      spec = { hp: Math.round(92 * waveScale), speed: 2.3 * spdScale, height: 1.98, shadow: 0.65, radius: 0.7, shield: 0 };
    } else {
      spec = { hp: Math.round(98 * waveScale), speed: 3.15 * spdScale, height: 1.82, shadow: 0.62, radius: 0.66, shield: 0 };
    }

    const spriteKey = kind === 'bomber' ? 'swarm' : kind === 'priest' ? 'ranger' : kind;
    const spriteBank = sprites.enemies[spriteKey]
      || (typeof sprites.ensurePhantomBank === 'function' ? sprites.ensurePhantomBank(spriteKey) : null)
      || sprites.enemies.grunt;
    const rig = createBillboardRig(spriteBank.idle, spec.height, spec.shadow, isBoss ? {
      standeeDepth: true,
      rimColor: (bossSpec(kind).glowColor || '#ff3b6b'),
      rimOpacity: 0.26
    } : spec.rimColor ? { rimColor: spec.rimColor, rimOpacity: 0.45 } : {});
    rig.root.position.set(x, 0, z);
    scene.add(rig.root);

    if (kind === 'bomber' || kind === 'priest') {
      const hGeo = new T.RingGeometry(0.62, 0.82, 24);
      const hMat = new T.MeshBasicMaterial({
        color: kind === 'bomber' ? '#ff4d2e' : '#c084fc',
        transparent: true, opacity: 0.82, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const hMesh = new T.Mesh(hGeo, hMat);
      hMesh.rotation.x = -Math.PI / 2;
      hMesh.position.y = 0.05;
      rig.root.add(hMesh);
      rig.trackDisposable(hGeo);
      rig.trackDisposable(hMat);
    }

    const maxStagger = isBoss ? (diff.bossStagger || 100) : 0;
    const enemy = {
      kind, isBoss, x, z, vx: 0, vz: 0,
      hp: spec.hp, maxHp: spec.hp, shieldHp: spec.shield || 0, maxShieldHp: spec.shield || 0,
      speed: spec.speed, radius: spec.radius,
      facingSign: x > p.x ? -1 : 1, visualFlip: x > p.x ? -1 : 1,
      state: 'move', stateTimer: 0, windupDuration: 1,
      attackCd: isBoss ? 1.5 : kind === 'swarm' || kind === 'bomber' ? 0.5 + Math.random() * 0.4 : 0.7 + Math.random() * 0.6,
      contactCd: 0.4,
      bossPatternIdx: 0, bossAttackKind: 'cone', bossAngle: 0, bossWarnType: 'red',
      stagger: maxStagger, maxStagger, staggeredTimer: 0,
      phase2ShieldHp: 0, phase2ShieldMax: 0,
      priestBuffTimer: 0, affixes: [], affixCd: 3.5,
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
    const ar = arenaCfg();
    if (idx === 0) {
      // 35s: Chapter-themed early wave event
      if (ar.id === 'harbor') {
        triggerBanner('魔 蛛 围 猎 · 界 王 伏 兵 ！', 1.35);
      } else if (ar.id === 'shadow_realm') {
        triggerBanner('暗 影 侵 蚀 · 护 法 威 压 ！', 1.35);
      } else {
        triggerBanner('土 影 石 波 动 · 魔 牛 先 锋 ！', 1.35);
      }
      sfx.bossSpawn();
      const ringN = (isTouchDevice || document.body.classList.contains('is-touch-ui')) ? 8 : 11;
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2;
        const kind = ar.id === 'harbor' ? (i % 3 === 0 ? 'ranger' : 'swarm') : (i % 3 === 0 ? 'grunt' : 'swarm');
        const px = p.x + Math.cos(a) * 12.2;
        const pz = p.z + Math.sin(a) * 12.2;
        spawnEnemy(kind, a, { x: px, z: pz });
      }
      spawnRingVfx(p.x, p.z, 12.5, '#d946ef', 0.65);
    } else if (idx === 1) {
      // 75s: Chapter-Specific Signature Mid-Game Event!
      if (ar.midEventKind === 'mid_boss_jiewang') {
        spawnBoss('jiewang', true);
      } else {
        triggerBanner('全 城 短 暂 停 电 · 繁 殖 穴 暴 走 ！', 1.45);
        state.eclipseTimer = Math.max(state.eclipseTimer, 10.0);
        spawnShadowRift();
        spawnShadowRift();
        for (let i = 0; i < 2; i++) spawnEnemy('shielder');
        for (let i = 0; i < 3; i++) spawnEnemy('splitter');
        spawnSwarmCluster(8);
      }
    } else if (idx === 2) {
      // 115s: Dark Eclipse (20s high-pressure speed & swarm surge before Chapter Boss!)
      state.eclipseTimer = 20.0;
      triggerBanner('暗 影 日 蚀 · 极 速 狂 潮 ！', 1.5);
      sfx.bossSpawn();
      spawnSwarmCluster(9, 0.4);
      spawnSwarmCluster(9, Math.PI + 0.4);
      spawnEnemy('shielder');
      spawnEnemy('brute');
    }
  }

  const ELITE_AFFIXES = [
    { id: 'frenzy', label: '狂暴', color: '#ef4444' },
    { id: 'frost', label: '冰霜', color: '#38bdf8' },
    { id: 'thunder', label: '雷霆', color: '#facc15' },
    { id: 'shielded', label: '重盾', color: '#f59e0b' },
    { id: 'regen', label: '再生', color: '#22c55e' }
  ];

  function spawnEliteEnemy(kind, label) {
    const e = spawnEnemy(kind);
    if (!e) return null;
    e.isElite = true;
    const diff = diffCfg();
    const affixCount = diff.id === 'standard' ? 1 : 2;
    const pool = ELITE_AFFIXES.slice();
    const picked = [];
    for (let i = 0; i < affixCount && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    e.affixes = picked.map(a => a.id);
    const affixTag = picked.map(a => `【${a.label}】`).join('');
    e.eliteName = `${affixTag}${label}`;
    e.hp = Math.round(e.hp * 3.1);
    e.maxHp = e.hp;
    if (e.affixes.includes('frenzy')) e.speed *= 1.28;
    if (e.affixes.includes('shielded')) {
      e.shieldHp = Math.round(e.maxHp * 0.42);
      e.maxShieldHp = e.shieldHp;
    }
    e.radius *= 1.3;
    e.rig.root.scale.setScalar(1.36);

    const haloColor = picked[0] ? picked[0].color : '#e879f9';
    const haloGeo = new T.RingGeometry(0.95, 1.22, 28);
    const haloMat = new T.MeshBasicMaterial({
      color: haloColor, transparent: true, opacity: 0.86, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.05;
    e.rig.root.add(halo);
    e.eliteHalo = { mesh: halo, geo: haloGeo, mat: haloMat };

    triggerBanner(`${e.eliteName} 现身！`, 1.25);
    showToast('压至虚弱后按 Q 封印或 R 必杀终结 · +1 光影晶能', 2.6);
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
    spawnFloatText(sx, floatH, sz, '封印成功! 掉落补给箱', 'is-crit');
    sfx.evolution();

    // Elite drops a physical supply chest on the battlefield + flying seal orb restores energy/HP
    spawnSupplyChest({ x: sx, z: sz }, `光影补给箱 · ${ename}`);
    const tb = Base.getTalentBonuses(save, state.heroId);
    spawnSealOrb(sx, sz, () => {
      addEnergy(35);
      addSolar(tb.sealFullSolar ? 100 : 28);
      state.hp = Math.min(state.maxHp, state.hp + 20);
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
    // Boss 降临清杂兵锁结界：驱散场上所有普通杂兵，锁定 Boss 决斗结界！
    if (!isMidBoss) {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const mob = enemies[i];
        if (!mob.isBoss) {
          spawnRingVfx(mob.x, mob.z, 1.5, '#a855f7', 0.28);
          scene.remove(mob.rig.root);
          mob.rig.dispose();
          if (mob.telegraph) mob.telegraph.dispose();
          if (mob.eliteHalo) { mob.eliteHalo.geo.dispose(); mob.eliteHalo.mat.dispose(); }
          enemies.splice(i, 1);
        }
      }
      clearPriestTethers();
      // 结界以玩家当前位置为圆心（并夹在战场内），避免把外圈玩家硬拽回地图中心
      const bcx = clamp(state.player.x, -ARENA_RADIUS + 21.5, ARENA_RADIUS - 21.5);
      const bcz = clamp(state.player.z, -ARENA_RADIUS + 21.5, ARENA_RADIUS - 21.5);
      createBossBarrier(bcx, bcz, 20.5, bs.glowColor || '#ff2e63');
    }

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
    $('boss-hud').classList.remove('is-weakened', 'is-staggered', 'is-warn-gold', 'is-warn-red');
    $('boss-state-tag').textContent = bs.introTip || '首领降临 · 区分红光闪避与金光 Q 破招！';
    triggerBanner(isMidBoss ? `先锋首领 · ${bs.name}！` : bs.banner, 1.45, 3);
    spawnRingVfx(boss.x, boss.z, 6.5, bs.glowColor || '#ff2e63', 0.65);
    state.shake = 0.55;
    syncBgmState();
    sfx.bossSpawn();
  }

  function spawnCrystal(x, z, amount = 1, xpEach = 3, energyEach = 1.6) {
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
    if (projectiles.length >= MAX_ENEMY_PROJECTILES) return;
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
    if (enemyHazards.length >= MAX_HAZARDS) {
      const old = enemyHazards.shift();
      scene.remove(old.mesh); old.geo.dispose(); old.mat.dispose();
    }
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

  // 雪獒侠专属【感电】状态：挂上感电后，普攻3段 / Space雷霆肩撞 / Q震雷拳 可引爆连锁天雷并回能！
  function applyEnemyShock(e, duration = 5.0) {
    if (!e || e.hp <= 0) return;
    const wasFresh = (e.shockTimer || 0) <= 0;
    e.shockTimer = Math.max(e.shockTimer || 0, duration);
    if (wasFresh) {
      spawnRingVfx(e.x, e.z, 1.35, '#ffe570', 0.24);
      spawnFloatText(e.x, e.rig.baseHeight * 1.12, e.z, '感电!', 'is-crit');
    }
  }

  function detonateEnemyShock(e, bonusDmg = 48, source = 'shock') {
    if (!e || e.hp <= 0 || (e.shockTimer || 0) <= 0) return false;
    e.shockTimer = 0;
    spawnFirePillarVfx(e.x, e.z, 1.65, '#ffe570', '#ffffff');
    spawnRingVfx(e.x, e.z, 2.75, '#ffe570', 0.30);
    spawnSparks(e.x, e.z, '#fff6b8', 7);
    spawnFloatText(e.x, e.rig.baseHeight * 1.18, e.z, '感电引爆!', 'is-crit');
    damageEnemy(e, bonusDmg, 3.2, true, false, true, source);
    triggerChainLightning(e.x, e.z, e, 3, bonusDmg * 0.58);
    addEnergy(4);
    return true;
  }

  // 地虎侠专属【金色地裂纹】连锁机制：Space虎跃 / E裂地爪 留地裂纹，普攻终结 / Q裂地掌 / R裂地劈 引爆全场！
  function spawnEarthFissure(x, z, radius = 2.7, duration = 7.5, isStudioPreview = false) {
    const cx = isStudioPreview ? x : clamp(x, -ARENA_RADIUS + 1.4, ARENA_RADIUS - 1.4);
    const cz = isStudioPreview ? z : clamp(z, -ARENA_RADIUS + 1.4, ARENA_RADIUS - 1.4);
    if (earthFissures.length >= 8) {
      const old = earthFissures.shift();
      scene.remove(old.group); old.geos.forEach(g => g.dispose()); old.mats.forEach(m => m.dispose());
    }
    const group = new T.Group();
    group.position.set(cx, 0.05, cz);
    const geos = [], mats = [];

    const crackGeo = new T.PlaneGeometry(radius * 2.0, radius * 1.35);
    const crackMat = new T.MeshBasicMaterial({
      map: vfxTex ? vfxTex.fissure : null,
      color: '#ffffff',
      transparent: true,
      opacity: 0.88,
      side: T.DoubleSide,
      depthWrite: false
    });
    const crackMesh = new T.Mesh(crackGeo, crackMat);
    crackMesh.rotation.x = -Math.PI / 2;
    crackMesh.rotation.z = Math.random() * Math.PI * 2;
    group.add(crackMesh);
    geos.push(crackGeo); mats.push(crackMat);

    const ringGeo = new T.RingGeometry(radius * 0.84, radius * 0.96, 32);
    const ringMat = new T.MeshBasicMaterial({
      color: '#f5a623',
      transparent: true,
      opacity: 0.45,
      side: T.DoubleSide,
      depthWrite: false
    });
    const ringMesh = new T.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.02;
    group.add(ringMesh);
    geos.push(ringGeo); mats.push(ringMat);

    scene.add(group);
    earthFissures.push({
      x: cx, z: cz, radius, life: duration, maxLife: duration,
      group, crackMat, ringMat, ringMesh, geos, mats, isStudioPreview
    });
  }

  function detonateAllEarthFissures(baseDmg = 56, isStudioPreview = false, source = 'fissure') {
    let count = 0;
    for (let i = earthFissures.length - 1; i >= 0; i--) {
      const ef = earthFissures[i];
      if (!!ef.isStudioPreview !== !!isStudioPreview) continue;
      count++;
      const rad = ef.radius * 1.28;
      spawnEarthSpikeVfx(ef.x, ef.z, 1.12);
      spawnFirePillarVfx(ef.x, ef.z, 1.85, '#f59e24', '#fff6b8');
      spawnRingVfx(ef.x, ef.z, rad, '#ffc145', 0.36);
      if (!isStudioPreview) {
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - ef.x, e.z - ef.z) <= rad + e.radius) {
            e.slowTimer = Math.max(e.slowTimer || 0, 1.5);
            damageEnemy(e, baseDmg, 5.2, true, false, true, source);
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - ef.x, r.z - ef.z) <= rad + 1.0) damageRift(r, baseDmg);
        }
      }
      scene.remove(ef.group); ef.geos.forEach(g => g.dispose()); ef.mats.forEach(m => m.dispose());
      earthFissures.splice(i, 1);
    }
    if (count > 0 && !isStudioPreview) {
      state.shake = Math.max(state.shake, Math.min(0.55, 0.28 + count * 0.06));
      sfx.slam();
      const p = state.player;
      spawnFloatText(p.x, 2.75, p.z, count > 1 ? `地裂连锁引爆 ×${count}!` : '地裂引爆!', 'is-crit');
      addEnergy(Math.min(18, count * 4));
    }
    return count;
  }

  function applyBossStagger(boss, amount, reason = '') {
    if (!boss || !boss.isBoss || boss.hp <= 0 || boss.weakened || boss.staggeredTimer > 0 || !boss.maxStagger) return;
    boss.stagger = Math.max(0, boss.stagger - amount);
    if (reason) spawnFloatText(boss.x, boss.rig.baseHeight + 0.35, boss.z, reason, 'is-crit');
    if (boss.stagger <= 0) {
      boss.stagger = 0;
      boss.staggeredTimer = 3.5;
      boss.state = 'staggered';
      if (boss.telegraph) { boss.telegraph.dispose(); boss.telegraph = null; }
      state.hitstop = Math.max(state.hitstop, 0.12);
      state.shake = Math.max(state.shake, 0.55);
      spawnRingVfx(boss.x, boss.z, 6.2, '#fbbf24', 0.65);
      spawnSparks(boss.x, boss.z, '#fde047', 18);
      spawnFloatText(boss.x, boss.rig.baseHeight + 0.65, boss.z, '破韧倒地! 3.5s 易伤爆发!', 'is-crit');
      sfx.levelUp();
      const bh = $('boss-hud');
      if (bh) {
        bh.classList.add('is-staggered');
        bh.classList.remove('is-warn-gold', 'is-warn-red');
      }
      if ($('boss-state-tag')) $('boss-state-tag').textContent = '破韧倒地 · 3.5 秒易伤爆发期（伤害 1.55×）！';
    }
  }

  function onQBreakWindup(e) {
    const p = state.player;
    const tb = Base.getTalentBonuses(save, state.heroId);
    addSolar(10);
    if (e && e.isBoss) {
      applyBossStagger(e, e.bossWarnType === 'gold' ? 45 : 22, e.bossWarnType === 'gold' ? '金光破招! 巨额削韧' : 'Q 破招削韧');
      state.hitstop = Math.max(state.hitstop, 0.085);
      spawnRingVfx(e.x, e.z, 4.6, '#fbbf24', 0.45);
    }
    const b = state.build || {};
    const breakHeal = (tb.qBreakHeal || 0) + (b.qBreakHeal || 0);
    const breakEnergy = (tb.qBreakEnergy || 0) + (b.qBreakEnergy || 0);
    if (breakHeal > 0) {
      state.hp = Math.min(state.maxHp, state.hp + breakHeal);
      spawnFloatText(p.x, 2.55, p.z, `破招 +${breakHeal}血`, 'is-heal');
    }
    if (breakEnergy > 0) {
      addEnergy(breakEnergy);
    }
  }

  function triggerPostQFusion(ox, oz, angle) {
    const b = state.build;
    if (!b || !b.fusions) return;
    const stats = getStats();
    const fm = stats.fusionMult || 1.0;
    const hid = state.emperorActive ? state.baseHeroId : state.heroId;
    const p = state.player;

    // [1]+[3] Lv.2 破阵连环：Q 封印技落地自动衔接 360° 强化主武器旋风终结斩！
    if (b.fusions.primary_seal) {
      const rad = (5.2 + b.bladeArc * 0.4) * stats.area;
      const dmg = (54 + b.bladeArc * 12) * fm;
      const col = heroCfg().slashColor || '#ffd55e';
      spawnRingVfx(ox, oz, rad, col, 0.44);
      spawnSlashVfx(ox, oz, angle, rad, Math.PI * 1.9, true, col, '#ffffff');
      spawnFloatText(ox, 2.7, oz, '连携 · 破阵连环!', 'is-crit');
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - ox, e.z - oz) <= rad + e.radius) {
          damageEnemy(e, dmg, 7.5, true, false, true, 'element');
        }
      }
      sfx.slash(2);
    }

    // [2]+[3] Lv.2 绝技共鸣：Q 封印技自动引爆一轮专属副武装特效！
    if (b.fusions.sub_seal) {
      spawnFloatText(ox, 3.05, oz, '连携 · 绝技共鸣!', 'is-crit');
      const alive = enemies.filter(e => e.hp > 0);
      if (hid === 'yanlong') {
        for (let k = 0; k < Math.min(5, Math.max(3, alive.length)); k++) {
          const target = alive[k % Math.max(1, alive.length)];
          if (target) spawnFlameArrow(ox, oz, target, 1);
        }
        spawnBurnZone(ox, oz, 3.4 * stats.area, 3.5);
      } else if (hid === 'fengying') {
        for (let k = 0; k < 6; k++) {
          spawnWindBlade(ox, oz, angle + (k / 6) * Math.PI * 2, 28 * fm, false);
        }
      } else if (hid === 'heixi') {
        p.shieldReady = true;
        spawnRingVfx(ox, oz, 5.6 * stats.area, '#45c8ff', 0.45);
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - ox, e.z - oz) <= 5.6 * stats.area + e.radius) {
            e.slowTimer = 2.6;
            damageEnemy(e, 46 * fm, 7.0, false, false, true, 'element');
          }
        }
      } else if (hid === 'dihu') {
        triggerEarthQuake(ox, oz, 1);
        for (let k = 0; k < 4; k++) {
          const a = angle + (k / 4) * Math.PI * 2;
          spawnEarthSpikeVfx(ox + Math.cos(a) * 2.8, oz + Math.sin(a) * 2.8, 1.0);
        }
      } else if (hid === 'xueao') {
        triggerChainLightning(ox, oz, null, 5, 48 * fm);
        addEnergy(12);
      }
    }
  }

  function triggerHeixiGuardCounter(isCounter = true) {
    const p = state.player;
    const b = state.build;
    const tb = Base.getTalentBonuses(save, state.heroId);
    p.guardTimer = 0;
    p.guardTriggered = true;
    p.heixiIceBoost = 2.4;
    p.pose = 'bow';
    p.poseTimer = 0.42;
    if (isCounter) {
      p.invuln = Math.max(p.invuln, 0.55);
      if (!p.shieldReady) p.shieldCd = Math.max(0, p.shieldCd - 3);
      if (b.artFlags && b.artFlags.guardReset) { p.shieldReady = true; p.shieldCd = 0; }
      heroGlow.intensity = 8.4;
      state.hitstop = Math.max(state.hitstop, 0.055);
      state.shake = Math.max(state.shake, 0.45);
      const gmMult = tb.gmHeixi ? 1.45 : 1.0;
      const rad = (7.2 + b.boomRank * 0.85) * getStats().area * gmMult;
      const dmg = 62 + b.boomRank * 18;
      spawnRingVfx(p.x, p.z, rad, '#45c8ff', 0.48);
      spawnRingVfx(p.x, p.z, rad * 0.62, '#ffffad', 0.36);
      spawnSparks(p.x, p.z, '#8ae4ff', 14);
      const energyGain = b.boomRank >= 3 ? 30 : 25;
      addEnergy(energyGain);
      addSolar(16);
      spawnFloatText(p.x, 2.55, p.z, tb.gmHeixi ? `镜水反震! +${energyGain}%能` : `狂瀑防反! +${energyGain}%能`, 'is-heal');
      if (tb.gmHeixi) {
        state.hp = Math.min(state.maxHp, state.hp + 18);
        spawnFloatText(p.x, 3.0, p.z, '宗师镜水 +18血', 'is-heal');
      } else if (b.boomRank >= 2) {
        state.hp = Math.min(state.maxHp, state.hp + 10);
        spawnFloatText(p.x, 2.95, p.z, '+10 铠甲', 'is-heal');
      }
      if (b.resWaterWood) state.hp = Math.min(state.maxHp, state.hp + 6);
      // Mark nearby (or all if gmHeixi) projectiles dead safely
      for (let i = projectiles.length - 1; i >= 0; i--) {
        if (tb.gmHeixi || Math.hypot(projectiles[i].x - p.x, projectiles[i].z - p.z) <= rad) {
          projectiles[i].life = 0;
        }
      }
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= rad + e.radius) {
          if (e.state === 'windup') {
            if (e.isBoss && e.bossWarnType === 'red') {
              spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '红光霸体不可打断!', 'is-crit');
              applyBossStagger(e, 8);
            } else {
              if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
              e.state = 'recover';
              e.stateTimer = e.isBoss ? 1.15 : 1.0;
              spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '防反破招!', 'is-heal');
              onQBreakWindup(e);
            }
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

    // Elite Sealing Climax (Original Show Rule): MUST finish weakened Elite with Q Sealing Skill or R Ultimate!
    if (e.isElite && e.weakened) {
      if (fromUltimate || source === 'skillQ') {
        sealEliteBeast(e);
      } else {
        e.flashTimer = 0.08;
        spawnFloatText(e.x, e.rig.baseHeight * 0.9, e.z, '按 Q/R 必杀封印!', 'is-crit');
      }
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
    if ((srcKey === 'skillE' || srcKey === 'skillQ') && !fromChain && b.artFlags && b.artFlags.skillRefund) {
      const pl = state.player;
      if (srcKey === 'skillE') {
        pl.eHitCount = (pl.eHitCount || 0) + 1;
        if (pl.eHitCount === 3) {
          pl.boomCd = Math.max(0, (pl.boomCd || 0) * 0.7);
          spawnFloatText(pl.x, 2.5, pl.z, '副武冷却 -30%', 'is-heal');
        }
      } else {
        pl.qHitCount = (pl.qHitCount || 0) + 1;
        if (pl.qHitCount === 3) {
          pl.punchCd = Math.max(0, (pl.punchCd || 0) * 0.7);
          spawnFloatText(pl.x, 2.5, pl.z, '封印技冷却 -30%', 'is-heal');
        }
      }
    }
    if (srcKey === 'skillQ' && !fromChain) {
      if (b.artFlags && b.artFlags.qBlast && !state.player.qBlastDone) {
        state.player.qBlastDone = true;
        spawnFirePillarVfx(e.x, e.z, 2.4, '#ff5d28', '#ffe066');
        spawnRingVfx(e.x, e.z, 4.2, '#ff5d28', 0.36);
        for (const o of enemies) {
          if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) <= 4.2 + o.radius) {
            damageEnemy(o, 40, 5.0, false, false, true, 'element');
          }
        }
      }
      if (b.artFlags && b.artFlags.qStance) state.player.qStanceTimer = 4.0;
    }
    if (srcKey === 'skillQ' && !fromChain && (state.player.qSealBoost || 1) > 1) {
      dmg *= state.player.qSealBoost;
      if (b.sealTraining >= 2 && !state.player.qSealEnergyGranted) {
        state.player.qSealEnergyGranted = true;
        state.energy = Math.min(state.maxEnergy, state.energy + 8);
      }
    }

    // Unified CombatStats Power + Vulnerability + Boss Staggered Burst + Priest Aura DR!
    const vulnFactor = e.vulnTimer > 0 ? (1 + (e.vulnMult || 0)) : 1;
    const staggerBurst = (e.isBoss && e.staggeredTimer > 0) ? 1.55 : 1.0;
    const priestDr = (e.priestBuffTimer > 0 && !e.isBoss && !fromUltimate) ? 0.60 : 1.0;
    let statusBonus = 1.0;
    if (hid === 'yanlong' && pTier >= 2 && e.burnTimer > 0) statusBonus *= 1.25;
    if (hid === 'heixi' && pTier >= 2 && e.slowTimer > 0) statusBonus *= 1.25;
    dmg *= stats.power * vulnFactor * staggerBurst * priestDr * statusBonus;

    let isCrit = heavy;
    let critChance = stats.critChance;
    if (hid === 'dihu' && pTier >= 2 && e.vulnTimer > 0) critChance = Math.min(1, critChance + 0.22);
    if (!fromChain && critChance > 0 && Math.random() < critChance) {
      dmg *= stats.critMult;
      isCrit = true;
      const tb = Base.getTalentBonuses(save, state.heroId);
      if (b.metalThunder >= 3) addEnergy(4);
      if (b.metalThunder > 0 || tb.gmXueao) {
        triggerChainLightning(e.x, e.z, e, (b.metalThunder >= 2 || tb.gmXueao) ? 3 : 2, dmg * 0.55);
      }
    }

    // Boss 50% Phase Transition Shield (转场护盾：Q 与重击造成 1.6x 破盾伤害，击碎大幅削韧！)
    if (e.isBoss && e.phase2ShieldHp > 0 && !fromUltimate) {
      const sMult = (heavy || srcKey === 'skillQ') ? 1.6 : 1.0;
      const sDmg = dmg * sMult;
      e.phase2ShieldHp = Math.max(0, e.phase2ShieldHp - sDmg);
      dmg *= 0.25;
      if (e.phase2ShieldHp <= 0) {
        spawnRingVfx(e.x, e.z, 5.4, '#38bdf8', 0.5);
        spawnFloatText(e.x, e.rig.baseHeight * 1.12, e.z, '转场护盾击碎!', 'is-crit');
        sfx.slam();
        applyBossStagger(e, 35);
      }
    }

    // Boss Stagger Damage from Heavy Attacks & Q Skills
    if (e.isBoss && !fromChain && e.staggeredTimer <= 0 && !e.weakened) {
      if (srcKey === 'skillQ') applyBossStagger(e, 14);
      else if (heavy) applyBossStagger(e, 10);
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
    const dx = e.x - state.player.x;
    const dz = e.z - state.player.z;
    const len = Math.hypot(dx, dz) || 1;
    const resist = e.isBoss ? 0.08 : (e.isElite || e.kind === 'brute' || e.kind === 'shielder') ? 0.3 : 1;
    e.vx += (dx / len) * knock * resist;
    e.vz += (dz / len) * knock * resist;

    spawnFloatText(e.x, e.rig.baseHeight * 0.86, e.z, `${Math.round(dmg)}`, isCrit ? 'is-crit' : '');
    spawnSparks(e.x, e.z, isCrit ? '#ffdf66' : heroCfg().glowColor, e.kind === 'swarm' ? 2 : (isCrit ? 6 : 3));
    addEnergy(e.kind === 'swarm' ? 0.45 : (isCrit ? 2.0 : 1.2));
    if (!fromChain) addSolar(e.kind === 'swarm' ? 0.6 : (isCrit ? 2.4 : 1.4));

    // Trigger Elite Weakened State at <= 22% HP (or immediate seal on Q/R!)
    if (e.isElite && !e.weakened && e.hp <= e.maxHp * 0.22) {
      if (fromUltimate || source === 'skillQ') {
        sealEliteBeast(e);
        return;
      }
      e.hp = Math.max(1, Math.round(e.maxHp * 0.18));
      e.weakened = true;
      e.weakenedTimer = 6.5;
      e.state = 'weakened';
      if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
      if (e.eliteHalo) e.eliteHalo.mat.color.set('#ffe266');
      spawnRingVfx(e.x, e.z, 3.2, '#ffe266', 0.45);
      spawnFloatText(e.x, e.rig.baseHeight * 1.05, e.z, '虚弱！按 Q / R 封印!', 'is-crit');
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
      addSolar(e.kind === 'swarm' ? 0.8 : 2.5);
      // Roguelite on-kill mechanics (嗜血续航 / 击杀充能 / 斩杀冷缩)
      if (b.killHeal > 0 && state.hp > 0 && state.hp < state.maxHp) {
        state.hp = Math.min(state.maxHp, state.hp + b.killHeal);
      }
      if (b.killEnergy > 0) {
        addEnergy(b.killEnergy);
      }
      if (b.killCdRefund > 0) {
        state.player.boomCd = Math.max(0, (state.player.boomCd || 0) - b.killCdRefund);
        state.player.punchCd = Math.max(0, (state.player.punchCd || 0) - b.killCdRefund);
      }
      if (state.runMode === 'trial' && state.trialStage === 2) {
        state.trialStageProgress++;
      }
      const ex = e.x, ez = e.z, ekind = e.kind;
      if (b.wxFirePyre && (wasBurning || e.burnTimer > 0)) {
        const pyreRad = 3.0 * stats.area;
        spawnRingVfx(ex, ez, pyreRad, '#ff5d28', 0.3);
        for (const other of enemies) {
          if (other.hp > 0 && Math.hypot(other.x - ex, other.z - ez) <= pyreRad + other.radius) {
            damageEnemy(other, 20, 2.5, false, false, true, 'element');
          }
        }
      }
      if (b.woodKillBlink && state.heroId !== 'fengying') {
        state.player.dashCd = Math.max(0, (state.player.dashCd || 0) - 0.45);
      }
      // 先把模型从场景摘掉，再跑特效/存档：任何一步抛异常都不会留下僵尸怪
      scene.remove(e.rig.root);
      e.rig.dispose();
      if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
      Base.recordKill(save, ekind, false);
      spawnRingVfx(ex, ez, ekind === 'brute' ? 2.1 : ekind === 'swarm' ? 0.85 : 1.15, '#6df5eb', 0.28);

      // XP Crystal drops scaled cleanly for balanced enemy density (50% swarm drop keeps LV.11-14 pacing!)
      if (ekind === 'swarm') {
        if (Math.random() < 0.50) spawnCrystal(ex, ez, 1, 1.3, 1.4);
      } else {
        const crysCount = ekind === 'brute' ? 3 : ekind === 'shielder' ? 2 : 1;
        const xpEach = ekind === 'brute' ? 5.5 : ekind === 'shielder' ? 4.2 : ekind === 'ranger' || ekind === 'splitter' ? 3.4 : 2.5;
        spawnCrystal(ex, ez, crysCount, xpEach, 2.6);
      }

      // Bomber (自爆细菌兽) leaves a delayed detonation core on death (capped to avoid red-circle spam)
      if (ekind === 'bomber' && delayedBombs.length < 4) {
        spawnDelayedBomb(ex, ez, 2.75, 1.35, 24, '#ff3b30', '自爆倒计时!');
      }

      // Splitter (恶参兽) splits into 2 fast mini-spawns on death!
      const splitCap = (isTouchDevice || document.body.classList.contains('is-touch-ui')) ? 26 : 38;
      if (ekind === 'splitter' && enemies.length < splitCap) {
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

  function schedulePendingVictory(delaySec, seq) {
    state.pendingVictoryTimer = delaySec;
    state.pendingVictorySeq = seq;
  }

  function sealBossVictory(boss) {
    state.kills++;
    const bName = bossSpec(boss.kind).name;
    const isMid = !!boss.isMidBoss;
    const rushOrder = Base.BOSS_RUSH_ORDER || ['dark_yanlong', 'jiewang', 'boss'];
    // 试炼模式魔灵石奖励由下方 trial 分支独立发放，避免双重记账
    const stoneReward = isMid
      ? 1
      : (state.runMode === 'trial' ? 0 : state.runMode === 'bossrush' ? 1 : 2 + (diffCfg().bonusStones || 0));
    state.sealedStones++;
    if (stoneReward > 0) {
      state.runStonesBanked = (state.runStonesBanked || 0) + stoneReward;
      save.stones += stoneReward;
    }
    state.bossFightSec = state.bossFightStart > 0 ? state.elapsed - state.bossFightStart : 0;
    const bx = boss.x, bz = boss.z;
    // 先摘模型再跑特效/存档：任何一步抛异常都不会留下僵尸怪
    scene.remove(boss.rig.root);
    boss.rig.dispose();
    if (boss.telegraph) { boss.telegraph.dispose(); boss.telegraph = null; }
    state.bossRef = null;
    state.bossSealMode = false;
    clearBossBarrier();
    $('boss-hud').hidden = true;
    $('boss-hud').classList.remove('is-weakened', 'is-staggered', 'is-warn-gold', 'is-warn-red');
    Base.recordKill(save, boss.kind || 'boss', true);
    syncStoneDisplays();
    spawnRingVfx(bx, bz, 7.5, '#6ef5eb', 0.7);
    spawnSparks(bx, bz, '#ffe570', 22);
    triggerBanner(`${bName} · 魔 灵 石 封 印 ！`, 1.35, 3);

    // Clear leftover turrets/projectiles cleanly on boss seal
    for (let i = rifts.length - 1; i >= 0; i--) {
      if (rifts[i].isTurret) {
        scene.remove(rifts[i].group); rifts[i].geos.forEach(g => g.dispose()); rifts[i].mats.forEach(m => m.dispose());
        rifts.splice(i, 1);
      }
    }

    const seq = state.runSeq;
    if (state.runMode === 'trial') {
      const tr = trialTierCfg();
      const firstClear = (save.trialClearedTier || 0) < tr.tier;
      if (state.bloodlineTrialElement) {
        const elId = state.bloodlineTrialElement;
        state.bloodlineTrialElement = null;
        if (elId === 'emperor') {
          Base.grantEmperorUnlock(save);
          state.trialRewardNote = '【帝皇侠终极试炼】通关！帝皇侠已永久常驻解锁，可在选人界面直接出战！';
        } else {
          const res = Base.grantBloodline(save, elId);
          const bl = res.bloodline;
          state.trialRewardNote = bl
            ? `已觉醒【${bl.name}】资格！前往【${bl.arenaName}】实战触发「光影石争夺事件」夺回【${bl.stoneName}】，即可正式解锁【${bl.armorName}】！`
            : '血脉试炼通关！';
        }
        renderHeroStrip();
        syncLobbyStartCta();
        schedulePendingVictory(0.9, seq);
        return;
      }
      const gainStones = firstClear ? (tr.firstStones || 3) : (tr.repeatStones || 1);
      if (firstClear) save.trialClearedTier = tr.tier;
      save.stones += gainStones;
      state.runStonesBanked += gainStones;
      const elSec = Math.max(1, Math.floor(state.elapsed));
      if (!save.bestTrialSec || elSec < save.bestTrialSec) save.bestTrialSec = elSec;
      Base.writeSave(save);
      syncStoneDisplays();
      state.trialRewardNote = `${firstClear ? '首次' : '重复'}通过【${tr.name}】！奖励 +${gainStones} 颗魔灵石${firstClear && tr.unlockNote ? `（${tr.unlockNote}）` : ''}！`;
      schedulePendingVictory(0.9, seq);
      return;
    }

    if (isMid) {
      state.bossSpawned = false;
      state.hp = Math.min(state.maxHp, state.hp + 35);
      addSolar(40);
      syncBgmState();
      grantWheelCharge(1, `封印先锋「${bName}」`);
      showToast(`先锋首领「${bName}」已封印 · +${stoneReward} 魔灵石 · +1 光影晶能`, 2.6);
      return;
    }

    if (state.runMode === 'bossrush') {
      state.bossRushIdx++;
      if (state.bossRushIdx < rushOrder.length) {
        state.bossSpawned = false;
        state.level += 2;
        state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.45));
        addEnergy(40);
        addSolar(45);
        syncBgmState();
        const nextName = bossSpec(rushOrder[state.bossRushIdx]).name;
        grantWheelCharge(2, `封印「${bName}」`);
        showToast(`已封印「${bName}」· 2.5 秒后迎战「${nextName}」`, 2.4);
        scheduleEvent(2.5, () => {
          if (state.runSeq === seq && state.mode === 'playing') spawnBoss(rushOrder[state.bossRushIdx], false);
        });
      } else {
        const clearBonus = 2 + (diffCfg().bonusStones || 0);
        save.stones += clearBonus;
        state.runStonesBanked += clearBonus;
        const elapsedSec = Math.max(1, Math.floor(state.elapsed));
        if (!save.bestBossRushSec || elapsedSec < save.bestBossRushSec) save.bestBossRushSec = elapsedSec;
        syncStoneDisplays();
        schedulePendingVictory(0.85, seq);
      }
      return;
    }

    if (state.runMode === 'endless') {
      state.bossSpawned = false;
      state.nextBossTime = state.elapsed + 75;
      state.hp = Math.min(state.maxHp, state.hp + 45);
      addSolar(45);
      syncBgmState();
      grantWheelCharge(1, `无尽封印「${bName}」`);
      showToast(`已封印「${bName}」· +${stoneReward} 魔灵石 · +1 晶能`, 2.6);
    } else {
      schedulePendingVictory(0.85, seq);
    }
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    const b = state.build;
    if (state.mode !== 'playing') return;

    // 帝皇侠 E 五行极光盾穹顶：霸体无敌挡下近身攻击并立刻折射一道金色反噬激光！
    if (p.emperorShieldTimer > 0) {
      if (p.emperorShieldBeamCd <= 0) {
        p.emperorShieldBeamCd = 0.14;
        p.emperorShieldAbsorbed = (p.emperorShieldAbsorbed || 0) + 1;
        const near = enemies.filter(e => e.hp > 0).sort((a, b2) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b2.x - p.x, b2.z - p.z))[0];
        if (near) {
          const st = EMPEROR_FIVE_SAINTS[p.emperorShieldAbsorbed % 5];
          spawnEmperorShieldShard(p.x, p.z, near.x, near.z, st.color);
          spawnRingVfx(near.x, near.z, 2.2, st.color, 0.28);
          damageEnemy(near, 64, 9.5, true, false, false, 'skillE');
          addEnergy(4);
          sfx.emperorLaser();
        }
      }
      return;
    }

    // 黑犀侠 E 水甲盾 1.2s 主动防反架势：挡下任意敌方攻击即刻引爆狂瀑反震！
    if (p.guardTimer > 0 && !p.guardTriggered) {
      triggerHeixiGuardCounter(true);
      return;
    }

    // 纯时间轴 + 难度档位成长（彻底取消敌伤吃玩家等级，升级永远是正向变强！）
    const diff = diffCfg();
    const timeThreat = 1 + Math.min(0.6, (state.elapsed / 150) * 0.6);
    const activeArmorDr = p.chargePunch ? 0.55 : p.ramCharge ? 0.48 : p.whirlTimer > 0 ? 0.35 : 0;
    const dr = clamp(getStats().damageReduction + activeArmorDr, 0, COMBAT_CAPS.activeArmorDrCap || 0.70);
    dmg = Math.max(1, Math.round(dmg * timeThreat * diff.enemyDmgMult * b.riskTakenMult * (1 - dr)));
    if (p.invuln > 0) {
      if (p.dashTimer > 0 || p.leap || p.blink) {
        const tb = Base.getTalentBonuses(save, state.heroId);
        state.evades++;
        addEnergy(14 + (tb.zenCritBurst ? 15 : 0));
        addSolar(14);
        p.invuln = Math.max(p.invuln, 0.3);
        if (state.runMode === 'trial' && state.trialStage === 1) {
          state.trialStageTimer = Math.max(0.1, state.trialStageTimer - 3.0);
          spawnFloatText(p.x, 2.75, p.z, '禅定闪避! 试炼 -3s', 'is-crit');
        } else {
          spawnFloatText(p.x, 2.3, p.z, tb.zenSlowMo ? '禅定微境 · 时停反击!' : '完美闪避 +能量', 'is-heal');
        }
        // Perfect Dodge near Boss deals Stagger damage!
        if (state.bossRef && state.bossRef.hp > 0 && Math.hypot(state.bossRef.x - p.x, state.bossRef.z - p.z) <= 14.5) {
          applyBossStagger(state.bossRef, 22, '完美闪避 · 破韧反击!');
          spawnRingVfx(p.x, p.z, 3.8, '#fbbf24', 0.36);
        }
        if (tb.zenSlowMo) {
          state.zenSlowTimer = 1.8;
          $('zen-overlay').hidden = false;
          spawnRingVfx(p.x, p.z, 8.5, '#72e6ff', 0.5);
        }
        sfx.perfectEvade();
      }
      return;
    }

    // Water · Black-Rhino Shield：吸收固定数值（不再整次免疫），超出部分照常扣血
    if ((b.waterShield > 0 || state.heroId === 'heixi') && p.shieldReady) {
      p.shieldReady = false;
      const baseCd = b.waterShield >= 3 ? 8 : b.waterShield >= 2 ? 10 : 12;
      const rawCd = (b.resMetalWater || b.evoFortress) ? baseCd * 0.5 : baseCd;
      p.shieldCd = Math.max(COMBAT_CAPS.shieldCdFloor, rawCd);
      const absorb = COMBAT_CAPS.shieldAbsorbBase + b.waterShield * COMBAT_CAPS.shieldAbsorbPerRank + (b.riskShieldBonus || 0);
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
      // Resonance: 水生木 · 生生不息 (universal shield heal)
      if (b.resWaterWood) {
        state.hp = Math.min(state.maxHp, state.hp + 6);
        spawnFloatText(p.x, 2.55, p.z, '生生不息 +6', 'is-heal');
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
    // Roguelite thorns counter-blast (反震金甲 / 天罡不灭)
    if (b.thornsBlast > 0 && state.hp > 0) {
      const tRad = (4.6 + b.thornsBlast * 0.6) * getStats().area;
      spawnRingVfx(p.x, p.z, tRad, '#facc15', 0.36);
      spawnSparks(p.x, p.z, '#fde047', 10);
      for (const e of enemies) {
        if (e.hp > 0 && !e.weakened && Math.hypot(e.x - p.x, e.z - p.z) <= tRad + e.radius) {
          damageEnemy(e, 34 * b.thornsBlast, 9.5, false, false, true, 'passive');
        }
      }
    }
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
    let reach = (isFinisher ? cfg.reach + 0.55 : cfg.reach) * arcBonus;
    let arc = Math.min(Math.PI * 1.65, (isFinisher ? 2.4 : 1.85) * (1 + b.bladeArc * 0.08));
    if (hid === 'fengying') arc = Math.min(Math.PI * 1.2, (isFinisher ? 1.7 : 1.32) * (1 + b.bladeArc * 0.07));
    else if (hid === 'xueao') arc = Math.min(Math.PI * 1.85, (isFinisher ? 3.85 : 3.25) * (1 + b.bladeArc * 0.05));
    else if (hid === 'dihu') arc = Math.min(Math.PI * 1.5, (isFinisher ? 2.35 : 1.7) * (1 + b.bladeArc * 0.08));
    else if (hid === 'emperor') arc = Math.min(Math.PI * 1.75, (isFinisher ? 2.85 : 2.2) * (1 + b.bladeArc * 0.06));

    // 伤害乘区：由 CombatStats 统一驱动
    const heroPowerMult = hid === 'xueao' ? 1.42 : hid === 'emperor' ? 1.24 : hid === 'heixi' ? 1.15 : hid === 'dihu' ? 1.08 : hid === 'fengying' ? 0.92 : 1.0;
    const dihuEmpowered = hid === 'dihu' && (p.dihuEmpoweredNext || 0) > 0;
    if (dihuEmpowered) {
      p.dihuEmpoweredNext = 0;
      reach *= 1.22;
      spawnFloatText(p.x, 2.55, p.z, '裂地重斩!', 'is-crit');
      spawnSwordWave(p.x, p.z, angle, 38 * stats.slashPower, 1.38, true, '#ffc145');
    }
    let dmg = (isFinisher ? 27 : 17) * stats.slashPower * heroPowerMult * (dihuEmpowered ? 1.4 : 1.0);
    const artFlags = b.artFlags || {};
    const wideMult = artFlags.bladeWide ? 1.35 : 1;
    // 武装终极【重劈】：闪避 / 瞬移 / 虎跃后 1.5 秒内的下一击变为巨幅重劈
    if (artFlags.dashCleave && (p.dashCleaveTimer || 0) > 0) {
      p.dashCleaveTimer = 0;
      reach *= 1.5;
      dmg *= 1.8;
      spawnFloatText(p.x, 2.6, p.z, '裂空重劈!', 'is-crit');
      spawnRingVfx(p.x, p.z, reach * 0.9, cfg.slashColor || '#ffd55e', 0.34);
    }

    p.aimAngle = angle;
    p.facingSign = Math.cos(angle) >= 0 ? 1 : -1;
    p.squash = Math.max(p.squash || 0, isFinisher ? 0.24 : 0.14);
    p.lungeX = (p.lungeX || 0) + Math.cos(angle) * (isFinisher ? 0.26 : 0.16);
    p.lungeZ = (p.lungeZ || 0) + Math.sin(angle) * (isFinisher ? 0.26 : 0.16);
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
    } else if (hid === 'emperor') {
      // 帝皇侠极光剑：1-2段炽金白金双层弧斩；第3段「五行极光弧」带五色流光双弧与太极脉冲！
      spawnSlashVfx(p.x, p.z, angle, reach * (isFinisher ? 1.14 : 1.04), arc, isFinisher, '#ffd84a', '#ffffff');
      if (isFinisher) {
        const elemCycle = EMPEROR_FIVE_SAINTS[Math.floor(state.elapsed * 3) % 5];
        spawnSlashVfx(p.x, p.z, angle + 0.22, reach * 1.22, arc * 1.08, true, elemCycle.color, '#ffffff');
        spawnRingVfx(p.x, p.z, 4.4, '#ffe066', 0.34);
        spawnSparks(p.x + Math.cos(angle) * 1.8, p.z + Math.sin(angle) * 1.8, '#fff7c2', 10);
      } else {
        spawnSlashVfx(p.x, p.z, angle - 0.12, reach * 0.96, arc * 0.92, false, '#fff4b8', '#ffffff');
      }
    } else {
      spawnSlashVfx(p.x, p.z, angle, reach, arc, isFinisher);
      if (b.evoBlade) {
        spawnSlashVfx(p.x, p.z, angle + 0.18, reach * 1.12, arc * 1.08, true);
      }
    }
    sfx.slash(state.comboStage);

    // Hero-specific melee wave & evolution payoffs!
    if (hid === 'emperor') {
      if (isFinisher) {
        // 第3段终结斩：扇形 3 道五行极光月牙剑气波（中间巨幅白金 + 两侧五行彩光）！
        const cLeft = EMPEROR_FIVE_SAINTS[(Math.floor(state.elapsed * 2) + 1) % 5].color;
        const cRight = EMPEROR_FIVE_SAINTS[(Math.floor(state.elapsed * 2) + 3) % 5].color;
        spawnSwordWave(p.x, p.z, angle, dmg * 1.08, 1.62 * wideMult, true, '#fff4b8');
        spawnSwordWave(p.x, p.z, angle - 0.28, dmg * 0.82, 1.32 * wideMult, true, cLeft);
        spawnSwordWave(p.x, p.z, angle + 0.28, dmg * 0.82, 1.32 * wideMult, true, cRight);
        if (artFlags.multiShot) {
          spawnSwordWave(p.x, p.z, angle - 0.56, dmg * 0.62, 1.12 * wideMult, true, cRight);
          spawnSwordWave(p.x, p.z, angle + 0.56, dmg * 0.62, 1.12 * wideMult, true, cLeft);
        }
      } else {
        spawnSwordWave(p.x, p.z, angle, dmg * 0.92, 1.42 * wideMult, true, '#ffe066');
        if (artFlags.multiShot) {
          spawnSwordWave(p.x, p.z, angle - 0.3, dmg * 0.6, 1.1 * wideMult, true, '#ffe066');
          spawnSwordWave(p.x, p.z, angle + 0.3, dmg * 0.6, 1.1 * wideMult, true, '#ffe066');
        }
      }
    } else if (hid === 'heixi' && (b.evoBlade || artFlags.lanceWave || (b.fusions && b.fusions.primary_sub && p.heixiIceBoost > 0))) {
      // 黑犀：主武定型【流星贯枪】/ 进化 / 连携【盾反寒枪浪】——每次突刺附带三向寒水枪芒
      const waveMult = (b.fusions && b.fusions.primary_sub && p.heixiIceBoost > 0) ? 0.85 * (stats.fusionMult || 1) : 0.72;
      [-0.3, 0, 0.3].forEach(off => spawnSwordWave(p.x, p.z, angle + off, dmg * waveMult, 1.32 * wideMult, true));
    } else if ((b.bladeArc >= 1 && isFinisher) || b.bladeArc >= 2 || b.evoBlade) {
      const baseScale = b.evoBlade ? 1.48 : 1.0 + b.bladeArc * 0.12;
      spawnSwordWave(p.x, p.z, angle, dmg * 0.72, baseScale * wideMult, b.evoBlade);
    }
    // 武装进阶【拳风 / 戟风 / 盾反追击】：封印技命中后 4 秒内，每次普攻追加一道追击剑气
    if (artFlags.qStance && (p.qStanceTimer || 0) > 0) {
      spawnSwordWave(p.x, p.z, angle, dmg * 0.5, 1.1, false, cfg.slashColor || '#ffd55e');
    }
    // 武装进阶【回响】：剑气 / 枪芒 / 斧芒 / 剑芒命中后追加二段回响
    if (artFlags.waveEcho && (hid === 'heixi' || hid === 'emperor' || b.bladeArc >= 2 || b.evoBlade || artFlags.lanceWave)) {
      scheduleEvent(0.12, () => {
        spawnSwordWave(p.x, p.z, angle, dmg * 0.4, 1.05, false, cfg.slashColor || '#ffd55e');
      });
    }
    // 武装终极【烈阳】：太阳光影 >= 70% 时每第 5 刀追加一道剑气
    if (artFlags.solarSurge && (state.solar || 0) >= 70) {
      state.surgeCount = (state.surgeCount || 0) + 1;
      if (state.surgeCount >= 5) {
        state.surgeCount = 0;
        spawnSwordWave(p.x, p.z, angle, dmg * 0.5, 1.2, true, '#ffe066');
      }
    }
    if (isFinisher && b.wxFire > 0) {
      spawnBurnZone(p.x + Math.cos(angle) * 2.0, p.z + Math.sin(angle) * 2.0, 2.3 + b.wxFire * 0.6, 3.2);
    }
    if (isFinisher && (b.earthQuake > 0 || (hid === 'dihu' && b.bladeArc >= 3))) {
      triggerEarthQuake(p.x + Math.cos(angle) * 1.8, p.z + Math.sin(angle) * 1.8, hid === 'dihu' && b.bladeArc >= 3 ? 1 : 0);
    }
    if (hid === 'dihu' && isFinisher) {
      detonateAllEarthFissures(52 + b.earthQuake * 12, false, 'skillA');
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
        if (artFlags.hitVuln) applyEnemyVuln(e, 0.18, 2.5);
        if (isFinisher && artFlags.finisherBurst) {
          spawnFirePillarVfx(e.x, e.z, 1.6, cfg.glowColor || '#ff7a3d', '#ffffff');
          damageEnemy(e, dmg * 0.6, 2.5, false, false, true, 'element');
        }
        if (hid === 'xueao') {
          // 雪獒震雷斧：每次重劈施加震裂破防 + 【感电】；第 3 段终结斧直接引爆感电连锁天雷！
          applyEnemyVuln(e, b.bladeArc >= 2 ? 0.30 : 0.20, 3.5, '震裂破防!');
          if (isFinisher && (e.shockTimer || 0) > 0) {
            detonateEnemyShock(e, dmg * 0.58, 'skillA');
          } else {
            applyEnemyShock(e, 5.0);
          }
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

    // 双轨连携 [1]+[2] 兵刃合鸣（炎龙：劈爆飞行中的烈焰镖成 3 倍巨型烈焰环！）
    if ((hid === 'yanlong' || state.baseHeroId === 'yanlong') && b.fusions && b.fusions.primary_sub && boomerangs.length > 0) {
      for (let bi = boomerangs.length - 1; bi >= 0; bi--) {
        const bm = boomerangs[bi];
        if (!bm.isRing && Math.hypot(bm.x - p.x, bm.z - p.z) <= reach + 1.4) {
          const rad = 6.2 * stats.area;
          const fDmg = 78 * (stats.fusionMult || 1);
          spawnRingVfx(bm.x, bm.z, rad, '#ff5d28', 0.52);
          spawnRingVfx(bm.x, bm.z, rad * 0.6, '#ffe066', 0.38);
          spawnBurnZone(bm.x, bm.z, 3.6, 3.8);
          spawnFloatText(bm.x, 2.5, bm.z, '连携 · 刀劈烈焰爆!', 'is-crit');
          for (const e of enemies) {
            if (e.hp > 0 && Math.hypot(e.x - bm.x, e.z - bm.z) <= rad + e.radius) {
              damageEnemy(e, fDmg, 8.5, true, false, true, 'element');
            }
          }
          scene.remove(bm.group); bm.geos.forEach(g => g.dispose()); bm.mats.forEach(m => m.dispose());
          boomerangs.splice(bi, 1);
          state.shake = Math.max(state.shake, 0.36);
          sfx.ultBoom();
          break;
        }
      }
    }

    // 风鹰侠普攻命中叠加「疾风印记」（最多 5 层 / 升卡 8 层，每层 +4% 移速 & +4% 暴击）
    if (hid === 'fengying' && hitCount > 0) {
      const maxStacks = b.bladeArc >= 1 ? 8 : 5;
      p.windStacks = Math.min(maxStacks, (p.windStacks || 0) + 1);
      p.windStackTimer = 3.2;
      // 双轨连携 [1]+[2] 剑影穿风齐射：普攻终结段命中同步触发追踪风弩齐射！
      if (isFinisher && b.fusions && b.fusions.primary_sub) {
        for (const off of [-0.22, 0, 0.22]) {
          spawnWindBlade(p.x, p.z, angle + off, 24 * (stats.fusionMult || 1), false);
        }
      }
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
    const tb = Base.getTalentBonuses(save, state.heroId);
    const hasCharge = p.dashMaxCharges > 1 ? (p.dashCharges > 0) : (p.dashCd <= 0);
    if (state.mode !== 'playing' || !hasCharge || p.blink || p.leap || p.ramCharge || p.chargePunch || p.kickChain) return;
    const mv = readMoveInput();
    if (mv.len > 0.05) { p.dashDx = mv.x; p.dashDz = mv.z; }
    else { p.dashDx = Math.cos(p.aimAngle); p.dashDz = Math.sin(p.aimAngle); }
    if (Math.abs(p.dashDx) > 0.08) p.facingSign = p.dashDx >= 0 ? 1 : -1;
    if (b.artFlags && b.artFlags.dashCleave) p.dashCleaveTimer = 1.5;
    let fullDashCd = 1.55 * cfg.dashCd * (b.woodWind >= 1 ? 0.85 : 1.0) * Math.max(0.82, (b.hasteMult || 1) * (b.riskCdMult || 1)) * (b.dashCdMult || 1) * (tb.dashCdMult || 1);
    fullDashCd *= skillCdFactor('dash');
    if (b.artFlags && b.artFlags.lowHpGuard && state.maxHp > 0 && (state.hp / state.maxHp) < 0.35) fullDashCd *= 0.5;
    if (p.dashMaxCharges > 1) {
      p.dashCharges = Math.max(0, p.dashCharges - 1);
      if (p.dashCd <= 0) p.dashCd = fullDashCd;
    } else {
      p.dashCd = fullDashCd;
    }

    // Roguelite dash nova burst (闪影雷爆 / 雷影瞬杀)
    if (b.dashNova > 0) {
      const nRad = (3.7 + b.dashNova * 0.6) * getStats().area;
      spawnRingVfx(p.x, p.z, nRad, '#38bdf8', 0.34);
      spawnSparks(p.x, p.z, '#ffe066', 8);
      for (let j = projectiles.length - 1; j >= 0; j--) {
        if (Math.hypot(projectiles[j].x - p.x, projectiles[j].z - p.z) <= nRad) projectiles[j].life = 0;
      }
      for (const e of enemies) {
        if (e.hp > 0 && !e.weakened && Math.hypot(e.x - p.x, e.z - p.z) <= nRad + e.radius) {
          damageEnemy(e, 36 * b.dashNova, 6.8, false, false, true, 'passive');
        }
      }
    }

    if (state.heroId === 'emperor') {
      // 帝皇侠 Space：光影折跃——原地烙下金色太极印记，拉出粗壮白金极光雷束光速穿透敌群并清路径弹幕！
      const oldX = p.x, oldZ = p.z;
      const warpDist = 6.5 + b.woodWind * 0.6;
      const dstX = clamp(p.x + p.dashDx * warpDist, -ARENA_RADIUS + 1.1, ARENA_RADIUS - 1.1);
      const dstZ = clamp(p.z + p.dashDz * warpDist, -ARENA_RADIUS + 1.1, ARENA_RADIUS - 1.1);
      const segDx = dstX - oldX, segDz = dstZ - oldZ;
      const segLen = Math.hypot(segDx, segDz) || 0.01;
      const udx = segDx / segLen, udz = segDz / segLen;

      spawnEmperorBaguaDomain(oldX, oldZ, 2.8, 0.58);
      spawnAfterimage(oldX, oldZ, p.facingSign, heroTex('attack'));
      spawnEmperorWarpTrail(oldX, oldZ, dstX, dstZ, p.facingSign);
      spawnSparks(oldX, oldZ, '#fff7c2', 10);
      heroGlow.intensity = 10.2;

      // Vaporize enemy projectiles along the light-speed corridor
      for (let j = projectiles.length - 1; j >= 0; j--) {
        const pr = projectiles[j];
        const px = pr.x - oldX, pz = pr.z - oldZ;
        const proj = clamp(px * udx + pz * udz, 0, segLen);
        const perp = Math.hypot(px - udx * proj, pz - udz * proj);
        if (perp <= 2.5) {
          spawnSparks(pr.x, pr.z, '#ffe066', 3);
          pr.life = 0;
        }
      }
      // Pierce enemies along the aurora lightning beam!
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - oldX, ez = e.z - oldZ;
        const proj = clamp(ex * udx + ez * udz, -0.5, segLen + 0.6);
        const perp = Math.hypot(ex - udx * proj, ez - udz * proj);
        if (perp <= 2.3 + e.radius) {
          damageEnemy(e, 56, 6.0, true, false, false, 'basic');
          spawnSparks(e.x, e.z, '#ffe066', 6);
        }
      }

      startFengyingBlink(dstX, dstZ, 0.075, 'attack', () => {
        spawnRingVfx(p.x, p.z, 3.6, '#ffd84a', 0.36);
        spawnRingVfx(p.x, p.z, 2.0, '#e5bb55', 0.24, 0.22);
        spawnSparks(p.x, p.z, '#fff7c2', 10);
      });
      p.invuln = Math.max(p.invuln, 0.52);
      sfx.dash();
      return;
    }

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
        if (tb.gmFengying) {
          for (const off of [-0.16, 0, 0.16]) spawnWindBlade(p.x, p.z, dashAng + off, 24, false);
        }
      });
      sfx.dash();
      return;
    }

    if (state.heroId === 'dihu') {
      // 地虎侠 Space：高空「腾空虎跃」下砸留【金色地裂纹】，击杀目标返还 75% 冷却！
      const leapDist = 6.0;
      const landX = p.x + p.dashDx * leapDist;
      const landZ = p.z + p.dashDz * leapDist;
      spawnRingVfx(p.x, p.z, 2.0, '#ffc145', 0.28);
      spawnSparks(p.x, p.z, '#ffd257', 8);
      sfx.dash();
      startDihuLeap(landX, landZ, 0.38, 3.6, () => {
        const rad = 4.1 + b.earthQuake * 0.45;
        spawnRingVfx(p.x, p.z, rad, '#f5a623', 0.36);
        spawnRingVfx(p.x, p.z, rad * 0.58, '#fff6b8', 0.24);
        spawnEarthSpikeVfx(p.x, p.z, 0.95);
        spawnEarthFissure(p.x, p.z, 2.75 + b.earthQuake * 0.25, 7.5);
        state.shake = Math.max(state.shake, 0.28);
        sfx.slam();
        let slamKills = 0;
        for (const e of enemies) {
          if (e.hp > 0 && !e.weakened) {
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d <= rad + e.radius) {
              if (!e.isBoss && d > 0.6) {
                e.vx += ((p.x - e.x) / d) * 6.4;
                e.vz += ((p.z - e.z) / d) * 6.4;
              }
              damageEnemy(e, 32 + b.earthQuake * 8, 0, true, false, true);
              if (e.hp <= 0) slamKills++;
            }
          }
        }
        if (slamKills > 0) {
          p.dashCd = Math.min(p.dashCd, 0.25);
          addEnergy(8);
          spawnFloatText(p.x, 2.8, p.z, '虎跃斩杀 · 冷却返还!', 'is-heal');
        }
        if (b.evoRanged) {
          addEnergy(12);
          const alive = enemies.filter(e => e.hp > 0);
          for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(p.x, p.z, alive[k], 1);
        }
        if (tb.gmDihu) {
          triggerEarthQuake(p.x, p.z, 1);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2;
            spawnEarthSpikeVfx(p.x + Math.cos(a) * 2.5, p.z + Math.sin(a) * 2.5, 0.95);
          }
          for (const e of enemies) {
            if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= rad + 1.2 + e.radius) {
              applyEnemyVuln(e, 0.28, 3.6, '宗师裂地破甲!');
              damageEnemy(e, 34, 0, true, false, true, 'element');
            }
          }
        }
        if (b.resWoodFire) spawnBurnZone(p.x, p.z, 2.3, 3.6);
      });
      return;
    }

    // 炎龙 / 黑犀 / 雪獒：短距瞬步（雪獒重做为霸体雷霆肩撞，引爆沿途感电！）
    if (state.heroId === 'xueao') {
      p.dashTimer = 0.24;
      p.dashHitSet = new Set();
      p.invuln = Math.max(p.invuln, 0.38);
      p.pose = 'punch'; p.poseTimer = 0.28; p.dashGhostTimer = 0;
      spawnRingVfx(p.x, p.z, 2.6, '#ffe570', 0.30);
      spawnSparks(p.x, p.z, '#ffffff', 8);
      sfx.dash();
      return;
    }
    p.dashTimer = 0.21;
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
      // Resonance: 水生木 · 生生不息 (universal dash heal)
      if (b.resWaterWood) {
        state.hp = Math.min(state.maxHp, state.hp + 6);
        spawnFloatText(p.x, 2.5, p.z, '生生不息 +6', 'is-heal');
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
    const cdFactor = getStats().cdMult;
    p.eHitCount = 0;
    const angle = getSkillAimAngle();
    p.aimAngle = angle;
    p.facingSign = Math.cos(angle) >= 0 ? 1 : -1;
    p.squash = Math.max(p.squash || 0, 0.18);
    p.lungeX = (p.lungeX || 0) + Math.cos(angle) * 0.18;
    p.lungeZ = (p.lungeZ || 0) + Math.sin(angle) * 0.18;

    if (state.heroId === 'emperor') {
      // 帝皇侠 E：五行极光盾——展开 3D 旋转五行太极极光护盾穹顶（1.25s 霸体无敌），
      // 期间自动吞噬周身弹幕并折射追踪极光激光反轰敌方，收盾时齐射五道五行激光 + 太极震荡波！
      p.boomCd = 3.6 * cdFactor * skillCdFactor('e');
      p.pose = 'bow'; p.poseTimer = 0.45;
      p.emperorShieldTimer = 1.25;
      p.emperorShieldBeamCd = 0;
      p.emperorShieldAbsorbed = 0;
      p.invuln = Math.max(p.invuln, 1.32);
      heroGlow.intensity = 10.5;
      spawnEmperorBaguaDomain(p.x, p.z, 4.8, 0.68);
      spawnEmperorRunicRing(p.x, p.z, 1.2, 5.2, '#f5b82e', 0.44, 5.0, 0.12, true);
      spawnSparks(p.x, p.z, '#ffd84a', 14);
      // Instant opening shock pulse pushing close enemies back
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= 5.4 + e.radius) {
          damageEnemy(e, 42, 9.0, false, false, false, 'skillE');
        }
      }
      spawnFloatText(p.x, 2.65, p.z, '极光盾·太极护罩展开!', 'is-heal');
      sfx.emperorShield();
      return;
    }

    if (state.heroId === 'fengying') {
      // 风鹰侠 E：亲自换手举起「风鹰弩」移动中不减速穿风箭齐射！
      p.boomCd = (b.boomRank >= 1 ? 2.8 : 3.5) * cdFactor * skillCdFactor('e');
      p.pose = 'bow'; p.poseTimer = 0.42;
      heroGlow.intensity = 6.0;
      const bolts = (b.boomRank >= 2 ? 8 : b.boomRank >= 1 ? 6 : 5) + ((b.artFlags && b.artFlags.multiShot) ? 2 : 0);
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
      p.boomCd = (b.boomRank >= 1 ? 3.5 : 4.4) * cdFactor * skillCdFactor('e');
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
      // 地虎侠 E：巨幅 X 形双爪撕裂聚怪破甲 + 留【金色地裂纹】 + 强化下一次普攻！
      p.boomCd = (b.boomRank >= 1 ? 3.0 : 3.8) * cdFactor * skillCdFactor('e');
      p.pose = 'bow'; p.poseTimer = 0.46;
      p.invuln = Math.max(p.invuln, 0.28);
      p.dihuEmpoweredNext = 4.5;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const lunge = 2.8 + b.boomRank * 0.35;
      spawnAfterimage(p.x, p.z, p.facingSign, heroTex('bow'));
      p.x += dx * lunge;
      p.z += dz * lunge;
      World.resolveCollision(p, 0.72, arena);
      heroGlow.intensity = 7.4;
      const clawReach = (5.6 + b.boomRank * 0.7) * getStats().area;
      const clawDmg = 38 + b.boomRank * 12;
      const vulnAmt = b.boomRank >= 3 ? 0.45 : b.boomRank >= 1 ? 0.35 : 0.25;
      spawnClawCrossVfx(p.x, p.z, angle, clawReach * 0.92, '#ffc145');
      spawnClawCrossVfx(p.x + dx * 0.5, p.z + dz * 0.5, angle, clawReach * 0.72, '#fff6b8');
      spawnRingVfx(p.x + dx * 2.0, p.z + dz * 2.0, 3.4, '#f5a623', 0.34);
      spawnEarthFissure(p.x + dx * 2.2, p.z + dz * 2.2, 2.8, 7.5);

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
      // 双轨连携 [1]+[2] 裂爪重劈连斩：裂地爪拉扯聚怪瞬间自动接一记大范围裂地刀重劈！
      if (b.fusions && b.fusions.primary_sub) {
        const cleaveR = 5.4 * getStats().area;
        const cleaveDmg = 58 * (getStats().fusionMult || 1);
        spawnSlashVfx(p.x, p.z, angle, cleaveR, 2.6, true, '#ffc145', '#ffffff');
        spawnFloatText(p.x, 2.7, p.z, '连携 · 裂爪重劈!', 'is-crit');
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= cleaveR + e.radius) {
            damageEnemy(e, cleaveDmg, 6.0, true, false, true, 'element');
          }
        }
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
      // 雪獒侠 E：震雷棍 360° 霸体清弹幕 + 甩出带 3D 闪电锁链的旋转「震雷斧」拉扯聚怪并挂感电！
      p.boomCd = (b.boomRank >= 1 ? 3.5 : 4.3) * cdFactor * skillCdFactor('e');
      p.whirlTimer = 0.38;
      p.whirlTick = 0.99;
      p.whirlLightningTick = 0.99;
      p.whirlArrowTick = 0.99;
      p.pose = 'bow'; p.poseTimer = 0.46;
      p.invuln = Math.max(p.invuln, 0.28);
      heroGlow.intensity = 7.4;

      const clearR = (4.6 + b.boomRank * 0.5) * getStats().area;
      spawnRingVfx(p.x, p.z, clearR, '#ffe570', 0.34);
      spawnRingVfx(p.x, p.z, clearR * 0.58, '#ffffff', 0.22);
      for (let i = projectiles.length - 1; i >= 0; i--) {
        if (Math.hypot(projectiles[i].x - p.x, projectiles[i].z - p.z) <= clearR) {
          spawnSparks(projectiles[i].x, projectiles[i].z, '#ffe570', 3);
          scene.remove(projectiles[i].mesh);
          projectiles.splice(i, 1);
        }
      }
      for (const e of enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= clearR * 0.85 + e.radius) {
          applyEnemyShock(e, 5.0);
          damageEnemy(e, 24 + b.boomRank * 7, 4.2, false, false, false, 'skillE');
        }
      }
      if (b.boomRank >= 2 || b.evoRanged) {
        launchBoomerang(p.x, p.z, angle - 0.24, 1, false, 'thunderAxe');
        launchBoomerang(p.x, p.z, angle + 0.24, -1, false, 'thunderAxe');
      } else {
        launchBoomerang(p.x, p.z, angle, 1, false, 'thunderAxe');
      }
      sfx.boomerangThrow();
      return;
    }

    // 炎龙侠 E：真·弧线折返烈焰回旋镖！
    p.boomCd = (b.boomRank >= 1 ? 3.1 : 3.9) * cdFactor * skillCdFactor('e');
    p.pose = 'attack'; p.poseTimer = 0.28;
    heroGlow.intensity = 5.4;

    if (b.boomRank >= 2 || b.evoRanged) {
      launchBoomerang(p.x, p.z, angle - 0.26, 1, false);
      launchBoomerang(p.x, p.z, angle + 0.26, -1, false);
    } else {
      launchBoomerang(p.x, p.z, angle, 1, false);
    }
    if (b.artFlags && b.artFlags.multiShot) {
      launchBoomerang(p.x, p.z, angle - 0.52, 1, false);
      launchBoomerang(p.x, p.z, angle + 0.52, -1, false);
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
              if (e.isBoss && e.bossWarnType === 'red') {
                spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '红光霸体不可打断!', 'is-crit');
                applyBossStagger(e, 8);
              } else {
                if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
                e.state = 'recover'; e.stateTimer = e.isBoss ? 1.15 : 0.95;
                spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '风鹰破招!', 'is-heal');
                onQBreakWindup(e);
                if (b.punchRank >= 2) {
                  state.hp = Math.min(state.maxHp, state.hp + 12);
                  spawnFloatText(p.x, 2.3, p.z, '+12 铠甲', 'is-heal');
                }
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
        triggerPostQFusion(p.x, p.z, p.aimAngle);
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
            onQBreakWindup(e);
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
        if ((e.shockTimer || 0) > 0) {
          detonateEnemyShock(e, 48 + b.punchRank * 14, 'skillQ');
        }
        hits++;
      }
    }
    for (const r of rifts) {
      if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= blastR + 1.2) damageRift(r, baseDmg);
    }
    triggerChainLightning(p.x + dx * 2.4, p.z + dz * 2.4, null, b.evoRanged ? 5 : (b.punchRank >= 2 ? 4 : 3), 38 + b.punchRank * 10);
    if (b.earthQuake > 0) triggerEarthQuake(p.x + dx * 2.0, p.z + dz * 2.0);
    triggerPostQFusion(p.x, p.z, angle);
    if (hits > 0) { state.hitstop = Math.max(state.hitstop, 0.072); sfx.hit(true); }
  }

  function triggerFlamePunch() {
    const p = state.player;
    const b = state.build;
    if (state.mode !== 'playing' || p.punchCd > 0 || p.blink || p.leap || p.ramCharge || p.chargePunch || p.kickChain || p.guardTimer > 0 || p.whirlTimer > 0) return;
    const cdFactor = getStats().cdMult;
    const angle = getSkillAimAngle();
    const dx = Math.cos(angle), dz = Math.sin(angle);
    p.aimAngle = angle;
    p.facingSign = dx >= 0 ? 1 : -1;
    p.qSealBoost = b.sealTraining > 0 && p.sealChainTimer > 0 ? (b.sealTraining >= 3 ? 1.5 : 1.25) : 1;
    p.qBlastDone = false;
    p.qHitCount = 0;
    p.qSealEnergyGranted = false;
    if (p.qSealBoost > 1) p.sealChainTimer = 0;

    if (state.heroId === 'emperor') {
      // 帝皇侠 Q：帝皇战戟·天罚——裂空战戟白金光刃破招打断，紧接着五柄 3D 五行圣枪从天贯地爆裂！
      p.punchCd = 4.0 * cdFactor * skillCdFactor('q');
      p.pose = 'punch'; p.poseTimer = 0.55;
      p.invuln = Math.max(p.invuln, 0.55);
      executeEmperorHalberdSkyfall(p.x, p.z, angle, false);
      return;
    }

    if (state.heroId === 'fengying') {
      // 风鹰侠 Q：原作封印技「风鹰腿」——3~5 段极速折返穿梭踢击（锚定战区中心防镜头猛甩！）
      p.punchCd = (b.punchRank >= 1 ? 4.2 : 5.2) * cdFactor * skillCdFactor('q');
      const steps = b.punchRank >= 3 ? 6 : b.punchRank >= 2 ? 5 : b.punchRank >= 1 ? 4 : 3;
      p.kickChain = { stepsLeft: steps, timer: 0, visited: new Set(), camX: p.x, camZ: p.z };
      executeFengyingKickStep();
      return;
    }

    if (state.heroId === 'heixi') {
      // 黑犀侠 Q：还原剧版「双手平举流星枪冲刺贯阵」！霸体螺旋水钻穿刺推怪并炸裂狂瀑水柱
      p.punchCd = (b.punchRank >= 1 ? 4.4 : 5.4) * cdFactor * skillCdFactor('q');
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
      p.punchCd = (b.punchRank >= 1 ? 4.4 : 5.4) * cdFactor * skillCdFactor('q');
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
                if (e.isBoss && e.bossWarnType === 'red') {
                  spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '红光霸体不可打断!', 'is-crit');
                  applyBossStagger(e, 8);
                } else {
                  if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
                  e.state = 'recover'; e.stateTimer = e.isBoss ? 1.25 : 1.05;
                  spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '裂地破招!', 'is-heal');
                  onQBreakWindup(e);
                  if (b.punchRank >= 2 && !healedBreaks.has(e)) {
                    healedBreaks.add(e);
                    state.hp = Math.min(state.maxHp, state.hp + 14);
                    spawnFloatText(p.x, 2.3, p.z, '+14 铠甲', 'is-heal');
                  }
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
      scheduleEvent(0.12, () => detonateAllEarthFissures(64 + b.punchRank * 14, false, 'skillQ'));
      triggerPostQFusion(ox, oz, angle);
      if (b.evoRanged) {
        addEnergy(12);
        const alive = enemies.filter(e => e.hp > 0);
        for (let k = 0; k < Math.min(4, alive.length); k++) spawnFlameArrow(ox, oz, alive[k], 1);
      }
      return;
    }

    if (state.heroId === 'xueao') {
      // 雪獒侠 Q：短蓄势霸体前冲「震雷破空拳」——不再原地罚站，0.12s 霸体蓄势后猛冲轰爆并引爆感电！
      p.punchCd = (b.punchRank >= 1 ? 4.2 : 5.0) * cdFactor * skillCdFactor('q');
      p.chargePunch = { timer: 0.12, angle };
      p.invuln = Math.max(p.invuln, 0.44);
      p.pose = 'punch'; p.poseTimer = 0.46;
      spawnRingVfx(p.x, p.z, 2.4, '#ffe570', 0.22);
      sfx.ultCharge();
      return;
    }

    // 炎龙侠 Q：原作封印技「火焰拳」——直线破招突进 + 冲天爆炎火柱！
    p.punchCd = (b.punchRank >= 1 ? 4.3 : 5.2) * cdFactor * skillCdFactor('q');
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
          if (e.isBoss && e.bossWarnType === 'red') {
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '红光霸体不可打断!', 'is-crit');
            applyBossStagger(e, 8);
          } else {
            if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
            e.state = 'recover';
            e.stateTimer = e.isBoss ? 1.2 : 0.95;
            spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '破招打断!', 'is-heal');
            onQBreakWindup(e);
            if (b.punchRank >= 2) {
              state.hp = Math.min(state.maxHp, state.hp + 12);
              spawnFloatText(p.x, 2.3, p.z, '+12 铠甲', 'is-heal');
            }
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
    triggerPostQFusion(p.x, p.z, angle);
  }

  function triggerUltimate() {
    const p = state.player;
    if (state.mode !== 'playing' || state.energy < state.maxEnergy || state.ultPending > 0 || p.leap) return;
    if ((p.ultCd || 0) > 0 && !state.bossSealMode) {
      showToast(`必杀调息中（${p.ultCd.toFixed(1)}s）`, 1.1);
      return;
    }
    state.energy = 0;
    p.ultCd = (state.heroId === 'emperor' ? 14 : 18) * skillCdFactor('r');
    p.guardTimer = 0; p.whirlTimer = 0; p.blink = null; p.chargePunch = null; p.ramCharge = null; p.kickChain = null;
    p.pose = 'ult'; p.poseTimer = 0.85; p.invuln = 1.25;
    state.slowMoTimer = 0.36;
    state.ultPending = 0.36;
    heroGlow.intensity = 9.2;

    const cfg = heroCfg();
    if (state.heroId === 'emperor') {
      state.slowMoTimer = 0.2;
      state.ultPending = 0.2;
      p.invuln = 1.9;
      p.poseTimer = 1.5;
      spawnRingVfx(p.x, p.z, 5.2, '#ffd94a', 0.42);
      triggerBanner(state.bossSealMode ? `${cfg.ultName} · 终 极 封 印 ！` : cfg.ultName, 1.45, 1);
      sfx.ultCharge();
      return;
    }
    spawnSealFloorVfx(p.x, p.z, 10.8);
    spawnSealCardVfx(p.x, p.z, p.facingSign);
    spawnRingVfx(p.x, p.z, 3.8, cfg.glowColor, 0.48);
    triggerBanner(state.bossSealMode ? `${cfg.ultName} · 封 印 ！` : cfg.ultName, 0.95, 1);
    sfx.ultCharge();
  }

  function executeUltimateBlast() {
    const p = state.player;
    const hid = state.heroId;
    if (state.build.sealTraining > 0) {
      p.sealChainTimer = 4;
      showToast(`${Upgrades.HERO_TRAINING[hid].ult}已发动 · 4 秒内按 Q 接${Upgrades.HERO_TRAINING[hid].q}！`, 3.0);
    }
    state.shake = 0.74;
    state.hitstop = 0.068;
    heroGlow.intensity = 10.8;

    // 必杀释放后仅小幅缩减冷却（避免无限技能循环）
    p.dashCd = Math.max(0, p.dashCd - 0.8);
    p.boomCd = Math.max(1.2, p.boomCd * 0.65);
    p.punchCd = Math.max(1.6, p.punchCd * 0.65);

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
      // 地虎侠 R「裂地劈 · 熔岩地裂峡谷」：先引爆全场所有地裂纹，再劈开 16.5m 熔岩金裂峡谷连环喷发 6 道冲天岩柱！
      const dx = Math.cos(aimAng), dz = Math.sin(aimAng);
      const ox = p.x, oz = p.z;
      detonateAllEarthFissures(85, false, 'skillR');
      spawnFissureCanyonVfx(ox, oz, aimAng, 16.5, 5.4);
      spawnFissureCanyonVfx(ox, oz, aimAng, 15.2, 2.8);
      spawnRingVfx(ox, oz, 6.2, '#ffc145', 0.55);
      spawnRingVfx(ox, oz, 3.8, '#ff6b2b', 0.42);
      sfx.ultBoom();
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;

      // 虚弱目标无论方位直接封印判定
      for (const e of enemies) {
        if (e.hp > 0 && e.weakened) damageEnemy(e, 205, 8.0, true, true);
      }

      const canyonHit = new Set();
      for (let k = 0; k < 6; k++) {
        scheduleEvent(k * 0.075, () => {
          const cx = clamp(ox + dx * (2.0 + k * 2.55), -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          const cz = clamp(oz + dz * (2.0 + k * 2.55), -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          spawnFirePillarVfx(cx, cz, 2.8, '#ff7b24', '#fff6b8');
          spawnEarthSpikeVfx(cx, cz, 1.25);
          spawnBurnZone(cx, cz, 2.7, 4.2);
          if (k === 1 || k === 4) spawnEarthFissure(cx, cz, 2.8, 7.5);
          state.shake = Math.max(state.shake, 0.42);
          sfx.slam();
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - cx, e.z - cz);
            if (d <= 3.8 + e.radius) {
              if (!e.isBoss && d > 0.6) {
                e.vx += ((cx - e.x) / d) * 6.5;
                e.vz += ((cz - e.z) / d) * 6.5;
                e.state = 'recover'; e.stateTimer = Math.max(e.stateTimer, 1.0);
              }
              const hitD = canyonHit.has(e) ? 48 : 205;
              canyonHit.add(e);
              damageEnemy(e, hitD, 4.0, true, true);
            }
          }
          for (const r of rifts) {
            if (r.hp > 0 && Math.hypot(r.x - cx, r.z - cz) <= 4.2) damageRift(r, 205);
          }
        });
      }
      return;
    }

    if (hid === 'xueao') {
      // 雪獒侠 R「震雷削 · 破恶绝煞」：九霄天雷锁阵 6 连劈 + 巨型十字金雷天斧劈空！
      const ox = p.x, oz = p.z;
      spawnRingVfx(ox, oz, 12.5, '#ffe570', 0.72);
      spawnRingVfx(ox, oz, 7.2, '#ffffff', 0.45);
      sfx.ultBoom();
      for (const pr of projectiles) scene.remove(pr.mesh);
      projectiles.length = 0;

      for (let k = 0; k < 6; k++) {
        scheduleEvent(k * 0.065, () => {
          const alive = enemies.filter(e => e.hp > 0);
          alive.sort((a, b2) => (b2.isBoss ? 99999 : b2.hp) - (a.isBoss ? 99999 : a.hp));
          if (alive.length > 0) {
            const t = alive[k % Math.min(alive.length, 4)];
            spawnFirePillarVfx(t.x, t.z, 2.4, '#ffe570', '#ffffff');
            spawnLightningBolt(ox, oz, t.x, t.z);
            applyEnemyShock(t, 4.0);
            damageEnemy(t, 68, 4.0, true, true);
            sfx.slam();
          }
        });
      }
      scheduleEvent(0.42, () => {
        spawnSkyAxeCleaveVfx(ox, oz, aimAng, 14.5, 5.4);
        spawnSkyAxeCleaveVfx(ox, oz, aimAng + Math.PI / 2, 11.0, 3.6);
        spawnRingVfx(ox, oz, 12.6, '#ffffff', 0.58);
        spawnRingVfx(ox, oz, 9.2, '#ffe570', 0.48);
        state.shake = Math.max(state.shake, 0.85);
        sfx.ultBoom();
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (e.weakened || Math.hypot(e.x - ox, e.z - oz) <= 12.8 + e.radius) {
            damageEnemy(e, 245, 14.0, true, true);
            if ((e.shockTimer || 0) > 0) detonateEnemyShock(e, 75, 'skillR');
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - ox, r.z - oz) <= 13.0) damageRift(r, 245);
        }
      });
      return;
    }

    if (hid === 'emperor') {
      // 帝皇侠 R「五圣必杀 · 帝皇降魔歼灭斩」：1.35s 全场时停太极星阵 → 金木水火土五圣依次贯杀 → 超巨幅白金太极十字裂空斩！
      executeEmperorFiveSaintsUlt(p.x, p.z, p.facingSign, false);
      return;
    }

    // 炎龙侠 R「封魔斩」：巨幅炎阵十字烈焰斩 + 留下 5 片持续灼烧烈焰焦土！
    const tb = Base.getTalentBonuses(save, state.heroId);
    const burnScale = (state.build.evoSeal ? 1.5 : 1.0) * (tb.gmYanlong ? 1.25 : 1.0);
    spawnCrossSlashVfx(p.x, p.z, 11.2);
    spawnRingVfx(p.x, p.z, 11.2, '#ff4626', 0.56);
    spawnRingVfx(p.x, p.z, 7.8, '#ffe170', 0.46);
    spawnBurnZone(p.x, p.z, 3.8 * burnScale, 4.5);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      spawnBurnZone(p.x + Math.cos(a) * 5.2, p.z + Math.sin(a) * 5.2, 2.8 * burnScale, 4.5);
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
    let newlyUnlockedNotice = '';
    if (won) {
      save.runsWon++;
      if (state.runMode !== 'trial' && Base.recordArenaClear) {
        const clearedId = save.selectedArena || 'plaza';
        const clearRes = Base.recordArenaClear(save, clearedId);
        if (clearRes && clearRes.newlyUnlockedArenas && clearRes.newlyUnlockedArenas.length > 0) {
          const names = clearRes.newlyUnlockedArenas.map(a => `「${a.name}」`).join('、');
          newlyUnlockedNotice = ` 🔓 已解锁新战场：${names}！`;
          showToast(`战区解封！已解锁新战场：${names}`, 3.8);
        }
      }
    }
    if (state.maxCombo > (save.bestCombo || 0)) save.bestCombo = state.maxCombo;
    if (state.kills > (save.bestKills || 0)) save.bestKills = state.kills;
    if (state.runMode === 'endless' && state.elapsed > (save.bestEndlessSec || 0)) save.bestEndlessSec = Math.floor(state.elapsed);
    Base.writeSave(save);
    renderArenaStrip();
    renderMapSelectOverlay();
    $('zen-overlay').hidden = true;
    $('combo-badge').hidden = true;
    $('pause-overlay').hidden = true;
    $('upgrade-overlay').hidden = true;
    state.activeUpgrade = null;
    state.pendingUpgrades = [];
    if ($('erp-mission-bar')) $('erp-mission-bar').hidden = true;
    hideWorldHudPools();
    syncBgmState();
    if ($('touch-zone-left')) $('touch-zone-left').hidden = true;
    $('touch-stick').hidden = true;
    syncStoneDisplays();

    const totalEarned = (state.runStonesBanked || 0) + bonusKillStones;
    const secs = Math.floor(state.elapsed);
    const timeStr = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    const bossNote = state.bossFightSec > 0 ? `首领战用时 ${Math.round(state.bossFightSec)} 秒。` : '';
    const winTitle = state.runMode === 'trial'
      ? `神山虚拟战斗室 · ${trialTierCfg().name}印证成功！`
      : state.runMode === 'bossrush'
        ? '影界车轮战 · 三首领全制霸！'
        : `${arenaCfg().finalBossName || '黑魔兽'}已封印！`;
    $('result-title').textContent = won ? winTitle : (state.runMode === 'trial' ? '神山试炼未竟' : '铠甲耗尽能量');
    $('result-copy').textContent = state.runMode === 'trial'
      ? (won
          ? `${state.trialRewardNote || '已完成神山太极印证！'} 去「神山武学技能树」自由加点与洗点吧！`
          : '神山老人：心浮气躁难成大器，调整步法与破招节奏后再入虚拟战斗室！')
      : (won
          ? `魔灵石归位！${bossNote}本局共入库 +${totalEarned} 颗魔灵石（基地总计 ${save.stones} 颗）。${newlyUnlockedNotice}去光影基地点亮星图武学或切换下一章战场吧！`
          : `本局收集入库 +${totalEarned} 颗魔灵石（基地总计 ${save.stones} 颗）。可去神山虚拟战斗室特训拿悟性点，或在技能树免费洗点后再战！`);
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
        title.textContent = '本局伤害构成（含全局乘区与连携）';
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
    const wheelHero = state.emperorActive ? state.baseHeroId : state.heroId;
    for (const item of Upgrades.getBuildSummaryChips(wheelHero, state.build)) {
      const chip = document.createElement('span');
      chip.className = 'build-chip' + (item.isEvo || item.isFusion ? ' is-evo' : '');
      chip.title = item.desc;
      chip.innerHTML = `<b>${item.icon}</b>${item.name}${item.rank > 0 ? ` Lv.${item.rank}` : ''}`;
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
    if (e.code === 'Tab') {
      e.preventDefault();
      setControlMode(state.controlMode === 'auto' ? 'manual' : 'auto');
      return;
    }
    if (state.mode === 'upgrade') {
      if (!e.repeat && (e.code === 'Digit1' || e.code === 'Numpad1')) {
        e.preventDefault();
        chooseUpgradeCard(0);
      } else if (!e.repeat && (e.code === 'Digit2' || e.code === 'Numpad2')) {
        e.preventDefault();
        chooseUpgradeCard(1);
      } else if (!e.repeat && (e.code === 'Digit3' || e.code === 'Numpad3')) {
        e.preventDefault();
        chooseUpgradeCard(2);
      } else if (!e.repeat && (e.code === 'Digit4' || e.code === 'Numpad4')) {
        e.preventDefault();
        skipUpgradeCards();
      } else if (!e.repeat && e.code === 'KeyR') {
        e.preventDefault();
        rerollUpgradeCards();
      }
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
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
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    if (state.mode === 'playing') openPauseModal();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') openPauseModal();
  });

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

    if (state.pendingVictoryTimer > 0) {
      state.pendingVictoryTimer -= rawDt;
      if (state.pendingVictoryTimer <= 0 && state.pendingVictorySeq === state.runSeq) {
        state.pendingVictorySeq = -1;
        finishRun(true);
        return;
      }
    }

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
      if (state.emperorDomainTimer <= 0) {
        $('zen-overlay').hidden = state.zenTimer <= 0 && state.zenSlowTimer <= 0;
      }
      if (state.zenTimer <= 0) syncBgmState();
    }
    if (state.zenSlowTimer > 0) {
      state.zenSlowTimer = Math.max(0, state.zenSlowTimer - rawDt);
      if (state.emperorDomainTimer <= 0) {
        $('zen-overlay').hidden = state.zenTimer <= 0 && state.zenSlowTimer <= 0;
      }
    }
    // Solar Overclock smooth decay (never punishes/de-transforms!)
    if (state.emperorActive) {
      state.solar = 100;
    } else if (state.solarDecayDelay > 0) {
      state.solarDecayDelay = Math.max(0, state.solarDecayDelay - rawDt);
    } else if (state.solar > 35) {
      state.solar = Math.max(35, state.solar - rawDt * 4.2);
    }
    if (state.vacuumTimer > 0) {
      state.vacuumTimer = Math.max(0, state.vacuumTimer - rawDt);
    }
    if (state.crystalStreakTimer > 0) {
      state.crystalStreakTimer -= rawDt;
      if (state.crystalStreakTimer <= 0) state.crystalStreak = 0;
    }

    // Periodic Field Power-ups: 禅定印 (4.2s time-freeze) & 光影磁吸核 (map-wide crystal vacuum!)
    if (state.runMode !== 'trial') {
      state.fieldItemTimer -= dt;
      if (state.fieldItemTimer <= 0 && fieldItems.length < 2) {
        state.fieldItemTimer = 28;
        const pt = World.findClearSpawn(state.player.x, state.player.z, 9, 20, 2.0, arena);
        spawnFieldItem(Math.random() < 0.55 ? 'zen' : 'vacuum', pt.x, pt.z);
      }
    }

    const p = state.player;
    const b = state.build;
    const tbLive = Base.getTalentBonuses(save, state.heroId);
    p.attackCd = Math.max(0, p.attackCd - dt);
    if (p.dashMaxCharges > 1) {
      if (p.dashCharges < p.dashMaxCharges) {
        p.dashCd = Math.max(0, p.dashCd - dt);
        if (p.dashCd <= 0) {
          p.dashCharges++;
          if (p.dashCharges < p.dashMaxCharges) {
            p.dashCd = heroCfg().dashCd * (b.woodWind >= 1 ? 0.78 : 1.0) * (tbLive.dashCdMult || 1);
          }
        }
      }
    } else {
      p.dashCd = Math.max(0, p.dashCd - dt);
    }
    p.heixiIceBoost = Math.max(0, (p.heixiIceBoost || 0) - dt);
    p.dashCleaveTimer = Math.max(0, p.dashCleaveTimer - dt);
    p.boomCd = Math.max(0, p.boomCd - dt);
    p.punchCd = Math.max(0, p.punchCd - dt);
    p.ultCd = Math.max(0, (p.ultCd || 0) - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.poseTimer = Math.max(0, p.poseTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - rawDt);
    p.ultFreezeTimer = Math.max(0, (p.ultFreezeTimer || 0) - rawDt);
    p.sealChainTimer = Math.max(0, (p.sealChainTimer || 0) - dt);
    p.qStanceTimer = Math.max(0, (p.qStanceTimer || 0) - dt);
    if (p.windStackTimer > 0) {
      p.windStackTimer -= dt;
      if (p.windStackTimer <= 0) p.windStacks = 0;
    }

    // 帧同步延时事件队列（多段必杀、地虎三层地裂波、雪獒锁敌落雷、帝皇五圣必杀等）
    dueEventsScratch.length = 0;
    for (let i = delayedEvents.length - 1; i >= 0; i--) {
      delayedEvents[i].timer -= delayedEvents[i].realTime ? rawDt : dt;
      if (delayedEvents[i].timer <= 0) {
        dueEventsScratch.push(delayedEvents[i].fn);
        delayedEvents.splice(i, 1);
      }
    }
    for (const fn of dueEventsScratch) {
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
        let brokeHealed = false;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= boomR + e.radius) {
            if (e.state === 'windup') {
              if (e.isBoss && e.bossWarnType === 'red') {
                spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '红光霸体不可打断!', 'is-crit');
                applyBossStagger(e, 8);
              } else {
                if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
                e.state = 'recover'; e.stateTimer = e.isBoss ? 1.25 : 1.05;
                spawnFloatText(e.x, e.rig.baseHeight + 0.5, e.z, '狂瀑破招!', 'is-heal');
                onQBreakWindup(e);
                if (b.punchRank >= 2 && !brokeHealed) {
                  brokeHealed = true;
                  state.hp = Math.min(state.maxHp, state.hp + 15);
                  spawnFloatText(p.x, 2.3, p.z, '+15 铠甲', 'is-heal');
                }
              }
            }
            e.slowTimer = 2.0;
            damageEnemy(e, slamDmg, 10.5, true, wasUlt, false, wasUlt ? 'skillR' : 'skillQ');
          }
        }
        for (const r of rifts) {
          if (r.hp > 0 && Math.hypot(r.x - p.x, r.z - p.z) <= boomR + 1.2) damageRift(r, slamDmg);
        }
        if (b.earthQuake > 0) triggerEarthQuake(p.x, p.z);
        if (!wasUlt) triggerPostQFusion(p.x, p.z, rc.angle);
      }
    } else if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      const dashSpd = state.heroId === 'xueao' ? 18.8 : 15.8;
      p.x += p.dashDx * dashSpd * dt;
      p.z += p.dashDz * dashSpd * dt;
      p.dashGhostTimer -= dt;
      if (p.dashGhostTimer <= 0) {
        p.dashGhostTimer = 0.055;
        spawnAfterimage(p.x, p.z, p.facingSign, heroTex(state.heroId === 'xueao' ? 'punch' : 'run'));
        if (b.resWoodFire) spawnBurnZone(p.x, p.z, 1.9, 3.2);
      }
      if (state.heroId === 'xueao') {
        for (let i = projectiles.length - 1; i >= 0; i--) {
          if (Math.hypot(projectiles[i].x - p.x, projectiles[i].z - p.z) <= 2.3) {
            spawnSparks(projectiles[i].x, projectiles[i].z, '#ffe570', 3);
            scene.remove(projectiles[i].mesh);
            projectiles.splice(i, 1);
          }
        }
        if (!p.dashHitSet) p.dashHitSet = new Set();
        for (const e of enemies) {
          if (e.hp <= 0 || p.dashHitSet.has(e)) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= 2.25 + e.radius) {
            p.dashHitSet.add(e);
            damageEnemy(e, 28 + b.metalThunder * 8, 7.2, true, false, true);
            if ((e.shockTimer || 0) > 0) {
              detonateEnemyShock(e, 46 + b.metalThunder * 12, 'dash');
              addEnergy(6);
            } else {
              applyEnemyShock(e, 4.5);
            }
            state.shake = Math.max(state.shake, 0.24);
            sfx.hit(true);
          }
        }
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

    // 雪獒侠 Q 震雷破空拳：短蓄势后霸体前冲再轰爆！
    if (p.chargePunch) {
      p.chargePunch.timer -= dt;
      if (p.chargePunch.timer <= 0) {
        const ang = p.chargePunch.angle;
        p.chargePunch = null;
        const cdx = Math.cos(ang), cdz = Math.sin(ang);
        const surge = 3.6;
        for (let s = 0; s < 3; s++) {
          spawnAfterimage(p.x + cdx * (surge * s / 3), p.z + cdz * (surge * s / 3), p.facingSign, heroTex('punch'));
        }
        p.x += cdx * surge;
        p.z += cdz * surge;
        World.resolveCollision(p, 0.72, arena);
        detonateXueaoThunderPunch(ang);
      }
    }

    // 帝皇侠 E 五行极光盾 3D 穹顶持续更新：实时吞噬弹幕与敌镖，折射追踪五行极光激光，收盾齐射五道五行激光！
    if (p.emperorShieldTimer > 0) {
      p.emperorShieldTimer -= dt;
      p.emperorShieldBeamCd = Math.max(0, (p.emperorShieldBeamCd || 0) - dt);
      const absorbR = 6.2 * getStats().area;
      // Absorb & refract enemy projectiles into homing Five-Element Aurora Lasers!
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        if (pr.life > 0 && Math.hypot(pr.x - p.x, pr.z - p.z) <= absorbR) {
          const sx = pr.x, sz = pr.z;
          pr.life = 0;
          p.emperorShieldAbsorbed = (p.emperorShieldAbsorbed || 0) + 1;
          spawnSparks(sx, sz, '#ffe066', 4);
          if (p.emperorShieldBeamCd <= 0) {
            p.emperorShieldBeamCd = 0.08;
            const near = enemies.filter(e => e.hp > 0).sort((a, b2) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b2.x - p.x, b2.z - p.z))[0];
            if (near) {
              const st = EMPEROR_FIVE_SAINTS[p.emperorShieldAbsorbed % 5];
              spawnEmperorShieldShard(sx, sz, near.x, near.z, st.color);
              spawnRingVfx(near.x, near.z, 1.85, st.color, 0.25);
              damageEnemy(near, 58, 4.5, true, false, false, 'skillE');
              addEnergy(3);
              sfx.emperorLaser();
            }
          }
        }
      }
      // Also vaporize Dark Yanlong enemy boomerangs inside the Taiji Aurora Dome!
      for (let i = enemyBoomerangs.length - 1; i >= 0; i--) {
        const eb = enemyBoomerangs[i];
        if (Math.hypot(eb.x - p.x, eb.z - p.z) <= absorbR * 0.82) {
          const sx = eb.x, sz = eb.z;
          p.emperorShieldAbsorbed = (p.emperorShieldAbsorbed || 0) + 2;
          spawnSparks(sx, sz, '#ffe066', 8);
          if (eb.owner && eb.owner.hp > 0) {
            spawnEmperorShieldShard(sx, sz, eb.owner.x, eb.owner.z, '#ffd84a');
            damageEnemy(eb.owner, 85, 8.0, true, false, false, 'skillE');
            sfx.emperorLaser();
          }
          scene.remove(eb.group); eb.geos.forEach(g => g.dispose()); eb.mats.forEach(m => m.dispose());
          enemyBoomerangs.splice(i, 1);
        }
      }
      if (p.emperorShieldTimer <= 0) {
        p.emperorShieldTimer = 0;
        fireEmperorShieldVolley(p.x, p.z, false, p.emperorShieldAbsorbed || 0);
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
        // 双轨连携 [1]+[2] 风车劈雷斧：震雷棍旋转期间自动向四周劈落穿透金雷斧芒！
        if (b.fusions && b.fusions.primary_sub) {
          const ang = state.elapsed * 4.5;
          const fDmg = 34 * (getStats().fusionMult || 1);
          spawnSwordWave(p.x, p.z, ang, fDmg, 1.35, true);
          spawnSwordWave(p.x, p.z, ang + Math.PI, fDmg, 1.35, true);
        }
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
        const count = 1 + b.bowRank + ((b.artFlags && b.artFlags.multiShot) ? 2 : 0);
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
          if (b.artFlags && b.artFlags.volleyEcho) {
            const echoCount = Math.max(1, Math.floor(count / 2));
            scheduleEvent(0.15, () => {
              const alive2 = enemies.filter(e => e.hp > 0);
              for (let k = 0; k < echoCount && alive2.length > 0; k++) {
                spawnFlameArrow(bx, bz, alive2[k % alive2.length], 0);
              }
            });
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
        if (b.artFlags && b.artFlags.multiShot) launchBoomerang(p.x, p.z, angle, 1, false, true);
        if (b.artFlags && b.artFlags.volleyEcho) {
          scheduleEvent(0.15, () => launchBoomerang(p.x, p.z, angle, -1, false, true));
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
            if (b.artFlags && b.artFlags.hitVuln) applyEnemyVuln(e, 0.18, 2.5);
            if (b.artFlags && b.artFlags.auraBlast) {
              state.auraHits = (state.auraHits || 0) + 1;
              if (state.auraHits >= 4) {
                state.auraHits = 0;
                spawnRingVfx(e.x, e.z, 3.2, heroCfg().glowColor || '#45c8ff', 0.32);
                spawnFirePillarVfx(e.x, e.z, 1.9, heroCfg().glowColor || '#45c8ff', '#ffffff');
                for (const o of enemies) {
                  if (o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) <= 3.2 + o.radius) {
                    damageEnemy(o, 34, 3.0, false, false, true, 'element');
                  }
                }
              }
            }
          }
        }
      }
    }

    // Pack B: 神山老人试炼碑 & Arena Destructible Props!
    if (fieldEvents) fieldEvents.update(dt);

    // Timed Events, Chests, Rifts, Elites & Horde Wave Director (skipped in Boss Rush pure duel mode!)
    if (state.eclipseTimer > 0) {
      state.eclipseTimer = Math.max(0, state.eclipseTimer - dt);
    }

    if (state.runMode === 'trial') {
      updateTrialDungeon(dt);
    } else if (state.runMode !== 'bossrush') {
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

      // Light-Shadow Stone Contest Event (金色光柱地标 + 30秒倒计时夺回光影石)
      updateLightStoneContest(dt);

      // Boss Spawn (at 150s in Standard Campaign, and cycling every 75s in Endless Mode!)
      if (!state.bossSpawned && state.elapsed >= state.nextBossTime) {
        spawnBoss();
      }

      // Dynamic Wave Director: 潮汐怪潮节奏 (24s 蓄势 -> 涨潮狂袭 -> 退潮喘息) + 自爆细菌兽/光环祭司!
      // Boss 降临锁结界后不再刷普通杂兵，专注硬核动作博弈！
      const diff = diffCfg();
      const wave = state.bossSpawned ? 4 : state.elapsed < 40 ? 1 : state.elapsed < 85 ? 2 : 3;
      const tideCycle = state.elapsed % 24;
      const tidePhase = tideCycle < 10 ? 'build' : tideCycle < 18 ? 'surge' : 'ebb';
      const tideMult = tidePhase === 'surge' ? 1.65 : tidePhase === 'ebb' ? 0.55 : 0.98;
      state.tidePhase = tidePhase;
      const eclipseMult = state.eclipseTimer > 0 ? 1.32 : 1.0;
      state.spawnTimer -= dt;
      const isPerfCompact = isTouchDevice || document.body.classList.contains('is-touch-ui');
      const baseCap = isPerfCompact
        ? (wave === 1 ? 14 : wave === 2 ? 20 : 26)
        : (wave === 1 ? 20 : wave === 2 ? 28 : 36);
      const hardCap = isPerfCompact ? 30 : 44;
      const maxCap = Math.min(hardCap, Math.round(baseCap * diff.hordeMult * (tidePhase === 'surge' ? 1.12 : 1.0) * (state.eclipseTimer > 0 ? 1.12 : 1.0)));
      if (!state.bossSpawned && state.spawnTimer <= 0 && enemies.length < maxCap && !state.bossSealMode) {
        let activeBombers = 0;
        for (const en of enemies) {
          if (en.hp > 0 && en.kind === 'bomber') activeBombers++;
        }
        const canSpawnBomber = activeBombers < 2;
        const roll = Math.random();
        if (roll < (tidePhase === 'surge' ? 0.42 : wave === 1 ? 0.44 : 0.34)) {
          const maxCluster = isPerfCompact
            ? (tidePhase === 'surge' ? 5 : 4)
            : (tidePhase === 'surge' ? 6 : wave === 1 ? 4 : 5);
          const clusterSz = Math.min(maxCluster, Math.max(2, maxCap - enemies.length));
          spawnSwarmCluster(clusterSz);
        } else {
          let kind = 'grunt';
          if (wave === 1) {
            if (roll > 0.94 && canSpawnBomber) kind = 'bomber';
            else if (roll > 0.76) kind = 'splitter';
          } else if (wave === 2) {
            if (roll < 0.46) kind = 'ranger';
            else if (roll < 0.52 && canSpawnBomber) kind = 'bomber';
            else if (roll < 0.66) kind = 'priest';
            else if (roll < 0.80) kind = 'splitter';
            else if (roll < 0.91) kind = 'shielder';
            else kind = 'grunt';
          } else if (wave >= 3) {
            if (roll < 0.42) kind = 'ranger';
            else if (roll < 0.49 && canSpawnBomber) kind = 'bomber';
            else if (roll < 0.62) kind = 'priest';
            else if (roll < 0.75) kind = 'splitter';
            else if (roll < 0.88) kind = 'shielder';
            else kind = 'brute';
          }
          spawnEnemy(kind);
          if (wave >= 2 && enemies.length < maxCap - 2 && Math.random() < (tidePhase === 'surge' ? 0.45 : 0.28)) {
            spawnEnemy('grunt');
          }
        }
        const baseCd = wave === 1 ? 1.12 : wave === 2 ? 0.92 : 0.76;
        state.spawnTimer = baseCd / (diff.hordeMult * eclipseMult * tideMult);
      }
    }

    // Update Delayed Bombs (自爆细菌兽) & Priest Tethers (光环祭司连线增防)
    updateDelayedBombs(dt);
    updatePriestTethers();

    // Enforce Boss Arena Barrier (结界锁场)
    if (bossBarrier && state.bossRef && state.bossRef.hp > 0) {
      const lim = bossBarrier.radius - 0.85;
      const pd = Math.hypot(p.x - bossBarrier.cx, p.z - bossBarrier.cz);
      if (pd > lim) {
        p.x = bossBarrier.cx + ((p.x - bossBarrier.cx) / pd) * lim;
        p.z = bossBarrier.cz + ((p.z - bossBarrier.cz) / pd) * lim;
      }
      const b = state.bossRef;
      const bd = Math.hypot(b.x - bossBarrier.cx, b.z - bossBarrier.cz);
      if (bd > lim) {
        b.x = bossBarrier.cx + ((b.x - bossBarrier.cx) / bd) * lim;
        b.z = bossBarrier.cz + ((b.z - bossBarrier.cz) / bd) * lim;
      }
      bossBarrier.wallMat.opacity = 0.11 + Math.sin(state.elapsed * 4.2) * 0.04;
    }

    // Populate O(N) SpatialHashGrid once per frame for fast 60+ enemy separation!
    if (spatialGrid) {
      spatialGrid.clear();
      for (const e of enemies) {
        if (e.hp > 0) spatialGrid.insert(e);
      }
    }

    // Update Enemies & Boss AI (FROZEN during 禅定印, 25% local slow-mo during 禅定微境!)
    const enemyDt = (state.zenTimer > 0 || p.ultFreezeTimer > 0) ? 0 : (state.zenSlowTimer > 0 ? dt * 0.25 : dt);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      e.flashTimer = Math.max(0, e.flashTimer - rawDt);
      e.squash = Math.max(0, e.squash - rawDt * 2.4);
      e.slowTimer = Math.max(0, e.slowTimer - enemyDt);
      e.shockTimer = Math.max(0, (e.shockTimer || 0) - rawDt);
      e.vulnTimer = Math.max(0, (e.vulnTimer || 0) - rawDt);
      if (e.vulnTimer <= 0) e.vulnMult = 0;
      if (e.shockTimer > 0) {
        e.shockTimer = Math.max(0, e.shockTimer - rawDt);
        if (Math.random() < rawDt * 4.5) spawnSparks(e.x, e.z, '#ffe570', 1);
      }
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
        // Original Show Rule: Weakened Elite struggles and recovers 18% HP if not sealed with Q/R in time!
        if (e.isElite && enemyDt > 0) {
          e.weakenedTimer = (e.weakenedTimer !== undefined ? e.weakenedTimer : 6.5) - enemyDt;
          if (e.weakenedTimer <= 0) {
            e.weakened = false;
            e.state = 'move';
            e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.18));
            if (e.eliteHalo) e.eliteHalo.mat.color.set('#e879f9');
            spawnRingVfx(e.x, e.z, 3.0, '#e879f9', 0.4);
            spawnFloatText(e.x, e.rig.baseHeight * 1.08, e.z, '挣扎回血 +18%!', 'is-player');
            sfx.bossSpawn();
          }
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
        if (b && b.wxFireBurst) {
          spawnRingVfx(bz.x, bz.z, bz.radius * 1.25, '#ff5d28', 0.3);
          for (const e of enemies) {
            if (e.hp > 0 && Math.hypot(e.x - bz.x, e.z - bz.z) <= bz.radius * 1.25 + e.radius) {
              damageEnemy(e, 26, 3.0, false, false, true, 'element');
            }
          }
        }
        scene.remove(bz.mesh); bz.geo.dispose(); bz.mat.dispose(); burnZones.splice(i, 1);
      }
    }

    // Update 地虎侠【金色地裂纹】
    if (state.player.dihuEmpoweredNext > 0) {
      state.player.dihuEmpoweredNext = Math.max(0, state.player.dihuEmpoweredNext - dt);
    }
    for (let i = earthFissures.length - 1; i >= 0; i--) {
      const ef = earthFissures[i];
      ef.life -= dt;
      const pulse = 0.72 + Math.sin(state.elapsed * 7.5 + i) * 0.22;
      const fade = clamp(ef.life / 1.0, 0, 1);
      ef.crackMat.opacity = 0.88 * fade;
      ef.ringMat.opacity = 0.62 * pulse * fade;
      ef.ringMesh.scale.setScalar(0.95 + Math.sin(state.elapsed * 6.0 + i) * 0.06);
      if (ef.life <= 0) {
        scene.remove(ef.group); ef.geos.forEach(g => g.dispose()); ef.mats.forEach(m => m.dispose());
        earthFissures.splice(i, 1);
      }
    }

    // Update Light-Shadow Evolution Boxes (光影进化匣)
    for (let i = chests.length - 1; i >= 0; i--) {
      const ch = chests[i];
      ch.group.rotation.y += dt * 1.5;
      if (ch.core) {
        ch.core.rotation.y += dt * 2.6;
        ch.core.position.y = 1.25 + Math.sin(state.elapsed * 4.2 + i) * 0.14;
      }
      if (Math.hypot(p.x - ch.x, p.z - ch.z) < 1.65) {
        spawnRingVfx(ch.x, ch.z, 3.8, '#fde047', 0.48);
        spawnSparks(ch.x, ch.z, '#5eead4', 16);
        state.hp = Math.min(state.maxHp, state.hp + 30);
        addEnergy(30);
        const boxLabel = ch.label || '光影进化匣';
        scene.remove(ch.group); ch.geos.forEach(g => g.dispose()); ch.mats.forEach(m => m.dispose());
        chests.splice(i, 1);
        enqueueUpgrade('evo_box', boxLabel);
        continue;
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
          triggerBanner('禅 定 印 · 时 间 静 止', 1.15, 1);
          spawnRingVfx(p.x, p.z, 14, '#72e6ff', 0.6);
          sfx.evolution();
        } else {
          state.vacuumTimer = 3.2;
          triggerBanner('光 影 磁 吸 · 全 图 晶 石', 1.0, 1);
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
    const bonuses = Base.getTalentBonuses(save, state.heroId);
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
        if (b.crystalEnergy) addEnergy(1.5);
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
    // Elite Affix periodic behaviors (再生 / 雷霆 / 冰霜)
    if (e.isElite && e.affixes && e.affixes.length > 0 && !e.weakened) {
      if (e.affixes.includes('regen') && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.022 * dt);
      }
      e.affixCd = (e.affixCd || 3.5) - dt;
      if (e.affixCd <= 0) {
        e.affixCd = e.affixes.includes('frenzy') ? 3.2 : 4.2;
        if (e.affixes.includes('thunder')) {
          spawnDelayedBomb(p.x, p.z, 2.3, 0.95, 22, '#facc15', '雷霆词缀!');
        } else if (e.affixes.includes('frost') && dist <= 7.5) {
          spawnRingVfx(e.x, e.z, 5.2, '#38bdf8', 0.42);
          if (dist <= 5.2) hurtPlayer(14);
        }
      }
    }
    if (e.priestBuffTimer > 0) e.priestBuffTimer = Math.max(0, e.priestBuffTimer - dt);
    if (e.kind === 'priest') e.attackCd = 99;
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
        const keepFar = e.kind === 'priest' ? (dist < 7.2 ? -0.85 : dist > 10.5 ? 0.75 : 0.1) : (e.kind === 'ranger' && dist < 5.5 ? -0.6 : 1);
        const rawDirX = (dx / dist) * keepFar;
        const rawDirZ = (dz / dist) * keepFar;
        const steered = World.steerAroundObstacles(e.x, e.z, rawDirX, rawDirZ, e.radius * 0.8, arena);
        e.x += (steered.x * e.speed * slowMult * riskSpd + sepX * 1.4) * dt;
        e.z += (steered.z * e.speed * slowMult * riskSpd + sepZ * 1.4) * dt;
      }
    }
  }

  // 血脉试炼 · 四副幻影的招式表：3 个常规招（2 红 1 金）+ 半血二阶段解锁 1 个专属必杀，20 招机制两两不同
  const TRIAL_BOSS_PATTERNS = {
    trial_fengying: { base: ['fy_crossbow', 'fy_blink_strike', 'fy_whirl_kick'], ult: 'fy_pierce' },
    trial_heixi:    { base: ['hx_sweep', 'hx_shield_burst', 'hx_charge'],   ult: 'hx_whirlpool' },
    trial_dihu:     { base: ['dh_claw', 'dh_leap', 'dh_palm'],              ult: 'dh_split' },
    trial_xueao:    { base: ['xa_chain_axe', 'xa_thunder_lock', 'xa_rocket_fist'], ult: 'xa_judgement' }
  };

  function updateBossBehavior(e, dt, dx, dz, dist) {
    const p = state.player;
    const bs = bossSpec(e.kind);

    // 破韧倒地 3.5 秒易伤爆发期：Boss 无法移动或攻击，结束后回满韧性条
    if (e.staggeredTimer > 0) {
      e.staggeredTimer = Math.max(0, e.staggeredTimer - dt);
      e.squash = 0.35;
      if (e.staggeredTimer <= 0) {
        e.stagger = e.maxStagger || 100;
        e.state = 'move';
        e.attackCd = 0.85;
        const bh = $('boss-hud');
        if (bh) bh.classList.remove('is-staggered');
        if ($('boss-state-tag')) $('boss-state-tag').textContent = `${bs.name}重整架势！留意红/金预警`;
        spawnRingVfx(e.x, e.z, 4.2, bs.glowColor || '#ff2e63', 0.36);
      }
      return;
    }

    // 二阶段：血量降到 50% 以下触发【50% 转场护盾】与专属二阶段机制！
    if (!e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase2 = true;
      e.phase2ShieldMax = Math.round(e.maxHp * 0.16);
      e.phase2ShieldHp = e.phase2ShieldMax;
      triggerBanner(`${bs.name} · 二阶段转场护盾！`, 1.45, 3);
      $('boss-state-tag').textContent = `${bs.name}开启 50% 转场护盾！Q/重击加速破盾`;
      spawnRingVfx(e.x, e.z, 8.6, '#38bdf8', 0.65);
      spawnRingVfx(e.x, e.z, 6.2, bs.glowColor || '#ff2e63', 0.55);
      state.shake = Math.max(state.shake, 0.55);
      sfx.bossSpawn();
      e.attackCd = Math.min(e.attackCd, 0.55);
      // 震退近身玩家
      if (dist < 6.5) {
        const pushD = Math.max(0.1, dist);
        p.x += (dx / pushD) * 3.2;
        p.z += (dz / pushD) * 3.2;
      }
      // 第 3 章（或无尽）终极决战黑魔兽彩蛋：满足封印 >= 2 石（或无尽/车轮战）+ 本命终极质变与共鸣时召唤【帝皇侠】！
      const hasLv3 = Upgrades.hasEmperorEvolutionReady(state.build);
      if (e.kind === 'boss' && !state.emperorActive && hasLv3 && (state.sealedStones >= 2 || state.runMode === 'endless' || state.runMode === 'bossrush')) {
        scheduleEvent(0.6, () => {
          if (state.mode === 'playing' && !state.emperorActive) ascendToEmperor();
        });
      }
    }
    if (e.state === 'windup') {
      e.stateTimer -= dt;
      const prog = clamp(1 - e.stateTimer / e.windupDuration, 0.05, 1);
      if (e.telegraph) e.telegraph.update(prog);
      if (e.stateTimer <= 0) {
        if (e.telegraph) { e.telegraph.dispose(); e.telegraph = null; }
        e.state = 'recover';
        e.stateTimer = e.phase2 ? 0.5 : 0.78;
        e.attackCd = isPhantomKind(e.kind) ? (e.phase2 ? 0.95 : 1.55) : (e.phase2 ? 1.15 : 1.85);

        // ---- 神山太极宗师 独立招式：太极八卦波 / 破势冲掌（可 Q 破招） / 乾坤连环阵 ----
        if (e.bossAttackKind === 'ss_taiji_wave') {
          spawnRingVfx(e.x, e.z, 6.2, '#fde047', 0.52);
          spawnRingVfx(e.x, e.z, 3.8, '#38bdf8', 0.36);
          state.shake = Math.max(state.shake, 0.38);
          sfx.slam();
          const count = e.phase2 ? 12 : 8;
          for (let k = 0; k < count; k++) {
            const a = e.bossAngle + (k / count) * Math.PI * 2;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), e.phase2 ? 8.6 : 7.4);
          }
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 5.4) hurtPlayer(20);
        } else if (e.bossAttackKind === 'ss_palm_dash') {
          const cdx = Math.cos(e.bossAngle), cdz = Math.sin(e.bossAngle);
          const sx = e.x, sz = e.z;
          spawnLinearThrustVfx(sx, sz, e.bossAngle, 9.6, 2.4, '#fde047', '#ffffff');
          e.x = clamp(e.x + cdx * 8.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          e.z = clamp(e.z + cdz * 8.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          state.shake = Math.max(state.shake, 0.4);
          sfx.flamePunch();
          const px = p.x - sx, pz = p.z - sz;
          const along = px * cdx + pz * cdz;
          const side = Math.abs(-px * cdz + pz * cdx);
          if (along >= -0.4 && along <= 9.6 && side <= 1.25) hurtPlayer(24);
        } else if (e.bossAttackKind === 'ss_bagua_fan') {
          spawnSlashVfx(e.x, e.z, e.bossAngle, 6.5, 2.0, true, '#38bdf8', '#fff8dc');
          const fan = e.phase2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
          for (const off of fan) {
            const a = e.bossAngle + off;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 9.0);
          }
          const dNow = Math.hypot(p.x - e.x, p.z - e.z);
          const dot = ((p.x - e.x) * Math.cos(e.bossAngle) + (p.z - e.z) * Math.sin(e.bossAngle)) / (dNow || 1);
          if (dNow <= 6.5 && dot >= Math.cos(0.92)) hurtPlayer(18);
          sfx.slash(2);
        // ---- 界王兽 独立招式：蛇口剧毒光束（留毒池） / 毒晶炮塔 / 眼镜蛇噬咬毒环 ----
        } else if (e.bossAttackKind === 'jw_venom_beam') {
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
            if (along >= 0 && along <= 12.5 && side <= 1.25) hurtPlayer(e.phase2 ? 30 : 24);
          }
          state.shake = Math.max(state.shake, 0.44);
          sfx.flamePunch();
        } else if (e.bossAttackKind === 'jw_turret') {
          spawnRingVfx(e.x, e.z, 4.4, '#eab308', 0.42);
          const perp = e.bossAngle + Math.PI / 2;
          spawnShadowTurret(e.x + Math.cos(perp) * 4.5, e.z + Math.sin(perp) * 4.5);
          spawnShadowTurret(e.x - Math.cos(perp) * 4.5, e.z - Math.sin(perp) * 4.5);
          if (e.phase2) {
            for (let k = 0; k < 3; k++) {
              const a = e.bossAngle + (k / 3) * Math.PI * 2;
              spawnEnemyHazard(e.x + Math.cos(a) * 5.2, e.z + Math.sin(a) * 5.2, 2.5, 5.2, '#84cc16');
            }
          }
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
            if (along >= -0.5 && along <= 9.2 && side <= 1.25) hurtPlayer(e.phase2 ? 30 : 24);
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
          if (e.phase2) {
            for (let k = 0; k < 4; k++) {
              const a = e.bossAngle + (k / 4) * Math.PI * 2 + 0.4;
              spawnDelayedBomb(e.x + Math.cos(a) * 6.8, e.z + Math.sin(a) * 6.8, 2.6, 1.15, 24, '#ff2e63', '暗炎地裂!');
            }
          }
        // ---- 风鹰幻影招式结算：穿风弩 / 瞬移斩 / 折返三连踢 / 穿风幻影刺 ----
        } else if (e.bossAttackKind === 'fy_crossbow') {
          e.bossPose = 'bow';
          e.bossPoseTimer = 0.6;
          spawnRingVfx(e.x, e.z, 2.2, '#a855f7', 0.3, 1.1);
          const fyShoot = (wave) => {
            if (e.hp <= 0 || e.weakened) return;
            const spread = e.phase2 ? [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42] : [-0.3, -0.15, 0, 0.15, 0.3];
            const shift = (wave - 1) * 0.08;
            for (const off of spread) {
              const a = e.bossAngle + off + shift;
              spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 10.2);
            }
            sfx.bow();
          };
          fyShoot(0);
          scheduleEvent(0.24, () => fyShoot(1));
          scheduleEvent(0.48, () => fyShoot(2));
        } else if (e.bossAttackKind === 'fy_blink_strike') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.45;
          const doFyBlinkSlash = (tx, tz) => {
            if (e.hp <= 0 || e.weakened) return;
            spawnRingVfx(e.x, e.z, 1.8, '#a855f7', 0.28);
            e.x = tx; e.z = tz;
            spawnSlashVfx(tx, tz, Math.atan2(p.z - tz, p.x - tx), 3.3, 2.4, true, '#a855f7', '#f3e8ff');
            state.shake = Math.max(state.shake, 0.3);
            sfx.slash(2);
            if (Math.hypot(p.x - tx, p.z - tz) <= 3.3) hurtPlayer(e.phase2 ? 24 : 19);
          };
          doFyBlinkSlash(e.blinkX, e.blinkZ);
          if (e.phase2) {
            scheduleEvent(0.48, () => {
              if (e.hp <= 0 || e.weakened) return;
              const ba = Math.atan2(p.z - e.z, p.x - e.x);
              const tx = clamp(p.x + Math.cos(ba) * 2.7, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
              const tz = clamp(p.z + Math.sin(ba) * 2.7, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
              spawnDelayedBomb(tx, tz, 3.1, 0.68, 22, '#c026d3', '瞬影二连斩!');
              scheduleEvent(0.62, () => {
                if (e.hp <= 0 || e.weakened) return;
                spawnRingVfx(e.x, e.z, 1.6, '#a855f7', 0.26);
                e.x = tx; e.z = tz;
                e.bossPoseTimer = 0.4;
                spawnSlashVfx(tx, tz, Math.atan2(p.z - tz, p.x - tx), 3.1, 2.4, true, '#a855f7', '#f3e8ff');
              });
            });
          }
        } else if (e.bossAttackKind === 'fy_whirl_kick') {
          e.bossPose = 'punch';
          e.bossPoseTimer = 0.5;
          const fyLegs = e.phase2 ? 5 : 3;
          const sX = e.x, sZ = e.z;
          const fX = clamp(sX + Math.cos(e.bossAngle) * 8.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          const fZ = clamp(sZ + Math.sin(e.bossAngle) * 8.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          const fyLeg = (legIdx) => {
            if (e.hp <= 0 || e.weakened) return;
            const fromX = e.x, fromZ = e.z;
            const goFront = legIdx % 2 === 0;
            const tx = goFront ? fX : sX, tz = goFront ? fZ : sZ;
            const len = Math.hypot(tx - fromX, tz - fromZ);
            if (len > 0.4) {
              const ang = Math.atan2(tz - fromZ, tx - fromX);
              spawnLinearThrustVfx(fromX, fromZ, ang, len, 1.9, '#a855f7', '#f3e8ff');
              state.shake = Math.max(state.shake, 0.28);
              sfx.slash(2);
              const px = p.x - fromX, pz = p.z - fromZ;
              const along = px * Math.cos(ang) + pz * Math.sin(ang);
              const side = Math.abs(-px * Math.sin(ang) + pz * Math.cos(ang));
              if (along >= -0.4 && along <= len + 0.4 && side <= 1.25) hurtPlayer(e.phase2 ? 16 : 13);
            }
            e.x = tx; e.z = tz;
            e.bossPoseTimer = 0.34;
            if (legIdx + 1 < fyLegs) scheduleEvent(0.2, () => fyLeg(legIdx + 1));
          };
          fyLeg(0);
        } else if (e.bossAttackKind === 'fy_pierce') {
          e.bossPose = 'ult';
          e.bossPoseTimer = 0.8;
          spawnRingVfx(e.x, e.z, 5.6, '#a855f7', 0.5);
          state.shake = Math.max(state.shake, 0.5);
          sfx.ultBoom();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 5.6) hurtPlayer(28);
          const fyPierce = (k) => {
            if (e.hp <= 0 || e.weakened) return;
            const tx = clamp(p.x + (p.vx || 0) * 0.18, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
            const tz = clamp(p.z + (p.vz || 0) * 0.18, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
            spawnDelayedBomb(tx, tz, 2.7, 0.62, 22, '#a855f7', '');
            scheduleEvent(0.6, () => spawnSlashVfx(tx, tz, Math.atan2(p.z - tz, p.x - tx), 2.7, 2.4, true, '#a855f7', '#f3e8ff'));
            if (k + 1 < 6) scheduleEvent(0.34, () => fyPierce(k + 1));
            else {
              scheduleEvent(0.5, () => {
                if (e.hp <= 0 || e.weakened) return;
                spawnRingVfx(e.x, e.z, 4.6, '#c084fc', 0.45);
                for (let i = 0; i < 10; i++) {
                  const a = e.bossAngle + (i / 10) * Math.PI * 2;
                  spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 8.6);
                }
                sfx.bow();
              });
            }
          };
          fyPierce(0);
        // ---- 黑犀幻影招式结算：横扫 / 水甲盾反震环 / 狂瀑顶冲锋 / 狂瀑幻影扎 ----
        } else if (e.bossAttackKind === 'hx_sweep') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.5;
          spawnSlashVfx(e.x, e.z, e.bossAngle, 6.4, 1.9, true, '#a855f7', '#e9d5ff');
          state.shake = Math.max(state.shake, 0.32);
          sfx.slash(3);
          const hd = Math.hypot(p.x - e.x, p.z - e.z);
          const hdot = ((p.x - e.x) * Math.cos(e.bossAngle) + (p.z - e.z) * Math.sin(e.bossAngle)) / (hd || 1);
          if (hd <= 6.5 && hdot > Math.cos(0.98)) hurtPlayer(e.phase2 ? 26 : 21);
          if (e.phase2) {
            for (let k = 0; k < 4; k++) {
              const a = e.bossAngle + (k / 4) * Math.PI * 2 + 0.4;
              spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 8.4);
            }
          }
        } else if (e.bossAttackKind === 'hx_shield_burst') {
          e.bossPose = 'idle';
          e.bossPoseTimer = 0.5;
          spawnRingVfx(e.x, e.z, 5.2, '#a855f7', 0.5);
          spawnRingVfx(e.x, e.z, 3.2, '#c084fc', 0.36);
          state.shake = Math.max(state.shake, 0.42);
          sfx.slam();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 5.2) hurtPlayer(e.phase2 ? 28 : 22);
          if (e.phase2) {
            for (let k = 0; k < 4; k++) {
              const a = e.bossAngle + (k / 4) * Math.PI * 2;
              spawnDelayedBomb(e.x + Math.cos(a) * 6.6, e.z + Math.sin(a) * 6.6, 2.6, 0.95, 20, '#7c3aed', '水爆!');
            }
          }
        } else if (e.bossAttackKind === 'hx_charge') {
          e.bossPose = 'punch';
          e.bossPoseTimer = 0.55;
          const hdx = Math.cos(e.bossAngle), hdz = Math.sin(e.bossAngle);
          const hsx = e.x, hsz = e.z;
          spawnLinearThrustVfx(hsx, hsz, e.bossAngle, 11.5, 2.7, '#a855f7', '#e9d5ff');
          e.x = clamp(hsx + hdx * 10.4, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          e.z = clamp(hsz + hdz * 10.4, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          state.shake = Math.max(state.shake, 0.45);
          sfx.flamePunch();
          const hpx = p.x - hsx, hpz = p.z - hsz;
          const halong = hpx * hdx + hpz * hdz;
          const hside = Math.abs(-hpx * hdz + hpz * hdx);
          if (halong >= -0.5 && halong <= 11.0 && hside <= 1.45) hurtPlayer(e.phase2 ? 30 : 24);
          spawnRingVfx(e.x, e.z, 3.4, '#a855f7', 0.42);
          spawnEnemyHazard(e.x, e.z, 2.3, 2.4, '#a855f7');
        } else if (e.bossAttackKind === 'hx_whirlpool') {
          e.bossPose = 'ult';
          e.bossPoseTimer = 0.9;
          spawnRingVfx(e.x, e.z, 6.0, '#a855f7', 0.52);
          state.shake = Math.max(state.shake, 0.52);
          sfx.ultBoom();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 6.0) hurtPlayer(32);
          spawnEnemyHazard(e.x, e.z, 4.6, 3.2, '#a855f7');
          for (let wv = 0; wv < 3; wv++) {
            scheduleEvent(0.42 * (wv + 1), () => {
              if (e.hp <= 0 || e.weakened) return;
              const baseA = e.bossAngle + wv * 0.52;
              for (let k = 0; k < 6; k++) {
                const a = baseA + (k / 6) * Math.PI * 2;
                spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), 8.2);
              }
            });
          }
          if (e.phase2) {
            for (let k = 0; k < 4; k++) {
              const a = e.bossAngle + (k / 4) * Math.PI * 2 + 0.78;
              spawnDelayedBomb(e.x + Math.cos(a) * 7.6, e.z + Math.sin(a) * 7.6, 2.7, 1.0, 22, '#7c3aed', '水柱喷涌!');
            }
          }
        // ---- 地虎幻影招式结算：裂地双爪 / 腾空虎跃 / 裂地掌岩刺带 / 裂地劈连环裂谷 ----
        } else if (e.bossAttackKind === 'dh_claw') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.5;
          const dhDirX = Math.cos(e.bossAngle), dhDirZ = Math.sin(e.bossAngle);
          const dhPerpX = -dhDirZ, dhPerpZ = dhDirX;
          spawnSlashVfx(e.x, e.z, e.bossAngle - 0.28, 5.6, 1.5, true, '#a855f7', '#e9d5ff');
          scheduleEvent(0.14, () => spawnSlashVfx(e.x, e.z, e.bossAngle + 0.28, 5.6, 1.5, true, '#c084fc', '#f3e8ff'));
          state.shake = Math.max(state.shake, 0.34);
          sfx.slam();
          const dhd = Math.hypot(p.x - e.x, p.z - e.z);
          const dhdot = ((p.x - e.x) * dhDirX + (p.z - e.z) * dhDirZ) / (dhd || 1);
          if (dhd <= 5.7 && dhdot > Math.cos(0.99)) hurtPlayer(e.phase2 ? 24 : 19);
          for (const side of [-1.8, 1.8]) {
            spawnDelayedBomb(e.x + dhDirX * 3.4 + dhPerpX * side, e.z + dhDirZ * 3.4 + dhPerpZ * side, 2.4, 1.05, 18, '#a855f7', '地裂!');
          }
          if (e.phase2) spawnDelayedBomb(e.x + dhDirX * 5.2, e.z + dhDirZ * 5.2, 2.4, 1.1, 18, '#a855f7', '地裂!');
        } else if (e.bossAttackKind === 'dh_leap') {
          e.bossPose = 'punch';
          e.bossPoseTimer = 0.55;
          spawnRingVfx(e.x, e.z, 2.2, '#a855f7', 0.3);
          e.x = e.leapX; e.z = e.leapZ;
          spawnRingVfx(e.x, e.z, 4.4, '#a855f7', 0.48);
          spawnRingVfx(e.x, e.z, 2.6, '#c084fc', 0.36);
          state.shake = Math.max(state.shake, 0.52);
          sfx.slam();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 4.4) hurtPlayer(e.phase2 ? 30 : 24);
          if (e.phase2) {
            scheduleEvent(0.42, () => {
              if (e.hp <= 0 || e.weakened) return;
              spawnDelayedBomb(p.x, p.z, 3.1, 0.82, 20, '#c026d3', '余震!');
            });
          }
        } else if (e.bossAttackKind === 'dh_palm') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.55;
          const dpDirX = Math.cos(e.bossAngle), dpDirZ = Math.sin(e.bossAngle);
          spawnLinearThrustVfx(e.x, e.z, e.bossAngle, 10.5, 2.2, '#a855f7', '#e9d5ff');
          state.shake = Math.max(state.shake, 0.42);
          sfx.slam();
          const dpx = p.x - e.x, dpz = p.z - e.z;
          const dpAlong = dpx * dpDirX + dpz * dpDirZ;
          const dpSide = Math.abs(-dpx * dpDirZ + dpz * dpDirX);
          if (dpAlong >= 0 && dpAlong <= 10.5 && dpSide <= 1.2) hurtPlayer(e.phase2 ? 28 : 22);
          for (const dist of [2.6, 5.2, 7.8, 10.0]) {
            spawnEnemyHazard(e.x + dpDirX * dist, e.z + dpDirZ * dist, 1.45, 2.6, '#a855f7');
          }
        } else if (e.bossAttackKind === 'dh_split') {
          e.bossPose = 'ult';
          e.bossPoseTimer = 0.9;
          spawnCrossSlashVfx(e.x, e.z, 5.8);
          spawnRingVfx(e.x, e.z, 5.8, '#a855f7', 0.5);
          state.shake = Math.max(state.shake, 0.52);
          sfx.ultBoom();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 5.8) hurtPlayer(28);
          const dhFissure = (k) => {
            if (e.hp <= 0 || e.weakened) return;
            if (k < 6) {
              spawnDelayedBomb(p.x, p.z, 2.9, 0.78, 22, '#a855f7', '熔岩裂谷!');
              scheduleEvent(0.3, () => dhFissure(k + 1));
            } else {
              spawnDelayedBomb(p.x, p.z, 4.3, 1.0, 30, '#c026d3', '终结爆裂!');
            }
          };
          dhFissure(0);
        // ---- 雪獒幻影招式结算：锁链飞斧拉拽 / 追脚落雷 / 震雷拳 / 九霄天雷锁阵 ----
        } else if (e.bossAttackKind === 'xa_chain_axe') {
          e.bossPose = 'attack';
          e.bossPoseTimer = 0.5;
          const xdx = Math.cos(e.bossAngle), xdz = Math.sin(e.bossAngle);
          spawnLinearThrustVfx(e.x, e.z, e.bossAngle, 11.5, 2.0, '#a855f7', '#f3e8ff');
          state.shake = Math.max(state.shake, 0.34);
          sfx.slash(2);
          const xpx = p.x - e.x, xpz = p.z - e.z;
          const xalong = xpx * xdx + xpz * xdz;
          const xside = Math.abs(-xpx * xdz + xpz * xdx);
          if (xalong >= 0 && xalong <= 11.5 && xside <= 1.15) {
            hurtPlayer(e.phase2 ? 24 : 18);
            // 锁链生效：把玩家拽到本体面前 3.2 米
            spawnRingVfx(p.x, p.z, 1.8, '#c084fc', 0.3);
            p.x = clamp(e.x + xdx * 3.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
            p.z = clamp(e.z + xdz * 3.2, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
            spawnRingVfx(p.x, p.z, 1.6, '#a855f7', 0.3);
          }
        } else if (e.bossAttackKind === 'xa_thunder_lock') {
          const xaStrike = (k) => {
            if (e.hp <= 0 || e.weakened) return;
            spawnDelayedBomb(p.x, p.z, 2.5, 0.62, e.phase2 ? 24 : 19, '#a855f7', '落雷!');
            if (k < 2) scheduleEvent(0.42, () => xaStrike(k + 1));
          };
          xaStrike(0);
          sfx.slam();
        } else if (e.bossAttackKind === 'xa_rocket_fist') {
          e.bossPose = 'punch';
          e.bossPoseTimer = 0.55;
          const rdx = Math.cos(e.bossAngle), rdz = Math.sin(e.bossAngle);
          const rsx = e.x, rsz = e.z;
          spawnLinearThrustVfx(rsx, rsz, e.bossAngle, 7.8, 2.3, '#a855f7', '#f3e8ff');
          e.x = clamp(rsx + rdx * 6.8, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          e.z = clamp(rsz + rdz * 6.8, -ARENA_RADIUS + 1.5, ARENA_RADIUS - 1.5);
          state.shake = Math.max(state.shake, 0.44);
          sfx.flamePunch();
          const rpx = p.x - rsx, rpz = p.z - rsz;
          const ralong = rpx * rdx + rpz * rdz;
          const rside = Math.abs(-rpx * rdz + rpz * rdx);
          if (ralong >= -0.5 && ralong <= 7.8 && rside <= 1.25) hurtPlayer(e.phase2 ? 30 : 24);
          spawnDelayedBomb(e.x, e.z, 2.8, 0.6, 18, '#a855f7', '落雷!');
          if (e.phase2) spawnDelayedBomb(p.x, p.z, 2.4, 0.85, 18, '#c026d3', '追身雷!');
        } else if (e.bossAttackKind === 'xa_judgement') {
          e.bossPose = 'ult';
          e.bossPoseTimer = 0.9;
          spawnRingVfx(e.x, e.z, 6.0, '#a855f7', 0.52);
          spawnRingVfx(e.x, e.z, 3.6, '#c084fc', 0.4);
          state.shake = Math.max(state.shake, 0.52);
          sfx.ultBoom();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 6.0) hurtPlayer(32);
          const xaBolt = (k) => {
            if (e.hp <= 0 || e.weakened) return;
            if (k < 8) {
              const a = e.bossAngle + (k / 8) * Math.PI * 2;
              const bx = clamp(e.x + Math.cos(a) * 7.2, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
              const bz = clamp(e.z + Math.sin(a) * 7.2, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
              spawnDelayedBomb(bx, bz, 2.5, 0.66, 20, '#a855f7', '');
              scheduleEvent(0.25, () => xaBolt(k + 1));
            } else {
              spawnDelayedBomb(p.x, p.z, 3.9, 0.95, 30, '#c026d3', '终结天雷!');
            }
          };
          xaBolt(0);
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
          if (along >= -0.5 && along <= 10.5 && side <= 1.45) hurtPlayer(e.phase2 ? 32 : 26);
        } else {
          spawnRingVfx(e.x, e.z, 4.6, '#d946ef', 0.45);
          sfx.bossSpawn();
          if (Math.hypot(p.x - e.x, p.z - e.z) <= 4.2) hurtPlayer(e.phase2 ? 28 : 22);
          const boltCount = e.phase2 ? 16 : 10;
          for (let k = 0; k < boltCount; k++) {
            const a = (k / boltCount) * Math.PI * 2 + state.elapsed;
            spawnEnemyBolt(e.x, e.z, Math.cos(a), Math.sin(a), e.phase2 ? 7.6 : 6.8);
          }
          if (e.phase2) {
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI * 2 + state.elapsed;
              spawnDelayedBomb(p.x + Math.cos(a) * 3.6, p.z + Math.sin(a) * 3.6, 2.7, 1.2, 26, '#d946ef', '空间裂隙!');
            }
          }
        }
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'move';
    } else {
      if (e.attackCd <= 0 && dist < 13.5) {
        const trialPatterns = TRIAL_BOSS_PATTERNS[e.kind];
        const patterns = e.kind === 'shenshan_master'
          ? ['ss_palm_dash', 'ss_bagua_fan', 'ss_taiji_wave']
          : e.kind === 'jiewang'
            ? ['jw_venom_beam', 'jw_turret', 'jw_fang_ring']
            : e.kind === 'dark_yanlong'
              ? (e.phase2 ? ['dy_boomerang', 'dy_bow', 'dy_punch', 'dy_ult'] : ['dy_boomerang', 'dy_bow', 'dy_punch'])
              : trialPatterns
                ? (e.phase2 ? trialPatterns.base.concat(trialPatterns.ult) : trialPatterns.base.slice())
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

        const GOLD = '#fbbf24';
        const RED = '#ff2e63';
        const setWarn = (type, text) => {
          e.bossWarnType = type;
          const bh = $('boss-hud');
          if (bh) {
            bh.classList.toggle('is-warn-gold', type === 'gold');
            bh.classList.toggle('is-warn-red', type === 'red');
          }
          $('boss-state-tag').textContent = (type === 'gold' ? '⚡金光破绽 · Q破招！' : '🔴红光霸体 · 闪避/格挡！') + ' ' + text;
        };

        if (e.bossAttackKind === 'ss_palm_dash') {
          e.windupDuration = 0.92 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 9.6, 2.4, GOLD);
          setWarn('gold', '太极宗师 · 破势冲掌');
        } else if (e.bossAttackKind === 'ss_bagua_fan') {
          e.windupDuration = 0.82 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 6.5, 1.8, RED);
          setWarn('red', '太极宗师 · 八卦剑气扇袭');
        } else if (e.bossAttackKind === 'ss_taiji_wave') {
          e.windupDuration = 0.98 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.4, RED);
          setWarn('red', '太极宗师 · 乾坤太极震荡波');
        } else if (e.bossAttackKind === 'jw_venom_beam') {
          e.windupDuration = 0.92 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 12.5, 2.4, RED);
          setWarn('red', '界王兽 · 剧毒光束锁定');
        } else if (e.bossAttackKind === 'jw_turret') {
          e.windupDuration = 0.85 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 4.4, GOLD);
          setWarn('gold', '界王兽 · 召唤影界毒晶炮塔');
        } else if (e.bossAttackKind === 'jw_fang_ring') {
          e.windupDuration = 1.02 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.8, GOLD);
          setWarn('gold', '界王兽 · 眼镜蛇噬咬毒环');
        } else if (e.bossAttackKind === 'dy_boomerang') {
          e.bossPose = 'attack';
          e.windupDuration = 0.72 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 7.2, 1.5, RED);
          setWarn('red', '黑暗炎龙 · 暗影烈焰镖');
        } else if (e.bossAttackKind === 'dy_bow') {
          e.bossPose = 'bow';
          e.windupDuration = 0.82 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 8.2, 1.35, RED);
          setWarn('red', '黑暗炎龙 · 暗影烈焰弓齐射');
        } else if (e.bossAttackKind === 'dy_punch') {
          e.bossPose = 'punch';
          e.windupDuration = 0.86 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 9.2, 2.4, GOLD);
          setWarn('gold', '黑暗炎龙 · 暗影火焰拳突刺');
        } else if (e.bossAttackKind === 'dy_ult') {
          e.bossPose = 'ult';
          e.windupDuration = 1.08 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 6.0, RED);
          spawnSealFloorVfx(e.x, e.z, 6.0);
          setWarn('red', '黑暗炎龙 · 暗影封魔斩');
        // ---- 风鹰幻影：幻影穿风弩 / 风影瞬移斩 / 折返风鹰腿（金） / 半血·穿风幻影刺 ----
        } else if (e.bossAttackKind === 'fy_crossbow') {
          e.bossPose = 'bow';
          e.windupDuration = 0.78 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 9.0, 1.3, RED);
          setWarn('red', '风鹰幻影 · 幻影穿风弩（三连扇射）');
        } else if (e.bossAttackKind === 'fy_blink_strike') {
          e.bossPose = 'attack';
          e.blinkX = clamp(p.x + Math.cos(e.bossAngle) * 2.9, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
          e.blinkZ = clamp(p.z + Math.sin(e.bossAngle) * 2.9, -ARENA_RADIUS + 1.8, ARENA_RADIUS - 1.8);
          e.windupDuration = 0.66 * haste;
          e.telegraph = createCircleTelegraph(e.blinkX, e.blinkZ, 3.3, RED);
          setWarn('red', '风鹰幻影 · 风影瞬移斩（撤离落点圈）');
        } else if (e.bossAttackKind === 'fy_whirl_kick') {
          e.bossPose = 'punch';
          e.windupDuration = 0.86 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 8.6, 2.4, GOLD);
          setWarn('gold', '风鹰幻影 · 折返风鹰腿（Q 破招打断！）');
        } else if (e.bossAttackKind === 'fy_pierce') {
          e.bossPose = 'ult';
          e.windupDuration = 1.08 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.6, RED);
          spawnSealFloorVfx(e.x, e.z, 5.6);
          setWarn('red', '风鹰幻影 · 穿风幻影刺（连续追踪瞬斩）');
        // ---- 黑犀幻影：流星枪横扫 / 水甲幻影盾 / 狂瀑顶（金） / 半血·狂瀑幻影扎 ----
        } else if (e.bossAttackKind === 'hx_sweep') {
          e.bossPose = 'attack';
          e.windupDuration = 0.85 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 6.4, 1.9, RED);
          setWarn('red', '黑犀幻影 · 流星枪横扫');
        } else if (e.bossAttackKind === 'hx_shield_burst') {
          e.bossPose = 'idle';
          e.windupDuration = 0.96 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.2, RED);
          setWarn('red', '黑犀幻影 · 水甲幻影盾·反震水环（拉开距离）');
        } else if (e.bossAttackKind === 'hx_charge') {
          e.bossPose = 'punch';
          e.windupDuration = 0.9 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 11.5, 2.9, GOLD);
          setWarn('gold', '黑犀幻影 · 狂瀑顶冲锋（Q 破招打断！）');
        } else if (e.bossAttackKind === 'hx_whirlpool') {
          e.bossPose = 'ult';
          e.windupDuration = 1.1 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 6.0, RED);
          spawnSealFloorVfx(e.x, e.z, 6.0);
          setWarn('red', '黑犀幻影 · 狂瀑幻影扎·水龙卷');
        // ---- 地虎幻影：裂地双爪 / 腾空虎跃 / 裂地掌（金） / 半血·裂地劈 ----
        } else if (e.bossAttackKind === 'dh_claw') {
          e.bossPose = 'attack';
          e.windupDuration = 0.82 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 5.6, 1.9, RED);
          setWarn('red', '地虎幻影 · 裂地双爪（地面会留延迟地裂）');
        } else if (e.bossAttackKind === 'dh_leap') {
          e.bossPose = 'punch';
          e.leapX = clamp(p.x, -ARENA_RADIUS + 2.2, ARENA_RADIUS - 2.2);
          e.leapZ = clamp(p.z, -ARENA_RADIUS + 2.2, ARENA_RADIUS - 2.2);
          e.windupDuration = 0.96 * haste;
          e.telegraph = createCircleTelegraph(e.leapX, e.leapZ, 4.4, RED);
          setWarn('red', '地虎幻影 · 腾空虎跃（离开脚下落点圈）');
        } else if (e.bossAttackKind === 'dh_palm') {
          e.bossPose = 'attack';
          e.windupDuration = 0.9 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 10.5, 2.4, GOLD);
          setWarn('gold', '地虎幻影 · 裂地掌·岩刺冲出（Q 破招打断！）');
        } else if (e.bossAttackKind === 'dh_split') {
          e.bossPose = 'ult';
          e.windupDuration = 1.1 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 5.8, RED);
          spawnSealFloorVfx(e.x, e.z, 5.8);
          setWarn('red', '地虎幻影 · 裂地劈·熔岩裂谷连环爆');
        // ---- 雪獒幻影：震雷锁链斧 / 九霄落雷 / 震雷拳（金） / 半血·震雷削 ----
        } else if (e.bossAttackKind === 'xa_chain_axe') {
          e.bossPose = 'attack';
          e.windupDuration = 0.78 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 11.5, 2.2, RED);
          setWarn('red', '雪獒幻影 · 震雷锁链斧（命中拽向本体·横向闪避）');
        } else if (e.bossAttackKind === 'xa_thunder_lock') {
          e.bossPose = 'ult';
          e.windupDuration = 0.62 * haste;
          spawnRingVfx(e.x, e.z, 2.6, '#a855f7', 0.4);
          setWarn('red', '雪獒幻影 · 九霄落雷（连续追脚·别停步）');
        } else if (e.bossAttackKind === 'xa_rocket_fist') {
          e.bossPose = 'punch';
          e.windupDuration = 0.86 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 7.8, 2.4, GOLD);
          setWarn('gold', '雪獒幻影 · 震雷拳·落雷重拳（Q 破招打断！）');
        } else if (e.bossAttackKind === 'xa_judgement') {
          e.bossPose = 'ult';
          e.windupDuration = 1.1 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 6.0, RED);
          spawnSealFloorVfx(e.x, e.z, 6.0);
          setWarn('red', '雪獒幻影 · 震雷削·九霄天雷锁阵');
        } else if (e.bossAttackKind === 'cone') {
          e.windupDuration = 1.05 * haste;
          e.telegraph = createConeTelegraph(e.x, e.z, e.bossAngle, 6.8, 1.95, RED);
          setWarn('red', '黑魔兽 · 暗影扇形重劈');
        } else if (e.bossAttackKind === 'charge') {
          e.windupDuration = 0.96 * haste;
          e.telegraph = createRectTelegraph(e.x, e.z, e.bossAngle, 10.5, 2.8, GOLD);
          setWarn('gold', '黑魔兽 · 影界直线冲锋');
        } else {
          e.windupDuration = 0.85 * haste;
          e.telegraph = createCircleTelegraph(e.x, e.z, 4.2, RED);
          setWarn('red', '黑魔兽 · 暗影新星裂隙');
        }
        e.stateTimer = e.windupDuration;
      } else {
        if (isPhantomKind(e.kind)) {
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
  // 无损性能优化：缓存舞台尺寸（避免每帧读 clientWidth 触发同步布局）、缓存雷达节点并按 10Hz 重绘、血条/屏外指针隔帧更新
  const stageSizeCache = { w: window.innerWidth, h: window.innerHeight };
  let minimapWrapEl = null;
  let minimapAcc = 1;
  let visFrameIdx = 0;

  // 世界血条 / 屏外指针改为模块级函数（避免 updateVisuals 每帧新建闭包）
  const hpBarView = { idx: 0, vw: 0, vh: 0 };
  function drawWorldHpBar(wx, wy, wz, ratio, cls, tagText) {
    if (hpBarView.idx >= 12) return;
    projVec.set(wx, wy, wz).project(camera);
    if (projVec.z > 1 || Math.abs(projVec.x) > 1.04 || Math.abs(projVec.y) > 1.04) return;
    const sx = (projVec.x * 0.5 + 0.5) * hpBarView.vw;
    const sy = (-projVec.y * 0.5 + 0.5) * hpBarView.vh;
    const node = ensureHpBarNode(hpBarView.idx++);
    node.el.hidden = false;
    node.el.className = 'world-hpbar ' + cls;
    node.el.style.left = `${sx}px`;
    node.el.style.top = `${sy}px`;
    node.fill.style.width = `${clamp(ratio, 0, 1) * 100}%`;
    node.tag.textContent = tagText || '';
    node.tag.hidden = !tagText;
  }

  const ptrView = { idx: 0, vw: 0, vh: 0, cx: 0, cy: 0, halfW: 0, halfH: 0, padX: 0, padTop: 0, padBot: 0, px: 0, pz: 0 };
  function drawOffscreenPointer(wx, wz, label, cls) {
    if (ptrView.idx >= 8) return;
    projVec.set(wx, 1.1, wz).project(camera);
    const behind = projVec.z > 1;
    const nx = behind ? -projVec.x : projVec.x;
    const ny = behind ? -projVec.y : projVec.y;
    if (!behind && Math.abs(nx) <= 0.94 && Math.abs(ny) <= 0.92) return; // already visible on screen
    const dx = nx * (ptrView.vw * 0.5);
    const dy = -ny * (ptrView.vh * 0.5);
    const scale = Math.max(Math.abs(dx) / ptrView.halfW, Math.abs(dy) / ptrView.halfH, 0.001);
    const ex = clamp(ptrView.cx + dx / scale, ptrView.padX, ptrView.vw - ptrView.padX);
    const ey = clamp(ptrView.cy + dy / scale, ptrView.padTop, ptrView.vh - ptrView.padBot);
    const angDeg = Math.atan2(dy, dx) * (180 / Math.PI);
    const distM = Math.round(Math.hypot(wx - ptrView.px, wz - ptrView.pz));
    const node = ensureOffscreenNode(ptrView.idx++);
    node.el.hidden = false;
    node.el.className = 'edge-pointer ' + cls;
    node.el.style.left = `${ex}px`;
    node.el.style.top = `${ey}px`;
    node.arrow.style.transform = `rotate(${angDeg.toFixed(1)}deg)`;
    node.badge.textContent = label;
    node.dist.textContent = `${distM}m`;
  }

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
    // Animate Master Shenshan 3D NPC gently floating on the North Cloud-Sea Jade Dais
    if (shenshanNpcRig && shenshanNpcRig.root.visible) {
      const floatY = 0.08 + Math.sin(nowSec * 2.2) * 0.14;
      shenshanNpcRig.syncPose({
        y: floatY,
        sx: p.x >= 0 ? 1 : -1,
        sy: 1 + Math.sin(nowSec * 2.2) * 0.02,
        rimOpacity: 0.24 + Math.sin(nowSec * 3.1) * 0.08,
        jumpY: floatY
      });
      if (shenshanNpcHalo) shenshanNpcHalo.rotation.z = nowSec * 0.55;
    }
    const activePose = state.mode === 'studio' ? state.studio.pose : p.pose;
    const targetFlip = state.mode === 'studio' ? state.studio.facingSign : p.facingSign;
    if (p.lastTargetFlip !== undefined && p.lastTargetFlip !== targetFlip) {
      // Snappy Paper-Mario card-pivot impulse on direction flip!
      p.flipSpin = targetFlip > p.lastTargetFlip ? -0.34 : 0.34;
    }
    p.lastTargetFlip = targetFlip;
    p.visualFlip += (targetFlip - p.visualFlip) * (1 - Math.exp(-dt * 22));
    const safeFlip = Math.abs(p.visualFlip) < 0.14 ? (targetFlip >= 0 ? 0.14 : -0.14) : p.visualFlip;

    // Decay elastic squash, directional lunge & flip-pivot spring
    p.squash = Math.max(0, (p.squash || 0) - dt * 1.9);
    p.flipSpin = (p.flipSpin || 0) * Math.exp(-dt * 14);
    const lungeDecay = Math.exp(-dt * 15);
    p.lungeX = (p.lungeX || 0) * lungeDecay;
    p.lungeZ = (p.lungeZ || 0) * lungeDecay;

    const jumpY = p.jumpY || 0;
    if ((p.prevJumpY || 0) > 0.09 && jumpY <= 0.015) {
      // Juicy landing squash + dust puff!
      p.squash = Math.max(p.squash, 0.28);
      if (state.mode === 'playing') spawnFootstepDust(p.x, p.z, heroCfg().glowColor);
    }
    p.prevJumpY = jumpY;

    heroRig.setTexture(heroTex(activePose));
    heroRig.root.position.set(p.x, 0, p.z);

    const movingNow = state.mode === 'playing' && (Math.hypot(p.vx || 0, p.vz || 0) > 0.4 || p.isMoving);
    let sx = safeFlip * state.heroScale;
    let sy = state.heroScale;
    let bobY = Math.abs(p.flipSpin || 0) * 0.14;
    let tiltZ = 0;
    let pitchX = -0.36;

    if (activePose === 'idle') {
      sy *= 1 + Math.sin(nowSec * 3.4) * 0.025;
      sx *= 1 - Math.sin(nowSec * 3.4) * 0.014;
    } else if (activePose === 'run') {
      bobY += Math.abs(Math.sin(nowSec * 14.5)) * 0.15;
      tiltZ = -targetFlip * 0.085 + Math.sin(nowSec * 14.5) * 0.045;
      sy *= 1 + Math.sin(nowSec * 14.5) * 0.048;
      sx *= 1 - Math.sin(nowSec * 14.5) * 0.026;
    } else if (activePose === 'attack') {
      sx *= 1.08; sy *= 0.95;
      tiltZ = -targetFlip * 0.07;
      if (movingNow) {
        bobY += Math.abs(Math.sin(nowSec * 14.5)) * 0.11;
        tiltZ += Math.sin(nowSec * 14.5) * 0.035;
      }
    } else if (activePose === 'bow') {
      sx *= 1.05; sy *= 0.98;
      if (movingNow) {
        bobY += Math.abs(Math.sin(nowSec * 14.5)) * 0.10;
        tiltZ = -targetFlip * 0.055;
      }
    } else if (activePose === 'punch') {
      sx *= 1.12; sy *= 0.93;
      tiltZ = -targetFlip * 0.11;
    } else if (activePose === 'ult') {
      bobY += 0.08 + Math.sin(nowSec * 8) * 0.04;
      sy *= 1.07 + Math.sin(nowSec * 18) * 0.024;
    }

    // 8-way 3D directional pitch & dash stretch!
    if (state.mode === 'playing') {
      const vzNorm = clamp((p.vz || 0) / 7.5, -1, 1);
      pitchX = -0.36 + vzNorm * 0.095;
      if (p.dashTimer > 0) {
        sx *= 1.14; sy *= 0.89;
        tiltZ = -targetFlip * 0.16;
      }
      if (movingNow && jumpY < 0.05 && p.dashTimer <= 0) {
        p.stepDustTimer = (p.stepDustTimer || 0) - dt;
        if (p.stepDustTimer <= 0) {
          p.stepDustTimer = 0.15;
          spawnFootstepDust(p.x, p.z, heroCfg().glowColor);
        }
      }
    }

    // Apply elastic impact / landing / slash squash-stretch
    const sq = p.squash || 0;
    sx *= (1 + sq * 0.34);
    sy *= (1 - sq * 0.24);

    // Dynamic tokusatsu backlight rim intensity (brightens on attack, skills, Overclock & Emperor!)
    const overheated = state.mode === 'playing' && (state.heroId === 'emperor' || state.solar >= 70 || activePose === 'ult');
    const baseRim = activePose === 'attack' || activePose === 'punch' || activePose === 'ult'
      ? 0.44
      : overheated ? 0.34 + Math.sin(nowSec * 10) * 0.08
      : 0.20 + Math.sin(nowSec * 3.4) * 0.04;

    const airShrink = 1 / (1 + jumpY * 0.28);
    heroRig.syncPose({
      x: p.lungeX || 0,
      y: bobY + jumpY,
      z: p.lungeZ || 0,
      sx, sy,
      rotX: pitchX,
      rotY: p.flipSpin || 0,
      rotZ: tiltZ,
      flash: p.flashTimer > 0 ? 0.92 : 0,
      rimOpacity: baseRim,
      jumpY: bobY + jumpY
    });
    heroRig.shadow.scale.set(0.8 * state.heroScale * airShrink * (1 - bobY * 0.35), 0.52 * state.heroScale * airShrink * (1 - bobY * 0.35), 1);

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

    // Studio Cinematic Delayed Queue (drives multi-stage Emperor Q/E/R showcases cleanly in Studio!)
    if (state.mode === 'studio' && state.player.leap) {
      const lp = state.player.leap;
      lp.timer += rawDt;
      const t = clamp(lp.timer / lp.duration, 0, 1);
      state.player.jumpY = 4 * lp.peakY * t * (1 - t);
      if (t >= 1) {
        state.player.jumpY = 0;
        const cb = lp.onLand;
        state.player.leap = null;
        if (cb) cb();
      }
    }
    if (state.mode === 'studio' && studioDelayedEvents.length > 0) {
      const dueStudio = [];
      for (let i = studioDelayedEvents.length - 1; i >= 0; i--) {
        studioDelayedEvents[i].timer -= dt;
        if (studioDelayedEvents[i].timer <= 0) {
          dueStudio.push(studioDelayedEvents[i].fn);
          studioDelayedEvents.splice(i, 1);
        }
      }
      for (const fn of dueStudio) {
        if (state.mode === 'studio') fn();
      }
    }

    // Emperor Five-Element Domain Golden Overlay Countdown (Combat & Studio!)
    if (state.emperorDomainTimer > 0) {
      state.emperorDomainTimer = Math.max(0, state.emperorDomainTimer - dt);
      if (state.emperorDomainTimer <= 0) {
        const zo = $('zen-overlay');
        if (zo) {
          zo.classList.remove('is-emperor-domain');
          const sp = zo.querySelector('span');
          if (sp) sp.textContent = '禅 定 印 · 时 间 静 止';
          zo.hidden = state.zenTimer <= 0 && state.zenSlowTimer <= 0;
        }
      }
    }

    // Emperor 3D Rotating Five-Element Taiji Aurora Shield Dome (Combat & Studio!)
    if (state.mode === 'studio' && state.studio.emperorShieldTimer > 0) {
      state.studio.emperorShieldTimer = Math.max(0, state.studio.emperorShieldTimer - dt);
    }
    if (emperorDome) {
      const domeActive = (state.mode === 'playing' && p.emperorShieldTimer > 0)
        || (state.mode === 'studio' && state.studio.emperorShieldTimer > 0);
      emperorDome.group.visible = domeActive;
      if (domeActive) {
        const domeX = state.mode === 'studio' ? 0 : p.x;
        const domeZ = state.mode === 'studio' ? 0 : p.z;
        emperorDome.group.position.set(domeX, 0, domeZ);
        const pulse = 1 + Math.sin(nowSec * 12) * 0.035;
        emperorDome.group.scale.setScalar(pulse);
        emperorDome.domeMesh.rotation.y += dt * 0.9;
        emperorDome.baguaRing.rotation.z -= dt * 0.6;
        emperorDome.outerRim.rotation.z += dt * 1.1;
        emperorDome.orbsGroup.rotation.y += dt * 1.8;
        emperorDome.orbsGroup.position.y = Math.sin(nowSec * 3.6) * 0.10;
        if (emperorDome.update) emperorDome.update(dt);
      }
    }

    // Update 3D GLSL Holographic Emperor Five-Element Seal Gates (Combat & Studio!)
    for (let i = emperorSealFlights.length - 1; i >= 0; i--) {
      const seal = emperorSealFlights[i];
      seal.age += dt;
      const t = clamp(seal.age / seal.flight, 0, 1);
      const ease = t * t * (3 - 2 * t);
      if (seal.gate) {
        const hover = t >= 1 ? Math.sin(seal.age * 5.2 + seal.index) * 0.08 : 0;
        seal.group.position.set(
          seal.startX + (seal.targetX - seal.startX) * ease,
          seal.startY + (seal.targetY - seal.startY) * ease + Math.sin(t * Math.PI) * 0.28 + hover,
          seal.startZ + (seal.targetZ - seal.startZ) * ease
        );
        const reveal = clamp(t * 1.45, 0, 1);
        seal.flash = Math.max(0, (seal.flash || 0) - dt * 2.2);
        let opacity = 0.98;
        if (seal.pierced) {
          seal.pierceAge += dt;
          const pT = clamp(seal.pierceAge / 0.42, 0, 1);
          seal.dissolve = pT;
          opacity = (1 - pT * 0.85) * 0.98;
          seal.group.scale.setScalar(1.0 + pT * 0.32);
        } else {
          seal.group.scale.setScalar(0.58 + ease * 0.42 + seal.flash * 0.14);
          if (seal.age > seal.flight + seal.hold) {
            const fadeT = clamp((seal.age - seal.flight - seal.hold) / Math.max(0.05, seal.life - seal.flight - seal.hold), 0, 1);
            seal.dissolve = fadeT;
            opacity = (1 - fadeT) * 0.96;
          }
        }
        seal.group.rotation.z = Math.sin(t * Math.PI) * 0.07;
        seal.gate.update(dt, reveal, seal.flash, seal.dissolve, opacity);
        if (seal.age >= seal.life || (seal.pierced && seal.pierceAge >= 0.44)) {
          scene.remove(seal.group);
          seal.geos.forEach(g => g.dispose());
          seal.mats.forEach(m => m.dispose());
          emperorSealFlights.splice(i, 1);
        }
      } else {
        seal.mesh.position.x = seal.startX + (seal.targetX - seal.startX) * ease;
        seal.mesh.position.z = seal.startZ + (seal.targetZ - seal.startZ) * ease;
        seal.mesh.position.y = seal.startY + (seal.targetY - seal.startY) * ease + Math.sin(t * Math.PI) * 0.25;
        seal.mesh.scale.setScalar(0.52 + ease * 0.48);
        seal.mesh.rotation.z = Math.sin(t * Math.PI) * 0.08;
        if (seal.age > seal.flight + seal.hold) {
          const fade = clamp(1 - (seal.age - seal.flight - seal.hold) / (seal.life - seal.flight - seal.hold), 0, 1);
          seal.mat.opacity = fade * 0.92;
        }
        if (seal.age >= seal.life) {
          scene.remove(seal.mesh);
          seal.geo.dispose();
          seal.mat.dispose();
          emperorSealFlights.splice(i, 1);
        }
      }
    }

    // Update 3D Translucent Golden Spirit Dragon Phantom (Combat & Studio!)
    for (let i = emperorDragonEffects.length - 1; i >= 0; i--) {
      const dragon = emperorDragonEffects[i];
      dragon.elapsed += dt;
      const t = clamp(dragon.elapsed / dragon.travelTime, 0, 1);
      const ease = t * t * (3 - 2 * t);
      const curX = dragon.x + Math.cos(dragon.angle) * dragon.distance * ease;
      const curZ = dragon.z + Math.sin(dragon.angle) * dragon.distance * ease;
      const curY = 2.06 + Math.sin(t * Math.PI) * (dragon.phantom ? 0.42 : 0.15);
      dragon.group.position.set(curX, curY, curZ);
      dragon.group.rotation.y = -dragon.angle;
      const grow = clamp(dragon.elapsed / dragon.growTime, 0, 1);
      const fade = dragon.elapsed <= dragon.travelTime
        ? 1
        : clamp(1 - (dragon.elapsed - dragon.travelTime) / Math.max(0.05, dragon.life - dragon.travelTime), 0, 1);

      if (dragon.phantom) {
        dragon.group.rotation.z = Math.sin(dragon.elapsed * 7.2) * 0.075 + Math.cos(t * Math.PI) * 0.08;
        dragon.group.scale.setScalar(dragon.baseScale * (0.28 + grow * 0.72));
        dragon.phantom.update(dt, fade);

        // Ignite & dissolve holographic seal gates as the Spirit Dragon Phantom blasts through them!
        const headX = curX + Math.cos(dragon.angle) * 1.45 * dragon.baseScale;
        const headZ = curZ + Math.sin(dragon.angle) * 1.45 * dragon.baseScale;
        for (const seal of emperorSealFlights) {
          if (!seal.gate || seal.pierced) continue;
          const distToGate = Math.hypot(seal.group.position.x - headX, seal.group.position.z - headZ);
          if (distToGate <= 2.25) {
            seal.pierced = true;
            seal.pierceAge = 0;
            seal.flash = 1.2;
            spawnSparks(seal.group.position.x, seal.group.position.z, seal.color || '#ffe066', 10);
            spawnRingVfx(seal.group.position.x, seal.group.position.z, dragon.isStudioPreview ? 1.6 : 2.3, seal.color || '#ffe066', 0.28);
            state.shake = Math.max(state.shake, 0.28);
          }
        }

        // Golden plasma wake sparks along flight path
        dragon.wakeTimer = (dragon.wakeTimer || 0) + dt;
        if (dragon.wakeTimer >= 0.075 && t < 0.96) {
          dragon.wakeTimer = 0;
          spawnSparks(curX, curZ, '#ffe066', 3);
        }
      } else {
        dragon.group.rotation.z = Math.sin(dragon.elapsed * 5.2) * 0.025;
        dragon.group.scale.setScalar(dragon.baseScale * (0.18 + grow * 0.82));
        for (let j = 0; j < dragon.mats.length; j++) dragon.mats[j].opacity = fade * [0.2, 0.98, 0.2][j];
      }

      if (dragon.elapsed >= dragon.life) {
        scene.remove(dragon.group);
        dragon.geos.forEach(g => g.dispose());
        dragon.mats.forEach(m => m.dispose());
        emperorDragonEffects.splice(i, 1);
      }
    }

    // Update Managed 3D GLSL Shader VFX Pool (Combat & Studio!)
    for (let i = shaderVfxPool.length - 1; i >= 0; i--) {
      const sv = shaderVfxPool[i];
      sv.age += dt;
      const t = clamp(sv.age / sv.life, 0, 1);
      if (sv.update) sv.update(dt, sv.age, t);
      if (sv.age >= sv.life) {
        scene.remove(sv.obj);
        sv.geos.forEach(g => g.dispose());
        sv.mats.forEach(m => m.dispose());
        shaderVfxPool.splice(i, 1);
      }
    }

    for (let i = fallingSpears.length - 1; i >= 0; i--) {
      const sp = fallingSpears[i];
      sp.elapsed += dt;
      if (sp.elapsed < sp.fallTime) {
        const t = sp.elapsed / sp.fallTime;
        const ease = t * t * t; // Accelerating skyfall plunge!
        sp.group.position.y = sp.startY * (1 - ease);
      } else {
        sp.group.position.y = 0;
        if (!sp.impacted) {
          sp.impacted = true;
          if (sp.onImpact) sp.onImpact();
        }
        const holdT = (sp.elapsed - sp.fallTime) / sp.holdTime;
        const fade = holdT < 0.6 ? 1 : clamp(1 - (holdT - 0.6) / 0.4, 0, 1);
        for (const m of sp.mats) m.opacity = fade * 0.94;
        if (holdT >= 1) {
          scene.remove(sp.group);
          sp.geos.forEach(g => g.dispose());
          sp.mats.forEach(m => m.dispose());
          fallingSpears.splice(i, 1);
        }
      }
    }

    // Remove obsolete cleaveHalo visibility check
    cleaveHalo.visible = false;

    if (studioDummy.root.visible) {
      const breath = Math.sin(nowSec * 2.6);
      studioDummy.syncPose({
        sx: -(1 - breath * 0.012),
        sy: 1 + breath * 0.025,
        rimOpacity: 0.22 + breath * 0.06
      });
    }

    // Update Enemies (with real projected cast shadows, walk waddle & Boss backlight rim!)
    for (const e of enemies) {
      e.visualFlip += (e.facingSign - e.visualFlip) * (1 - Math.exp(-dt * 18));
      const ef = Math.abs(e.visualFlip) < 0.1 ? (e.facingSign >= 0 ? 0.1 : -0.1) : e.visualFlip;
      const bank = sprites.enemies[e.kind] || (e.isBoss ? sprites.enemies.boss : sprites.enemies.grunt);
      let tex;
      if (e.isBoss) {
        if (e.weakened) tex = bank.weakened || bank.idle;
        else if (isPhantomKind(e.kind) && e.bossPose && bank[e.bossPose]) tex = bank[e.bossPose];
        else tex = e.state === 'windup' ? bank.windup : bank.idle;
      } else {
        tex = e.state === 'windup' ? bank.windup : bank.idle;
      }
      e.rig.setTexture(tex);
      e.rig.root.position.set(e.x, 0, e.z);
      const phase = nowSec * 10 + e.x * 0.7;
      const bob = e.state === 'move' ? Math.abs(Math.sin(phase)) * 0.1 : 0;
      const waddleZ = e.state === 'move' ? Math.sin(phase) * (e.isBoss ? 0.04 : 0.065) : 0;
      const sqX = 1 + e.squash * 0.35, sqY = 1 - e.squash * 0.25;
      const pulse = (e.state === 'windup' || e.weakened) ? 1 + Math.sin(nowSec * 24) * 0.045 : 1;
      e.rig.syncPose({
        y: bob,
        sx: ef * sqX * pulse,
        sy: sqY * pulse,
        rotZ: waddleZ,
        flash: e.flashTimer > 0 ? 0.95 : 0,
        rimOpacity: e.state === 'windup' ? 0.48 : e.weakened ? 0.14 : 0.26,
        jumpY: bob
      });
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
                if (bm.isThunderAxe) applyEnemyShock(e, 5.0);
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
                if (Math.hypot(e.x - bm.x, e.z - bm.z) <= bm.hitRadius * (bm.isThunderAxe ? 2.1 : 1.3) + e.radius) {
                  if (bm.isThunderAxe && !e.isBoss) {
                    const pd = Math.hypot(bm.x - e.x, bm.z - e.z) || 1;
                    e.x += ((bm.x - e.x) / pd) * Math.min(pd * 0.45, 1.35);
                    e.z += ((bm.z - e.z) / pd) * Math.min(pd * 0.45, 1.35);
                    World.resolveCollision(e, e.radius * 0.7, arena);
                    applyEnemyShock(e, 5.0);
                  }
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
                if (bm.isThunderAxe && !e.isBoss) {
                  const px = tx - e.x, pz = tz - e.z;
                  const pd = Math.hypot(px, pz) || 1;
                  const pull = Math.min(Math.max(0, pd - 1.6), 4.2);
                  e.x += (px / pd) * pull;
                  e.z += (pz / pd) * pull;
                  World.resolveCollision(e, e.radius * 0.7, arena);
                  applyEnemyShock(e, 5.0);
                }
                damageEnemy(e, (34 + bmRank * 8) * pm, -2.5, true, false, false, bm.isPassiveRing ? 'passive' : 'skillE');
                if (bmRank >= 3) { spawnRingVfx(e.x, e.z, 2.2, '#ffe066', 0.26); addEnergy(4); }
                sfx.hit(true);
              }
            }
          }
          if (dist < 1.0 || bm.timer > 2.2) {
            spawnRingVfx(tx, tz, 1.15, '#ffe078', 0.2);
            sfx.boomerangCatch();
            if (bm.chainOuter) scene.remove(bm.chainOuter);
            if (bm.chainCore) scene.remove(bm.chainCore);
            scene.remove(bm.group); bm.geos.forEach(g => g.dispose()); bm.mats.forEach(m => m.dispose());
            boomerangs.splice(i, 1);
            continue;
          }
        }
        if (b && b.artFlags && b.artFlags.trailFire && !bm.studioPreview) {
          bm.trailTick = (bm.trailTick || 0) - dt;
          if (bm.trailTick <= 0) {
            bm.trailTick = 0.16;
            spawnBurnZone(bm.x, bm.z, 1.6, 2.4);
          }
        }
        bm.group.position.set(bm.x, 0.92, bm.z);
        if (bm.chainOuter && bm.chainCore) {
          const sx = bm.studioPreview ? 0 : state.player.x;
          const sz = bm.studioPreview ? 0 : state.player.z;
          const p1 = bm.chainOuter.geometry.attributes.position.array;
          const p2 = bm.chainCore.geometry.attributes.position.array;
          const segs = 12;
          for (let s = 0; s <= segs; s++) {
            const f = s / segs;
            const env = Math.sin(f * Math.PI);
            const jx = (s === 0 || s === segs) ? 0 : (Math.random() - 0.5) * 0.45 * env;
            const jy = (s === 0 || s === segs) ? 0 : (Math.random() - 0.5) * 0.35 * env;
            const jz = (s === 0 || s === segs) ? 0 : (Math.random() - 0.5) * 0.45 * env;
            const lx = sx + (bm.x - sx) * f;
            const ly = 1.08 + (0.92 - 1.08) * f;
            const lz = sz + (bm.z - sz) * f;
            p1[s * 3] = lx + jx; p1[s * 3 + 1] = ly + jy; p1[s * 3 + 2] = lz + jz;
            p2[s * 3] = lx + jx * 0.45; p2[s * 3 + 1] = ly + jy * 0.45; p2[s * 3 + 2] = lz + jz * 0.45;
          }
          bm.chainOuter.geometry.attributes.position.needsUpdate = true;
          bm.chainCore.geometry.attributes.position.needsUpdate = true;
        }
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
        if (v.noSpin) { /* keep directional travel orientation */ }
        else if (v.isStarSpark) v.mesh.rotation.z += dt * 6;
        else { v.mesh.rotation.x += dt * 9; v.mesh.rotation.y += dt * 7; }
      } else {
        if (v.animate) v.animate(t);
        if (v.spinSpeed) v.mesh.rotation.y += v.spinSpeed * dt;
        if (v.spinZ) v.mesh.rotation.z += v.spinZ * dt;
        const sc = v.scaleStart + (v.scaleEnd - v.scaleStart) * (1 - Math.pow(1 - t, 3));
        v.mesh.scale.setScalar(sc);
      }
      for (let j = 0; j < v.mats.length; j++) {
        const m = v.mats[j];
        if (v.isSealCard) {
          const opacity = v.sealOpacities?.[j] ?? v.sealOpacity ?? 0.96;
          m.opacity = t < 0.72 ? opacity : ((1 - t) / 0.28) * opacity;
        } else {
          m.opacity = (1 - t) * (v.fadeOpacities?.[j] ?? v.fadeOpacity ?? 0.92);
        }
      }
      if (v.life <= 0) {
        scene.remove(v.mesh);
        if (v.poolKey) {
          releasePooledFx(v);
        } else {
          v.geos.forEach(g => g.dispose());
          v.mats.forEach(m => m.dispose());
        }
        vfxList.splice(i, 1);
      }
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      const a = afterimages[i];
      a.life -= dt;
      a.mat.opacity = Math.max(0, (a.life / a.maxLife) * 0.56);
      if (a.life <= 0) {
        scene.remove(a.mesh);
        if (a.poolKey) {
          releasePooledFx(a);
        } else {
          if (a.geo && a.geo !== sharedAfterimageGeo) a.geo.dispose();
          a.mat.dispose();
        }
        afterimages.splice(i, 1);
      }
    }

    // Decoupled Smooth Camera Follow + Shake (eliminates jarring snaps during Fengying multi-blinks!)
    state.shake = Math.max(0, state.shake - dt * 2.4);
    const shakeX = (Math.random() - 0.5) * state.shake * 0.65;
    const shakeY = (Math.random() - 0.5) * state.shake * 0.45;
    if (state.camFocus.softTimer > 0) state.camFocus.softTimer = Math.max(0, state.camFocus.softTimer - dt);

    const isPortraitPlay = camera.aspect < 0.85;
    let camDist = isPortraitPlay ? 15.8 : 13.6;
    let pitchRad = ((isPortraitPlay ? 52 : 50) * Math.PI) / 180;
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

    if (arena && World.updateObstacleOcclusion && state.mode !== 'studio') {
      World.updateObstacleOcclusion(arena, focusX, focusZ, dt);
    }

    renderer.render(scene, camera);

    // Draw Tactical Radar Minimap during gameplay (cached node + 10Hz throttle, change-only hidden write)
    if (!minimapWrapEl) minimapWrapEl = $('minimap-wrap');
    if (minimapWrapEl) {
      const mmHidden = state.mode !== 'playing' && state.mode !== 'paused' && state.mode !== 'upgrade' && state.mode !== 'recipe';
      if (minimapWrapEl.hidden !== mmHidden) minimapWrapEl.hidden = mmHidden;
      minimapAcc += dt;
      if (!mmHidden && minimapAcc >= 0.1) {
        minimapAcc = 0;
        World.drawMinimap(minimapCanvas, arena, state.player, heroCfg().accentColor, enemies, rifts, chests);
      }
    }

    // Stage viewport size: cached & refreshed on resize (uses .stage-root so mobile soft-landscape projects accurately!)
    const vw = stageSizeCache.w || window.innerWidth;
    const vh = stageSizeCache.h || window.innerHeight;

    // Low-HP Danger Vignette (pulses gently when <= 28% HP during active play; write only on change)
    if (lowHpVignette) {
      const vgHidden = !(state.mode === 'playing' && state.hp > 0 && state.hp / state.maxHp <= 0.28);
      if (lowHpVignette.hidden !== vgHidden) lowHpVignette.hidden = vgHidden;
    }

    // World-Space Compact HP Bars & Off-Screen Edge Tactical Pointers (隔帧更新，减少每帧 DOM 写入)
    if ((visFrameIdx++ & 1) === 0) {
    if (state.mode === 'playing' || state.mode === 'paused') {
      hpBarView.idx = 0;
      hpBarView.vw = vw;
      hpBarView.vh = vh;

      for (const e of enemies) {
        if (e.hp <= 0 || e.isBoss) continue;
        if (e.isElite) {
          drawWorldHpBar(e.x, e.rig.baseHeight * 1.48, e.z, e.hp / e.maxHp, e.weakened ? 'is-weakened' : 'is-elite', e.weakened ? '虚弱 · 靠近封印' : (e.eliteName || '精英异能兽'));
        } else if (e.kind === 'shielder' && (e.shieldHp > 0 || e.hp < e.maxHp)) {
          drawWorldHpBar(e.x, e.rig.baseHeight * 1.18, e.z, e.hp / e.maxHp, 'is-brute', e.shieldHp > 0 ? '岩盾' : '');
        } else if (e.kind === 'brute' && e.hp < e.maxHp) {
          drawWorldHpBar(e.x, e.rig.baseHeight * 1.15, e.z, e.hp / e.maxHp, 'is-brute', '');
        }
      }
      for (const r of rifts) {
        if (r.hp <= 0) continue;
        drawWorldHpBar(r.x, r.isTurret ? 2.55 : 3.05, r.z, r.hp / r.maxHp, 'is-rift', r.isTurret ? '暗影炮塔' : '影界裂隙');
      }
      if (fieldEvents) {
        for (const hb of fieldEvents.getHpBars()) {
          drawWorldHpBar(hb.x, hb.y, hb.z, hb.ratio, hb.cls, hb.tag);
        }
      }
      for (let i = hpBarView.idx; i < hpBarPool.length; i++) hpBarPool[i].el.hidden = true;

      // Off-Screen Edge Tactical Pointers (Boss > Elite > Rift > Chest > Field Powerup)
      ptrView.idx = 0;
      ptrView.vw = vw;
      ptrView.vh = vh;
      const padX = Math.min(54, vw * 0.08);
      const padTop = Math.min(82, vh * 0.14);
      const padBot = Math.min(86, vh * 0.15);
      ptrView.cx = vw * 0.5;
      ptrView.cy = vh * 0.5;
      ptrView.padX = padX;
      ptrView.padTop = padTop;
      ptrView.padBot = padBot;
      ptrView.halfW = Math.max(40, vw * 0.5 - padX);
      ptrView.halfH = Math.max(40, vh * 0.5 - Math.max(padTop, padBot));
      ptrView.px = p.x;
      ptrView.pz = p.z;

      if (state.bossRef && state.bossRef.hp > 0) {
        const bTag = state.bossRef.weakened ? '封!' : (state.bossRef.kind === 'jiewang' ? '界王' : state.bossRef.kind === 'dark_yanlong' ? '暗龙' : (state.bossRef.kind.indexOf('trial_') === 0 ? bossSpec(state.bossRef.kind).name.slice(0, 2) : '魔兽'));
        drawOffscreenPointer(state.bossRef.x, state.bossRef.z, bTag, state.bossRef.weakened ? 'ep-gold' : 'ep-boss');
      }
      for (const e of enemies) {
        if (e.hp > 0 && e.isElite) {
          drawOffscreenPointer(e.x, e.z, e.weakened ? '封!' : '精英', e.weakened ? 'ep-gold' : 'ep-elite');
        }
      }
      for (const r of rifts) {
        if (r.hp > 0) drawOffscreenPointer(r.x, r.z, r.isTurret ? '炮塔' : '裂隙', 'ep-rift');
      }
      for (const ch of chests) {
        drawOffscreenPointer(ch.x, ch.z, '宝箱', 'ep-chest');
      }
      for (const fi of fieldItems) {
        drawOffscreenPointer(fi.x, fi.z, fi.kind === 'zen' ? '禅定' : '磁吸', 'ep-item');
      }
      if (fieldEvents) {
        for (const mk of fieldEvents.getEdgeMarkers()) {
          drawOffscreenPointer(mk.x, mk.z, mk.label, mk.cls);
        }
      }
      for (let i = ptrView.idx; i < offscreenPool.length; i++) offscreenPool[i].el.hidden = true;
    } else {
      for (const bar of hpBarPool) bar.el.hidden = true;
      for (const ptr of offscreenPool) ptr.el.hidden = true;
    }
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

    updateToastQueue(dt);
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

    // Solar Overclock HUD (太阳光影超频)
    const statsNow = getStats();
    const solarPct = Math.round(clamp(state.solar || 0, 0, 100));
    if ($('solar-fill')) $('solar-fill').style.width = `${solarPct}%`;
    if ($('solar-text')) $('solar-text').textContent = state.emperorActive ? '帝皇极光' : (statsNow.isOverclocked ? `${solarPct}% · 强光` : `${solarPct}%`);
    if ($('solar-label')) $('solar-label').textContent = state.emperorActive ? '五行极光' : (statsNow.isOverclocked ? '太阳光能 · 满溢' : '太阳光能');
    if ($('hero-hud-card')) {
      $('hero-hud-card').classList.toggle('is-overclocked', !!statsNow.isOverclocked);
      $('hero-hud-card').classList.toggle('is-emperor', !!state.emperorActive);
    }

    const secs = Math.floor(state.elapsed);
    const mm = Math.floor(secs / 60), ss = secs % 60;
    $('clock-time').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    if (state.runMode === 'trial') {
      const stNames = ['', '第一境·禅定身法', '第二境·乾坤破势', '第三境·宗师印证'];
      $('clock-meta').textContent = `${trialTierCfg().name} · ${stNames[state.trialStage] || '准备中'}`;
    } else if (state.bossSpawned && state.bossRef) {
      const bName = bossSpec(state.bossRef.kind).name;
      $('clock-meta').textContent = state.bossSealMode
        ? `按 R 封印${bName}！`
        : state.runMode === 'bossrush'
          ? `车轮战 ${state.bossRushIdx + 1}/3 · ${bName}`
          : `${bName}决战 · 杀 ${state.kills}`;
    } else if (state.runMode === 'bossrush') {
      $('clock-meta').textContent = `Boss 车轮战 · 按 1/2/3 配装`;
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
      const br = state.bossRef;
      $('boss-hp-fill').style.width = `${clamp(br.hp / br.maxHp, 0, 1) * 100}%`;
      const shieldEl = $('boss-shield-fill');
      if (shieldEl) {
        const sPct = br.phase2ShieldMax > 0 ? clamp(br.phase2ShieldHp / br.phase2ShieldMax, 0, 1) * 100 : 0;
        shieldEl.style.width = `${sPct}%`;
      }
      const staggerEl = $('boss-stagger-fill');
      if (staggerEl && br.maxStagger > 0) {
        const stPct = br.staggeredTimer > 0
          ? clamp(br.staggeredTimer / 3.5, 0, 1) * 100
          : clamp(br.stagger / br.maxStagger, 0, 1) * 100;
        staggerEl.style.width = `${stPct}%`;
      }
      const stLabel = $('boss-stagger-label');
      if (stLabel) {
        stLabel.textContent = br.staggeredTimer > 0
          ? `破韧易伤 ${br.staggeredTimer.toFixed(1)}s`
          : br.phase2ShieldHp > 0
            ? `护盾 ${Math.round(br.phase2ShieldHp)} · 韧性 ${Math.round(br.stagger)}/${br.maxStagger}`
            : `韧性 ${Math.round(br.stagger)}/${br.maxStagger}`;
      }
    }

    const dashSlot = $('slot-dash');
    const dashReady = p.dashMaxCharges > 1 ? (p.dashCharges > 0) : (p.dashCd <= 0.05);
    dashSlot.classList.toggle('on-cd', !dashReady);
    dashSlot.querySelector('.cd-mask').textContent = p.dashMaxCharges > 1
      ? (p.dashCharges > 0 ? `${p.dashCharges}层` : `${p.dashCd.toFixed(1)}s`)
      : (p.dashCd > 0.05 ? `${p.dashCd.toFixed(1)}s` : '');

    const boomSlot = $('slot-boom');
    boomSlot.classList.remove('is-locked');
    boomSlot.classList.toggle('on-cd', p.boomCd > 0.05);
    boomSlot.querySelector('.cd-mask').textContent = p.boomCd > 0.05 ? `${p.boomCd.toFixed(1)}s` : '';

    const punchSlot = $('slot-punch');
    punchSlot.classList.remove('is-locked');
    punchSlot.classList.toggle('on-cd', p.punchCd > 0.05);
    punchSlot.querySelector('.cd-mask').textContent = p.punchCd > 0.05 ? `${p.punchCd.toFixed(1)}s` : '';

    const ultSlot = $('slot-ult');
    const ultOnCd = (p.ultCd || 0) > 0.05 && !state.bossSealMode;
    const ultReady = state.energy >= state.maxEnergy && !ultOnCd;
    ultSlot.classList.toggle('is-ready', ultReady);
    ultSlot.classList.toggle('on-cd', !ultReady);
    ultSlot.querySelector('.cd-mask').textContent = ultReady
      ? ''
      : (ultOnCd && state.energy >= state.maxEnergy ? `${p.ultCd.toFixed(1)}s` : `${pct}%`);

    const ultRing = $('ult-ring-progress');
    if (ultRing) {
      const circ = 238.76;
      ultRing.style.strokeDashoffset = String(circ * (1 - clamp(state.energy / state.maxEnergy, 0, 1)));
    }
    syncBgmState();
  }

  // ---- Wire UI Buttons & Studio Controls ----
  document.querySelectorAll('[data-hero]').forEach(btn => {
    btn.addEventListener('click', () => { ensureAudio(); selectHero(btn.dataset.hero); sfx.crystal(4); });
  });
  document.querySelectorAll('[data-run-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      ensureAudio();
      state.runMode = btn.dataset.runMode;
      if (state.runMode !== 'trial') state.lastNonTrialMode = state.runMode;
      document.querySelectorAll('[data-run-mode]').forEach(b => b.classList.toggle('is-selected', b === btn));
      renderTrialTierStrip();
      syncLobbyStartCta();
      sfx.crystal(3);
    });
  });

  // Mobile floating joystick, portrait rotate prompt, and circular Ultimate ring are handled cleanly by src/mobile.js
  document.querySelectorAll('[data-studio-hero]').forEach(btn => {
    btn.addEventListener('click', () => { ensureAudio(); selectHero(btn.dataset.studioHero); sfx.crystal(4); });
  });

  // ---- ERP Satellite Orbital Beam + Floating Light-Shadow Stone Henshin Cutscene ----
  const HENSHIN_PROFILES = {
    yanlong:  { glyph: '火', stone: '火影石 · 光影共鸣', callout: '炎 龙 铠 甲 · 合 体 ！', sub: 'ERP SATELLITE PROJECTION // FLAME DRAGON ON', c1: '#ff5232', c2: '#fb923c' },
    fengying: { glyph: '木', stone: '木影石 · 苍穹共鸣', callout: '风 鹰 铠 甲 · 合 体 ！', sub: 'ERP SATELLITE PROJECTION // WIND EAGLE ON', c1: '#22c55e', c2: '#38bdf8' },
    heixi:    { glyph: '水', stone: '水影石 · 怒涛共鸣', callout: '黑 犀 铠 甲 · 合 体 ！', sub: 'ERP SATELLITE PROJECTION // BLACK RHINO ON', c1: '#38bdf8', c2: '#6366f1' },
    dihu:     { glyph: '土', stone: '土影石 · 裂地共鸣', callout: '地 虎 铠 甲 · 合 体 ！', sub: 'ERP SATELLITE PROJECTION // EARTH TIGER ON', c1: '#f59e0b', c2: '#ef4444' },
    xueao:    { glyph: '金', stone: '金影石 · 雷霆共鸣', callout: '雪 獒 铠 甲 · 合 体 ！', sub: 'ERP SATELLITE PROJECTION // SNOW MASTIFF ON', c1: '#e2e8f0', c2: '#38bdf8' },
    emperor:  { glyph: '帝', stone: '五行光影石 · 天道共鸣', callout: '帝 皇 铠 甲 · 终 极 合 体 ！', sub: 'ERP SATELLITE // FIVE-ELEMENT EMPEROR ON', c1: '#ffd866', c2: '#f97316' }
  };

  let henshinPlaying = false;
  function playHenshinAndStart(onDone) {
    const ov = $('henshin-overlay');
    if (!ov || henshinPlaying) {
      if (!henshinPlaying && typeof onDone === 'function') onDone();
      return;
    }
    henshinPlaying = true;
    const cfg = heroCfg();
    const prof = HENSHIN_PROFILES[cfg.id] || HENSHIN_PROFILES.yanlong;
    const ar = arenaCfg();

    ov.style.setProperty('--henshin-c1', prof.c1);
    ov.style.setProperty('--henshin-c2', prof.c2);
    if ($('henshin-sat-code')) $('henshin-sat-code').textContent = `ERP-SAT // TARGET: ${(ar.stageNo || 'SECTOR').toUpperCase()} · LOCK 100%`;
    if ($('henshin-sat-sub')) $('henshin-sat-sub').textContent = `${prof.stone.split(' · ')[0]}能量通道已开启 · 准备卫星光柱投射`;
    if ($('henshin-stone-glyph')) $('henshin-stone-glyph').textContent = prof.glyph;
    if ($('henshin-stone-name')) $('henshin-stone-name').textContent = prof.stone;
    if ($('henshin-hero-img')) $('henshin-hero-img').src = heroArtUrl(cfg.id);
    if ($('henshin-callout-sub')) $('henshin-callout-sub').textContent = prof.sub;
    if ($('henshin-callout-title')) $('henshin-callout-title').textContent = prof.callout;

    ov.classList.remove('phase-beam', 'phase-reveal');
    ov.hidden = false;
    ov.setAttribute('aria-hidden', 'false');
    void ov.offsetWidth; // force reflow so keyframes replay cleanly
    sfx.henshinLock();

    const startedAt = performance.now();
    const timers = [];
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(id => clearTimeout(id));
      window.removeEventListener('keydown', onKeySkip, true);
      ov.removeEventListener('click', onClickSkip);
      if ($('btn-henshin-skip')) $('btn-henshin-skip').removeEventListener('click', onBtnSkip);
      ov.classList.remove('phase-beam', 'phase-reveal');
      ov.hidden = true;
      ov.setAttribute('aria-hidden', 'true');
      henshinPlaying = false;
      if (typeof onDone === 'function') onDone();
    };

    const onKeySkip = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };
    const onBtnSkip = (e) => {
      e.stopPropagation();
      finish();
    };
    const onClickSkip = () => {
      if (performance.now() - startedAt > 220) finish();
    };

    window.addEventListener('keydown', onKeySkip, true);
    ov.addEventListener('click', onClickSkip);
    if ($('btn-henshin-skip')) $('btn-henshin-skip').addEventListener('click', onBtnSkip);

    timers.push(setTimeout(() => {
      if (finished) return;
      ov.classList.add('phase-beam');
      if ($('henshin-sat-sub')) $('henshin-sat-sub').textContent = 'ERP 卫星高能光柱投射中 · 铠甲粒子武装重构';
      sfx.henshinBeam();
    }, 520));

    timers.push(setTimeout(() => {
      if (finished) return;
      ov.classList.add('phase-reveal');
      sfx.henshinComplete(cfg.id);
    }, 1180));

    timers.push(setTimeout(() => {
      finish();
    }, 2050));
  }

  function launchSelectedMission() {
    ensureAudio();
    const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, state.heroId) : { unlocked: true };
    if (!lockInfo.unlocked) {
      showToast(lockInfo.reason || '该铠甲尚未解锁，请先完成血脉试炼与光影石争夺！', 3.0);
      openBaseModal('add');
      return;
    }
    const targetArena = save.selectedArena || 'plaza';
    if (!isArenaUnlockedNow(targetArena)) {
      const ar = Base.ARENAS.find(a => a.id === targetArena);
      showToast((ar && ar.unlockReq) || '当前战场尚未解锁，请先通关前置章节！', 2.8);
      return;
    }
    const mapOv = $('map-select-overlay');
    if (mapOv) mapOv.hidden = true;
    playHenshinAndStart(() => resetRun('playing'));
  }

  function proceedToMapSelect() {
    ensureAudio();
    const lockInfo = Base.getHeroUnlockState ? Base.getHeroUnlockState(save, state.heroId) : { unlocked: true };
    if (!lockInfo.unlocked) {
      showToast(lockInfo.reason || '该铠甲尚未解锁，请先完成血脉试炼与光影石争夺！', 3.0);
      openBaseModal('add');
      return;
    }
    const mapOv = $('map-select-overlay');
    if (mapOv) {
      renderMapSelectOverlay();
      mapOv.hidden = false;
      sfx.crystal(3);
    } else {
      launchSelectedMission();
    }
  }

  $('btn-start-play').addEventListener('click', proceedToMapSelect);
  if ($('btn-map-launch')) $('btn-map-launch').addEventListener('click', launchSelectedMission);
  window.addEventListener('armor:open-map-select', () => {
    renderMapSelectOverlay();
  });
  if ($('btn-dev-unlock-all')) {
    $('btn-dev-unlock-all').addEventListener('click', () => {
      ensureAudio();
      const on = Base.toggleDevUnlockAll(save);
      renderHeroStrip();
      renderHeroPreview(heroCfg());
      renderArenaStrip();
      renderMapSelectOverlay();
      syncLobbyStartCta();
      renderBasePanels();
      showToast(on ? '【开发测试】已一键全解锁五行血脉、光影石、全部战场与帝皇侠！' : '【开发测试】已恢复真实存档解锁进度。', 2.6);
      sfx.crystal(5);
    });
  }
  if ($('btn-start-skills')) $('btn-start-skills').addEventListener('click', () => { ensureAudio(); openBaseModal('add'); });
  $('btn-start-base').addEventListener('click', () => { ensureAudio(); openBaseModal('bestiary'); });
  $('btn-start-studio').addEventListener('click', () => { ensureAudio(); enterStudio(); });
  $('btn-replay').addEventListener('click', () => { ensureAudio(); resetRun('playing'); });
  if ($('btn-result-menu')) $('btn-result-menu').addEventListener('click', () => { ensureAudio(); resetRun('menu'); });
  $('btn-result-base').addEventListener('click', () => { ensureAudio(); openBaseModal('add'); });
  $('btn-result-studio').addEventListener('click', () => { ensureAudio(); enterStudio(); });
  $('btn-base').addEventListener('click', () => { ensureAudio(); if (state.mode === 'base') closeBaseModal(); else openBaseModal('add'); });
  $('btn-base-close').addEventListener('click', closeBaseModal);
  document.querySelectorAll('[data-base-tab]').forEach(btn => {
    btn.addEventListener('click', () => setBaseTab(btn.dataset.baseTab));
  });
  $('btn-control-mode').addEventListener('click', () => setControlMode(state.controlMode === 'auto' ? 'manual' : 'auto'));
  $('btn-studio').addEventListener('click', () => { if (state.mode === 'studio') resetRun('playing'); else enterStudio(); });
  let restartArmedUntil = 0;
  $('btn-restart').addEventListener('click', () => {
    if (state.mode === 'playing' && performance.now() > restartArmedUntil) {
      restartArmedUntil = performance.now() + 3000;
      showToast('再点一次「重来」确认放弃本局', 2.6);
      return;
    }
    restartArmedUntil = 0;
    resetRun('playing');
  });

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
    state.player.squash = 0.22;
    state.player.lungeX = Math.cos(dir) * 0.26;
    if (state.heroId === 'emperor') {
      state.studio.slashStage = ((state.studio.slashStage || 0) + 1) % 3;
      const isFin = state.studio.slashStage === 2;
      spawnSlashVfx(0, 0, dir, isFin ? 5.2 : 4.5, isFin ? 2.8 : 2.2, isFin, '#ffd84a', '#ffffff');
      if (isFin) {
        spawnSlashVfx(0, 0, dir + 0.2, 5.5, 2.9, true, '#36dfa0', '#ffffff');
        spawnRingVfx(0, 0, 4.4, '#ffe066', 0.36);
        [-0.28, 0, 0.28].forEach((off, idx) => {
          const a = dir + off;
          const col = idx === 1 ? '#fff4b8' : idx === 0 ? '#42b8ff' : '#ff5238';
          const wGeo = new T.PlaneGeometry(idx === 1 ? 4.4 : 3.5, idx === 1 ? 4.4 : 3.5);
          const wMat = new T.MeshBasicMaterial({
            map: vfxTex ? vfxTex.slashArc : null,
            color: col, transparent: true, opacity: 0.96, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
          });
          const g = new T.Group();
          g.position.set(Math.cos(a) * 0.9, 0.82, Math.sin(a) * 0.9);
          g.rotation.y = -a;
          const m = new T.Mesh(wGeo, wMat);
          m.rotation.x = -Math.PI / 2;
          g.add(m);
          scene.add(g);
          vfxList.push({ mesh: g, vx: Math.cos(a) * 14.5, vy: 0, vz: Math.sin(a) * 14.5, gravity: 0, life: 0.48, maxLife: 0.48, noSpin: true, geos: [wGeo], mats: [wMat] });
        });
      } else {
        spawnSlashVfx(0, 0, dir - 0.14, 4.1, 2.0, false, '#fff4b8', '#ffffff');
      }
      spawnSparks(Math.cos(dir) * 1.8, 0, '#fff7c2', 10);
      heroGlow.intensity = 9.5; sfx.slash(state.studio.slashStage);
      return;
    }
    if (state.heroId === 'heixi') spawnLinearThrustVfx(0, 0, dir, 5.2, 1.4, '#45c8ff', '#ffffad');
    else if (state.heroId === 'dihu') {
      spawnClawCrossVfx(0, 0, dir, 4.2, '#ffc145');
      detonateAllEarthFissures(52, true);
    } else if (state.heroId === 'xueao') {
      spawnSlashVfx(0, 0, dir, 4.5, 3.6, true, '#ffe570', '#ffffff');
      spawnFirePillarVfx(Math.cos(dir) * 2.4, 0, 1.5, '#ffe570', '#ffffff');
    } else spawnSlashVfx(0, 0, dir, 3.8, 2.2, true);
    heroGlow.intensity = 6; sfx.slash(2);
  });
  $('studio-boom').addEventListener('click', () => {
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    state.studio.pose = state.heroId === 'yanlong' ? 'attack' : state.heroId === 'xueao' ? 'punch' : 'bow';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === state.studio.pose));
    if (state.heroId === 'emperor') {
      state.studio.emperorShieldTimer = 1.25;
      heroGlow.intensity = 10.5;
      spawnEmperorBaguaDomain(0, 0, 4.6, 0.85);
      spawnEmperorRunicRing(0, 0, 1.2, 5.0, '#f5b82e', 0.44, 5.0, 0.12, true);
      spawnSparks(0, 0, '#ffd84a', 14);
      sfx.emperorShield();
      // Mid-dome reflected aurora sword-wave preview + grand 5-element sword-wave volley on shield end!
      scheduleCinematic(0.45, () => {
        const tx = studioDummy.root.visible ? studioDummy.root.position.x : Math.cos(dir) * 5.2;
        const tz = studioDummy.root.visible ? studioDummy.root.position.z : 0;
        spawnEmperorShieldShard(Math.cos(dir) * 2.2, 0, tx, tz, '#f5b82e');
        spawnEmperorRunicRing(tx, tz, 0.5, 2.0, '#f5b82e', 0.32, 5.0, 0.11, true);
        sfx.emperorLaser();
      }, true);
      scheduleCinematic(1.18, () => {
        fireEmperorShieldVolley(0, 0, true, 3);
      }, true);
      return;
    }
    if (state.heroId === 'heixi') spawnRingVfx(0, 0, 5.2, '#45c8ff', 0.45);
    else if (state.heroId === 'dihu') {
      spawnClawCrossVfx(0, 0, dir, 4.8, '#ffc145');
      spawnClawCrossVfx(Math.cos(dir) * 0.45, 0, dir, 3.8, '#fff6b8');
      spawnEarthFissure(Math.cos(dir) * 2.4, 0, 2.6, 6.0, true);
    } else if (state.heroId === 'xueao') {
      spawnRingVfx(0, 0, 4.6, '#ffe570', 0.42);
      launchBoomerang(0, 0, dir, 1, true, 'thunderAxe');
    } else launchBoomerang(0, 0, dir, 1, true, state.heroId === 'fengying');
    sfx.boomerangThrow();
  });
  $('studio-punch').addEventListener('click', () => {
    state.studio.pose = 'punch';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'punch'));
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    if (state.heroId === 'emperor') {
      executeEmperorHalberdSkyfall(0, 0, dir, true);
      return;
    }
    if (state.heroId === 'dihu') {
      spawnFissureCanyonVfx(0, 0, dir, 8.2, 3.2);
      spawnEarthSpikeVfx(Math.cos(dir) * 2.2, 0, 1.0);
      spawnEarthSpikeVfx(Math.cos(dir) * 4.4, 0, 1.12);
      detonateAllEarthFissures(64, true);
    } else if (state.heroId === 'heixi') {
      spawnLinearThrustVfx(0, 0, dir, 6.8, 1.8, '#45c8ff', '#ffffb8');
      spawnFirePillarVfx(Math.cos(dir) * 3.8, 0, 1.9, '#45b8ff', '#e8fbff');
    } else if (state.heroId === 'xueao') {
      spawnAfterimage(0, 0, state.studio.facingSign, heroTex('punch'));
      spawnSlashVfx(Math.cos(dir) * 1.4, 0, dir, 5.4, 2.4, true, '#ffe570', '#ffffff');
      spawnFirePillarVfx(Math.cos(dir) * 2.8, 0, 2.0, '#ffe570', '#ffffff');
      spawnRingVfx(Math.cos(dir) * 1.6, 0, 4.2, '#ffe570', 0.36);
    } else spawnFlamePunchVfx(0, 0, dir, true);
    heroGlow.intensity = 7.2; sfx.flamePunch();
  });
  $('studio-bow-fire').addEventListener('click', () => {
    const dir = state.studio.facingSign > 0 ? 0 : Math.PI;
    if (state.heroId === 'emperor') {
      // Studio preview of Emperor Space: 光影折跃 (Gold-Lightning Warp Beam + Origin Taiji + Starburst!)
      state.studio.pose = 'run';
      document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'run'));
      const sx = -Math.cos(dir) * 3.0, ex = Math.cos(dir) * 3.8;
      spawnEmperorBaguaDomain(sx, 0, 2.5, 0.62);
      spawnAfterimage(sx, 0, state.studio.facingSign, heroTex('attack'));
        spawnEmperorWarpTrail(sx, 0, ex, 0, state.studio.facingSign);
      spawnRingVfx(ex, 0, 2.5, '#d7ad55', 0.32);
      spawnSparks(ex, 0, '#fff0b4', 9);
      heroGlow.intensity = 10.2;
      sfx.dash();
      return;
    }
    if (state.heroId === 'dihu') {
      // Studio preview of Dihu Space: 腾空虎跃高空下砸 + 留金色地裂纹！
      state.studio.pose = 'punch';
      document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'punch'));
      spawnRingVfx(0, 0, 2.0, '#ffc145', 0.28);
      sfx.dash();
      startDihuLeap(0, 0, 0.42, 3.5, () => {
        spawnEarthSpikeVfx(0, 0, 1.0);
        spawnEarthFissure(0, 0, 2.7, 6.0, true);
        spawnRingVfx(0, 0, 4.0, '#f5a623', 0.34);
        sfx.slam();
      });
      return;
    }
    if (state.heroId === 'xueao') {
      // Studio preview of Xueao Space: 霸体雷霆肩撞！
      state.studio.pose = 'punch';
      document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'punch'));
      spawnAfterimage(-Math.cos(dir) * 1.4, 0, state.studio.facingSign, heroTex('punch'));
      spawnRingVfx(0, 0, 2.8, '#ffe570', 0.30);
      spawnSparks(Math.cos(dir) * 1.2, 0, '#ffe570', 8);
      sfx.dash();
      return;
    }
    state.studio.pose = 'bow';
    document.querySelectorAll('[data-studio-pose]').forEach(b => b.classList.toggle('is-active', b.dataset.studioPose === 'bow'));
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
    if (state.heroId === 'emperor') {
      executeEmperorFiveSaintsUlt(0, 0, state.studio.facingSign, true);
      return;
    }
    spawnSealFloorVfx(0, 0, 6.2);
    spawnSealCardVfx(0, 0, state.studio.facingSign);
    if (state.heroId === 'dihu') {
      detonateAllEarthFissures(85, true);
      spawnFissureCanyonVfx(0, 0, dir, 10.5, 4.2);
      spawnFissureCanyonVfx(0, 0, dir, 9.6, 2.2);
      spawnFirePillarVfx(Math.cos(dir) * 2.6, 0, 2.2, '#ff7b24', '#fff6b8');
      spawnEarthSpikeVfx(Math.cos(dir) * 4.8, 0, 1.2);
    } else if (state.heroId === 'xueao') {
      spawnFirePillarVfx(Math.cos(dir) * 2.8, -1.2, 1.9, '#ffe570', '#ffffff');
      spawnFirePillarVfx(Math.cos(dir) * 4.2, 1.2, 1.9, '#ffe570', '#ffffff');
      spawnSkyAxeCleaveVfx(0, 0, dir, 10.5, 4.4);
      spawnSkyAxeCleaveVfx(0, 0, dir + Math.PI / 2, 8.2, 3.0);
    } else if (state.heroId === 'heixi') {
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
    { key: 'shenshan_master', label: '宗师：神山老人', scale: 0.72 },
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
    // 刷新缓存的舞台尺寸（软横屏下舞台尺寸与窗口不同，供 HUD 投影/血条定位使用）
    stageSizeCache.w = (stageRoot && stageRoot.clientWidth) || w;
    stageSizeCache.h = (stageRoot && stageRoot.clientHeight) || h;
    if (state.mode === 'upgrade') scheduleUpgradeCardFit();
  }

  window.addEventListener('resize', handleResize);
  handleResize();

  // ---- Initialize Pack B: 神山试炼碑 & Arena Destructible Props (0-Popup!) ----
  if (window.ArmorFieldEvents) {
    fieldEvents = window.ArmorFieldEvents.createFieldEvents({
      scene, World,
      getArena: () => arena,
      getArenaId: () => currentArenaThemeId || save.selectedArena || 'plaza',
      getState: () => state,
      getEnemies: () => enemies,
      getProjectiles: () => projectiles,
      spawnRingVfx, spawnSparks, spawnBurnZone, spawnCrystal, spawnFloatText,
      triggerChainLightning, damageEnemy, spawnEnemy, spawnSwarmCluster,
      spawnShadowRift, addEnergy, showToast, triggerBanner,
      grantWheelCharge,
      grantStone(n = 1) {
        state.sealedStones += n;
        state.runStonesBanked = (state.runStonesBanked || 0) + n;
        save.stones += n;
        Base.writeSave(save);
        syncStoneDisplays();
      },
      sfx
    });
  }

  renderHeroStrip();
  selectHero('yanlong');
  renderArenaStrip();
  renderMapSelectOverlay();
  renderDifficultyStrip();
  renderTrialTierStrip();
  syncLobbyStartCta();
  syncStoneDisplays();
  syncAudioButtons();
  setControlMode('auto');
  if ($('btn-upgrade-reroll')) {
    $('btn-upgrade-reroll').addEventListener('click', () => {
      ensureAudio();
      rerollUpgradeCards();
    });
  }
  if ($('btn-upgrade-skip')) {
    $('btn-upgrade-skip').addEventListener('click', () => {
      ensureAudio();
      skipUpgradeCards();
    });
  }
  syncHud();

  // ---- 可选迷你性能浮层：仅 URL 带 ?perf=1 时显示（默认完全隐藏，方便手机端实测反馈卡顿） ----
  let perfOverlay = null;
  let perfState = null;
  function initPerfOverlay() {
    let on = false;
    try { on = new URLSearchParams(window.location.search).get('perf') === '1'; } catch { on = false; }
    if (!on) return;
    perfOverlay = document.createElement('div');
    perfOverlay.id = 'perf-overlay';
    perfOverlay.style.cssText = 'position:fixed;top:max(6px,env(safe-area-inset-top));left:max(6px,env(safe-area-inset-left));z-index:99999;pointer-events:none;padding:4px 8px;border-radius:6px;background:rgba(4,8,16,0.82);border:1px solid rgba(120,200,255,0.35);color:#c9f3ff;font:700 11px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;letter-spacing:0;text-align:left;';
    perfOverlay.textContent = 'perf…';
    document.body.appendChild(perfOverlay);
    perfState = { frames: 0, accum: 0, worst: 0, last: performance.now() };
  }
  function updatePerfOverlay(ts) {
    if (!perfOverlay) return;
    const st = perfState;
    const d = ts - st.last;
    st.last = ts;
    if (d > 250) return; // 切后台/暂停回来不统计异常长帧
    st.frames++;
    st.accum += d;
    if (d > st.worst) st.worst = d;
    if (st.accum < 500) return;
    const fps = Math.round((st.frames * 1000) / st.accum);
    const avg = (st.accum / st.frames).toFixed(1);
    const worst = st.worst.toFixed(0);
    st.frames = 0; st.accum = 0; st.worst = 0;
    const heap = performance.memory && performance.memory.usedJSHeapSize
      ? ` · 堆 ${Math.round(performance.memory.usedJSHeapSize / 1048576)}MB` : '';
    const info = renderer.info && renderer.info.render ? renderer.info.render : null;
    perfOverlay.textContent = `FPS ${fps} · 帧 ${avg}ms (最慢 ${worst}ms)\n敌 ${enemies.length} · 敌方弹 ${projectiles.length} · 地面区 ${enemyHazards.length + burnZones.length}\nVFX ${vfxList.length} · 飘字 ${floaters.length} · 裂隙 ${rifts.length}${heap}\n绘制 ${info ? info.calls : 0} · 三角 ${info ? info.triangles : 0}`;
  }
  initPerfOverlay();

  let lastTs = performance.now();
  let hudSyncAccumulator = 0;
  function tick(ts) {
    if (document.hidden) {
      lastTs = ts;
      setTimeout(() => requestAnimationFrame(tick), 200);
      return;
    }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    updatePerfOverlay(ts);
    if (state.mode === 'playing') {
      updateCombat(dt);
      // HUD text and class writes are relatively expensive on mobile. Keep
      // the simulation at full frame rate while refreshing the DOM at 15 Hz.
      hudSyncAccumulator += dt;
      if (hudSyncAccumulator >= 1 / 15) {
        hudSyncAccumulator %= 1 / 15;
        syncHud();
      }
    } else {
      hudSyncAccumulator = 0;
    }
    updateVisuals(dt, ts / 1000);
    frameStamp++;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
