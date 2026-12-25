(() => {
  'use strict';

  const T = window.THREE;
  if (!T) throw new Error('ArmorWorld requires window.THREE');

  const WORLD_HALF = 34; // 68m x 68m spacious open battlefield (~4x previous arena area!)

  // ---- Seamless 9-way Wrapped Procedural Ground Texture (inspired by bloodmoon-survivors) ----
  function makeSeamlessGround(themeId) {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');

    const wrap = fn => {
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) fn(ox * S, oy * S);
      }
    };

    if (themeId === 'plaza') {
      // Bright Daytime City Plaza Paving (clean light warm stone tiles!)
      ctx.fillStyle = '#aeb9c4';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 48; i++) {
        const x = Math.random() * S, y = Math.random() * S, r = 34 + Math.random() * 68;
        const light = Math.random() > 0.45;
        wrap((dx, dy) => {
          const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, light ? 'rgba(242,248,255,0.22)' : 'rgba(116,130,148,0.18)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Subtle stone tile grid
      ctx.strokeStyle = 'rgba(72, 86, 104, 0.28)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i <= S; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
      // Subtle diagonal decorative plaza inlay every 256px
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 248);
      ctx.strokeRect(260, 260, 248, 248);
      // Fine stone speckle
      for (let i = 0; i < 6500; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(55,68,84,0.07)';
        ctx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
      }
    } else if (themeId === 'harbor') {
      // Sunset Industrial Dock Concrete (warm weathered grey-slate + painted safety stripes!)
      ctx.fillStyle = '#6f7985';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 56; i++) {
        const x = Math.random() * S, y = Math.random() * S, r = 30 + Math.random() * 75;
        const warm = Math.random() > 0.5;
        wrap((dx, dy) => {
          const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, warm ? 'rgba(186,154,124,0.16)' : 'rgba(38,48,60,0.2)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Large industrial concrete slab seams
      ctx.strokeStyle = 'rgba(28, 36, 46, 0.42)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= S; i += 128) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
      // Painted harbor yellow lane dashes
      ctx.fillStyle = 'rgba(245, 194, 66, 0.34)';
      ctx.fillRect(248, 16, 14, 96);
      ctx.fillRect(248, 272, 14, 96);
      for (let i = 0; i < 8000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(215,220,230,0.06)' : 'rgba(20,24,30,0.08)';
        ctx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
      }
    } else if (themeId === 'virtual_room') {
      // ERP 虚拟战斗室：深邃湛蓝赛博太极网格地板 + 金色光纹节点
      ctx.fillStyle = '#0d1d34';
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i <= S; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.38)';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, 248, 248);
      ctx.strokeRect(260, 260, 248, 248);
      for (let x = 64; x < S; x += 128) {
        for (let y = 64; y < S; y += 128) {
          ctx.fillStyle = 'rgba(255, 224, 102, 0.45)';
          ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      // Shadow Realm Volcanic Obsidian Ground (readable violet-slate + glowing crimson-magenta rune seams!)
      ctx.fillStyle = '#382246';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 60; i++) {
        const x = Math.random() * S, y = Math.random() * S, r = 28 + Math.random() * 72;
        const glow = Math.random() > 0.55;
        wrap((dx, dy) => {
          const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, glow ? 'rgba(176,66,138,0.2)' : 'rgba(18,8,28,0.28)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.strokeStyle = 'rgba(235, 92, 162, 0.32)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i <= S; i += 128) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 112, 178, 0.36)';
      for (let x = 64; x < S; x += 128) {
        for (let y = 64; y < S; y += 128) {
          ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (let i = 0; i < 7000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(200,150,235,0.07)' : 'rgba(12,6,20,0.1)';
        ctx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
      }
    }

    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  // ---- 区域 / 路线 / 地标定义（纯表现层，不参与碰撞与刷怪） ----
  const ZONE_LAYOUT = [
    { key: 'nw', label: '西北', cx: -21, cz: -21 },
    { key: 'ne', label: '东北', cx: 21, cz: -21 },
    { key: 'sw', label: '西南', cx: -21, cz: 21 },
    { key: 'se', label: '东南', cx: 21, cz: 21 }
  ];
  const ZONE_CORE_RADIUS = 11.5;
  const ZONE_RING_RADIUS = 20.5;
  const ZONE_SPOKE_END = 24;

  const THEME_ZONES = {
    plaza: {
      core: { name: '中央广场', color: '#f8fafc' },
      nw: { name: '林荫花坛', color: '#3fa34d' },
      ne: { name: '喷泉平台', color: '#3b82f6' },
      sw: { name: '商业长廊', color: '#f59e0b' },
      se: { name: '观景台阶', color: '#ec4899' },
      route: '#ffffff', routeAlpha: 0.34, tintAlpha: 0.17, labelInk: '#0f172a',
      landmark: { base: '#d8e0e8', accent: '#94a3b8', rough: 0.8, metal: 0.1 }
    },
    harbor: {
      core: { name: '码头前沿', color: '#fde047' },
      nw: { name: '集装箱堆场', color: '#ef4444' },
      ne: { name: '货轮泊位', color: '#38bdf8' },
      sw: { name: '龙门吊区', color: '#f59e0b' },
      se: { name: '仓储栈桥', color: '#14b8a6' },
      route: '#ffd66b', routeAlpha: 0.36, tintAlpha: 0.16, labelInk: '#0b1220',
      landmark: { base: '#48586b', accent: '#d98a2b', rough: 0.68, metal: 0.35 }
    },
    virtual_room: {
      core: { name: '太极阵眼', color: '#fde047' },
      nw: { name: '数据碑林', color: '#38bdf8' },
      ne: { name: '神山云台', color: '#fde047' },
      sw: { name: '全息回廊', color: '#a78bfa' },
      se: { name: '核心机房', color: '#34d399' },
      route: '#7dd3fc', routeAlpha: 0.38, tintAlpha: 0.15, labelInk: '#e2f1ff',
      landmark: { base: '#1e3a5f', accent: '#38bdf8', rough: 0.25, metal: 0.55, emissive: '#0284c7' }
    },
    shadow_realm: {
      core: { name: '暗影裂隙', color: '#ff428e' },
      nw: { name: '紫晶丛', color: '#c084fc' },
      ne: { name: '熔岩裂谷', color: '#fb7185' },
      sw: { name: '骨碑荒原', color: '#fbbf24' },
      se: { name: '噬魂祭坛', color: '#2dd4bf' },
      route: '#ff7ab8', routeAlpha: 0.36, tintAlpha: 0.16, labelInk: '#ffe4f1',
      landmark: { base: '#422056', accent: '#ff428e', rough: 0.55, metal: 0.42 }
    }
  };

  function rgba(hex, a) {
    const h = String(hex).replace('#', '');
    const full = h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h;
    const n = parseInt(full, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function getZoneAt(x, z) {
    if (Math.hypot(x, z) <= ZONE_CORE_RADIUS) return 'core';
    if (z < 0) return x < 0 ? 'nw' : 'ne';
    return x < 0 ? 'sw' : 'se';
  }

  // 一张贴地叠加层：区域底色 + 核心环 + 对角干道 + 环道 + 方位色带 + 贴地区域名
  function makeZoneOverlay(themeId, pxSize) {
    const cfg = THEME_ZONES[themeId] || THEME_ZONES.plaza;
    const S = pxSize;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const m = S / (WORLD_HALF * 2);
    const X = wx => (wx + WORLD_HALF) * m;
    const Y = wz => (wz + WORLD_HALF) * m;
    const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Hiragino Sans GB",sans-serif';

    // 1) 四象限柔和底色
    for (const z of ZONE_LAYOUT) {
      const zc = cfg[z.key];
      const r = 17 * m;
      const g = ctx.createRadialGradient(X(z.cx), Y(z.cz), r * 0.12, X(z.cx), Y(z.cz), r);
      g.addColorStop(0, rgba(zc.color, cfg.tintAlpha * 1.55));
      g.addColorStop(0.62, rgba(zc.color, cfg.tintAlpha));
      g.addColorStop(1, rgba(zc.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(z.cx), Y(z.cz), r, 0, Math.PI * 2); ctx.fill();
    }

    // 2) 核心区圆盘 + 虚线环
    const coreR = ZONE_CORE_RADIUS * m;
    const cg = ctx.createRadialGradient(X(0), Y(0), coreR * 0.18, X(0), Y(0), coreR);
    cg.addColorStop(0, rgba(cfg.core.color, cfg.tintAlpha * 1.7));
    cg.addColorStop(1, rgba(cfg.core.color, 0));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(X(0), Y(0), coreR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(cfg.core.color, 0.5);
    ctx.lineWidth = Math.max(1.5, 0.2 * m);
    ctx.setLineDash([1.2 * m, 0.8 * m]);
    ctx.beginPath(); ctx.arc(X(0), Y(0), coreR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // 3) 路线：四条对角干道（带路肩）+ 环道
    ctx.lineCap = 'round';
    for (const z of ZONE_LAYOUT) {
      const ang = Math.atan2(z.cz, z.cx);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const x1 = ca * ZONE_CORE_RADIUS, z1 = sa * ZONE_CORE_RADIUS;
      const x2 = ca * ZONE_SPOKE_END, z2 = sa * ZONE_SPOKE_END;
      ctx.strokeStyle = rgba(cfg.route, cfg.routeAlpha);
      ctx.lineWidth = 1.5 * m;
      ctx.setLineDash([2.2 * m, 1.3 * m]);
      ctx.beginPath(); ctx.moveTo(X(x1), Y(z1)); ctx.lineTo(X(x2), Y(z2)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1, 0.13 * m);
      const nx = -sa * 0.98, nz = ca * 0.98;
      ctx.beginPath(); ctx.moveTo(X(x1 + nx), Y(z1 + nz)); ctx.lineTo(X(x2 + nx), Y(z2 + nz)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(x1 - nx), Y(z1 - nz)); ctx.lineTo(X(x2 - nx), Y(z2 - nz)); ctx.stroke();
    }
    ctx.lineWidth = 1.05 * m;
    ctx.strokeStyle = rgba(cfg.route, cfg.routeAlpha * 0.72);
    ctx.beginPath(); ctx.arc(X(0), Y(0), ZONE_RING_RADIUS * m, 0, Math.PI * 2); ctx.stroke();

    // 4) 场地边缘方位色带：靠近边界即可辨认自己身处哪个区域
    const edge = WORLD_HALF - 0.95;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 0.55 * m;
    const edges = [
      ['nw', -edge, -edge, 0, -edge], ['ne', 0, -edge, edge, -edge],
      ['sw', -edge, edge, 0, edge], ['se', 0, edge, edge, edge],
      ['nw', -edge, -edge, -edge, 0], ['sw', -edge, 0, -edge, edge],
      ['ne', edge, -edge, edge, 0], ['se', edge, 0, edge, edge]
    ];
    for (const [key, ax, az, bx, bz] of edges) {
      ctx.strokeStyle = rgba(cfg[key].color, 0.6);
      ctx.beginPath(); ctx.moveTo(X(ax), Y(az)); ctx.lineTo(X(bx), Y(bz)); ctx.stroke();
    }

    // 5) 贴地区域名（从南向北看为正向）
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const z of ZONE_LAYOUT) {
      const zc = cfg[z.key];
      const tx = X(z.cx), ty = Y(z.cz);
      const fs = Math.max(14, Math.round(1.85 * m));
      ctx.font = '900 ' + fs + 'px ' + FONT;
      ctx.lineJoin = 'round';
      ctx.lineWidth = fs * 0.18;
      ctx.strokeStyle = rgba('#000000', 0.38);
      ctx.strokeText(zc.name, tx, ty);
      ctx.fillStyle = rgba(zc.color, 0.94);
      ctx.fillText(zc.name, tx, ty);
      ctx.font = '800 ' + Math.max(10, Math.round(fs * 0.46)) + 'px ' + FONT;
      ctx.lineWidth = fs * 0.1;
      ctx.strokeText(z.label + '区', tx, ty - fs * 1.02);
      ctx.fillStyle = rgba(cfg.labelInk, 0.78);
      ctx.fillText(z.label + '区', tx, ty - fs * 1.02);
    }

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeSkyEnvironment(renderer, stops) {
    const W = 512, H = 256;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, H);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.colorSpace = T.SRGBColorSpace;

    let envMap = null;
    try {
      const pmrem = new T.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      envMap = pmrem.fromEquirectangular(tex).texture;
      pmrem.dispose();
    } catch { /* fallback to direct lighting */ }
    return { skyTex: tex, envMap };
  }

  function buildWorld(scene, renderer, hemiLight, sunLight, themeId = 'plaza') {
    const group = new T.Group();
    const obstacles = []; // { x, z, hw, hd, color } AABB colliders for smooth tactical movement!
    scene.add(group);

    let emberColor = '#ffe8a8';
    let bgHex = '#74b6ea';
    let fogHex = '#9ecdf0';
    let skyStops = [[0, '#3a88d6'], [0.48, '#8ec8f5'], [0.64, '#dceefb'], [1, '#6c8f68']];

    if (themeId === 'harbor') {
      bgHex = '#c86c48';
      fogHex = '#9e5d4c';
      emberColor = '#ffd080';
      skyStops = [[0, '#1e3259'], [0.35, '#7a4566'], [0.54, '#e0723e'], [0.68, '#f5b85d'], [1, '#263647']];
      hemiLight.color.set('#ffd2a6');
      hemiLight.groundColor.set('#36495c');
      hemiLight.intensity = 1.35;
      sunLight.color.set('#ffbe70');
      sunLight.intensity = 2.15;
      sunLight.position.set(28, 18, -26);
    } else if (themeId === 'virtual_room') {
      bgHex = '#09182e';
      fogHex = '#0d2240';
      emberColor = '#7dd3fc';
      skyStops = [[0, '#040b18'], [0.42, '#0c2748'], [0.64, '#164572'], [1, '#08182d']];
      hemiLight.color.set('#bae6fd');
      hemiLight.groundColor.set('#0e2a47');
      hemiLight.intensity = 1.5;
      sunLight.color.set('#fef08a');
      sunLight.intensity = 2.0;
      sunLight.position.set(0, 36, 18);
    } else if (themeId === 'shadow_realm') {
      bgHex = '#230d2e';
      fogHex = '#2a1036';
      emberColor = '#ff5e96';
      skyStops = [[0, '#160722'], [0.42, '#3d1245'], [0.58, '#8f1f52'], [0.75, '#2b1033'], [1, '#14081c']];
      hemiLight.color.set('#d484d8');
      hemiLight.groundColor.set('#2c1638');
      hemiLight.intensity = 1.35;
      sunLight.color.set('#ff99c2');
      sunLight.intensity = 1.85;
      sunLight.position.set(-18, 28, 16);
    } else {
      // Bright Sunny Daytime City Plaza & Green Park!
      hemiLight.color.set('#d9f0ff');
      hemiLight.groundColor.set('#5a7a52');
      hemiLight.intensity = 1.45;
      sunLight.color.set('#fff5d6');
      sunLight.intensity = 2.25;
      sunLight.position.set(-22, 34, 24);
    }

    const { skyTex, envMap } = makeSkyEnvironment(renderer, skyStops);
    scene.background = skyTex;
    if (envMap) scene.environment = envMap;
    scene.fog = new T.Fog(fogHex, 42, 118);

    // ---- Vast Ground + Outer Lawn / Sea / Void Apron ----
    const groundTex = makeSeamlessGround(themeId);
    const ground = new T.Mesh(
      new T.PlaneGeometry(WORLD_HALF * 2 + 4, WORLD_HALF * 2 + 4),
      new T.MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.08 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    group.add(ground);

    // Outer Surround Plane (Lush Green Park / Deep Harbor Ocean / ERP Holo Void / Shadow Chasm)
    const surroundColor = themeId === 'plaza' ? '#4c8c46' : themeId === 'harbor' ? '#1c4c6b' : themeId === 'virtual_room' ? '#071324' : '#1b0b24';
    const surround = new T.Mesh(
      new T.PlaneGeometry(240, 240),
      new T.MeshStandardMaterial({ color: surroundColor, roughness: themeId === 'harbor' ? 0.3 : 0.92, metalness: themeId === 'harbor' ? 0.45 : 0.04 })
    );
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.18;
    group.add(surround);

    // Clear Perimeter Curb / Border Line
    const borderMat = new T.MeshStandardMaterial({
      color: themeId === 'plaza' ? '#e2e8f0' : themeId === 'harbor' ? '#e8b030' : themeId === 'virtual_room' ? '#38bdf8' : '#ff3c7a',
      emissive: themeId === 'virtual_room' ? '#0284c7' : '#000000',
      emissiveIntensity: themeId === 'virtual_room' ? 0.65 : 0,
      roughness: 0.6, metalness: 0.2
    });
    const bLen = WORLD_HALF * 2 + 1.2;
    for (const [bx, bz, sx, sz] of [
      [0, -WORLD_HALF - 0.5, bLen, 0.8],
      [0, WORLD_HALF + 0.5, bLen, 0.8],
      [-WORLD_HALF - 0.5, 0, 0.8, bLen],
      [WORLD_HALF + 0.5, 0, 0.8, bLen]
    ]) {
      const curb = new T.Mesh(new T.BoxGeometry(sx, 0.55, sz), borderMat);
      curb.position.set(bx, 0.25, bz);
      group.add(curb);
    }

    function addObstacle(x, z, w, h, d, mesh, mapColor) {
      mesh.position.set(x, 0, z);
      group.add(mesh);
      // Clone materials per obstacle so camera-to-player occlusion fade works independently per object
      const fadeMats = [];
      mesh.traverse(child => {
        if (!child.isMesh || !child.material) return;
        const cloneMat = m => {
          const c = m.clone();
          fadeMats.push({
            mat: c,
            baseOpacity: typeof c.opacity === 'number' ? c.opacity : 1,
            baseTransparent: !!c.transparent,
            baseDepthWrite: c.depthWrite !== false
          });
          return c;
        };
        if (Array.isArray(child.material)) child.material = child.material.map(cloneMat);
        else child.material = cloneMat(child.material);
      });
      obstacles.push({ x, z, hw: w / 2, hd: d / 2, h, color: mapColor, fadeMats, fadeAlpha: 1 });
    }

    // ---- Theme-Specific Landmarks, Walkable Cover Obstacles & Far Scenery ----
    if (themeId === 'plaza') {
      // 1. Center Plaza Tactical Circle Decal (subtle light-blue & cream marble compass)
      const compass = new T.Mesh(
        new T.RingGeometry(8.5, 9.1, 64),
        new T.MeshBasicMaterial({ color: '#eef4fa', transparent: true, opacity: 0.55, side: T.DoubleSide })
      );
      compass.rotation.x = -Math.PI / 2;
      compass.position.y = 0.015;
      group.add(compass);

      // 2. 6 Walkable Park Planters with Lush Low-Poly Trees inside the 68x68 Plaza!
      const planterPositions = [
        [-15, -14], [15, -14], [-15, 14], [15, 14], [0, -22], [0, 22]
      ];
      const stoneMat = new T.MeshStandardMaterial({ color: '#d8e0e8', roughness: 0.8 });
      const soilMat = new T.MeshStandardMaterial({ color: '#457a3c', roughness: 0.95 });
      const trunkMat = new T.MeshStandardMaterial({ color: '#6e4c36', roughness: 0.95 });
      const leafMat1 = new T.MeshStandardMaterial({ color: '#3b8c42', roughness: 0.85, flatShading: true });
      const leafMat2 = new T.MeshStandardMaterial({ color: '#54ab52', roughness: 0.85, flatShading: true });

      for (const [px, pz] of planterPositions) {
        const g = new T.Group();
        const base = new T.Mesh(new T.BoxGeometry(4.4, 0.85, 4.4), stoneMat);
        base.position.y = 0.42; g.add(base);
        const lawn = new T.Mesh(new T.BoxGeometry(3.8, 0.16, 3.8), soilMat);
        lawn.position.y = 0.88; g.add(lawn);
        const trunk = new T.Mesh(new T.CylinderGeometry(0.24, 0.34, 1.8, 7), trunkMat);
        trunk.position.y = 1.65; g.add(trunk);
        const crown1 = new T.Mesh(new T.DodecahedronGeometry(1.28, 0), leafMat1);
        crown1.position.set(0, 2.85, 0); g.add(crown1);
        const crown2 = new T.Mesh(new T.DodecahedronGeometry(0.92, 0), leafMat2);
        crown2.position.set(0.55, 3.35, 0.25); g.add(crown2);
        addObstacle(px, pz, 4.4, 3.8, 4.4, g, '#4db85c');
      }

      // 3. Perimeter Park Trees & Bright Daytime City Towers (keep South foreground open so camera never gets occluded!)
      const towerColors = ['#8ea6bf', '#a3b8cc', '#7b94ad', '#b8c8d8'];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const isSouthForeground = sa > 0.38;
        const sqNorm = Math.max(Math.abs(ca), Math.abs(sa)) || 1;
        if (!isSouthForeground) {
          const w = 6 + (i % 4) * 2.5, h = 16 + ((i * 9) % 24);
          const towerSpan = (WORLD_HALF + 14 + (i % 3) * 7) / sqNorm;
          const tower = new T.Mesh(
            new T.BoxGeometry(w, h, w),
            new T.MeshStandardMaterial({ color: towerColors[i % towerColors.length], roughness: 0.72, metalness: 0.12 })
          );
          tower.position.set(ca * towerSpan, h / 2 - 2, sa * towerSpan);
          group.add(tower);
        }

        // Ring of lush park trees outside the square curb (skip south foreground so bottom play area stays 100% clear)
        const ta = a + 0.12;
        const tca = Math.cos(ta), tsa = Math.sin(ta);
        if (tsa > 0.42) continue;
        const tSqNorm = Math.max(Math.abs(tca), Math.abs(tsa)) || 1;
        const treeSpan = (WORLD_HALF + 4.5 + (i % 2) * 3) / tSqNorm;
        const tx = tca * treeSpan, tz = tsa * treeSpan;
        const tStem = new T.Mesh(new T.CylinderGeometry(0.25, 0.38, 2.5, 6), trunkMat);
        tStem.position.set(tx, 1.1, tz); group.add(tStem);
        const tTop = new T.Mesh(new T.ConeGeometry(1.85, 3.6, 7), i % 2 ? leafMat1 : leafMat2);
        tTop.position.set(tx, 3.8, tz); group.add(tTop);
      }
    } else if (themeId === 'harbor') {
      // 1. Tactical Walkable Shipping Containers scattered inside the 68x68 Harbor Deck!
      const containers = [
        { x: -16, z: -13, w: 6.4, d: 2.8, c: '#b83c34', stack: true },
        { x:  16, z: -12, w: 2.8, d: 6.4, c: '#266d85', stack: true },
        { x: -15, z:  15, w: 2.8, d: 6.4, c: '#c98826', stack: false },
        { x:  16, z:  14, w: 6.4, d: 2.8, c: '#2e587a', stack: true },
        { x:   0, z: -22, w: 6.8, d: 2.8, c: '#a8342e', stack: false },
        { x:   0, z:  22, w: 6.8, d: 2.8, c: '#256c82', stack: false }
      ];
      for (const ct of containers) {
        const g = new T.Group();
        const mat = new T.MeshStandardMaterial({ color: ct.c, roughness: 0.68, metalness: 0.3 });
        const b1 = new T.Mesh(new T.BoxGeometry(ct.w, 2.5, ct.d), mat);
        b1.position.y = 1.25; g.add(b1);
        // Subtle corrugated container trim stripe
        const stripe = new T.Mesh(new T.BoxGeometry(ct.w + 0.08, 0.25, ct.d + 0.08), new T.MeshBasicMaterial({ color: '#f2d06b' }));
        stripe.position.y = 2.15; g.add(stripe);
        if (ct.stack) {
          const b2 = new T.Mesh(new T.BoxGeometry(ct.w * 0.92, 1.85, ct.d * 0.92), new T.MeshStandardMaterial({ color: '#3b4f66', roughness: 0.7, metalness: 0.3 }));
          b2.position.set(0.15, 3.4, 0); b2.rotation.y = 0.04; g.add(b2);
        }
        addObstacle(ct.x, ct.z, ct.w, ct.stack ? 4.3 : 2.5, ct.d, g, '#e89d38');
      }

      // 2. Iconic Giant Cargo Ship Hull ("WAN LI" homage to Photo 5!) docked along North Pier
      const shipGroup = new T.Group();
      const hull = new T.Mesh(new T.BoxGeometry(58, 12, 12), new T.MeshStandardMaterial({ color: '#394c5e', roughness: 0.72, metalness: 0.35 }));
      hull.position.set(0, 5.2, -WORLD_HALF - 11); shipGroup.add(hull);
      const redLine = new T.Mesh(new T.BoxGeometry(58.4, 2.2, 12.2), new T.MeshStandardMaterial({ color: '#9c2d2a', roughness: 0.8 }));
      redLine.position.set(0, 0.9, -WORLD_HALF - 11); shipGroup.add(redLine);
      const bridge = new T.Mesh(new T.BoxGeometry(12, 11, 9), new T.MeshStandardMaterial({ color: '#dce4ec', roughness: 0.6 }));
      bridge.position.set(16, 15, -WORLD_HALF - 11); shipGroup.add(bridge);
      group.add(shipGroup);

      // 3. Harbor Gantry Cranes on East & West Piers
      const craneMat = new T.MeshStandardMaterial({ color: '#d98a2b', roughness: 0.65, metalness: 0.35 });
      for (const sx of [-WORLD_HALF - 6, WORLD_HALF + 6]) {
        for (const sz of [-16, 14]) {
          const leg1 = new T.Mesh(new T.BoxGeometry(0.9, 14, 0.9), craneMat);
          leg1.position.set(sx, 7, sz - 3); group.add(leg1);
          const leg2 = new T.Mesh(new T.BoxGeometry(0.9, 14, 0.9), craneMat);
          leg2.position.set(sx, 7, sz + 3); group.add(leg2);
          const boom = new T.Mesh(new T.BoxGeometry(12, 0.9, 1.2), craneMat);
          boom.position.set(sx + (sx < 0 ? 3 : -3), 13.5, sz); group.add(boom);
        }
      }
    } else if (themeId === 'virtual_room') {
      // ERP 虚拟战斗室：中央金色发光太极阵 + 4 座低矮全息掩体柱 + 环场全息光门
      const taijiCanvas = document.createElement('canvas');
      taijiCanvas.width = taijiCanvas.height = 512;
      const tctx = taijiCanvas.getContext('2d');
      tctx.translate(256, 256);
      tctx.strokeStyle = 'rgba(255, 224, 102, 0.85)'; tctx.lineWidth = 8;
      tctx.beginPath(); tctx.arc(0, 0, 232, 0, Math.PI * 2); tctx.stroke();
      tctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; tctx.lineWidth = 5;
      tctx.beginPath(); tctx.arc(0, 0, 198, 0, Math.PI * 2); tctx.stroke();
      tctx.fillStyle = 'rgba(255, 224, 102, 0.16)';
      tctx.beginPath(); tctx.arc(0, 0, 146, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      tctx.beginPath();
      tctx.arc(0, 0, 146, -Math.PI / 2, Math.PI / 2, false);
      tctx.arc(0, 73, 73, Math.PI / 2, -Math.PI / 2, true);
      tctx.arc(0, -73, 73, Math.PI / 2, -Math.PI / 2, false);
      tctx.fill();
      tctx.fillStyle = 'rgba(255, 224, 102, 0.72)';
      tctx.beginPath(); tctx.arc(0, 73, 18, 0, Math.PI * 2); tctx.fill();
      tctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      tctx.beginPath(); tctx.arc(0, -73, 18, 0, Math.PI * 2); tctx.fill();
      const tjTex = new T.CanvasTexture(taijiCanvas);
      tjTex.colorSpace = T.SRGBColorSpace;
      const tjMesh = new T.Mesh(
        new T.PlaneGeometry(18, 18),
        new T.MeshBasicMaterial({ map: tjTex, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })
      );
      tjMesh.rotation.x = -Math.PI / 2;
      tjMesh.position.y = 0.03;
      group.add(tjMesh);

      const holoPos = [[-14, -14], [14, -14], [-14, 14], [14, 14]];
      const pylonMat = new T.MeshStandardMaterial({ color: '#1e3a5f', emissive: '#0284c7', emissiveIntensity: 0.65, metalness: 0.55, roughness: 0.25 });
      const goldBandMat = new T.MeshBasicMaterial({ color: '#fde047' });
      for (const [hx, hz] of holoPos) {
        const g = new T.Group();
        const col = new T.Mesh(new T.CylinderGeometry(1.1, 1.35, 3.2, 8), pylonMat);
        col.position.y = 1.6; g.add(col);
        const ring = new T.Mesh(new T.TorusGeometry(1.5, 0.09, 8, 24), goldBandMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 2.6; g.add(ring);
        addObstacle(hx, hz, 2.8, 3.2, 2.8, g, '#38bdf8');
      }

      // North Cloud-Sea Jade Master Dais + Traditional Chinese Pavilion Pillars (inspired by 原作神山云海殿!)
      const daisGroup = new T.Group();
      const jadeMat = new T.MeshStandardMaterial({ color: '#e6eff8', emissive: '#1e3a5f', emissiveIntensity: 0.25, metalness: 0.15, roughness: 0.35 });
      const goldTrimMat = new T.MeshStandardMaterial({ color: '#f4ca54', emissive: '#b47812', emissiveIntensity: 0.35, metalness: 0.65, roughness: 0.25 });
      const baseStep1 = new T.Mesh(new T.CylinderGeometry(5.6, 6.2, 0.55, 8), jadeMat);
      baseStep1.position.y = 0.275; daisGroup.add(baseStep1);
      const baseStep2 = new T.Mesh(new T.CylinderGeometry(4.1, 4.6, 0.65, 8), jadeMat);
      baseStep2.position.y = 0.85; daisGroup.add(baseStep2);
      const daisRim = new T.Mesh(new T.TorusGeometry(4.25, 0.1, 8, 32), goldTrimMat);
      daisRim.rotation.x = Math.PI / 2; daisRim.position.y = 1.18; daisGroup.add(daisRim);
      // Twin carved pavilion columns & top lintel beam framing Master Shenshan
      for (const px of [-3.2, 3.2]) {
        const pillar = new T.Mesh(new T.CylinderGeometry(0.28, 0.34, 7.2, 12), jadeMat);
        pillar.position.set(px, 4.4, -1.6); daisGroup.add(pillar);
        const cap = new T.Mesh(new T.BoxGeometry(0.95, 0.35, 0.95), goldTrimMat);
        cap.position.set(px, 8.05, -1.6); daisGroup.add(cap);
      }
      const lintel = new T.Mesh(new T.BoxGeometry(8.2, 0.45, 0.65), jadeMat);
      lintel.position.set(0, 8.35, -1.6); daisGroup.add(lintel);
      const lintelGold = new T.Mesh(new T.BoxGeometry(7.6, 0.14, 0.72), goldTrimMat);
      lintelGold.position.set(0, 8.65, -1.6); daisGroup.add(lintelGold);
      addObstacle(0, -23.5, 9.0, 2.0, 6.0, daisGroup, '#fde047');

      // Perimeter holographic pillars (keep south foreground open for unobstructed camera sightlines)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        if (sa > 0.42) continue;
        const sqNorm = Math.max(Math.abs(ca), Math.abs(sa)) || 1;
        const span = (WORLD_HALF + 6) / sqNorm;
        const beam = new T.Mesh(
          new T.BoxGeometry(1.4, 15, 1.4),
          new T.MeshStandardMaterial({ color: '#0c2d52', emissive: i % 2 === 0 ? '#38bdf8' : '#f59e0b', emissiveIntensity: 0.55 })
        );
        beam.position.set(ca * span, 7.5, sa * span);
        group.add(beam);
      }
    } else {
      // Shadow Realm: 6 Walkable Glowing Obsidian Crystal Monoliths inside the 68x68 Realm!
      const crystalPos = [[-16, -15], [16, -15], [-16, 15], [16, 15], [0, -23], [0, 23]];
      const rockMat = new T.MeshStandardMaterial({ color: '#422056', roughness: 0.55, metalness: 0.42, flatShading: true });
      const veinMat = new T.MeshBasicMaterial({ color: '#ff428e' });
      for (const [cx, cz] of crystalPos) {
        const g = new T.Group();
        const pillar = new T.Mesh(new T.OctahedronGeometry(1.9, 0), rockMat);
        pillar.scale.set(1.0, 1.75, 1.0);
        pillar.position.y = 1.85; g.add(pillar);
        const ring = new T.Mesh(new T.TorusGeometry(1.9, 0.1, 6, 20), veinMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.25; g.add(ring);
        addObstacle(cx, cz, 3.6, 3.4, 3.6, g, '#e84898');
      }
      // Distant floating shadow monolith spires (keep south foreground open for clear view)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        if (sa > 0.42) continue;
        const sqNorm = Math.max(Math.abs(ca), Math.abs(sa)) || 1;
        const span = (WORLD_HALF + 10 + (i % 3) * 5) / sqNorm;
        const spire = new T.Mesh(new T.OctahedronGeometry(2.8, 0), rockMat);
        spire.scale.set(0.85, 3.2 + (i % 3), 0.85);
        spire.position.set(ca * span, 5.5, sa * span);
        group.add(spire);
      }
    }

    // ---- 区域叠加层（底色 / 路线 / 方位带 / 贴地名）——单张贴图，1 次绘制 ----
    const zoneCfg = THEME_ZONES[themeId] || THEME_ZONES.plaza;
    const coarsePtr = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const zoneTex = makeZoneOverlay(themeId, coarsePtr ? 1024 : 2048);
    const zoneMesh = new T.Mesh(
      new T.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2),
      new T.MeshBasicMaterial({ map: zoneTex, transparent: true, depthWrite: false })
    );
    zoneMesh.rotation.x = -Math.PI / 2;
    zoneMesh.position.y = 0.012;
    zoneMesh.renderOrder = 1;
    group.add(zoneMesh);

    // ---- 四角区域地标：北侧两座高碑、南侧两座矮台（南侧压低，绝不遮挡镜头） ----
    const lm = zoneCfg.landmark;
    const lmBaseMat = new T.MeshStandardMaterial({
      color: lm.base, roughness: lm.rough, metalness: lm.metal,
      emissive: lm.emissive || '#000000', emissiveIntensity: lm.emissive ? 0.45 : 0
    });
    const lmAccentMat = new T.MeshStandardMaterial({ color: lm.accent, roughness: 0.5, metalness: 0.4 });
    for (const z of ZONE_LAYOUT) {
      const zc = zoneCfg[z.key];
      const isSouth = z.cz > 0;
      const h = isSouth ? 1.5 : 7.4;
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(1.55, 1.95, 0.6, 8), lmBaseMat);
      base.position.y = 0.3; g.add(base);
      const body = new T.Mesh(new T.BoxGeometry(1.5, h, 1.5), lmBaseMat);
      body.position.y = 0.6 + h / 2; g.add(body);
      const bandMat = new T.MeshBasicMaterial({ color: zc.color });
      const band = new T.Mesh(new T.BoxGeometry(1.64, 0.36, 1.64), bandMat);
      band.position.y = 0.6 + h * 0.82; g.add(band);
      const band2 = new T.Mesh(new T.BoxGeometry(1.64, 0.14, 1.64), bandMat);
      band2.position.y = 0.6 + h * 0.2; g.add(band2);
      const orb = new T.Mesh(new T.OctahedronGeometry(isSouth ? 0.52 : 0.92, 0), bandMat);
      orb.position.y = 0.6 + h + (isSouth ? 0.72 : 1.25); g.add(orb);
      if (!isSouth) {
        const cap = new T.Mesh(new T.ConeGeometry(1.35, 1.1, 4), lmAccentMat);
        cap.position.y = 0.6 + h + 0.02; cap.rotation.y = Math.PI / 4; g.add(cap);
      }
      g.position.set(Math.sign(z.cx) * (WORLD_HALF + 6.5), 0, Math.sign(z.cz) * (WORLD_HALF + 6.5));
      g.rotation.y = Math.atan2(-z.cx, -z.cz);
      group.add(g);
    }

    // ---- 中景围栏：北 / 东 / 西三面矮墙，南面只留一道贴地矮沿（构成近-中-远三层景深） ----
    const railLen = WORLD_HALF * 2 + 3;
    const railMat = new T.MeshStandardMaterial({ color: lm.base, roughness: Math.min(0.95, lm.rough + 0.1), metalness: lm.metal * 0.6 });
    for (const [rx, rz, sx, sz, hh] of [
      [0, -WORLD_HALF - 2.6, railLen, 0.7, 1.25],
      [-WORLD_HALF - 2.6, 0, 0.7, railLen, 1.25],
      [WORLD_HALF + 2.6, 0, 0.7, railLen, 1.25],
      [0, WORLD_HALF + 2.6, railLen, 0.7, 0.32]
    ]) {
      const rail = new T.Mesh(new T.BoxGeometry(sx, hh, sz), railMat);
      rail.position.set(rx, hh / 2, rz);
      group.add(rail);
    }

    // ---- Ambient Drifting Particles (Sunlit Pollen / Sunset Sea Mist / Shadow Embers) ----
    const pCount = 110;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * WORLD_HALF * 2;
      pPos[i * 3 + 1] = Math.random() * 8;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * WORLD_HALF * 2;
    }
    const emberGeo = new T.BufferGeometry();
    emberGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    const embers = new T.Points(
      emberGeo,
      new T.PointsMaterial({ color: emberColor, size: 0.18, transparent: true, opacity: 0.65, depthWrite: false })
    );
    group.add(embers);

    function dispose() {
      scene.remove(group);
      skyTex.dispose();
      if (envMap) envMap.dispose();
      groundTex.dispose();
      zoneTex.dispose();
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
          else o.material.dispose();
        }
      });
    }

    return {
      id: themeId, group, embers, obstacles, worldHalf: WORLD_HALF, dispose,
      zones: { layout: ZONE_LAYOUT, cfg: zoneCfg, coreRadius: ZONE_CORE_RADIUS, ringRadius: ZONE_RING_RADIUS }
    };
  }

  // Smooth circle-vs-AABB obstacle push-out + world square bounds clamp
  function resolveCollision(entity, radius, world) {
    const lim = (world ? world.worldHalf : WORLD_HALF) - radius - 0.4;
    entity.x = Math.max(-lim, Math.min(lim, entity.x));
    entity.z = Math.max(-lim, Math.min(lim, entity.z));
    if (!world || !world.obstacles) return;
    for (const ob of world.obstacles) {
      const cx = Math.max(ob.x - ob.hw, Math.min(entity.x, ob.x + ob.hw));
      const cz = Math.max(ob.z - ob.hd, Math.min(entity.z, ob.z + ob.hd));
      const dx = entity.x - cx;
      const dz = entity.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.0001) {
          const d = Math.sqrt(distSq);
          entity.x = cx + (dx / d) * radius;
          entity.z = cz + (dz / d) * radius;
        } else {
          // Inside AABB: push out along nearest edge
          const penX = ob.hw + radius - Math.abs(entity.x - ob.x);
          const penZ = ob.hd + radius - Math.abs(entity.z - ob.z);
          if (penX < penZ) entity.x += entity.x >= ob.x ? penX : -penX;
          else entity.z += entity.z >= ob.z ? penZ : -penZ;
        }
      }
    }
  }

  function isPointClear(x, z, margin, world) {
    const lim = (world ? world.worldHalf : WORLD_HALF) - margin - 1;
    if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
    if (!world || !world.obstacles) return true;
    for (const ob of world.obstacles) {
      if (Math.abs(x - ob.x) < ob.hw + margin && Math.abs(z - ob.z) < ob.hd + margin) return false;
    }
    return true;
  }

  // Lightweight tangent obstacle steering: prevents enemies from getting stuck behind planters/containers/pillars
  function steerAroundObstacles(x, z, dirX, dirZ, radius, world) {
    if (!world || !world.obstacles || world.obstacles.length === 0) return { x: dirX, z: dirZ };
    const lookDist = radius + 1.55;
    const probeX = x + dirX * lookDist;
    const probeZ = z + dirZ * lookDist;
    const pad = radius + 0.55;

    let hitOb = null;
    for (const ob of world.obstacles) {
      if (Math.abs(probeX - ob.x) < ob.hw + pad && Math.abs(probeZ - ob.z) < ob.hd + pad) {
        hitOb = ob;
        break;
      }
    }
    if (!hitOb) return { x: dirX, z: dirZ };

    // Choose whichever perpendicular slide direction moves around the nearer/clearer side of the obstacle
    const leftX = -dirZ, leftZ = dirX;
    const rightX = dirZ, rightZ = -dirX;
    const lx = x + leftX * (lookDist + 0.6), lz = z + leftZ * (lookDist + 0.6);
    const rx = x + rightX * (lookDist + 0.6), rz = z + rightZ * (lookDist + 0.6);
    const leftClear = Math.hypot(lx - hitOb.x, lz - hitOb.z);
    const rightClear = Math.hypot(rx - hitOb.x, rz - hitOb.z);
    const tx = leftClear >= rightClear ? leftX : rightX;
    const tz = leftClear >= rightClear ? leftZ : rightZ;

    const sx = tx * 0.78 + dirX * 0.22;
    const sz = tz * 0.78 + dirZ * 0.22;
    const len = Math.hypot(sx, sz) || 1;
    return { x: sx / len, z: sz / len };
  }

  function findClearSpawn(originX, originZ, minR, maxR, margin, world) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = minR + Math.random() * (maxR - minR);
      const x = originX + Math.cos(a) * d;
      const z = originZ + Math.sin(a) * d;
      if (isPointClear(x, z, margin, world)) return { x, z };
    }
    return { x: Math.max(-WORLD_HALF + 3, Math.min(WORLD_HALF - 3, originX + 10)), z: Math.max(-WORLD_HALF + 3, Math.min(WORLD_HALF - 3, originZ)) };
  }

  // ---- Tactical Corner Minimap Radar ----
  function drawMinimap(canvas, world, player, heroColor, enemies, rifts, chests) {
    if (!canvas || !world) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const half = world.worldHalf;
    const toX = wx => ((wx + half) / (half * 2)) * (W - 10) + 5;
    const toY = wz => ((wz + half) / (half * 2)) * (H - 10) + 5;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 14, 24, 0.82)';
    ctx.fillRect(0, 0, W, H);

    // Subtle radar crosshair
    ctx.strokeStyle = 'rgba(160, 195, 230, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2, 4); ctx.lineTo(W / 2, H - 4);
    ctx.moveTo(4, H / 2); ctx.lineTo(W - 4, H / 2);
    ctx.stroke();

    // Zones: 象限底色 + 方位名（让雷达本身就能读出"我在哪一区"）
    if (world.zones) {
      const zc = world.zones.cfg;
      const quad = (key, x0, y0, x1, y1) => {
        ctx.fillStyle = rgba(zc[key].color, 0.2);
        ctx.fillRect(toX(x0), toY(y0), toX(x1) - toX(x0), toY(y1) - toY(y0));
      };
      quad('nw', -half, -half, 0, 0);
      quad('ne', 0, -half, half, 0);
      quad('sw', -half, 0, 0, half);
      quad('se', 0, 0, half, half);
      ctx.strokeStyle = rgba(zc.core.color, 0.55);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), Math.max(6, (world.zones.coreRadius / (half * 2)) * (W - 10)), 0, Math.PI * 2);
      ctx.stroke();
      if (W >= 110) {
        ctx.font = '700 10px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const z of world.zones.layout) {
          ctx.fillStyle = rgba(zc[z.key].color, 0.95);
          ctx.fillText(z.label, toX(z.cx * 0.9), toY(z.cz * 0.9));
        }
      }
    }

    // Obstacles
    for (const ob of world.obstacles) {
      const rx = toX(ob.x - ob.hw), ry = toY(ob.z - ob.hd);
      const rw = (ob.hw * 2 / (half * 2)) * (W - 10);
      const rh = (ob.hd * 2 / (half * 2)) * (H - 10);
      ctx.fillStyle = 'rgba(180, 204, 228, 0.32)';
      ctx.fillRect(rx, ry, Math.max(3, rw), Math.max(3, rh));
    }

    // Supply Chests (Gold Squares)
    ctx.fillStyle = '#ffe066';
    for (const ch of chests) {
      ctx.fillRect(toX(ch.x) - 3, toY(ch.z) - 3, 6, 6);
    }

    // Shadow Rifts (Pulsing Magenta Rings)
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    for (const r of rifts) {
      if (r.hp <= 0) continue;
      ctx.beginPath(); ctx.arc(toX(r.x), toY(r.z), 4.5, 0, Math.PI * 2); ctx.stroke();
    }

    // Enemies, Elites, and Boss
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const ex = toX(e.x), ey = toY(e.z);
      if (e.isBoss) {
        ctx.fillStyle = e.weakened ? '#ffe266' : '#ff2e63';
        ctx.beginPath(); ctx.moveTo(ex, ey - 5.5); ctx.lineTo(ex + 5.5, ey); ctx.lineTo(ex, ey + 5.5); ctx.lineTo(ex - 5.5, ey); ctx.closePath(); ctx.fill();
      } else if (e.isElite) {
        ctx.fillStyle = e.weakened ? '#ffe266' : '#f0abfc';
        ctx.beginPath(); ctx.arc(ex, ey, 3.8, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#ff6478';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }
    }

    // Player Dot
    const px = toX(player.x), py = toY(player.z);
    ctx.fillStyle = heroColor || '#ff7a26';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Smoothly fade obstacles standing between camera (+Z) and player/combat focus so sightlines are never blocked!
  function updateObstacleOcclusion(world, focusX, focusZ, dt = 0.016) {
    if (!world || !world.obstacles) return;
    const rate = 1 - Math.exp(-Math.max(0.008, dt) * 12);
    for (const ob of world.obstacles) {
      if (!ob.fadeMats || ob.fadeMats.length === 0) continue;
      const dz = ob.z - focusZ; // positive = obstacle is South (closer to camera than player)
      const dx = Math.abs(ob.x - focusX);
      const tallBonus = Math.max(0, (ob.h || 2.5) - 2.0) * 1.15;
      const blocking = dz > -(ob.hd + 0.35) && dz < (ob.hd + 9.2 + tallBonus) && dx < (ob.hw + 3.1);
      const target = blocking ? 0.22 : 1.0;
      if (Math.abs((ob.fadeAlpha ?? 1) - target) < 0.004) continue;
      ob.fadeAlpha = (ob.fadeAlpha ?? 1) + (target - (ob.fadeAlpha ?? 1)) * rate;
      const faded = ob.fadeAlpha < 0.96;
      for (const fm of ob.fadeMats) {
        fm.mat.transparent = faded || fm.baseTransparent;
        fm.mat.opacity = fm.baseOpacity * ob.fadeAlpha;
        fm.mat.depthWrite = faded ? false : fm.baseDepthWrite;
      }
    }
  }

  window.ArmorWorld = {
    WORLD_HALF, buildWorld, resolveCollision, isPointClear, steerAroundObstacles,
    findClearSpawn, drawMinimap, updateObstacleOcclusion,
    ZONE_LAYOUT, THEME_ZONES, getZoneAt
  };
})();
