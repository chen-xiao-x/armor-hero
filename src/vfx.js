(() => {
  'use strict';

  const T = window.THREE;
  if (!T) return;

  function makeCanvasTex(w, h, drawFn, repeat = false) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = T.RepeatWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  // 1. Stylized Hades-style Crescent Slash Brush Texture (white/grayscale alpha for crisp color tinting)
  function createSlashArcTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // Sweeping tapered energy ribbon from -120deg to +100deg (leading edge at +angle, tail feathered at -angle)
      const steps = 110;
      const startA = -Math.PI * 0.68;
      const endA = Math.PI * 0.58;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const a0 = startA + (endA - startA) * t;
        const a1 = startA + (endA - startA) * Math.min(1, t + 1.35 / steps);
        const taper = Math.pow(Math.sin(t * Math.PI), 0.72) * (0.28 + 0.72 * Math.pow(t, 0.55));
        const rOut = W * (0.455 + 0.015 * Math.sin(t * Math.PI));
        const rIn = rOut - W * (0.045 + 0.19 * taper);
        const alpha = Math.pow(t, 0.7) * Math.sin(t * Math.PI) * 0.95;

        const g = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.35, `rgba(255,255,255,${(alpha * 0.42).toFixed(3)})`);
        g.addColorStop(0.76, `rgba(255,255,255,${(alpha * 0.95).toFixed(3)})`);
        g.addColorStop(0.92, `rgba(255,255,255,${alpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rOut, a0, a1, false);
        ctx.arc(0, 0, Math.max(10, rIn), a1, a0, true);
        ctx.closePath();
        ctx.fill();
      }

      // Dynamic stylized brush streaks along the arc
      for (let s = 0; s < 5; s++) {
        const r = W * (0.33 + s * 0.03);
        ctx.strokeStyle = `rgba(255,255,255,${s === 3 ? 0.92 : 0.48})`;
        ctx.lineWidth = s === 3 ? 5.5 : 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r, startA + 0.25 + s * 0.08, endA - 0.05 - (s % 2) * 0.14);
        ctx.stroke();
      }

      // Micro slash sparks flying off the blade rim
      for (let k = 0; k < 22; k++) {
        const a = startA + 0.2 + Math.random() * (endA - startA - 0.2);
        const r = W * (0.30 + Math.random() * 0.18);
        const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
        ctx.fillStyle = `rgba(255,255,255,${(0.45 + Math.random() * 0.5).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 6 + Math.random() * 10, 1.8, a + Math.PI / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // 2. Soft High-Craft Shockwave Ring Texture (radial energy rays + sharp glowing rim, never harsh flat ring)
  function createShockRingTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      const g = ctx.createRadialGradient(cx, cy, W * 0.24, cx, cy, W * 0.49);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.48, 'rgba(255,255,255,0.08)');
      g.addColorStop(0.76, 'rgba(255,255,255,0.58)');
      g.addColorStop(0.88, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.95, 'rgba(255,255,255,0.45)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Crisp inner highlight ring + radial energy ticks
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.43, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const r1 = W * (0.31 + (i % 3) * 0.025);
        const r2 = W * (0.44 + (i % 2) * 0.035);
        ctx.strokeStyle = `rgba(255,255,255,${i % 2 ? 0.52 : 0.26})`;
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  // 3. Spiral Pressurized Lance Thrust Texture (Black-Rhino Meteor Spear & Hydro Drill!)
  function createLanceThrustTex() {
    return makeCanvasTex(512, 256, (ctx, W, H) => {
      const cy = H * 0.5;
      // Tapered outer spear envelope (pointed tip at right W, feathered tail at left 0)
      const grad = ctx.createLinearGradient(0, cy, W, cy);
      grad.addColorStop(0.0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.52)');
      grad.addColorStop(0.75, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.95, 'rgba(255,255,255,1)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(16, cy);
      ctx.quadraticCurveTo(W * 0.48, H * 0.06, W * 0.98, cy);
      ctx.quadraticCurveTo(W * 0.48, H * 0.94, 16, cy);
      ctx.closePath();
      ctx.fill();

      // Diagonal spiraling drill pressure bands
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 9; i++) {
        const x = 40 + i * 52;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(180,245,255,0.45)';
        ctx.lineWidth = i % 2 === 0 ? 11 : 6;
        ctx.beginPath();
        ctx.moveTo(x - 28, 12);
        ctx.quadraticCurveTo(x + 18, cy, x - 18, H - 12);
        ctx.stroke();
      }
      ctx.restore();

      // Piercing white needle core
      const coreG = ctx.createLinearGradient(0, cy, W, cy);
      coreG.addColorStop(0, 'rgba(255,255,255,0)');
      coreG.addColorStop(0.35, 'rgba(255,255,255,0.95)');
      coreG.addColorStop(0.96, 'rgba(255,255,255,1)');
      coreG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.moveTo(45, cy);
      ctx.quadraticCurveTo(W * 0.55, cy - 22, W * 0.99, cy);
      ctx.quadraticCurveTo(W * 0.55, cy + 22, 45, cy);
      ctx.closePath();
      ctx.fill();
    });
  }

  // 4. HOLLOW-CENTER Thunder-Staff Cyclone Ring (Xueao 震雷棍 — 100% clear center so hero is NEVER obscured!)
  function createHollowWhirlTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // Strictly hollow center: draw two diametrically opposite sweeping metallic-gold thunder staff arcs from r = 0.54..0.94
      for (const baseAngle of [0, Math.PI]) {
        const steps = 64;
        for (let i = 0; i < steps; i++) {
          const t = i / (steps - 1);
          const a0 = baseAngle + t * Math.PI * 0.84;
          const a1 = baseAngle + Math.min(1, t + 1.4 / steps) * Math.PI * 0.84;
          const alpha = Math.pow(t, 1.35) * (1 - Math.pow(Math.max(0, (t - 0.88) / 0.12), 2));
          const rIn = W * (0.29 + 0.04 * (1 - t));
          const rOut = W * (0.42 + 0.065 * t);

          const g = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
          g.addColorStop(0, 'rgba(255,230,112,0)');
          g.addColorStop(0.38, `rgba(255,212,72,${(alpha * 0.36).toFixed(3)})`);
          g.addColorStop(0.78, `rgba(255,236,145,${(alpha * 0.86).toFixed(3)})`);
          g.addColorStop(0.92, `rgba(255,255,255,${(alpha * 0.95).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255,230,112,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rOut, a0, a1, false);
          ctx.arc(0, 0, rIn, a1, a0, true);
          ctx.closePath();
          ctx.fill();
        }

        // Crisp glowing staff-tip flare & crackling lightning filament along outer rim
        const tipA = baseAngle + Math.PI * 0.83;
        const tx = Math.cos(tipA) * W * 0.435;
        const ty = Math.sin(tipA) * W * 0.435;
        const flare = ctx.createRadialGradient(tx, ty, 2, tx, ty, 38);
        flare.addColorStop(0, 'rgba(255,255,255,1)');
        flare.addColorStop(0.35, 'rgba(255,234,120,0.9)');
        flare.addColorStop(1, 'rgba(255,210,70,0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(tx, ty, 38, 0, Math.PI * 2);
        ctx.fill();

        // Jagged electric arc hugging outer rim only (never crossing center!)
        ctx.strokeStyle = 'rgba(235,248,255,0.92)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let j = 0; j <= 16; j++) {
          const u = j / 16;
          const aa = baseAngle + 0.25 + u * Math.PI * 0.58;
          const rr = W * (0.405 + ((j % 2 === 0 ? 1 : -1) * 0.022));
          const px = Math.cos(aa) * rr, py = Math.sin(aa) * rr;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Guarantee 100% transparent center circle (r < 0.25*W) so Xueao is crystal clear
      ctx.globalCompositeOperation = 'destination-out';
      const cut = ctx.createRadialGradient(0, 0, W * 0.18, 0, 0, W * 0.28);
      cut.addColorStop(0, 'rgba(0,0,0,1)');
      cut.addColorStop(0.75, 'rgba(0,0,0,1)');
      cut.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cut;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // 5. Razor Triple-Claw Gouge Texture (Dihu 裂地爪!)
  function createClawSlashTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      const drawClawSet = rot => {
        ctx.save();
        ctx.rotate(rot);
        for (const [oy, thick, len] of [[-78, 22, 205], [0, 30, 232], [78, 22, 205]]) {
          const g = ctx.createLinearGradient(-len, oy, len, oy);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(0.2, 'rgba(255,255,255,0.78)');
          g.addColorStop(0.55, 'rgba(255,255,255,1)');
          g.addColorStop(0.88, 'rgba(255,255,255,0.85)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(-len, oy + 14);
          ctx.quadraticCurveTo(0, oy - thick, len, oy - 6);
          ctx.quadraticCurveTo(0, oy + thick * 0.72, -len, oy + 14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawClawSet(-0.56);
      drawClawSet(0.56);
      ctx.restore();
    });
  }

  // 6. Rising Plasma / Waterfall / Thunder Pillar Texture (soft top/bottom fade + vertical streaks!)
  function createPillarFlowTex() {
    return makeCanvasTex(256, 512, (ctx, W, H) => {
      // Soft vertical fade mask
      const vMask = ctx.createLinearGradient(0, 0, 0, H);
      vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
      vMask.addColorStop(0.18, 'rgba(255,255,255,0.65)');
      vMask.addColorStop(0.55, 'rgba(255,255,255,0.95)');
      vMask.addColorStop(0.92, 'rgba(255,255,255,0.85)');
      vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = vMask;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 18; i++) {
        const x = (i / 18) * W + (i % 2) * 6;
        const w = 4 + (i % 4) * 5;
        const lg = ctx.createLinearGradient(x, 0, x, H);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.3 + (i % 3) * 0.1, 'rgba(255,255,255,0.95)');
        lg.addColorStop(0.85, 'rgba(255,255,255,0.75)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(x, 0, w, H);
      }
      ctx.restore();
    }, true);
  }

  // 7. Tectonic Glowing Earth Fissure Texture (Dihu 裂地掌 & 裂地劈!)
  function createFissureTex() {
    return makeCanvasTex(512, 256, (ctx, W, H) => {
      const cy = H * 0.5;
      // Outer magma glow
      const glow = ctx.createRadialGradient(W * 0.5, cy, 12, W * 0.5, cy, W * 0.48);
      glow.addColorStop(0, 'rgba(255,190,64,0.85)');
      glow.addColorStop(0.55, 'rgba(230,115,24,0.42)');
      glow.addColorStop(1, 'rgba(180,60,10,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Jagged main obsidian-bordered magma crack
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const x = 18 + t * (W - 36);
        const y = cy + (i === 0 || i === 18 ? 0 : Math.sin(i * 2.3) * 28 + ((i % 2) ? -12 : 12));
        pts.push([x, y]);
      }

      // Dark charred rim for high-contrast readability on bright plaza ground!
      ctx.strokeStyle = 'rgba(28,14,6,0.85)';
      ctx.lineWidth = 34;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();

      // Molten amber inner crack
      ctx.strokeStyle = 'rgba(255,168,36,0.96)';
      ctx.lineWidth = 18;
      ctx.stroke();

      // White-hot core vein
      ctx.strokeStyle = 'rgba(255,250,204,1)';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Branching tectonic fractures
      for (let i = 2; i < pts.length - 2; i += 2) {
        const [x, y] = pts[i];
        const dir = i % 4 === 0 ? 1 : -1;
        ctx.strokeStyle = 'rgba(255,180,55,0.82)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 22, y + dir * 42);
        ctx.lineTo(x + 48, y + dir * 68);
        ctx.stroke();
      }
    });
  }

  // 8. Foaming Waterfall Wave Crest Texture (Heixi 狂瀑扎!)
  function createTidalCrestTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      // Sweeping curved tsunami wall (front leading edge at right W, trailing foam at left)
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0.0, 'rgba(36,158,245,0)');
      g.addColorStop(0.32, 'rgba(56,188,255,0.58)');
      g.addColorStop(0.76, 'rgba(138,228,255,0.92)');
      g.addColorStop(0.92, 'rgba(245,253,255,1)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W * 0.08, H * 0.14);
      ctx.quadraticCurveTo(W * 0.72, H * 0.02, W * 0.96, H * 0.5);
      ctx.quadraticCurveTo(W * 0.72, H * 0.98, W * 0.08, H * 0.86);
      ctx.quadraticCurveTo(W * 0.34, H * 0.5, W * 0.08, H * 0.14);
      ctx.closePath();
      ctx.fill();

      // Dynamic water current ribbons & white spray droplets
      for (let i = 0; i < 16; i++) {
        const y = H * (0.1 + (i / 15) * 0.8);
        const curve = (y - H * 0.5) * 0.18;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(120,225,255,0.65)';
        ctx.lineWidth = i % 3 === 0 ? 7 : 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(W * (0.16 + (i % 3) * 0.08), y);
        ctx.quadraticCurveTo(W * 0.58, y - curve, W * (0.86 - Math.abs(y - H * 0.5) / H * 0.3), y);
        ctx.stroke();
      }
    });
  }

  // 9. Supersonic Speed-Blink Ribbon Texture (Fengying 疾风瞬移 & 风鹰腿!)
  function createDashStreakTex() {
    return makeCanvasTex(512, 128, (ctx, W, H) => {
      const cy = H * 0.5;
      const g = ctx.createLinearGradient(0, cy, W, cy);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.22, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.82, 'rgba(255,255,255,0.95)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.quadraticCurveTo(W * 0.5, 6, W, cy);
      ctx.quadraticCurveTo(W * 0.5, H - 6, 0, cy);
      ctx.closePath();
      ctx.fill();

      // Supersonic directional wind chevrons (shows clear travel direction from left -> right!)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4;
      for (let i = 1; i <= 5; i++) {
        const cx = (i / 6) * W;
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy - 26);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx - 22, cy + 26);
        ctx.stroke();
      }
    });
  }

  // 10. Glowing Diamond-Star Spark Texture (replaces raw 3D cubes!)
  function createSparkStarTex() {
    return makeCanvasTex(128, 128, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, W * 0.46);
      halo.addColorStop(0, 'rgba(255,255,255,1)');
      halo.addColorStop(0.28, 'rgba(255,255,255,0.82)');
      halo.addColorStop(0.65, 'rgba(255,255,255,0.22)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // Sharp 4-point tokusatsu spark star
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, 6);
      ctx.quadraticCurveTo(cx + 8, cy - 8, W - 6, cy);
      ctx.quadraticCurveTo(cx + 8, cy + 8, cx, H - 6);
      ctx.quadraticCurveTo(cx - 8, cy + 8, 6, cy);
      ctx.quadraticCurveTo(cx - 8, cy - 8, cx, 6);
      ctx.closePath();
      ctx.fill();
    });
  }

  // 11. Smoldering Magma Scorch Crater Texture (replaces flat orange circle!)
  function createBurnZoneTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      const base = ctx.createRadialGradient(cx, cy, W * 0.04, cx, cy, W * 0.48);
      base.addColorStop(0.0, 'rgba(255,215,95,0.85)');
      base.addColorStop(0.32, 'rgba(255,98,32,0.72)');
      base.addColorStop(0.68, 'rgba(180,32,18,0.44)');
      base.addColorStop(0.88, 'rgba(32,12,10,0.38)');
      base.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      // Glowing radial magma veins
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.14;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,168,0.92)' : 'rgba(255,132,38,0.78)';
        ctx.lineWidth = i % 2 === 0 ? 4.5 : 2.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.12) * W * 0.18, Math.sin(a + 0.12) * W * 0.18);
        ctx.lineTo(Math.cos(a - 0.08) * W * 0.34, Math.sin(a - 0.08) * W * 0.34);
        ctx.lineTo(Math.cos(a + 0.05) * W * 0.43, Math.sin(a + 0.05) * W * 0.43);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  // 12. Hexagonal Water Aegis Shield Texture (Heixi 水甲盾!)
  function createHexShieldTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      const g = ctx.createRadialGradient(cx, cy, W * 0.18, cx, cy, W * 0.49);
      g.addColorStop(0.0, 'rgba(69,200,255,0.04)');
      g.addColorStop(0.62, 'rgba(69,200,255,0.22)');
      g.addColorStop(0.86, 'rgba(170,240,255,0.88)');
      g.addColorStop(0.95, 'rgba(255,246,158,0.85)');
      g.addColorStop(1.0, 'rgba(69,200,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle hex tech grid on perimeter
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(205,246,255,0.68)';
      ctx.lineWidth = 3;
      for (const rad of [W * 0.35, W * 0.43]) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  // 13. Cross-Slash Energy Beam Texture (feathered bright saber beam for 封魔斩 / 穿风刺 / 震雷削!)
  function createBeamSlashTex() {
    return makeCanvasTex(512, 128, (ctx, W, H) => {
      const cy = H * 0.5;
      const g = ctx.createLinearGradient(0, cy, W, cy);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.14, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.86, 'rgba(255,255,255,0.85)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.quadraticCurveTo(W * 0.5, 4, W, cy);
      ctx.quadraticCurveTo(W * 0.5, H - 4, 0, cy);
      ctx.closePath();
      ctx.fill();
    });
  }

  let cached = null;
  function getTextures() {
    if (cached) return cached;
    cached = {
      slashArc: createSlashArcTex(),
      shockRing: createShockRingTex(),
      lanceThrust: createLanceThrustTex(),
      hollowWhirl: createHollowWhirlTex(),
      clawSlash: createClawSlashTex(),
      pillarFlow: createPillarFlowTex(),
      fissure: createFissureTex(),
      tidalCrest: createTidalCrestTex(),
      dashStreak: createDashStreakTex(),
      sparkStar: createSparkStarTex(),
      burnZone: createBurnZoneTex(),
      hexShield: createHexShieldTex(),
      beamSlash: createBeamSlashTex()
    };
    return cached;
  }

  // Helper: Build a sculpted 3D Golden-Obsidian Earth Spike Cluster (Dihu 裂地掌 & 裂地劈!)
  function createEarthSpikeCluster(scale = 1.0) {
    const group = new T.Group();
    const geos = [];
    const mats = [];

    const rockMat = new T.MeshStandardMaterial({
      color: '#3b2416',
      emissive: '#b85c10',
      emissiveIntensity: 0.45,
      roughness: 0.65,
      metalness: 0.25,
      flatShading: true,
      transparent: true,
      opacity: 0.96
    });
    const veinMat = new T.MeshBasicMaterial({
      color: '#ffd257',
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    mats.push(rockMat, veinMat);

    const spikes = [
      { x: 0, z: 0, r: 0.44 * scale, h: 2.35 * scale, rx: 0.08, rz: -0.05 },
      { x: -0.42 * scale, z: 0.22 * scale, r: 0.28 * scale, h: 1.55 * scale, rx: 0.26, rz: 0.34 },
      { x: 0.44 * scale, z: -0.18 * scale, r: 0.3 * scale, h: 1.65 * scale, rx: -0.22, rz: -0.32 }
    ];
    for (const sp of spikes) {
      const geo = new T.ConeGeometry(sp.r, sp.h, 5);
      geo.translate(0, sp.h * 0.46, 0);
      const m = new T.Mesh(geo, rockMat);
      m.position.set(sp.x, 0, sp.z);
      m.rotation.set(sp.rx, Math.random() * Math.PI, sp.rz);
      group.add(m);
      geos.push(geo);
    }

    // Glowing molten aura sheath around central spike
    const glowGeo = new T.ConeGeometry(0.56 * scale, 2.5 * scale, 6, 1, true);
    glowGeo.translate(0, 1.25 * scale, 0);
    const glowMesh = new T.Mesh(glowGeo, veinMat);
    group.add(glowMesh);
    geos.push(glowGeo);

    return { group, geos, mats };
  }

  // Helper: Build a thick glowing jagged Lightning Ribbon Mesh (replaces 1px THREE.Line!)
  function createLightningRibbon(x1, z1, x2, z2, color = '#ffe570', width = 0.24) {
    const group = new T.Group();
    const dx = x2 - x1, dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz) || 0.01;
    const segs = Math.max(4, Math.min(8, Math.round(totalLen * 1.1)));
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jit = (i === 0 || i === segs) ? 0 : 0.46;
      pts.push({
        x: x1 + dx * t + (Math.random() - 0.5) * jit,
        y: 1.05 + (Math.random() - 0.5) * 0.28,
        z: z1 + dz * t + (Math.random() - 0.5) * jit
      });
    }

    const outerMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const coreMat = new T.MeshBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0.98, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const geos = [];

    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[i + 1];
      const sdx = b.x - a.x, sdy = b.y - a.y, sdz = b.z - a.z;
      const len = Math.hypot(sdx, sdy, sdz) || 0.01;
      const segGeo = new T.PlaneGeometry(len + 0.08, width);
      const coreGeo = new T.PlaneGeometry(len + 0.06, width * 0.38);
      geos.push(segGeo, coreGeo);

      const segM = new T.Mesh(segGeo, outerMat);
      const coreM = new T.Mesh(coreGeo, coreMat);
      const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5, mz = (a.z + b.z) * 0.5;
      const yaw = Math.atan2(sdz, sdx);

      segM.position.set(mx, my, mz);
      segM.rotation.set(-Math.PI * 0.36, -yaw, 0);
      coreM.position.set(mx, my + 0.03, mz);
      coreM.rotation.set(-Math.PI * 0.36, -yaw, 0);

      group.add(segM, coreM);
    }

    return { group, geos, mats: [outerMat, coreMat] };
  }

  window.ArmorVfx = {
    getTextures,
    createEarthSpikeCluster,
    createLightningRibbon
  };
})();
