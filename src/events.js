(() => {
  'use strict';

  const T = window.THREE;
  if (!T) throw new Error('ArmorFieldEvents requires window.THREE');

  const PROP_SPECS = {
    plaza: {
      id: 'crystal_pillar',
      name: '光影能源晶柱',
      short: '晶柱',
      hp: 42,
      radius: 6.6,
      color: '#38bdf8',
      glow: '#7dd3fc',
      tip: '击碎晶柱引发 6.6m 电磁震晕，眩晕周围异能兽并回复 12% 必杀能量！'
    },
    harbor: {
      id: 'fuel_barrel',
      name: '高爆危化油桶',
      short: '油桶',
      hp: 36,
      radius: 7.2,
      color: '#ff5226',
      glow: '#fde047',
      tip: '引爆油桶轰出 7.2m 烈焰冲击波，并在地面留下一片 5 秒高温火海！'
    },
    shadow_realm: {
      id: 'void_core',
      name: '暗影逆转晶核',
      short: '晶核',
      hp: 45,
      radius: 8.0,
      color: '#c084fc',
      glow: '#ffe066',
      tip: '击碎逆转晶核清除周边弹幕、劈出连锁金雷并获得 6 秒极速狂潮！'
    }
  };

  function createFieldEvents(ctx) {
    const {
      scene, World, getArena, getArenaId, getState, getEnemies, getProjectiles,
      spawnRingVfx, spawnSparks, spawnBurnZone, spawnFloatText,
      triggerChainLightning, damageEnemy, addEnergy, showToast, triggerBanner,
      grantWheelCharge, sfx
    } = ctx;

    const props = [];
    let shrine = null;       // Active 3D 神山老人试炼碑
    let shrineSpawned = false;
    let propTimer = 11;
    let overloadTimer = 0;   // 保留给后续事件扩展：光影过载 (+35% 全伤, +15% 移速)
    let hasteBoostTimer = 0; // 6s 影界极速狂潮 (+25% 攻速/移速)

    function disposeGroup(g, geos, mats) {
      if (g) scene.remove(g);
      if (geos) geos.forEach(x => { if (x && x.dispose) x.dispose(); });
      if (mats) mats.forEach(x => { if (x && x.dispose) x.dispose(); });
    }

    function clearAll() {
      for (const pr of props) disposeGroup(pr.group, pr.geos, pr.mats);
      props.length = 0;
      if (shrine) { disposeGroup(shrine.group, shrine.geos, shrine.mats); shrine = null; }
      shrineSpawned = false;
      propTimer = 11;
      overloadTimer = 0;
      hasteBoostTimer = 0;
    }

    function getBuffs() {
      return {
        powerMult: overloadTimer > 0 ? 1.35 : 1.0,
        moveMult: (overloadTimer > 0 ? 1.15 : 1.0) * (hasteBoostTimer > 0 ? 1.2 : 1.0),
        hasteMult: hasteBoostTimer > 0 ? 0.8 : 1.0,
        overloadTimer,
        hasteBoostTimer
      };
    }

    // ---- 1. Arena-Specific Destructible Environmental Props ----
    function spawnArenaProp() {
      const arena = getArena();
      const state = getState();
      if (!arena || state.runMode === 'bossrush' || state.runMode === 'trial' || props.length >= 3) return;
      const spec = PROP_SPECS[getArenaId()] || PROP_SPECS.plaza;
      const pt = World.findClearSpawn(state.player.x, state.player.z, 7.5, 19, 1.8, arena);

      const group = new T.Group();
      group.position.set(pt.x, 0, pt.z);
      const geos = [];
      const mats = [];

      if (spec.id === 'fuel_barrel') {
        const cylGeo = new T.CylinderGeometry(0.56, 0.56, 1.32, 16);
        const cylMat = new T.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.7, metalness: 0.45, roughness: 0.35 });
        const cyl = new T.Mesh(cylGeo, cylMat);
        cyl.position.y = 0.68;
        group.add(cyl);
        const bandGeo = new T.CylinderGeometry(0.59, 0.59, 0.24, 16);
        const bandMat = new T.MeshBasicMaterial({ color: '#fde047' });
        const band = new T.Mesh(bandGeo, bandMat);
        band.position.y = 0.72;
        group.add(band);
        geos.push(cylGeo, bandGeo); mats.push(cylMat, bandMat);
      } else if (spec.id === 'void_core') {
        const octGeo = new T.OctahedronGeometry(0.72, 0);
        const octMat = new T.MeshStandardMaterial({ color: '#d8b4fe', emissive: '#9333ea', emissiveIntensity: 1.35, metalness: 0.5, roughness: 0.2 });
        const oct = new T.Mesh(octGeo, octMat);
        oct.position.y = 1.08;
        group.add(oct);
        geos.push(octGeo); mats.push(octMat);
      } else {
        const crysGeo = new T.ConeGeometry(0.54, 1.75, 6);
        const crysMat = new T.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 1.15, metalness: 0.35, roughness: 0.2 });
        const crys = new T.Mesh(crysGeo, crysMat);
        crys.position.y = 0.92;
        group.add(crys);
        geos.push(crysGeo); mats.push(crysMat);
      }

      const ringGeo = new T.RingGeometry(0.82, 1.06, 24);
      const ringMat = new T.MeshBasicMaterial({
        color: spec.glow, transparent: true, opacity: 0.75, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
      });
      const ring = new T.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      group.add(ring);
      geos.push(ringGeo); mats.push(ringMat);

      scene.add(group);
      props.push({
        spec, x: pt.x, z: pt.z, hp: spec.hp, maxHp: spec.hp,
        flash: 0, group, ring, geos, mats
      });
      spawnRingVfx(pt.x, pt.z, 2.2, spec.color, 0.32);
    }

    function detonateProp(pr) {
      const spec = pr.spec;
      const enemies = getEnemies();
      const projectiles = getProjectiles();
      spawnRingVfx(pr.x, pr.z, spec.radius, spec.color, 0.48);
      spawnRingVfx(pr.x, pr.z, spec.radius * 0.55, spec.glow, 0.36);
      spawnSparks(pr.x, pr.z, spec.glow, 16);
      sfx.slam();

      if (spec.id === 'fuel_barrel') {
        spawnBurnZone(pr.x, pr.z, 4.2, 5.2);
        spawnFloatText(pr.x, 2.3, pr.z, '油桶殉爆!', 'is-crit');
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - pr.x, e.z - pr.z) <= spec.radius + e.radius) {
            e.burnTimer = Math.max(e.burnTimer || 0, 4.0);
            damageEnemy(e, 95, 9.5, true, false, true, 'element');
          }
        }
      } else if (spec.id === 'void_core') {
        hasteBoostTimer = Math.max(hasteBoostTimer, 6.0);
        spawnFloatText(pr.x, 2.3, pr.z, '极速狂潮 6s!', 'is-heal');
        for (let j = projectiles.length - 1; j >= 0; j--) {
          if (Math.hypot(projectiles[j].x - pr.x, projectiles[j].z - pr.z) <= spec.radius) projectiles[j].life = 0;
        }
        triggerChainLightning(pr.x, pr.z, null, 5, 58);
      } else {
        addEnergy(12);
        spawnFloatText(pr.x, 2.3, pr.z, '电磁震晕! +12%能', 'is-heal');
        for (const e of enemies) {
          if (e.hp > 0 && Math.hypot(e.x - pr.x, e.z - pr.z) <= spec.radius + e.radius) {
            if (!e.isBoss) { e.state = 'recover'; e.stateTimer = Math.max(e.stateTimer, 2.2); }
            e.slowTimer = Math.max(e.slowTimer, 2.8);
            damageEnemy(e, 62, 6.5, true, false, true, 'element');
          }
        }
      }

      disposeGroup(pr.group, pr.geos, pr.mats);
      pr.hp = 0;
    }

    function hitPropsInRadius(x, z, radius, dmg = 25) {
      let hit = false;
      for (let i = props.length - 1; i >= 0; i--) {
        const pr = props[i];
        if (pr.hp <= 0) continue;
        if (Math.hypot(pr.x - x, pr.z - z) <= radius + 0.85) {
          pr.hp -= dmg;
          pr.flash = 0.1;
          hit = true;
          spawnSparks(pr.x, pr.z, pr.spec.glow, 4);
          if (pr.hp <= 0) {
            detonateProp(pr);
            props.splice(i, 1);
          }
        }
      }
      return hit;
    }

    // ---- 2. 神山老人「光影洗礼碑」（0 弹窗即时靠近领受）----
    function spawnShrine() {
      const state = getState();
      const arena = getArena();
      if (shrine || shrineSpawned || state.runMode === 'bossrush') return;
      shrineSpawned = true;
      const pt = World.findClearSpawn(state.player.x, state.player.z, 10, 18, 2.4, arena);

      const group = new T.Group();
      group.position.set(pt.x, 0, pt.z);
      const baseGeo = new T.CylinderGeometry(1.1, 1.35, 0.35, 8);
      const baseMat = new T.MeshStandardMaterial({ color: '#d4a72c', metalness: 0.65, roughness: 0.3 });
      const baseM = new T.Mesh(baseGeo, baseMat);
      baseM.position.y = 0.18;
      group.add(baseM);

      const slabGeo = new T.BoxGeometry(1.15, 2.3, 0.36);
      const slabMat = new T.MeshStandardMaterial({ color: '#1e293b', emissive: '#b45309', emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 });
      const slab = new T.Mesh(slabGeo, slabMat);
      slab.position.y = 1.45;
      group.add(slab);

      const haloGeo = new T.RingGeometry(1.4, 1.72, 32);
      const haloMat = new T.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
      const halo = new T.Mesh(haloGeo, haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.08;
      group.add(halo);

      const beamGeo = new T.CylinderGeometry(0.16, 0.62, 10, 16, 1, true);
      beamGeo.translate(0, 5, 0);
      const beamMat = new T.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.28, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
      group.add(new T.Mesh(beamGeo, beamMat));

      scene.add(group);
      shrine = {
        x: pt.x, z: pt.z, used: false, group, halo, slab,
        geos: [baseGeo, slabGeo, haloGeo, beamGeo],
        mats: [baseMat, slabMat, haloMat, beamMat]
      };
      showToast('神山「光影洗礼碑」降临！靠近领受回血、充能与光影晶能', 2.6);
      sfx.levelUp();
    }

    function openShrineChoice() {
      if (!shrine || shrine.used) return;
      shrine.used = true;
      chooseShrineOption();
    }

    function chooseShrineOption() {
      const state = getState();
      if (shrine) {
        disposeGroup(shrine.group, shrine.geos, shrine.mats);
        shrine = null;
      }
      const healAmt = Math.round(state.maxHp * 0.45);
      state.hp = Math.min(state.maxHp, state.hp + healAmt);
      addEnergy(Math.round((state.maxEnergy || 150) * 0.35));
      if (grantWheelCharge) grantWheelCharge(1, '神山光影碑');
      triggerBanner('神 山 光 影 洗 礼 ！', 1.2);
      spawnRingVfx(state.player.x, state.player.z, 5.0, '#6df5eb', 0.48);
      showToast(`神山洗礼：恢复 ${healAmt} 强度 + 必杀充能 + 1 光影晶能`, 2.6);
      sfx.evolution();
    }

    function update(dt) {
      const state = getState();
      const p = state.player;

      if (overloadTimer > 0) overloadTimer = Math.max(0, overloadTimer - dt);
      if (hasteBoostTimer > 0) hasteBoostTimer = Math.max(0, hasteBoostTimer - dt);

      if (state.runMode !== 'bossrush' && state.runMode !== 'trial') {
        // Trigger 神山光影洗礼碑 once mid-run (~58s)
        if (!shrineSpawned && state.elapsed >= 58 && !state.bossSpawned) {
          spawnShrine();
        }

        // Periodic Arena Destructible Props (every 22s, max 3 on field)
        propTimer -= dt;
        if (propTimer <= 0) {
          propTimer = 22;
          spawnArenaProp();
        }
      }

      // Animate props
      for (const pr of props) {
        pr.ring.rotation.z += dt * 1.8;
        pr.flash = Math.max(0, pr.flash - dt);
        pr.group.scale.setScalar(1 + (pr.flash > 0 ? 0.14 : 0));
      }

      // Animate & detect Shrine proximity
      if (shrine && !shrine.used) {
        shrine.halo.rotation.z -= dt * 1.6;
        shrine.slab.rotation.y += dt * 0.5;
        if (Math.hypot(p.x - shrine.x, p.z - shrine.z) < 2.2) {
          openShrineChoice();
          return;
        }
      }
    }

    function getEdgeMarkers() {
      const list = [];
      if (shrine && !shrine.used) list.push({ x: shrine.x, z: shrine.z, label: '洗礼碑', cls: 'ep-gold' });
      return list;
    }

    function getHpBars() {
      const list = [];
      for (const pr of props) {
        if (pr.hp > 0 && pr.hp < pr.maxHp) {
          list.push({ x: pr.x, y: 2.1, z: pr.z, ratio: pr.hp / pr.maxHp, cls: 'is-brute', tag: pr.spec.short });
        }
      }
      return list;
    }

    return {
      clearAll,
      update,
      hitPropsInRadius,
      getBuffs,
      getEdgeMarkers,
      getHpBars
    };
  }

  window.ArmorFieldEvents = { createFieldEvents, PROP_SPECS };
})();
