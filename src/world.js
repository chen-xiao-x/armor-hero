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

  // 贴地叠加层：柔和区域底色 + 步道 + 环境细节（不含任何文字）
  function makeZoneOverlay(themeId, pxSize) {
    const cfg = THEME_ZONES[themeId] || THEME_ZONES.plaza;
    const S = pxSize;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    const m = S / (WORLD_HALF * 2);
    const X = wx => (wx + WORLD_HALF) * m;
    const Y = wz => (wz + WORLD_HALF) * m;

    // 1) 只保留核心区，不再铺四象限色块（色块会像污渍）
    const coreR = ZONE_CORE_RADIUS * m;
    const cg = ctx.createRadialGradient(X(0), Y(0), coreR * 0.15, X(0), Y(0), coreR);
    cg.addColorStop(0, rgba(cfg.core.color, cfg.tintAlpha * 1.2));
    cg.addColorStop(1, rgba(cfg.core.color, 0));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(X(0), Y(0), coreR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(cfg.core.color, 0.35);
    ctx.lineWidth = Math.max(1.5, 0.16 * m);
    ctx.setLineDash([1.2 * m, 0.9 * m]);
    ctx.beginPath(); ctx.arc(X(0), Y(0), coreR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // 3) 步道：四条对角宽步道（柔边）+ 环道
    ctx.lineCap = 'round';
    for (const z of ZONE_LAYOUT) {
      const ang = Math.atan2(z.cz, z.cx);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const x1 = ca * ZONE_CORE_RADIUS, z1 = sa * ZONE_CORE_RADIUS;
      const x2 = ca * ZONE_SPOKE_END, z2 = sa * ZONE_SPOKE_END;
      ctx.strokeStyle = rgba(cfg.route, cfg.routeAlpha * 0.3);
      for (const lw of [2.6, 1.8, 1.1]) {
        ctx.lineWidth = lw * m;
        ctx.beginPath(); ctx.moveTo(X(x1), Y(z1)); ctx.lineTo(X(x2), Y(z2)); ctx.stroke();
      }
      ctx.strokeStyle = rgba(cfg.route, cfg.routeAlpha * 0.5);
      ctx.lineWidth = Math.max(1, 0.09 * m);
      const nx = -sa * 1.3, nz = ca * 1.3;
      ctx.beginPath(); ctx.moveTo(X(x1 + nx), Y(z1 + nz)); ctx.lineTo(X(x2 + nx), Y(z2 + nz)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(x1 - nx), Y(z1 - nz)); ctx.lineTo(X(x2 - nx), Y(z2 - nz)); ctx.stroke();
    }
    ctx.strokeStyle = rgba(cfg.route, cfg.routeAlpha * 0.36);
    ctx.lineWidth = 1.3 * m;
    ctx.beginPath(); ctx.arc(X(0), Y(0), ZONE_RING_RADIUS * m, 0, Math.PI * 2); ctx.stroke();

    // 4) 主题化地面细节
    if (themeId === 'harbor') {
      // 水洼与油渍
      for (let i = 0; i < 30; i++) {
        const x = (Math.random() - 0.5) * 62, z = (Math.random() - 0.5) * 62;
        if (Math.max(Math.abs(x), Math.abs(z)) < 15) continue;
        const rx = (0.8 + Math.random() * 1.5) * m, rz = rx * (0.45 + Math.random() * 0.35);
        ctx.fillStyle = Math.random() > 0.45 ? rgba('#0b2233', 0.2) : rgba('#8fd3f4', 0.14);
        ctx.beginPath(); ctx.ellipse(X(x), Y(z), rx, rz, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      // 边缘黄黑警示斜纹
      const band = 1.7 * m;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, S, band); ctx.rect(0, S - band, S, band);
      ctx.rect(0, 0, band, S); ctx.rect(S - band, 0, band, S);
      ctx.clip();
      ctx.strokeStyle = rgba('#f5c242', 0.22);
      ctx.lineWidth = 0.9 * m;
      for (let i = -S; i < S * 2; i += 2.2 * m) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      }
      ctx.restore();
    } else if (themeId === 'virtual_room') {
      // 同心科技环 + 刻度
      for (const r of [7.5, 10.5, 14.5, 18.5, 24.5]) {
        ctx.strokeStyle = rgba(cfg.core.color, 0.16);
        ctx.lineWidth = Math.max(1, 0.09 * m);
        ctx.beginPath(); ctx.arc(X(0), Y(0), r * m, 0, Math.PI * 2); ctx.stroke();
      }
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const r0 = 14.5, r1 = i % 4 === 0 ? 16.6 : 15.6;
        ctx.strokeStyle = rgba('#7dd3fc', 0.22);
        ctx.lineWidth = Math.max(1, 0.1 * m);
        ctx.beginPath();
        ctx.moveTo(X(Math.cos(a) * r0), Y(Math.sin(a) * r0));
        ctx.lineTo(X(Math.cos(a) * r1), Y(Math.sin(a) * r1));
        ctx.stroke();
      }
      // 四象限数据方格
      for (const z of ZONE_LAYOUT) {
        const cx = z.cx, cz = z.cz;
        for (let gx = -2; gx <= 2; gx++) {
          for (let gz = -2; gz <= 2; gz++) {
            ctx.fillStyle = rgba(cfg[z.key].color, (gx + gz) % 2 === 0 ? 0.12 : 0.05);
            const w = 1.5 * m;
            ctx.fillRect(X(cx + gx * 2.4) - w / 2, Y(cz + gz * 2.4) - w / 2, w, w);
          }
        }
      }
    } else if (themeId === 'shadow_realm') {
      // 熔岩裂纹
      for (let k = 0; k < 12; k++) {
        let x = (Math.random() - 0.5) * 60, z = (Math.random() - 0.5) * 60;
        if (Math.hypot(x, z) < 13) x += x < 0 ? -16 : 16;
        ctx.beginPath();
        ctx.moveTo(X(x), Y(z));
        let ang = Math.random() * Math.PI * 2;
        for (let st = 0; st < 9; st++) {
          ang += (Math.random() - 0.5) * 1.1;
          x += Math.cos(ang) * 1.7; z += Math.sin(ang) * 1.7;
          ctx.lineTo(X(x), Y(z));
        }
        ctx.strokeStyle = rgba('#ff428e', 0.2);
        ctx.lineWidth = 0.26 * m;
        ctx.stroke();
        ctx.strokeStyle = rgba('#ffb066', 0.14);
        ctx.lineWidth = 0.1 * m;
        ctx.stroke();
      }
    } else {
      // plaza：四角小广场边框 + 放射铺石 + 落叶
      ctx.strokeStyle = rgba('#ffffff', 0.2);
      ctx.lineWidth = Math.max(1.5, 0.14 * m);
      for (const z of ZONE_LAYOUT) {
        const s2 = 6.2 * m;
        ctx.strokeRect(X(z.cx) - s2, Y(z.cz) - s2, s2 * 2, s2 * 2);
      }
      ctx.strokeStyle = rgba('#ffffff', 0.14);
      ctx.lineWidth = Math.max(1, 0.1 * m);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(X(Math.cos(a) * ZONE_CORE_RADIUS), Y(Math.sin(a) * ZONE_CORE_RADIUS));
        ctx.lineTo(X(Math.cos(a) * (ZONE_CORE_RADIUS + 3.4)), Y(Math.sin(a) * (ZONE_CORE_RADIUS + 3.4)));
        ctx.stroke();
      }
      for (let i = 0; i < 200; i++) {
        const x = (Math.random() - 0.5) * 64, z = (Math.random() - 0.5) * 64;
        if (Math.max(Math.abs(x), Math.abs(z)) < 16) continue;
        ctx.fillStyle = Math.random() > 0.5 ? rgba('#3b8c42', 0.14) : rgba('#f2c14e', 0.1);
        ctx.beginPath(); ctx.arc(X(x), Y(z), (0.08 + Math.random() * 0.14) * m, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 5) 场地边缘方位色带（细描边，提示分区但不刺眼）
    const edge = WORLD_HALF - 0.95;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 0.42 * m;
    const edges = [
      ['nw', -edge, -edge, 0, -edge], ['ne', 0, -edge, edge, -edge],
      ['sw', -edge, edge, 0, edge], ['se', 0, edge, edge, edge],
      ['nw', -edge, -edge, -edge, 0], ['sw', -edge, 0, -edge, edge],
      ['ne', edge, -edge, edge, 0], ['se', edge, 0, edge, edge]
    ];
    for (const [key, ax, az, bx, bz] of edges) {
      ctx.strokeStyle = rgba(cfg[key].color, 0.42);
      ctx.beginPath(); ctx.moveTo(X(ax), Y(az)); ctx.lineTo(X(bx), Y(bz)); ctx.stroke();
    }

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // ---- 场景装饰：锚点与实例化工具（只做表现，不写 obstacles，不影响碰撞与刷怪） ----
  const SCX = WORLD_HALF + 7;  // 地标锚点：四角与东西侧，全部落在可行动区域之外且始终位于镜头前方（南侧会被镜头挡在身后）

  function stdMat(color, extra) {
    return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.82, metalness: 0.12 }, extra || {}));
  }
  function glowMat(color, opacity) {
    if (opacity === undefined) return new T.MeshBasicMaterial({ color: color });
    return new T.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, blending: T.AdditiveBlending, depthWrite: false });
  }
  function addInstanced(parent, geo, mat, list) {
    if (!list || !list.length) return null;
    const mesh = new T.InstancedMesh(geo, mat, list.length);
    const mtx = new T.Matrix4();
    const quat = new T.Quaternion();
    const eul = new T.Euler();
    const pos = new T.Vector3();
    const scl = new T.Vector3();
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      pos.set(t.x || 0, t.y || 0, t.z || 0);
      eul.set(t.rx || 0, t.ry || 0, t.rz || 0);
      quat.setFromEuler(eul);
      scl.set(t.sx || 1, t.sy || 1, t.sz || 1);
      mtx.compose(pos, quat, scl);
      mesh.setMatrixAt(i, mtx);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  // 场内小道具槽位：位于现有掩体之间的空档（半径约 24m，避开 ±15/±14 与 0/±22 的既有障碍）
  const ARENA_PROP_SLOTS = [
    [22.2, 9.2], [9.2, 22.2], [-9.2, 22.2], [-22.2, 9.2],
    [-22.2, -9.2], [-9.2, -22.2], [9.2, -22.2], [22.2, -9.2]
  ];

  // 沿北 / 东 / 西三面布置道具的坐标（南侧在镜头背后，不放东西）
  const EDGE_SLOTS = [
    [-27, -(WORLD_HALF + 1.6)], [-9, -(WORLD_HALF + 1.6)], [9, -(WORLD_HALF + 1.6)], [27, -(WORLD_HALF + 1.6)],
    [-(WORLD_HALF + 1.6), -27], [-(WORLD_HALF + 1.6), -9],
    [WORLD_HALF + 1.6, -27], [WORLD_HALF + 1.6, -9]
  ];

  function buildPlazaScenery(parent, addObstacle) {
    const stone = stdMat('#e4eaf1', { roughness: 0.78 });
    const stoneDark = stdMat('#c3cdd8', { roughness: 0.86 });
    const wood = stdMat('#8a5a3c', { roughness: 0.92 });
    const roofMat = stdMat('#2f6f4a', { roughness: 0.72 });
    const gold = stdMat('#f2c14e', { roughness: 0.35, metalness: 0.72 });
    const water = new T.MeshStandardMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.62, roughness: 0.12, metalness: 0.1, emissive: '#0b3a5e', emissiveIntensity: 0.4 });
    const leafA = stdMat('#3b8c42', { roughness: 0.88, flatShading: true });
    const leafB = stdMat('#54ab52', { roughness: 0.88, flatShading: true });

    // 西北：六角凉亭
    (function () {
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(3.2, 3.5, 0.5, 6), stone);
      base.position.y = 0.25; g.add(base);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const col = new T.Mesh(new T.CylinderGeometry(0.17, 0.2, 3.3, 8), stoneDark);
        col.position.set(Math.cos(a) * 2.5, 2.15, Math.sin(a) * 2.5);
        g.add(col);
      }
      const ring = new T.Mesh(new T.TorusGeometry(2.5, 0.09, 6, 24), gold);
      ring.rotation.x = Math.PI / 2; ring.position.y = 3.7; g.add(ring);
      const dome = new T.Mesh(new T.ConeGeometry(3.6, 1.9, 6), roofMat);
      dome.position.y = 4.72; g.add(dome);
      const finial = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), gold);
      finial.position.y = 5.82; g.add(finial);
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 * i) / 3;
        const lamp = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), glowMat('#ffe9a8'));
        lamp.position.set(Math.cos(a) * 1.5, 3.25, Math.sin(a) * 1.5);
        g.add(lamp);
      }
      g.position.set(-SCX, 0, -SCX);
      g.rotation.y = Math.PI * 0.25;
      parent.add(g);
    })();

    // 东北：三层喷泉
    (function () {
      const g = new T.Group();
      const basin = new T.Mesh(new T.CylinderGeometry(3.4, 3.7, 0.9, 20), stone);
      basin.position.y = 0.45; g.add(basin);
      const pool = new T.Mesh(new T.CircleGeometry(3.05, 24), water);
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.94; g.add(pool);
      const tier1 = new T.Mesh(new T.CylinderGeometry(1.5, 1.7, 0.8, 16), stone);
      tier1.position.y = 1.15; g.add(tier1);
      const pool2 = new T.Mesh(new T.CircleGeometry(1.32, 20), water);
      pool2.rotation.x = -Math.PI / 2; pool2.position.y = 1.58; g.add(pool2);
      const stem = new T.Mesh(new T.CylinderGeometry(0.3, 0.44, 1.4, 12), stone);
      stem.position.y = 2.35; g.add(stem);
      const bowl = new T.Mesh(new T.CylinderGeometry(0.8, 0.55, 0.32, 12), stone);
      bowl.position.y = 3.1; g.add(bowl);
      const jet = new T.Mesh(new T.CylinderGeometry(0.1, 0.26, 2.4, 10, 1, true), water);
      jet.position.y = 4.4; g.add(jet);
      const mist = new T.Mesh(new T.SphereGeometry(0.85, 10, 8), new T.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.16, depthWrite: false }));
      mist.position.y = 6.0; g.add(mist);
      g.position.set(SCX, 0, -SCX);
      parent.add(g);
    })();

    // 西侧：花架长廊
    (function () {
      const g = new T.Group();
      [[-2.2, -1.4], [2.2, -1.4], [-2.2, 1.4], [2.2, 1.4]].forEach(p => {
        const post = new T.Mesh(new T.CylinderGeometry(0.16, 0.18, 2.3, 8), wood);
        post.position.set(p[0], 1.15, p[1]); g.add(post);
      });
      for (let i = -2; i <= 2; i++) {
        const beam = new T.Mesh(new T.BoxGeometry(0.14, 0.12, 3.4), wood);
        beam.position.set(i * 1.05, 2.36, 0); g.add(beam);
      }
      for (const bz of [-1.6, 1.6]) {
        const top = new T.Mesh(new T.BoxGeometry(5.0, 0.14, 0.16), wood);
        top.position.set(0, 2.42, bz); g.add(top);
      }
      const vines = [];
      for (let i = 0; i < 8; i++) {
        vines.push({ x: -2.3 + i * 0.65, y: 2.62, z: (i % 2 ? -1.5 : 1.5), sx: 1 + (i % 3) * 0.2, sy: 1, sz: 1 + (i % 2) * 0.25 });
      }
      addInstanced(g, new T.IcosahedronGeometry(0.34, 0), leafA, vines);
      g.position.set(-SCX, 0, -26);
      g.rotation.y = 0.15;
      parent.add(g);
    })();

    // 东侧：树阵 + 长椅
    (function () {
      const g = new T.Group();
      const trees = [[-1.8, -2.6], [1.9, -2.2], [0.2, 2.6]];
      trees.forEach(([tx, tz], i) => {
        const stem = new T.Mesh(new T.CylinderGeometry(0.24, 0.34, 2.4, 7), stdMat('#6e4c36', { roughness: 0.95 }));
        stem.position.set(tx, 1.2, tz); g.add(stem);
        const crown = new T.Mesh(new T.DodecahedronGeometry(i === 2 ? 1.0 : 1.35, 0), i % 2 ? leafA : leafB);
        crown.position.set(tx, 2.9 + (i === 2 ? 0.1 : 0), tz); g.add(crown);
      });
      const bench = new T.Mesh(new T.BoxGeometry(3.2, 0.42, 0.72), wood);
      bench.position.set(0, 0.46, 0.2); g.add(bench);
      const back = new T.Mesh(new T.BoxGeometry(3.2, 0.5, 0.14), wood);
      back.position.set(0, 0.78, 0.56); g.add(back);
      g.position.set(SCX, 0, -26);
      parent.add(g);
    })();

    // 中景：路灯（实例化）
    addInstanced(parent, new T.CylinderGeometry(0.09, 0.13, 3.4, 8), stdMat('#4b5563', { metalness: 0.55, roughness: 0.45 }),
      EDGE_SLOTS.map(p => ({ x: p[0], y: 1.7, z: p[1] })));
    addInstanced(parent, new T.SphereGeometry(0.26, 10, 8), glowMat('#ffe9a8'),
      EDGE_SLOTS.map(p => ({ x: p[0], y: 3.55, z: p[1] })));

    // 中景：沿边花带（实例化，三色）
    const flowerA = [], flowerB = [], flowerC = [];
    for (let i = 0; i < 54; i++) {
      const side = i % 3;
      const t = -30 + ((i * 7) % 60);
      let x, z;
      if (side === 0) { x = t; z = -(WORLD_HALF + 0.9); }
      else if (side === 1) { x = -(WORLD_HALF + 0.9); z = t; }
      else { x = WORLD_HALF + 0.9; z = t; }
      const item = { x: x, y: 0.24, z: z, sx: 0.8 + (i % 3) * 0.2, sy: 0.8, sz: 0.8 + (i % 2) * 0.3 };
      if (i % 3 === 0) flowerA.push(item); else if (i % 3 === 1) flowerB.push(item); else flowerC.push(item);
    }
    addInstanced(parent, new T.IcosahedronGeometry(0.3, 0), stdMat('#3b8c42', { roughness: 0.9, flatShading: true }), flowerA);
    addInstanced(parent, new T.IcosahedronGeometry(0.24, 0), stdMat('#f6c7d6', { roughness: 0.85, flatShading: true }), flowerB);
    addInstanced(parent, new T.IcosahedronGeometry(0.22, 0), stdMat('#fbe38a', { roughness: 0.85, flatShading: true }), flowerC);

    // 中景护栏：北 / 东 / 西三面矮绿篱，南面只留低沿
    const hedge = stdMat('#356e3a', { roughness: 0.95, flatShading: true });
    addInstanced(parent, new T.BoxGeometry(5.6, 0.95, 1.0), hedge, [
      { x: -24, y: 0.48, z: -(WORLD_HALF + 2.9) }, { x: -12, y: 0.48, z: -(WORLD_HALF + 2.9) },
      { x: 12, y: 0.48, z: -(WORLD_HALF + 2.9) }, { x: 24, y: 0.48, z: -(WORLD_HALF + 2.9) },
      { x: -(WORLD_HALF + 2.9), y: 0.48, z: -24 }, { x: -(WORLD_HALF + 2.9), y: 0.48, z: -12 },
      { x: WORLD_HALF + 2.9, y: 0.48, z: -24 }, { x: WORLD_HALF + 2.9, y: 0.48, z: -12 }
    ]);

    // 场内：花钵（8 座，可环绕的小掩体）
    (function () {
      const bloomsA = [], bloomsB = [], leaves = [];
      ARENA_PROP_SLOTS.forEach(([px, pz], i) => {
        const g = new T.Group();
        const pot = new T.Mesh(new T.CylinderGeometry(0.8, 0.62, 1.15, 12), stone);
        pot.position.y = 0.575; g.add(pot);
        addObstacle(px, pz, 1.7, 1.4, 1.7, g, '#7ec86a');
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + i;
          const item = { x: px + Math.cos(a) * 0.4, y: 1.42, z: pz + Math.sin(a) * 0.4, sx: 1, sy: 1, sz: 1 };
          if (k % 2) bloomsA.push(item); else bloomsB.push(item);
          leaves.push({ x: px + Math.cos(a + 0.6) * 0.48, y: 1.2, z: pz + Math.sin(a + 0.6) * 0.48 });
        }
      });
      addInstanced(parent, new T.IcosahedronGeometry(0.3, 0), stdMat('#f6c7d6', { roughness: 0.85, flatShading: true }), bloomsA);
      addInstanced(parent, new T.IcosahedronGeometry(0.28, 0), stdMat('#fbe38a', { roughness: 0.85, flatShading: true }), bloomsB);
      addInstanced(parent, new T.IcosahedronGeometry(0.38, 0), leafA, leaves);
    })();

    // 远景：地平线低多边形山脊
    const hills = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      if (Math.sin(a) > 0.55) continue;
      const r = 86 + (i % 3) * 9;
      hills.push({ x: Math.cos(a) * r, y: 5, z: Math.sin(a) * r, ry: i * 0.7, sx: 1 + (i % 4) * 0.22, sy: 0.75 + (i % 3) * 0.3, sz: 1 + (i % 4) * 0.22 });
    }
    addInstanced(parent, new T.ConeGeometry(14, 20, 5), stdMat('#5b7f63', { roughness: 0.95, flatShading: true }), hills);
  }

  function buildHarborScenery(parent, addObstacle) {
    const steel = stdMat('#48586b', { roughness: 0.66, metalness: 0.4 });
    const steelDark = stdMat('#2f3d4c', { roughness: 0.72, metalness: 0.35 });
    const white = stdMat('#e6edf3', { roughness: 0.6, metalness: 0.1 });
    const redMat = stdMat('#c0392b', { roughness: 0.7 });
    const amber = stdMat('#e0a43a', { roughness: 0.6, metalness: 0.3 });
    const glass = new T.MeshStandardMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.4, roughness: 0.1, metalness: 0.2, emissive: '#1e6b9e', emissiveIntensity: 0.5 });

    // 西北：集装箱堆场
    (function () {
      const g = new T.Group();
      const cols = ['#b83c34', '#266d85', '#c98826', '#2e587a'];
      const boxes = [[5.8, 2.4, 2.6, 0, 1.2, 0, 0], [5.8, 2.4, 2.6, 0.3, 3.65, 0.1, 0], [4.8, 2.2, 2.4, -1.4, 6.0, 0.4, 0], [2.6, 2.4, 5.8, 5.8, 1.2, 0.6, 0.18]];
      boxes.forEach((bx, i) => {
        const m = new T.Mesh(new T.BoxGeometry(bx[0], bx[1], bx[2]), stdMat(cols[i % cols.length], { roughness: 0.68, metalness: 0.3 }));
        m.position.set(bx[3], bx[4], bx[5]); m.rotation.y = bx[6];
        g.add(m);
      });
      g.position.set(-SCX, 0, -SCX);
      g.rotation.y = 0.35;
      parent.add(g);
    })();

    // 东北：灯塔 + 光束
    (function () {
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(2.0, 2.6, 1.2, 12), steelDark); base.position.y = 0.6; g.add(base);
      const tower = new T.Mesh(new T.CylinderGeometry(1.15, 1.75, 9.5, 14), white); tower.position.y = 5.35; g.add(tower);
      const b1 = new T.Mesh(new T.CylinderGeometry(1.5, 1.62, 1.1, 14), redMat); b1.position.y = 3.4; g.add(b1);
      const b2 = new T.Mesh(new T.CylinderGeometry(1.3, 1.4, 1.1, 14), redMat); b2.position.y = 6.6; g.add(b2);
      const gallery = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 0.28, 14), steelDark); gallery.position.y = 10.2; g.add(gallery);
      const lantern = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 1.5, 12), glass); lantern.position.y = 11.1; g.add(lantern);
      const lightSrc = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), glowMat('#fff0a8')); lightSrc.position.y = 11.1; g.add(lightSrc);
      const cap = new T.Mesh(new T.ConeGeometry(1.4, 1.3, 12), redMat); cap.position.y = 12.5; g.add(cap);
      const beam = new T.Mesh(new T.ConeGeometry(1.4, 16, 10, 1, true), glowMat('#ffe9a8', 0.14));
      beam.rotation.z = Math.PI / 2; beam.position.set(8, 11.1, 0); g.add(beam);
      g.position.set(SCX, 0, -SCX);
      g.rotation.y = Math.PI;
      parent.add(g);
    })();

    // 西侧：储油罐
    (function () {
      const g = new T.Group();
      [[-2.6, 0], [2.4, 0.6], [0, -3.6]].forEach(([ox, oz]) => {
        const tank = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 2.8, 16), white);
        tank.position.set(ox, 1.4, oz); g.add(tank);
        const rim = new T.Mesh(new T.TorusGeometry(1.9, 0.1, 6, 20), amber);
        rim.rotation.x = Math.PI / 2; rim.position.set(ox, 2.8, oz); g.add(rim);
      });
      g.position.set(-SCX, 0, -26);
      parent.add(g);
    })();

    // 东侧：仓库 + 卷帘门
    (function () {
      const g = new T.Group();
      const body = new T.Mesh(new T.BoxGeometry(10, 3.0, 5.6), steel); body.position.y = 1.5; g.add(body);
      const roof = new T.Mesh(new T.CylinderGeometry(0.001, 4.2, 1.6, 4), steelDark);
      roof.rotation.y = Math.PI / 4; roof.scale.set(1.7, 1, 0.95); roof.position.y = 3.75; g.add(roof);
      for (const dx of [-3.0, 0, 3.0]) {
        const door = new T.Mesh(new T.BoxGeometry(2.2, 2.0, 0.16), amber); door.position.set(dx, 1.0, 2.85); g.add(door);
      }
      g.position.set(SCX, 0, -26);
      g.rotation.y = -0.1;
      parent.add(g);
    })();

    // 中景：高杆灯
    const mastPos = [[-26, -(WORLD_HALF + 2.4)], [26, -(WORLD_HALF + 2.4)], [-(WORLD_HALF + 2.4), -12], [WORLD_HALF + 2.4, -12]];
    addInstanced(parent, new T.CylinderGeometry(0.14, 0.2, 9.5, 8), stdMat('#5a6b7d', { metalness: 0.5, roughness: 0.5 }),
      mastPos.map(p => ({ x: p[0], y: 4.75, z: p[1] })));
    addInstanced(parent, new T.BoxGeometry(2.4, 0.22, 0.5), glowMat('#ffe9a8'),
      mastPos.map(p => ({ x: p[0], y: 9.55, z: p[1] })));

    // 中景：系缆桩（沿北 / 东西边缘）
    const bollards = [];
    for (let i = 0; i < 16; i++) {
      const t = -30 + i * 4;
      if (i % 2 === 0) bollards.push({ x: t, y: 0.45, z: -(WORLD_HALF + 2.2) });
      else bollards.push({ x: (i % 4 === 1 ? -1 : 1) * (WORLD_HALF + 2.2), y: 0.45, z: -30 + (i - 1) * 2 });
    }
    addInstanced(parent, new T.CylinderGeometry(0.26, 0.32, 0.9, 10), stdMat('#2b3642', { metalness: 0.5, roughness: 0.6 }), bollards);
    addInstanced(parent, new T.CylinderGeometry(0.34, 0.34, 0.16, 10), amber, bollards.map(b => ({ x: b.x, y: 0.94, z: b.z })));

    // 中景：防撞栏杆（北 / 东 / 西）
    addInstanced(parent, new T.BoxGeometry(6.4, 0.16, 0.16), stdMat('#d98a2b', { metalness: 0.45, roughness: 0.5 }), [
      { x: -20, y: 0.95, z: -(WORLD_HALF + 3.2) }, { x: -6, y: 0.95, z: -(WORLD_HALF + 3.2) },
      { x: 8, y: 0.95, z: -(WORLD_HALF + 3.2) }, { x: 22, y: 0.95, z: -(WORLD_HALF + 3.2) },
      { x: -(WORLD_HALF + 3.2), y: 0.95, z: -18 }, { x: -(WORLD_HALF + 3.2), y: 0.95, z: -4 },
      { x: WORLD_HALF + 3.2, y: 0.95, z: -18 }, { x: WORLD_HALF + 3.2, y: 0.95, z: -4 }
    ]);

    // 场内：货箱堆（8 处，可环绕的小掩体）
    (function () {
      const bands = [], pallets = [];
      ARENA_PROP_SLOTS.forEach(([px, pz], i) => {
        const g = new T.Group();
        const box = new T.Mesh(new T.BoxGeometry(1.7, 1.5, 1.5), stdMat(['#b83c34', '#266d85', '#c98826'][i % 3], { roughness: 0.7, metalness: 0.25 }));
        box.position.y = 0.75; box.rotation.y = (i % 2 ? 0.18 : -0.12);
        g.add(box);
        addObstacle(px, pz, 2.0, 1.5, 1.9, g, '#e89d38');
        bands.push({ x: px, y: 0.75, z: pz, ry: box.rotation.y });
        pallets.push({ x: px, y: 0.06, z: pz, ry: box.rotation.y });
      });
      addInstanced(parent, new T.BoxGeometry(1.78, 0.18, 1.58), stdMat('#f2d06b', { roughness: 0.6 }), bands);
      addInstanced(parent, new T.BoxGeometry(2.1, 0.12, 2.0), stdMat('#6b5540', { roughness: 0.95 }), pallets);
    })();

    // 远景：浮标 / 航标灯（水面）
    const buoys = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.5;
      if (Math.sin(a) > 0.5) continue;
      const r = 52 + (i % 3) * 12;
      buoys.push({ x: Math.cos(a) * r, y: 0.5, z: Math.sin(a) * r });
    }
    addInstanced(parent, new T.ConeGeometry(1.1, 1.8, 8), redMat, buoys);
    addInstanced(parent, new T.SphereGeometry(0.34, 8, 8), glowMat('#ffe9a8'), buoys.map(b => ({ x: b.x, y: 1.9, z: b.z })));
  }

  function buildVirtualScenery(parent, addObstacle) {
    const navy = stdMat('#1e3a5f', { roughness: 0.25, metalness: 0.55, emissive: '#0284c7', emissiveIntensity: 0.45 });
    const gold = stdMat('#f4ca54', { roughness: 0.3, metalness: 0.6, emissive: '#b47812', emissiveIntensity: 0.4 });
    const cyan = glowMat('#38bdf8', 0.5);
    const goldGlow = glowMat('#fde047', 0.5);
    const holoMat = new T.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.24, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
    const holoGold = new T.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.22, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });

    // 西北：全息数据屏阵（三块倾斜光屏 + 底座）
    (function () {
      const g = new T.Group();
      for (let i = 0; i < 3; i++) {
        const panel = new T.Mesh(new T.PlaneGeometry(5.6, 3.2), i % 2 ? holoGold : holoMat);
        panel.position.set(-3.2 + i * 3.2, 4.2 + (i % 2) * 0.8, -1.2 + (i % 2) * 0.6);
        panel.rotation.y = -0.35 + i * 0.35;
        panel.rotation.x = -0.18;
        g.add(panel);
        const frame = new T.Mesh(new T.BoxGeometry(5.8, 0.14, 0.14), i % 2 ? gold : navy);
        frame.position.set(panel.position.x, panel.position.y - 1.66, panel.position.z);
        frame.rotation.y = panel.rotation.y;
        g.add(frame);
        const pole = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 4.0, 8), navy);
        pole.position.set(panel.position.x, 2.0, panel.position.z + 0.4);
        g.add(pole);
      }
      g.position.set(-SCX, 0, -SCX);
      g.rotation.y = 0.5;
      parent.add(g);
    })();

    // 东北：能量拱门
    (function () {
      const g = new T.Group();
      for (const px of [-2.6, 2.6]) {
        const p = new T.Mesh(new T.CylinderGeometry(0.5, 0.62, 7.2, 10), navy);
        p.position.set(px, 3.6, 0); g.add(p);
        const cap = new T.Mesh(new T.BoxGeometry(1.1, 0.4, 1.1), gold);
        cap.position.set(px, 7.4, 0); g.add(cap);
      }
      const arch = new T.Mesh(new T.TorusGeometry(2.6, 0.26, 8, 24, Math.PI), goldGlow);
      arch.position.y = 7.2; g.add(arch);
      const inner = new T.Mesh(new T.TorusGeometry(2.6, 0.1, 6, 24, Math.PI), cyan);
      inner.position.y = 7.2; inner.scale.set(0.82, 0.82, 0.82); g.add(inner);
      g.position.set(SCX, 0, -SCX);
      g.rotation.y = -0.35;
      parent.add(g);
    })();

    // 西侧：能量塔群 + 悬浮环
    (function () {
      const g = new T.Group();
      [[-2.6, 0], [2.4, -1.6], [0.6, 2.4]].forEach(([ox, oz], i) => {
        const tower = new T.Mesh(new T.CylinderGeometry(0.5, 0.72, 5.2 + i * 0.9, 12), navy);
        tower.position.set(ox, (5.2 + i * 0.9) / 2, oz); g.add(tower);
        const band = new T.Mesh(new T.TorusGeometry(0.62, 0.08, 6, 18), i % 2 ? goldGlow : cyan);
        band.rotation.x = Math.PI / 2; band.position.set(ox, 3.4, oz); g.add(band);
      });
      const halo = new T.Mesh(new T.TorusGeometry(4.2, 0.08, 8, 40), cyan);
      halo.rotation.x = Math.PI / 2; halo.position.y = 7.2; g.add(halo);
      const halo2 = new T.Mesh(new T.TorusGeometry(3.0, 0.06, 8, 36), goldGlow);
      halo2.rotation.x = Math.PI / 2; halo2.position.y = 8.6; g.add(halo2);
      g.position.set(-SCX, 0, -26);
      parent.add(g);
    })();

    // 东侧：核心机柜阵列
    (function () {
      const g = new T.Group();
      const rackMat = stdMat('#16283f', { roughness: 0.4, metalness: 0.5 });
      for (let i = 0; i < 4; i++) {
        const rack = new T.Mesh(new T.BoxGeometry(1.5, 2.4, 1.1), rackMat);
        rack.position.set(-2.4 + i * 1.6, 1.2, 0); g.add(rack);
      }
      const strips = [];
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          strips.push({ x: -2.4 + i * 1.6, y: 0.8 + j * 0.5, z: 0.58 });
        }
      }
      addInstanced(g, new T.BoxGeometry(1.1, 0.1, 0.06), glowMat('#34d399'), strips);
      g.position.set(SCX, 0, -26);
      parent.add(g);
    })();

    // 场内：全息终端（8 座，可环绕的小掩体）
    (function () {
      const rings = [], cores = [];
      ARENA_PROP_SLOTS.forEach(([px, pz], i) => {
        const g = new T.Group();
        const base = new T.Mesh(new T.CylinderGeometry(0.7, 0.9, 0.35, 10), navy);
        base.position.y = 0.175; g.add(base);
        const body = new T.Mesh(new T.BoxGeometry(0.9, 1.5, 0.9), stdMat('#16283f', { roughness: 0.35, metalness: 0.55 }));
        body.position.y = 1.05; body.rotation.y = 0.4 + i * 0.3; g.add(body);
        addObstacle(px, pz, 1.8, 1.8, 1.8, g, '#38bdf8');
        rings.push({ x: px, y: 1.86, z: pz, rx: Math.PI / 2, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 });
        cores.push({ x: px, y: 1.86, z: pz });
      });
      addInstanced(parent, new T.TorusGeometry(0.42, 0.06, 6, 20), glowMat('#38bdf8'), rings);
      addInstanced(parent, new T.OctahedronGeometry(0.22, 0), glowMat('#fde047'), cores);
    })();

    // 中景：能量柱（沿北 / 东 / 西边缘）
    addInstanced(parent, new T.BoxGeometry(0.5, 6.5, 0.5), navy, EDGE_SLOTS.map(p => ({ x: p[0], y: 3.25, z: p[1] })));
    addInstanced(parent, new T.OctahedronGeometry(0.3, 0), glowMat('#7dd3fc'), EDGE_SLOTS.map(p => ({ x: p[0], y: 7.0, z: p[1] })));

    // 中景：悬浮光环（远近各一圈）
    const ringA = new T.Mesh(new T.TorusGeometry(9, 0.12, 6, 48), cyan);
    ringA.rotation.x = Math.PI / 2; ringA.position.set(0, 9.5, -WORLD_HALF - 6); parent.add(ringA);
    const ringB = new T.Mesh(new T.TorusGeometry(6, 0.1, 6, 40), goldGlow);
    ringB.rotation.x = Math.PI / 2; ringB.position.set(0, 12.5, -WORLD_HALF - 6); parent.add(ringB);
  }

  function buildShadowScenery(parent, addObstacle) {
    const rock = stdMat('#422056', { roughness: 0.55, metalness: 0.42, flatShading: true });
    const rockDark = stdMat('#2a1438', { roughness: 0.6, metalness: 0.35, flatShading: true });
    const bone = stdMat('#cbb8d6', { roughness: 0.7, metalness: 0.1 });
    const magenta = glowMat('#ff428e');
    const emberG = glowMat('#ffb066', 0.65);

    // 西北：紫晶簇
    (function () {
      const g = new T.Group();
      const shards = [[0, 0, 0, 2.2, 4.2], [-1.8, 0.6, -1.2, 1.4, 2.6], [1.6, 0.4, -1.4, 1.3, 2.2], [0.4, 0.8, 1.8, 1.2, 2.8], [-1.2, 0.3, 1.6, 1.0, 1.8]];
      shards.forEach((sh, i) => {
        const cru = new T.Mesh(new T.OctahedronGeometry(sh[3], 0), i % 2 ? rock : rockDark);
        cru.scale.set(1, sh[4] / sh[3] * 0.8, 1);
        cru.position.set(sh[0], sh[4] * 0.55, sh[2]);
        cru.rotation.set(0.08 * (i % 2 ? 1 : -1), i * 0.7, 0.06 * (i % 3));
        g.add(cru);
      });
      const core = new T.Mesh(new T.OctahedronGeometry(0.7, 0), magenta);
      core.position.y = 4.4; g.add(core);
      g.position.set(-SCX, 0, -SCX);
      parent.add(g);
    })();

    // 东北：祭坛（低矮，前景不挡镜头）
    (function () {
      const g = new T.Group();
      const dais = new T.Mesh(new T.CylinderGeometry(3.4, 3.8, 0.7, 8), rockDark);
      dais.position.y = 0.35; g.add(dais);
      const ring = new T.Mesh(new T.TorusGeometry(2.6, 0.12, 6, 32), magenta);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.72; g.add(ring);
      const step2 = new T.Mesh(new T.CylinderGeometry(1.8, 2.1, 0.6, 8), rock);
      step2.position.y = 1.0; g.add(step2);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const horn = new T.Mesh(new T.ConeGeometry(0.28, 2.2, 6), bone);
        horn.position.set(Math.cos(a) * 2.9, 1.8, Math.sin(a) * 2.9);
        horn.rotation.z = Math.cos(a) * 0.22; horn.rotation.x = -Math.sin(a) * 0.22;
        g.add(horn);
      }
      const flame = new T.Mesh(new T.OctahedronGeometry(0.5, 0), emberG);
      flame.position.y = 2.4; g.add(flame);
      g.position.set(SCX, 0, -SCX);
      parent.add(g);
    })();

    // 西侧：骨柱群
    (function () {
      const g = new T.Group();
      [[-2.4, 0.4, 3.4, 0.1], [0.2, -1.6, 4.2, -0.08], [2.6, 0.8, 2.8, 0.06]].forEach(([ox, oz, h, tilt], i) => {
        const col = new T.Mesh(new T.CylinderGeometry(0.3, 0.46, h, 7), bone);
        col.position.set(ox, h / 2, oz); col.rotation.z = tilt; g.add(col);
        const cap = new T.Mesh(new T.OctahedronGeometry(0.36, 0), rock);
        cap.position.set(ox - tilt * h * 0.5, h + 0.18, oz); g.add(cap);
      });
      g.position.set(-SCX, 0, -26);
      parent.add(g);
    })();

    // 东侧：碎石堆 + 悬浮碎晶
    (function () {
      const g = new T.Group();
      const rocks = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const r = 1.4 + (i % 3) * 0.9;
        rocks.push({
          x: Math.cos(a) * r, y: 0.35 + (i % 3) * 0.32, z: Math.sin(a) * r,
          rx: i * 0.6, ry: i * 0.9, sx: 0.6 + (i % 4) * 0.18, sy: 0.5 + (i % 3) * 0.25, sz: 0.6 + (i % 2) * 0.2
        });
      }
      addInstanced(g, new T.OctahedronGeometry(0.7, 0), rockDark, rocks);
      addInstanced(g, new T.OctahedronGeometry(0.28, 0), magenta, [
        { x: -1.2, y: 3.2, z: 0.4, rx: 0.4, ry: 0.3 }, { x: 1.4, y: 3.8, z: -0.6, rx: 0.9, ry: 0.8 },
        { x: 0.2, y: 4.6, z: 0.9, rx: 0.6, ry: 1.2 }
      ]);
      g.position.set(SCX, 0, -26);
      parent.add(g);
    })();

    // 场内：晶簇（8 处，可环绕的小掩体）
    (function () {
      const smalls = [], glints = [];
      ARENA_PROP_SLOTS.forEach(([px, pz], i) => {
        const g = new T.Group();
        const main = new T.Mesh(new T.OctahedronGeometry(0.85, 0), i % 2 ? rock : rockDark);
        main.scale.set(1, 1.35, 1); main.position.y = 1.05; main.rotation.y = i * 0.5; g.add(main);
        const side = new T.Mesh(new T.OctahedronGeometry(0.55, 0), rockDark);
        side.position.set(0.5, 0.5, 0.4); side.rotation.y = i; g.add(side);
        addObstacle(px, pz, 1.8, 1.7, 1.8, g, '#e84898');
        smalls.push({ x: px - 0.5, y: 0.42, z: pz - 0.4, rx: 0.2, ry: i, rz: 0.1, sx: 0.8, sy: 1.1, sz: 0.8 });
        glints.push({ x: px, y: 2.1, z: pz });
      });
      addInstanced(parent, new T.OctahedronGeometry(0.42, 0), rockDark, smalls);
      addInstanced(parent, new T.OctahedronGeometry(0.16, 0), glowMat('#ff428e'), glints);
    })();

    // 中景：锯齿岩墙（北 / 东 / 西）
    const wallRocks = [];
    EDGE_SLOTS.forEach((p, i) => {
      wallRocks.push({ x: p[0], y: 0.6, z: p[1], rx: 0.1, ry: i * 0.8, rz: 0.08, sx: 1.1, sy: 1.3 + (i % 3) * 0.5, sz: 1.1 });
    });
    addInstanced(parent, new T.OctahedronGeometry(0.9, 0), rockDark, wallRocks);

    // 中景：漂浮碎晶（沿北 / 东 / 西上空）
    const floaters = [];
    for (let i = 0; i < 26; i++) {
      const t = i % 3;
      const u = -32 + ((i * 5) % 64);
      let x, z;
      if (t === 0) { x = u; z = -(WORLD_HALF + 4 + (i % 3) * 3); }
      else if (t === 1) { x = -(WORLD_HALF + 4 + (i % 3) * 3); z = u; }
      else { x = WORLD_HALF + 4 + (i % 3) * 3; z = u; }
      floaters.push({ x: x, y: 4.5 + (i % 5) * 1.6, z: z, rx: i * 0.4, ry: i * 0.7, sx: 0.5 + (i % 3) * 0.25, sy: 0.8 + (i % 4) * 0.3, sz: 0.5 + (i % 3) * 0.25 });
    }
    addInstanced(parent, new T.OctahedronGeometry(0.5, 0), rock, floaters);
    addInstanced(parent, new T.OctahedronGeometry(0.16, 0), magenta, floaters.map(f => ({ x: f.x, y: f.y + 0.1, z: f.z })));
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

    // ---- 贴地叠加层（道路 / 分区底色 / 地面细节，无文字） ----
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

    // ---- 场景装饰：四主题各自的地标建筑、街道道具、中景与远景层次 ----
    if (themeId === 'harbor') buildHarborScenery(group, addObstacle);
    else if (themeId === 'virtual_room') buildVirtualScenery(group, addObstacle);
    else if (themeId === 'shadow_realm') buildShadowScenery(group, addObstacle);
    else buildPlazaScenery(group, addObstacle);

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
