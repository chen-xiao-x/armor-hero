(() => {
  'use strict';

  const T = window.THREE;
  if (!T) throw new Error('ArmorFieldEvents requires window.THREE');

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
      spawnRingVfx, spawnSparks, spawnBurnZone, spawnCrystal, spawnFloatText,
      triggerChainLightning, damageEnemy, spawnEnemy, spawnSwarmCluster,
      spawnShadowRift, addEnergy, showToast, triggerBanner, openUpgradePanel,
      queueUpgrades, grantStone, sfx, onPauseForShrine, onResumeFromShrine
    } = ctx;

    const props = [];
    let beacon = null;       // Active 3D ERP Light-Shadow Beacon
    let shrine = null;       // Active 3D 神山老人试炼碑
    let activeMission = null;
    let missionDeck = [];
    let missionMarks = [26, 92];
    let missionIdx = 0;
    let shrineSpawned = false;
    let propTimer = 11;
    let overloadTimer = 0;   // 12s ERP 光影过载 (+35% 全伤, +15% 移速)
    let hasteBoostTimer = 0; // 6s 影界极速狂潮 (+25% 攻速/移速)

    const $ = id => document.getElementById(id);

    function disposeGroup(g, geos, mats) {
      if (g) scene.remove(g);
      if (geos) geos.forEach(x => { if (x && x.dispose) x.dispose(); });
      if (mats) mats.forEach(x => { if (x && x.dispose) x.dispose(); });
    }

    function clearAll() {
      for (const pr of props) disposeGroup(pr.group, pr.geos, pr.mats);
      props.length = 0;
      if (beacon) { disposeGroup(beacon.group, beacon.geos, beacon.mats); beacon = null; }
      if (shrine) { disposeGroup(shrine.group, shrine.geos, shrine.mats); shrine = null; }
      activeMission = null;
      missionDeck = ['beacon', 'rift_hunt', 'combo_trial'].sort(() => Math.random() - 0.5);
      missionIdx = 0;
      shrineSpawned = false;
      propTimer = 11;
      overloadTimer = 0;
      hasteBoostTimer = 0;
      syncMissionHud();
      if ($('shrine-overlay')) $('shrine-overlay').hidden = true;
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
      if (!arena || state.runMode === 'bossrush' || props.length >= 3) return;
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

    // ---- 2. Mei Zhen ERP Emergency Side Missions ----
    function startErpMission(kind) {
      const state = getState();
      const arena = getArena();
      if (activeMission || state.bossSpawned || state.runMode === 'bossrush') return;

      if (kind === 'beacon') {
        const pt = World.findClearSpawn(state.player.x, state.player.z, 9, 17, 2.4, arena);
        const group = new T.Group();
        group.position.set(pt.x, 0, pt.z);
        const pillarGeo = new T.CylinderGeometry(0.28, 0.42, 2.8, 12);
        const pillarMat = new T.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.2 });
        const pillar = new T.Mesh(pillarGeo, pillarMat);
        pillar.position.y = 1.4;
        group.add(pillar);

        const zoneGeo = new T.RingGeometry(4.95, 5.3, 40);
        const zoneMat = new T.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.84, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
        const zone = new T.Mesh(zoneGeo, zoneMat);
        zone.rotation.x = -Math.PI / 2;
        zone.position.y = 0.08;
        group.add(zone);

        const fillGeo = new T.CircleGeometry(5.1, 36);
        const fillMat = new T.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.14, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
        const fill = new T.Mesh(fillGeo, fillMat);
        fill.rotation.x = -Math.PI / 2;
        fill.position.y = 0.05;
        group.add(fill);

        scene.add(group);
        beacon = { x: pt.x, z: pt.z, radius: 5.2, group, zone, fill, geos: [pillarGeo, zoneGeo, fillGeo], mats: [pillarMat, zoneMat, fillMat] };
        activeMission = {
          kind: 'beacon',
          title: 'ERP 指令 · 坚守光影信标',
          desc: '进入青色光圈坚守 10 秒',
          rewardText: '满能量 + 黄金强化',
          progress: 0, target: 10.0, timeLeft: 28.0
        };
        showToast('美真通讯：光影信标已投放！站入青色光圈坚守 10 秒赢取满能量与黄金强化！', 3.6);
      } else if (kind === 'rift_hunt') {
        spawnShadowRift();
        spawnShadowRift();
        activeMission = {
          kind: 'rift_hunt',
          title: 'ERP 指令 · 紧急净化裂隙',
          desc: '限时击碎 2 座影界裂隙',
          rewardText: '+1 魔灵石 + 黄金强化',
          progress: 0, target: 2, timeLeft: 25.0
        };
        showToast('美真通讯：侦测到 2 座高能影界裂隙！25 秒内击碎赢取魔灵石与强化！', 3.6);
      } else {
        activeMission = {
          kind: 'combo_trial',
          title: 'ERP 指令 · 光影极限连斩',
          desc: '22 秒内累计命中 45 次',
          rewardText: '12秒过载(+35%伤) + 满能',
          progress: 0, target: 45, timeLeft: 22.0
        };
        showToast('美真通讯：启动连斩测试！22 秒内累计命中 45 次解锁 12 秒光影过载！', 3.4);
      }
      sfx.levelUp();
      syncMissionHud();
    }

    function completeMission(success) {
      if (!activeMission) return;
      const m = activeMission;
      activeMission = null;
      if (beacon) { disposeGroup(beacon.group, beacon.geos, beacon.mats); beacon = null; }
      syncMissionHud();

      const state = getState();
      if (!success) {
        showToast(`ERP 指令「${m.title.replace('ERP 指令 · ', '')}」超时未完成。`, 2.4);
        return;
      }

      sfx.evolution();
      triggerBanner('E R P 支 线 达 成 ！', 1.25);
      spawnRingVfx(state.player.x, state.player.z, 5.5, '#6df5eb', 0.5);

      if (m.kind === 'beacon') {
        state.hp = Math.min(state.maxHp, state.hp + 25);
        addEnergy(100);
        openUpgradePanel('ERP 光影信标完成 · 黄金武装强化！');
      } else if (m.kind === 'rift_hunt') {
        grantStone(1);
        openUpgradePanel('ERP 裂隙净化达成 · +1 魔灵石 & 强化！');
      } else if (m.kind === 'combo_trial') {
        overloadTimer = 12.0;
        addEnergy(100);
        spawnCrystal(state.player.x, state.player.z, 8, 3, 2.0);
        showToast('光影过载激活 12 秒：全伤害 +35%、移速 +15%、必杀能量拉满！', 3.6);
      } else if (m.kind === 'shrine_trial') {
        grantStone(1);
        state.hp = Math.min(state.maxHp, state.hp + 30);
        queueUpgrades(2, '神山武学试炼胜利 · 双倍黄金强化！');
      }
    }

    function onEnemyHit() {
      if (activeMission && activeMission.kind === 'combo_trial') {
        activeMission.progress = Math.min(activeMission.target, activeMission.progress + 1);
        if (activeMission.progress >= activeMission.target) completeMission(true);
      }
    }

    function onRiftDestroyed(isTurret) {
      if (!isTurret && activeMission && activeMission.kind === 'rift_hunt') {
        activeMission.progress++;
        if (activeMission.progress >= activeMission.target) completeMission(true);
      }
    }

    function onEnemyKilled(enemy) {
      if (activeMission && activeMission.kind === 'shrine_trial' && enemy.isShrineTrial) {
        activeMission.progress++;
        if (activeMission.progress >= activeMission.target) completeMission(true);
      }
    }

    // ---- 3. 神山老人「光影试炼碑」----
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
      showToast('神山老人「光影试炼碑」降临战场！靠近可选择武学试炼（赢双倍强卡）或光影洗礼回血！', 4.0);
      sfx.levelUp();
    }

    function openShrineChoice() {
      if (!shrine || shrine.used) return;
      shrine.used = true;
      onPauseForShrine();
      if ($('shrine-overlay')) $('shrine-overlay').hidden = false;
      sfx.levelUp();
    }

    function chooseShrineOption(option) {
      if ($('shrine-overlay')) $('shrine-overlay').hidden = true;
      const sx = shrine ? shrine.x : getState().player.x;
      const sz = shrine ? shrine.z : getState().player.z;
      if (shrine) {
        disposeGroup(shrine.group, shrine.geos, shrine.mats);
        shrine = null;
      }
      onResumeFromShrine();

      const state = getState();
      if (option === 'trial') {
        // High-risk trial wave: 1 shielder + 2 splitters + 6 swarms -> win = 2x golden upgrades + 1 stone!
        if (activeMission) completeMission(false);
        const trialList = [];
        const addTrial = (kind, ang, dist) => {
          const e = spawnEnemy(kind, ang, { x: sx + Math.cos(ang) * dist, z: sz + Math.sin(ang) * dist });
          e.isShrineTrial = true;
          trialList.push(e);
        };
        addTrial('shielder', 0.4, 5.5);
        addTrial('splitter', 2.4, 5.8);
        addTrial('splitter', 4.4, 5.8);
        for (let i = 0; i < 6; i++) addTrial('swarm', (i / 6) * Math.PI * 2, 6.8);

        activeMission = {
          kind: 'shrine_trial',
          title: '神山老人 · 光影武学试炼',
          desc: `限时清剿试炼兽群 (${trialList.length} 只)`,
          rewardText: '+1 魔灵石 + 2 连黄金强化',
          progress: 0, target: trialList.length, timeLeft: 26.0
        };
        triggerBanner('神 山 试 炼 · 开 启 ！', 1.3);
        spawnRingVfx(sx, sz, 7.5, '#fde047', 0.55);
        sfx.bossSpawn();
        syncMissionHud();
      } else {
        // Safe blessing: +60% Max HP + 50% Energy + 1 extra Reroll
        const healAmt = Math.round(state.maxHp * 0.6);
        state.hp = Math.min(state.maxHp, state.hp + healAmt);
        addEnergy(50);
        state.rerollsLeft = (state.rerollsLeft || 0) + 1;
        triggerBanner('神 山 光 影 洗 礼 ！', 1.2);
        spawnRingVfx(state.player.x, state.player.z, 5.0, '#6df5eb', 0.48);
        showToast(`领受神山洗礼：恢复 ${healAmt} 强度、+50% 必杀能量，下次升级重抽 +1！`, 3.4);
        sfx.evolution();
      }
    }

    function syncMissionHud() {
      const host = $('erp-mission-bar');
      if (!host) return;
      if (!activeMission) {
        host.hidden = true;
        return;
      }
      host.hidden = false;
      const pct = clamp((activeMission.progress / Math.max(1, activeMission.target)) * 100, 0, 100);
      const progStr = activeMission.kind === 'beacon'
        ? `${activeMission.progress.toFixed(1)}s / ${activeMission.target}s`
        : `${Math.floor(activeMission.progress)} / ${activeMission.target}`;
      if ($('erp-m-title')) $('erp-m-title').textContent = activeMission.title;
      if ($('erp-m-timer')) $('erp-m-timer').textContent = `${Math.ceil(activeMission.timeLeft)}s`;
      if ($('erp-m-desc')) $('erp-m-desc').textContent = `${activeMission.desc} · 奖：${activeMission.rewardText}`;
      if ($('erp-m-prog')) $('erp-m-prog').textContent = progStr;
      if ($('erp-m-fill')) $('erp-m-fill').style.width = `${pct.toFixed(1)}%`;
    }

    function update(dt) {
      const state = getState();
      const p = state.player;

      if (overloadTimer > 0) overloadTimer = Math.max(0, overloadTimer - dt);
      if (hasteBoostTimer > 0) hasteBoostTimer = Math.max(0, hasteBoostTimer - dt);

      if (state.runMode !== 'bossrush') {
        // Trigger 2 ERP Missions per run (~26s and ~92s)
        if (missionIdx < missionMarks.length && state.elapsed >= missionMarks[missionIdx] && !activeMission && !state.bossSpawned) {
          const kind = missionDeck[missionIdx % missionDeck.length] || 'beacon';
          missionIdx++;
          startErpMission(kind);
        }

        // Spawn 神山老人试炼碑 around 60s
        if (!shrineSpawned && state.elapsed >= 60 && !state.bossSpawned) {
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

      // Update active ERP / Shrine mission
      if (activeMission) {
        activeMission.timeLeft -= dt;
        if (activeMission.kind === 'beacon' && beacon) {
          beacon.zone.rotation.z += dt * 1.5;
          const inside = Math.hypot(p.x - beacon.x, p.z - beacon.z) <= beacon.radius;
          beacon.mats[1].color.set(inside ? '#6df5eb' : '#38bdf8');
          beacon.mats[2].opacity = inside ? 0.26 : 0.11;
          if (inside) {
            activeMission.progress += dt;
            if (activeMission.progress >= activeMission.target) {
              completeMission(true);
              return;
            }
          }
        }
        if (activeMission && activeMission.timeLeft <= 0) {
          completeMission(false);
          return;
        }
        syncMissionHud();
      }
    }

    function getEdgeMarkers() {
      const list = [];
      if (beacon) list.push({ x: beacon.x, z: beacon.z, label: '信标', cls: 'ep-item' });
      if (shrine && !shrine.used) list.push({ x: shrine.x, z: shrine.z, label: '试炼', cls: 'ep-gold' });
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
      onEnemyHit,
      onRiftDestroyed,
      onEnemyKilled,
      chooseShrineOption,
      getBuffs,
      getEdgeMarkers,
      getHpBars
    };
  }

  window.ArmorFieldEvents = { createFieldEvents, PROP_SPECS };
})();
