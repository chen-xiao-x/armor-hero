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

  // 2. Segmented Shockwave Ring Texture (thin edge, open center, restrained radial marks)
  function createShockRingTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // A narrow feather just inside the rim gives the wave volume without filling its center.
      const g = ctx.createRadialGradient(0, 0, W * 0.405, 0, 0, W * 0.485);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.58, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.82, 'rgba(255,255,255,0.34)');
      g.addColorStop(0.94, 'rgba(255,255,255,0.66)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.49, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.445, 0, Math.PI * 2);
      ctx.stroke();

      // Separated ticks keep the expanding wave readable over busy ground textures.
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const r1 = W * 0.414;
        const r2 = W * (i % 4 === 0 ? 0.478 : 0.46);
        ctx.strokeStyle = `rgba(255,255,255,${i % 2 ? 0.4 : 0.62})`;
        ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.6;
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

  // 14. Emperor Five-Element Taiji Bagua Star Domain Texture (高对比黑金太极八卦阵 — NormalBlending 绝不泛白!)
  function createEmperorBaguaTex() {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // Subtle dark obsidian vignette ring (gives crisp contrast on ANY bright or dark arena floor!)
      const darkRim = ctx.createRadialGradient(0, 0, W * 0.24, 0, 0, W * 0.49);
      darkRim.addColorStop(0.0, 'rgba(10, 8, 16, 0.0)');
      darkRim.addColorStop(0.45, 'rgba(14, 10, 20, 0.42)');
      darkRim.addColorStop(0.86, 'rgba(18, 12, 6, 0.62)');
      darkRim.addColorStop(0.95, 'rgba(210, 145, 18, 0.25)');
      darkRim.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = darkRim;
      ctx.beginPath(); ctx.arc(0, 0, W * 0.49, 0, Math.PI * 2); ctx.fill();

      // Helper for crisp ink-outlined gold strokes
      const goldRing = (r, w) => {
        ctx.strokeStyle = 'rgba(24, 14, 4, 0.92)';
        ctx.lineWidth = w + 5;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = w;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      };
      goldRing(W * 0.462, 5.5);
      goldRing(W * 0.376, 3.6);
      goldRing(W * 0.238, 3.0);

      // 8 Razor-Crisp Bagua Trigrams with dark bronze backing so every bar is unmistakable
      const trigrams = [
        [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
        [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -W * 0.418);
        for (let row = 0; row < 3; row++) {
          const y = (row - 1) * 9.2;
          const drawBar = (bx, bw) => {
            ctx.fillStyle = '#1a0e04';
            ctx.fillRect(bx - 1.8, y - 4.0, bw + 3.6, 8.0);
            ctx.fillStyle = '#ffd24d';
            ctx.fillRect(bx, y - 2.3, bw, 4.6);
          };
          if (trigrams[i][row]) {
            drawBar(-19, 38);
          } else {
            drawBar(-19, 15.5);
            drawBar(3.5, 15.5);
          }
        }
        ctx.restore();
      }

      // Crisp Five-Element Pentagram Star (dark-outlined gold + 5 saturated jewel nodes!)
      const elemColors = ['#ffd600', '#00e676', '#00a8ff', '#ff2e1f', '#ff8f00'];
      const elemChars = ['金', '木', '水', '火', '土'];
      const starR = W * 0.358;
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
        pts.push([Math.cos(a) * starR, Math.sin(a) * starR]);
      }
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[(i + 2) % 5][0], pts[(i + 2) % 5][1]);
      }
      ctx.strokeStyle = 'rgba(26, 14, 4, 0.85)';
      ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.strokeStyle = '#f5b82e';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // 5 High-Contrast Elemental Seal Medallions (dark medallion body + saturated colored ring & glyph!)
      ctx.font = '900 22px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 5; i++) {
        const [px, py] = pts[i];
        ctx.fillStyle = 'rgba(14, 12, 22, 0.92)';
        ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = elemColors[i];
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.arc(px, py, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = elemColors[i];
        ctx.fillText(elemChars[i], px, py + 1);
      }

      // Crisp Hollow-Tinted Imperial Taiji in Center (rich gold Yang + deep obsidian-crimson Yin — readable, never white!)
      const tr = W * 0.212;
      ctx.save();
      // Yin half (deep translucent obsidian-navy)
      ctx.fillStyle = 'rgba(14, 16, 28, 0.72)';
      ctx.beginPath(); ctx.arc(0, 0, tr, 0, Math.PI * 2); ctx.fill();
      // Yang half (rich royal gold — NOT white!)
      ctx.fillStyle = 'rgba(236, 174, 34, 0.78)';
      ctx.beginPath();
      ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2, false);
      ctx.arc(0, tr * 0.5, tr * 0.5, Math.PI / 2, -Math.PI / 2, false);
      ctx.arc(0, -tr * 0.5, tr * 0.5, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
      ctx.fill();

      // Crisp dark ink S-divider & outer border
      ctx.strokeStyle = '#18100a';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, tr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, false);
      ctx.arc(0, tr * 0.5, tr * 0.5, -Math.PI / 2, Math.PI / 2, true);
      ctx.stroke();

      // Contrasting Taiji Eyes (Crimson-Gold & Deep Obsidian)
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = '#ffd24d';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -tr * 0.5, tr * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd24d';
      ctx.strokeStyle = '#14121d';
      ctx.beginPath(); ctx.arc(0, tr * 0.5, tr * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      ctx.restore();
    });
  }

  // Emperor Five-Element Holographic Talisman Gate Texture (512x768 发光鎏金五行必杀帖 — 透亮古篆光影质感!)
  function createEmperorSaintSealTex(index) {
    const saints = [
      { glyph: '金', title: '震雷圣印', color: '#ffe15c', deep: '#8a5a08', glow: 'rgba(255, 224, 92, 0.55)' },
      { glyph: '木', title: '穿风圣印', color: '#3cf5a8', deep: '#0b6b45', glow: 'rgba(54, 240, 164, 0.55)' },
      { glyph: '水', title: '狂瀑圣印', color: '#4cd2ff', deep: '#0c568a', glow: 'rgba(66, 206, 255, 0.55)' },
      { glyph: '火', title: '封魔圣印', color: '#ff5d3d', deep: '#8f1d14', glow: 'rgba(255, 92, 58, 0.55)' },
      { glyph: '土', title: '裂地圣印', color: '#ffb845', deep: '#854a0c', glow: 'rgba(255, 184, 68, 0.55)' }
    ];
    const saint = saints[index % saints.length];
    return makeCanvasTex(512, 768, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.51;
      const stelePath = (pad) => {
        const x0 = pad, y0 = pad, x1 = W - pad, y1 = H - pad, cut = 52;
        ctx.beginPath();
        ctx.moveTo(x0 + cut, y0);
        ctx.lineTo(x1 - cut, y0);
        ctx.lineTo(x1, y0 + cut);
        ctx.lineTo(x1, y1 - cut);
        ctx.lineTo(x1 - cut, y1);
        ctx.lineTo(x0 + cut, y1);
        ctx.lineTo(x0, y1 - cut);
        ctx.lineTo(x0, y0 + cut);
        ctx.closePath();
      };

      // Translucent luminous energy glass backdrop (vivid elemental aura, never opaque muddy brown!)
      const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, H * 0.56);
      bg.addColorStop(0.0, saint.glow);
      bg.addColorStop(0.45, 'rgba(38, 26, 12, 0.72)');
      bg.addColorStop(0.84, 'rgba(18, 12, 22, 0.84)');
      bg.addColorStop(1.0, 'rgba(12, 8, 16, 0.90)');
      stelePath(22);
      ctx.fillStyle = bg;
      ctx.fill();

      // Subtle internal elemental energy filigree rays
      ctx.save();
      stelePath(28);
      ctx.clip();
      const rayGrad = ctx.createLinearGradient(0, 0, W, H);
      rayGrad.addColorStop(0, 'rgba(255, 240, 170, 0.22)');
      rayGrad.addColorStop(0.5, saint.glow);
      rayGrad.addColorStop(1, 'rgba(255, 210, 90, 0.16)');
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116);
        ctx.lineTo(cx + Math.cos(a) * 320, cy + Math.sin(a) * 320);
        ctx.stroke();
      }
      ctx.restore();

      // Double chamfered metallic-gold sacred border + dark outer silhouette rim
      stelePath(22);
      ctx.strokeStyle = 'rgba(14, 9, 5, 0.92)';
      ctx.lineWidth = 18;
      ctx.stroke();

      const goldBorder = ctx.createLinearGradient(0, 20, W, H - 20);
      goldBorder.addColorStop(0.0, '#fff7c8');
      goldBorder.addColorStop(0.32, '#f5c242');
      goldBorder.addColorStop(0.68, saint.color);
      goldBorder.addColorStop(1.0, '#ffe89a');
      ctx.strokeStyle = goldBorder;
      ctx.lineWidth = 8.5;
      ctx.stroke();

      stelePath(42);
      ctx.strokeStyle = 'rgba(255, 232, 152, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Corner sacred brackets & radiant elemental corner gems
      const corners = [
        [68, 68], [W - 68, 68], [68, H - 68], [W - 68, H - 68]
      ];
      for (const [qx, qy] of corners) {
        ctx.fillStyle = saint.color;
        ctx.beginPath();
        ctx.moveTo(qx, qy - 14); ctx.lineTo(qx + 14, qy); ctx.lineTo(qx, qy + 14); ctx.lineTo(qx - 14, qy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff9d6';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Top Miniature Imperial Taiji Crest
      ctx.save();
      ctx.translate(cx, 108);
      ctx.fillStyle = 'rgba(14, 14, 24, 0.9)';
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, Math.PI / 2, false);
      ctx.arc(0, 15, 15, Math.PI / 2, -Math.PI / 2, false);
      ctx.arc(0, -15, 15, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff5b8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Concentric glowing elemental rune medallion behind central glyph
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(12, 10, 20, 0.76)';
      ctx.beginPath(); ctx.arc(0, 0, 142, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = saint.color;
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.arc(0, 0, 142, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 245, 196, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([16, 10]);
      ctx.beginPath(); ctx.arc(0, 0, 158, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // 8 Bagua notch ticks around medallion
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.strokeStyle = '#ffd86b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 144, Math.sin(a) * 144);
        ctx.lineTo(Math.cos(a) * 172, Math.sin(a) * 172);
        ctx.stroke();
      }
      ctx.restore();

      // Bold Calligraphic Elemental Glyph (high contrast glow + crisp dark stroke + luminous core!)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 208px "KaiTi", "STKaiti", "FangSong", "Microsoft YaHei UI", serif';
      ctx.lineJoin = 'round';
      ctx.shadowColor = saint.color;
      ctx.shadowBlur = 32;
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#140b06';
      ctx.strokeText(saint.glyph, cx, cy + 8);
      const glyphGrad = ctx.createLinearGradient(cx, cy - 110, cx, cy + 110);
      glyphGrad.addColorStop(0.0, '#ffffff');
      glyphGrad.addColorStop(0.32, saint.color);
      glyphGrad.addColorStop(1.0, '#fff0b2');
      ctx.fillStyle = glyphGrad;
      ctx.fillText(saint.glyph, cx, cy + 8);
      ctx.shadowBlur = 0;

      // Top & Bottom Seal Inscriptions
      ctx.font = 'bold 34px "KaiTi", "STKaiti", "Microsoft YaHei UI", serif';
      ctx.fillStyle = '#fff4c4';
      ctx.fillText('五 行 必 杀 帖', cx, 184);

      ctx.font = 'bold 38px "KaiTi", "STKaiti", "Microsoft YaHei UI", serif';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#140b06';
      ctx.strokeText(saint.title, cx, H - 118);
      ctx.fillStyle = saint.color;
      ctx.fillText(saint.title, cx, H - 118);
    });
  }

  // 15. Emperor Orbiting Aurora Shield Plate Texture (帝皇 E · 立体悬浮极光盾甲片 — 透明镂空高对比，绝不遮人!)
  function createEmperorShieldTex() {
    return makeCanvasTex(256, 256, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // Sculpted hexagonal imperial energy buckler shape (transparent outside!)
      const shieldPath = (s) => {
        ctx.beginPath();
        ctx.moveTo(0, -106 * s);
        ctx.lineTo(86 * s, -54 * s);
        ctx.lineTo(94 * s, 32 * s);
        ctx.lineTo(48 * s, 96 * s);
        ctx.lineTo(0, 112 * s);
        ctx.lineTo(-48 * s, 96 * s);
        ctx.lineTo(-94 * s, 32 * s);
        ctx.lineTo(-86 * s, -54 * s);
        ctx.closePath();
      };

      // Translucent smoked amber-gold glass interior
      const fillG = ctx.createLinearGradient(0, -106, 0, 112);
      fillG.addColorStop(0.0, 'rgba(255, 206, 56, 0.55)');
      fillG.addColorStop(0.45, 'rgba(184, 112, 12, 0.34)');
      fillG.addColorStop(1.0, 'rgba(32, 18, 8, 0.62)');
      shieldPath(1.0);
      ctx.fillStyle = fillG;
      ctx.fill();

      // Thick dark ink outline + metallic royal gold bevel frame
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 10;
      ctx.stroke();
      shieldPath(0.95);
      ctx.strokeStyle = '#ffd24d';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Inner chevron filigree
      shieldPath(0.68);
      ctx.strokeStyle = 'rgba(255, 214, 72, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Iconic Emperor Ruby Core Gem + twin crimson visor slashes on each floating shield plate!
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -14, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff3b4e';
      ctx.beginPath(); ctx.arc(-4, -18, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd24d';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 18); ctx.lineTo(20, 48); ctx.lineTo(0, 74); ctx.lineTo(-20, 48); ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.restore();
    });
  }

  // 16. High-Contrast Cel-Shaded Tokusatsu Beam Texture (深邃暗边 + 饱和元素流光 + 极细白金核心 — 绝不发白!)
  function createEmperorBeamTex() {
    return makeCanvasTex(512, 128, (ctx, W, H) => {
      const cy = H * 0.5;
      // Dark-bordered outer silhouette so colored beams pop dramatically against bright floors!
      const env = ctx.createLinearGradient(0, 0, 0, H);
      env.addColorStop(0.0, 'rgba(0,0,0,0)');
      env.addColorStop(0.14, 'rgba(18,12,8,0.68)');
      env.addColorStop(0.26, 'rgba(220,220,220,0.92)');
      env.addColorStop(0.44, 'rgba(255,255,255,0.96)');
      env.addColorStop(0.56, 'rgba(255,255,255,0.96)');
      env.addColorStop(0.74, 'rgba(220,220,220,0.92)');
      env.addColorStop(0.86, 'rgba(18,12,8,0.68)');
      env.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = env;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.quadraticCurveTo(W * 0.5, 8, W - 12, cy);
      ctx.quadraticCurveTo(W * 0.5, H - 8, 12, cy);
      ctx.closePath();
      ctx.fill();

      // Crisp speed chevrons inside the beam
      ctx.strokeStyle = 'rgba(20, 14, 8, 0.45)';
      ctx.lineWidth = 5;
      for (let i = 1; i <= 6; i++) {
        const cx = (i / 7) * W;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy - 22);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx - 18, cy + 22);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.4;
      for (let i = 1; i <= 6; i++) {
        const cx = (i / 7) * W;
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy - 18);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx - 16, cy + 18);
        ctx.stroke();
      }
    });
  }

  // 17. Space-Rift Dark-Gold-Crimson Cross Cleave Texture (帝皇 R 终结技 · 黑金红裂空空间斩!)
  function createEmperorRiftSlashTex() {
    return makeCanvasTex(512, 160, (ctx, W, H) => {
      const cy = H * 0.5;
      // Outer deep crimson-gold energy aura
      const aura = ctx.createLinearGradient(0, 0, 0, H);
      aura.addColorStop(0.0, 'rgba(225, 29, 72, 0)');
      aura.addColorStop(0.18, 'rgba(225, 29, 72, 0.72)');
      aura.addColorStop(0.32, 'rgba(245, 178, 30, 0.95)');
      aura.addColorStop(0.5, 'rgba(255, 224, 92, 1.0)');
      aura.addColorStop(0.68, 'rgba(245, 178, 30, 0.95)');
      aura.addColorStop(0.82, 'rgba(225, 29, 72, 0.72)');
      aura.addColorStop(1.0, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.moveTo(4, cy);
      ctx.quadraticCurveTo(W * 0.5, 4, W - 4, cy);
      ctx.quadraticCurveTo(W * 0.5, H - 4, 4, cy);
      ctx.closePath();
      ctx.fill();

      // Jagged Obsidian Space-Tear Core (anime space-cleave contrast!)
      ctx.fillStyle = 'rgba(14, 10, 24, 0.94)';
      ctx.beginPath();
      ctx.moveTo(28, cy);
      for (let i = 1; i <= 14; i++) {
        const x = 28 + (i / 15) * (W - 56);
        const w = Math.sin((i / 15) * Math.PI) * 26;
        ctx.lineTo(x, cy - w + ((i % 2) ? 5 : -4));
      }
      ctx.lineTo(W - 28, cy);
      for (let i = 14; i >= 1; i--) {
        const x = 28 + (i / 15) * (W - 56);
        const w = Math.sin((i / 15) * Math.PI) * 26;
        ctx.lineTo(x, cy + w + ((i % 2) ? -4 : 5));
      }
      ctx.closePath();
      ctx.fill();

      // Razor-thin blazing golden-white lightning edge threading the rift!
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(22, cy);
      ctx.lineTo(W - 22, cy);
      ctx.stroke();

      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(40, cy);
      ctx.lineTo(W - 40, cy);
      ctx.stroke();
    });
  }

  // 18. Authentic Official-Silhouette Emperor Halberd Texture (帝皇战戟: 极光剑+极光盾合体 — 与 E 技能极光盾同款深墨描边金红银金属质感!)
  function createEmperorHalberdTex() {
    return makeCanvasTex(768, 256, (ctx, W, H) => {
      const cy = H * 0.5;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Subtle warm golden aura strictly behind the weapon silhouette (never washes out!)
      const aura = ctx.createRadialGradient(470, cy, 24, 470, cy, 245);
      aura.addColorStop(0.0, 'rgba(255, 214, 72, 0.34)');
      aura.addColorStop(0.55, 'rgba(220, 68, 36, 0.16)');
      aura.addColorStop(1.0, 'rgba(220, 68, 36, 0.0)');
      ctx.fillStyle = aura;
      ctx.fillRect(140, 12, 620, 232);

      // 1. Long sculpted dark-gold imperial polearm shaft (x = 24 .. 410)
      const shaftGrad = ctx.createLinearGradient(0, cy - 11, 0, cy + 11);
      shaftGrad.addColorStop(0.0, '#fff3b8');
      shaftGrad.addColorStop(0.32, '#e6b43c');
      shaftGrad.addColorStop(0.72, '#9a6814');
      shaftGrad.addColorStop(1.0, '#3a2206');
      ctx.fillStyle = shaftGrad;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.roundRect(36, cy - 9.5, 380, 19, 8);
      ctx.fill();
      ctx.stroke();

      // Grip wrap bands & ruby-gold pommel cap
      ctx.fillStyle = '#1b202c';
      for (const gx of [78, 128, 208, 258]) {
        ctx.fillRect(gx, cy - 8.5, 22, 17);
        ctx.strokeStyle = '#f5c84c';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(gx, cy - 8.5, 22, 17);
      }
      ctx.fillStyle = '#c81e2b';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(14, cy);
      ctx.lineTo(36, cy - 15);
      ctx.lineTo(54, cy);
      ctx.lineTo(36, cy + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. Broad Notched Aurora Sword Halberd Blade (极光剑刃: x = 398 .. 748)
      const bladeOuterGrad = ctx.createLinearGradient(400, cy - 42, 400, cy + 42);
      bladeOuterGrad.addColorStop(0.0, '#f8fafc');
      bladeOuterGrad.addColorStop(0.28, '#cbd5e1');
      bladeOuterGrad.addColorStop(0.5, '#ffffff');
      bladeOuterGrad.addColorStop(0.74, '#94a3b8');
      bladeOuterGrad.addColorStop(1.0, '#475569');

      ctx.fillStyle = bladeOuterGrad;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(395, cy - 26);
      ctx.lineTo(432, cy - 46);
      ctx.lineTo(458, cy - 22);
      ctx.lineTo(598, cy - 27);
      ctx.lineTo(626, cy - 42);
      ctx.lineTo(676, cy - 19);
      ctx.lineTo(748, cy);
      ctx.lineTo(676, cy + 19);
      ctx.lineTo(626, cy + 42);
      ctx.lineTo(598, cy + 27);
      ctx.lineTo(458, cy + 22);
      ctx.lineTo(432, cy + 46);
      ctx.lineTo(395, cy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner sculpted imperial gold blade fuller
      const bladeGoldGrad = ctx.createLinearGradient(420, cy - 20, 720, cy + 20);
      bladeGoldGrad.addColorStop(0.0, '#ffe885');
      bladeGoldGrad.addColorStop(0.45, '#f2b729');
      bladeGoldGrad.addColorStop(1.0, '#fff7cc');
      ctx.fillStyle = bladeGoldGrad;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(418, cy - 14);
      ctx.lineTo(596, cy - 16);
      ctx.lineTo(618, cy - 24);
      ctx.lineTo(718, cy);
      ctx.lineTo(618, cy + 24);
      ctx.lineTo(596, cy + 16);
      ctx.lineTo(418, cy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Razor white-gold center energy spine & tip jewel
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(434, cy);
      ctx.lineTo(706, cy);
      ctx.stroke();
      ctx.fillStyle = '#fff9d6';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(642, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3. Swept Crescent Silver-Gold Crossguard Wings behind Shield
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(392, cy - 96);
      ctx.quadraticCurveTo(430, cy - 52, 424, cy);
      ctx.quadraticCurveTo(430, cy + 52, 392, cy + 96);
      ctx.quadraticCurveTo(372, cy + 44, 372, cy);
      ctx.quadraticCurveTo(372, cy - 44, 392, cy - 96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4. Sculpted Twin-Wing Aurora Shield Assembly (极光盾合体护手: x = 310 .. 438)
      const shieldSilver = ctx.createLinearGradient(310, cy - 92, 438, cy + 92);
      shieldSilver.addColorStop(0.0, '#f8fafc');
      shieldSilver.addColorStop(0.42, '#d8e0ea');
      shieldSilver.addColorStop(1.0, '#64748b');

      ctx.fillStyle = shieldSilver;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(436, cy);
      ctx.lineTo(410, cy - 46);
      ctx.lineTo(426, cy - 76);
      ctx.lineTo(374, cy - 66);
      ctx.lineTo(348, cy - 86);
      ctx.lineTo(324, cy - 58);
      ctx.lineTo(294, cy - 74);
      ctx.lineTo(282, cy - 28);
      ctx.lineTo(310, cy - 14);
      ctx.lineTo(302, cy);
      ctx.lineTo(310, cy + 14);
      ctx.lineTo(282, cy + 28);
      ctx.lineTo(294, cy + 74);
      ctx.lineTo(324, cy + 58);
      ctx.lineTo(348, cy + 86);
      ctx.lineTo(374, cy + 66);
      ctx.lineTo(426, cy + 76);
      ctx.lineTo(410, cy + 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner sculpted royal gold shield crest
      const shieldGold = ctx.createLinearGradient(318, cy - 56, 412, cy + 56);
      shieldGold.addColorStop(0.0, '#fff2a6');
      shieldGold.addColorStop(0.45, '#e8b028');
      shieldGold.addColorStop(1.0, '#96610c');
      ctx.fillStyle = shieldGold;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(418, cy);
      ctx.lineTo(394, cy - 38);
      ctx.lineTo(356, cy - 52);
      ctx.lineTo(320, cy - 36);
      ctx.lineTo(328, cy);
      ctx.lineTo(320, cy + 36);
      ctx.lineTo(356, cy + 52);
      ctx.lineTo(394, cy + 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fierce twin crimson shield visor-eyes
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 3.5;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(376, cy + s * 46);
        ctx.lineTo(382, cy + s * 18);
        ctx.lineTo(360, cy + s * 15);
        ctx.lineTo(352, cy + s * 40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Central Large Faceted Imperial Ruby Core Gem
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(384, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const rubyGrad = ctx.createRadialGradient(378, cy - 6, 2, 384, cy, 18);
      rubyGrad.addColorStop(0.0, '#ff8fa3');
      rubyGrad.addColorStop(0.45, '#e11d48');
      rubyGrad.addColorStop(1.0, '#7f1d1d');
      ctx.fillStyle = rubyGrad;
      ctx.strokeStyle = '#140c04';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(384, cy, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(378, cy - 6, 5.5, 3.5, -0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  // 19. High-Contrast Cel-Shaded Emperor Aurora Sword-Wave Texture (帝皇 E 反击 / 五行极光剑气月牙刃 — 深墨暗边 + 饱和能量 + 锐利白金刃口!)
  function createEmperorSwordWaveTex() {
    return makeCanvasTex(256, 256, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      // Outer dark-ink silhouette crescent pointing toward +X
      ctx.fillStyle = 'rgba(18, 10, 6, 0.88)';
      ctx.beginPath();
      ctx.moveTo(108, 0);
      ctx.quadraticCurveTo(44, -108, -74, -112);
      ctx.quadraticCurveTo(8, -48, -22, 0);
      ctx.quadraticCurveTo(8, 48, -74, 112);
      ctx.quadraticCurveTo(44, 108, 108, 0);
      ctx.closePath();
      ctx.fill();

      // Main vivid tintable blade crescent body (tinted via mesh material color!)
      const bodyG = ctx.createLinearGradient(-56, 0, 98, 0);
      bodyG.addColorStop(0.0, 'rgba(180, 180, 180, 0.72)');
      bodyG.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
      bodyG.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(96, 0);
      ctx.quadraticCurveTo(38, -92, -56, -96);
      ctx.quadraticCurveTo(16, -42, -6, 0);
      ctx.quadraticCurveTo(16, 42, -56, 96);
      ctx.quadraticCurveTo(38, 92, 96, 0);
      ctx.closePath();
      ctx.fill();

      // Razor-bright inner cutting spine
      ctx.strokeStyle = 'rgba(255, 252, 232, 0.96)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-36, -78);
      ctx.quadraticCurveTo(54, -44, 88, 0);
      ctx.quadraticCurveTo(54, 44, -36, 78);
      ctx.stroke();

      ctx.restore();
    });
  }

  // ============================================================================
  // GitHub Open-Source Inspired GLSL Shaders & Procedural 3D Phantom VFX Suite
  // References:
  //   - bgbg108555/vfx3d-arsenal (MIT): buildDragonSkullLoftGeo, buildOrganicSweepTubeGeo,
  //     Fresnel Translucent Phantom Shader & Holographic Sigil Reveal/Dissolve Shader
  //   - SunneV/Eteru-ThreeJS-VFX (Apache-2.0): FBM Plasma Ribbon Slash & SDF Runic Seal Ring
  // ============================================================================
  const GLSL_VFX_NOISE = `
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.52;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(p);
        p = p * 2.07 + vec2(17.1, 31.7);
        amp *= 0.5;
      }
      return v;
    }
  `;

  // Procedural BMesh: Swept Organic Tapered Ridged Tube (MIT: vfx3d-arsenal bmesh_kernel3d)
  function buildOrganicSweepTubeGeo({
    points, r0 = 0.08, r1 = 0.008, radialSegs = 10, tubularSegs = 22,
    ridgeCount = 5, ridgeAmp = 0.16, twistTurns = 0.75
  }) {
    const curve = new T.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    const pos = [], uvs = [], idx = [];
    const pt = new T.Vector3();
    for (let it = 0; it <= tubularSegs; it++) {
      const v = it / tubularSegs;
      curve.getPointAt(v, pt);
      const N = frames.normals[it];
      const B = frames.binormals[it];
      const baseR = r0 + (r1 - r0) * Math.pow(v, 0.82);
      for (let ir = 0; ir <= radialSegs; ir++) {
        const u = ir / radialSegs;
        const a = u * Math.PI * 2;
        const ridge = 1.0 + ridgeAmp * Math.cos(a * ridgeCount + v * twistTurns * Math.PI * 2) * (1.0 - v * 0.45);
        const r = Math.max(0.002, baseR * ridge);
        const cs = Math.cos(a) * r, sn = Math.sin(a) * r;
        pos.push(pt.x + N.x * cs + B.x * sn, pt.y + N.y * cs + B.y * sn, pt.z + N.z * cs + B.z * sn);
        uvs.push(u, v);
      }
    }
    const row = radialSegs + 1;
    for (let it = 0; it < tubularSegs; it++) {
      for (let ir = 0; ir < radialSegs; ir++) {
        const a = it * row + ir, b = a + 1, c = a + row, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Procedural BMesh: Sculpted Anatomical Dragon Cranium & Jaw Loft (+Z forward; MIT: vfx3d-arsenal)
  function buildDragonSkullLoftGeo(isJaw = false) {
    const stations = isJaw
      ? [
          { z: -0.16, wx: 0.24, hy: 0.09, yOff: -0.10, ridge: 0.02 },
          { z:  0.05, wx: 0.26, hy: 0.11, yOff: -0.15, ridge: 0.04 },
          { z:  0.26, wx: 0.20, hy: 0.085, yOff: -0.17, ridge: 0.05 },
          { z:  0.46, wx: 0.13, hy: 0.065, yOff: -0.16, ridge: 0.03 },
          { z:  0.62, wx: 0.05, hy: 0.036, yOff: -0.12, ridge: 0.01 }
        ]
      : [
          { z: -0.34, wx: 0.29, hy: 0.20, yOff: 0.14, ridge: 0.07 },
          { z: -0.10, wx: 0.38, hy: 0.24, yOff: 0.17, ridge: 0.11 },
          { z:  0.15, wx: 0.29, hy: 0.19, yOff: 0.13, ridge: 0.09 },
          { z:  0.40, wx: 0.21, hy: 0.14, yOff: 0.09, ridge: 0.06 },
          { z:  0.60, wx: 0.14, hy: 0.095, yOff: 0.05, ridge: 0.04 },
          { z:  0.72, wx: 0.045, hy: 0.045, yOff: 0.03, ridge: 0.01 }
        ];
    const radial = 16;
    const pos = [], uvs = [], idx = [];
    for (let iz = 0; iz < stations.length; iz++) {
      const st = stations[iz];
      const v = iz / (stations.length - 1);
      for (let ir = 0; ir <= radial; ir++) {
        const u = ir / radial;
        const a = u * Math.PI * 2;
        const browFlair = !isJaw
          ? Math.pow(Math.max(0, Math.sin(a)), 2) * st.ridge
          : -Math.pow(Math.max(0, -Math.sin(a)), 2) * st.ridge;
        const cheekFlair = Math.pow(Math.abs(Math.cos(a)), 3) * st.ridge * 0.88;
        pos.push(
          Math.cos(a) * (st.wx + cheekFlair),
          st.yOff + Math.sin(a) * st.hy + browFlair,
          st.z
        );
        uvs.push(u, v);
      }
    }
    const row = radial + 1;
    for (let iz = 0; iz < stations.length - 1; iz++) {
      for (let ir = 0; ir < radial; ir++) {
        const a = iz * row + ir, b = a + 1, c = a + row, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // GLSL Fresnel Holographic Spirit Construct Material (translucent golden phantom with blazing rim + energy veins!)
  function createFresnelPhantomMat({
    baseColor = '#c97a10', rimColor = '#ffe478', coreColor = '#fff9de',
    baseAlpha = 0.22, rimAlpha = 0.94, rimPower = 2.0, additive = true
  } = {}) {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
        uFlash: { value: 0.0 },
        uBaseColor: { value: new T.Color(baseColor) },
        uRimColor: { value: new T.Color(rimColor) },
        uCoreColor: { value: new T.Color(coreColor) },
        uBaseAlpha: { value: baseAlpha },
        uRimAlpha: { value: rimAlpha },
        uRimPower: { value: rimPower }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vNormView;
        varying vec3 vViewDir;
        uniform float uTime, uOpacity, uFlash, uBaseAlpha, uRimAlpha, uRimPower;
        uniform vec3 uBaseColor, uRimColor, uCoreColor;
        ${GLSL_VFX_NOISE}
        void main() {
          float ndotv = abs(dot(normalize(vNormView), normalize(vViewDir)));
          float fres = pow(clamp(1.0 - ndotv, 0.0, 1.0), uRimPower);
          float vein = fbm(vec2(vUv.x * 5.5 - uTime * 2.4, vUv.y * 5.0 + uTime * 0.9));
          float pulse = 0.85 + 0.25 * sin(vUv.y * 12.0 - uTime * 7.5);
          float streak = smoothstep(0.46, 0.88, vein);
          vec3 col = mix(uBaseColor, uRimColor, clamp(fres * 1.15 + streak * 0.55, 0.0, 1.0));
          col = mix(col, uCoreColor, clamp(pow(fres, 2.2) * 0.85 + uFlash, 0.0, 1.0));
          float alpha = clamp((uBaseAlpha + fres * uRimAlpha + streak * 0.28) * pulse, 0.0, 0.98) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  // GLSL Procedural SDF Runic Ring Halo (inspired by SunneV/Eteru-ThreeJS-VFX packs/judgment/seal.js)
  // Procedural SDF Runic Ring Halo (supports high-contrast NormalBlending with dark-bronze ink rim on bright arena floors!)
  function createRunicRingMaterial(colorHex = '#ffd84a', order = 5.0, normalBlend = false) {
    return new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: normalBlend ? T.NormalBlending : T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.92 },
        uFlash: { value: 0.0 },
        uColor: { value: new T.Color(colorHex) },
        uOrder: { value: order },
        uInkRim: { value: normalBlend ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime, uOpacity, uFlash, uOrder, uInkRim;
        uniform vec3 uColor;
        const float TAU = 6.2831853;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p) + 0.0001;
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float spin = uTime * 1.15;
          float ring1 = smoothstep(0.036, 0.006, abs(r - 0.90));
          float ring2 = smoothstep(0.024, 0.005, abs(r - 0.75));
          float ring3 = smoothstep(0.020, 0.004, abs(r - 0.56));
          float tick = step(0.45, fract((a - spin) * 24.0 / TAU)) * smoothstep(0.058, 0.01, abs(r - 0.825));
          float sector = (fract((a + spin * 0.5) * uOrder / TAU + 0.5) - 0.5) * TAU / uOrder;
          float poly = cos(sector) * r;
          float star = smoothstep(0.026, 0.004, abs(poly - 0.64)) * step(r, 0.88) * step(0.42, r);
          float spikeAng = abs(sector) * r;
          float spike = smoothstep(0.042, 0.005, spikeAng) * smoothstep(0.72, 0.92, r) * (1.0 - smoothstep(0.92, 0.99, r));
          float glow = exp(-abs(r - 0.84) * 14.0) * 0.42 + exp(-abs(r - 0.56) * 12.0) * 0.25;
          float intensity = ring1 + ring2 * 0.85 + ring3 * 0.65 + tick * 0.72 + star * 0.82 + spike * 1.15 + glow;
          vec3 brightCol = mix(uColor, vec3(1.0, 0.97, 0.84), clamp(ring1 * 0.5 + spike * 0.7 + uFlash, 0.0, 1.0));
          if (uInkRim > 0.5) {
            // High-contrast dark-bronze outline shadow underneath so gold runes pop crisply on bright floors!
            float inkRing = smoothstep(0.072, 0.018, abs(r - 0.90)) + smoothstep(0.056, 0.014, abs(r - 0.75)) * 0.85
              + smoothstep(0.050, 0.014, abs(r - 0.56)) * 0.7 + smoothstep(0.055, 0.015, abs(poly - 0.64)) * step(r, 0.89) * step(0.40, r) * 0.85;
            float alpha = clamp(max(inkRing * 0.78, intensity * (0.9 + uFlash * 0.35)), 0.0, 1.0) * uOpacity;
            if (alpha < 0.02) discard;
            float fillMask = smoothstep(0.18, 0.52, intensity);
            vec3 col = mix(vec3(0.09, 0.05, 0.02), brightCol, fillMask);
            gl_FragColor = vec4(col, alpha);
          } else {
            float alpha = clamp(intensity * (0.78 + uFlash * 0.45), 0.0, 1.0) * uOpacity;
            if (alpha < 0.015) discard;
            gl_FragColor = vec4(brightCol, alpha);
          }
        }
      `
    });
  }

  // GLSL Holographic Five-Element Talisman Gate (vfx3d-arsenal reveal/dissolve + Eteru SDF runic halo!)
  function createEmperorSealGate(index = 0, scale = 1.0) {
    const tex = getTextures();
    const elemColors = ['#ffe15c', '#3cf5a8', '#4cd2ff', '#ff5d3d', '#ffb845'];
    const color = elemColors[index % elemColors.length];
    const sealTex = tex.emperorSaintSeals[index % tex.emperorSaintSeals.length];

    const group = new T.Group();
    const geos = [], mats = [];

    // 1. Holographic Sacred Talisman Card with Reveal Scanline, FBM Energy Shimmer & Ignite Dissolve
    const cardGeo = new T.PlaneGeometry(1.18 * scale, 1.76 * scale);
    const cardMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      uniforms: {
        uMap: { value: sealTex },
        uTime: { value: 0 },
        uReveal: { value: 0.0 },
        uDissolve: { value: 0.0 },
        uFlash: { value: 0.0 },
        uOpacity: { value: 0.96 },
        uGlowColor: { value: new T.Color(color) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform float uTime, uReveal, uDissolve, uFlash, uOpacity;
        uniform vec3 uGlowColor;
        ${GLSL_VFX_NOISE}
        void main() {
          vec4 tx = texture2D(uMap, vUv);
          if (tx.a < 0.02) discard;
          float nz = fbm(vec2(vUv.x * 4.2, vUv.y * 4.2 - uTime * 2.1));
          // Vertical holographic projection wipe (bottom-to-top materialization!)
          float revEdge = vUv.y - (uReveal * 1.18 - 0.08);
          if (revEdge > 0.06) discard;
          float revBand = smoothstep(0.06, -0.05, revEdge) * smoothstep(-0.18, -0.01, revEdge);
          // Organic ember dissolve when ignited by the passing Dragon Phantom
          float dVal = tx.a * 0.55 + nz * 0.55;
          if (uDissolve > 0.01 && dVal < uDissolve) discard;
          float dissRim = (uDissolve > 0.01) ? smoothstep(uDissolve + 0.14, uDissolve, dVal) : 0.0;
          // Subtle tokusatsu light-projection scanlines
          float scan = 0.90 + 0.10 * sin(vUv.y * 86.0 - uTime * 14.0);
          vec3 col = tx.rgb * (1.08 + nz * 0.22) * scan;
          col += uGlowColor * (revBand * 1.35 + dissRim * 1.65);
          col = mix(col, vec3(1.0, 0.97, 0.86), clamp(uFlash * 0.85, 0.0, 1.0));
          float alpha = clamp(tx.a * (1.0 - smoothstep(0.0, 0.06, revEdge)), 0.0, 1.0) * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const cardMesh = new T.Mesh(cardGeo, cardMat);
    cardMesh.position.z = 0.04;
    group.add(cardMesh);
    geos.push(cardGeo);
    mats.push(cardMat);

    // 2. Rotating Procedural SDF Runic Ring Halo behind the Talisman Gate
    const ringGeo = new T.PlaneGeometry(2.35 * scale, 2.35 * scale);
    const ringMat = createRunicRingMaterial(color, 5.0);
    const ringMesh = new T.Mesh(ringGeo, ringMat);
    ringMesh.position.z = -0.06;
    group.add(ringMesh);
    geos.push(ringGeo);
    mats.push(ringMat);

    // 3. Soft Additive Energy Aura Glow framing the gate
    const auraGeo = new T.PlaneGeometry(1.75 * scale, 2.35 * scale);
    const auraMat = new T.MeshBasicMaterial({
      map: tex.sparkStar, color, transparent: true, opacity: 0.36,
      side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const auraMesh = new T.Mesh(auraGeo, auraMat);
    auraMesh.position.z = -0.10;
    group.add(auraMesh);
    geos.push(auraGeo);
    mats.push(auraMat);

    return {
      group, geos, mats, color,
      update(dt, reveal, flash, dissolve, opacity) {
        cardMat.uniforms.uTime.value += dt;
        cardMat.uniforms.uReveal.value = reveal;
        cardMat.uniforms.uFlash.value = flash;
        cardMat.uniforms.uDissolve.value = dissolve;
        cardMat.uniforms.uOpacity.value = opacity;
        ringMat.uniforms.uTime.value += dt * (1.0 + flash * 2.5);
        ringMat.uniforms.uFlash.value = flash;
        ringMat.uniforms.uOpacity.value = opacity * (0.72 + flash * 0.38) * (1.0 - dissolve * 0.85);
        auraMat.opacity = opacity * (0.28 + flash * 0.52) * (1.0 - dissolve);
        ringMesh.scale.setScalar(1.0 + flash * 0.42);
      }
    };
  }

  // Translucent Golden Spirit Dragon Phantom (帝皇光龙虚影 — 3D Fresnel Dragon Head + Sine-Wave Undulating Energy Spine & Plasma Ribbons!)
  function createEmperorDragonPhantom(scale = 1.0) {
    const group = new T.Group();
    const geos = [], mats = [];

    // 1. Sculpted 3D Fresnel Holographic Dragon Head (oriented along +X travel direction!)
    const headPivot = new T.Group();
    headPivot.rotation.y = Math.PI / 2; // Map +Z loft to +X travel direction
    headPivot.position.set(1.65, 0.08, 0);
    headPivot.scale.setScalar(1.48);
    group.add(headPivot);

    const headMat = createFresnelPhantomMat({
      baseColor: '#d98a16', rimColor: '#ffe878', coreColor: '#ffffff',
      baseAlpha: 0.24, rimAlpha: 0.96, rimPower: 1.85, additive: true
    });
    const eyeMat = new T.MeshBasicMaterial({
      color: '#ff3b4e', transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false
    });
    const pearlMat = new T.MeshBasicMaterial({
      color: '#fff6c4', transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false
    });
    mats.push(headMat, eyeMat, pearlMat);

    const snoutGeo = buildDragonSkullLoftGeo(false);
    const jawGeo = buildDragonSkullLoftGeo(true);
    const pearlGeo = new T.IcosahedronGeometry(0.14, 1);
    const eyeGeo = new T.OctahedronGeometry(0.075, 1);
    const fangGeo = new T.ConeGeometry(0.028, 0.13, 6);
    fangGeo.rotateX(Math.PI);
    geos.push(snoutGeo, jawGeo, pearlGeo, eyeGeo, fangGeo);

    const upperHead = new T.Mesh(snoutGeo, headMat);
    const lowerJaw = new T.Mesh(jawGeo, headMat);
    const pearl = new T.Mesh(pearlGeo, pearlMat);
    pearl.position.set(0, -0.02, 0.44);
    headPivot.add(upperHead, lowerJaw, pearl);

    for (const sgn of [-1, 1]) {
      const eye = new T.Mesh(eyeGeo, eyeMat);
      eye.scale.set(0.65, 0.62, 1.9);
      eye.position.set(sgn * 0.24, 0.19, 0.14);
      headPivot.add(eye);

      for (let f = 0; f < 3; f++) {
        const fang = new T.Mesh(fangGeo, pearlMat);
        fang.position.set(sgn * (0.15 - f * 0.025), 0.01, 0.26 + f * 0.13);
        upperHead.add(fang);
      }

      // Swept Spiraled Imperial Dragon Horns
      const hornGeo = buildOrganicSweepTubeGeo({
        points: [
          new T.Vector3(sgn * 0.18, 0.24, -0.04),
          new T.Vector3(sgn * 0.42, 0.50, -0.38),
          new T.Vector3(sgn * 0.36, 0.80, -0.84)
        ],
        r0: 0.068, r1: 0.008, radialSegs: 10, tubularSegs: 20, ridgeCount: 5, ridgeAmp: 0.18, twistTurns: 0.9
      });
      geos.push(hornGeo);
      headPivot.add(new T.Mesh(hornGeo, headMat));

      // Flowing Golden Energy Whiskers
      const whiskGeo = buildOrganicSweepTubeGeo({
        points: [
          new T.Vector3(sgn * 0.17, 0.06, 0.48),
          new T.Vector3(sgn * 0.50, 0.14, 0.16),
          new T.Vector3(sgn * 0.68, -0.05, -0.45),
          new T.Vector3(sgn * 0.56, 0.08, -1.05)
        ],
        r0: 0.024, r1: 0.003, radialSegs: 6, tubularSegs: 18, ridgeCount: 3, ridgeAmp: 0.08, twistTurns: 0.5
      });
      geos.push(whiskGeo);
      headPivot.add(new T.Mesh(whiskGeo, pearlMat));
    }

    // 2. Real-Time Vertex-Shader Undulating Translucent Dragon Spirit Spine (from x=-6.2 tail to x=+1.55 neck)
    const bodyLen = 7.8;
    const spineGeo = new T.CylinderGeometry(0.42, 0.05, bodyLen, 14, 42, true);
    spineGeo.rotateZ(-Math.PI / 2); // Align along X: top (+Y) becomes +X (neck), bottom (-Y) becomes -X (tail)
    spineGeo.translate(-2.35, 0, 0);
    geos.push(spineGeo);

    const spineMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.95 },
        uWaveAmp: { value: 0.62 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormView;
        varying vec3 vViewDir;
        uniform float uTime, uWaveAmp;
        void main() {
          vUv = uv;
          // uv.y = 1.0 at neck (+X), 0.0 at tail (-X)
          float tailFactor = 1.0 - uv.y;
          float waveEnv = smoothstep(0.0, 0.22, tailFactor);
          float phase = tailFactor * 8.8 - uTime * 11.5;
          vec3 p = position;
          p.z += sin(phase) * uWaveAmp * waveEnv;
          p.y += cos(phase * 0.85) * uWaveAmp * 0.42 * waveEnv;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vNormView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vNormView;
        varying vec3 vViewDir;
        uniform float uTime, uOpacity;
        ${GLSL_VFX_NOISE}
        void main() {
          float ndotv = abs(dot(normalize(vNormView), normalize(vViewDir)));
          float fres = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.65);
          float n = fbm(vec2(vUv.x * 6.0, vUv.y * 9.0 + uTime * 3.8));
          // Flowing dragon-scale plasma bands + glowing spine ridge
          float scales = smoothstep(0.32, 0.78, n + 0.2 * sin(vUv.y * 42.0 + vUv.x * 12.0));
          float tailFade = smoothstep(0.0, 0.36, vUv.y);
          float neckFade = 1.0 - smoothstep(0.95, 1.0, vUv.y);
          vec3 deepGold = vec3(0.88, 0.46, 0.06);
          vec3 brightGold = vec3(1.0, 0.85, 0.34);
          vec3 hotCore = vec3(1.0, 0.98, 0.86);
          vec3 col = mix(deepGold, brightGold, clamp(scales * 0.75 + fres * 0.65, 0.0, 1.0));
          col = mix(col, hotCore, pow(fres, 2.0) * 0.9);
          float alpha = clamp((0.18 + fres * 0.88 + scales * 0.34) * tailFade * neckFade, 0.0, 0.96) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    mats.push(spineMat);
    group.add(new T.Mesh(spineGeo, spineMat));

    // 3. Crossed Undulating FBM Spirit-Aura Mane Ribbons (Eteru-ThreeJS-VFX style plasma wisps!)
    const ribbonGeo = new T.PlaneGeometry(bodyLen * 1.15, 2.05, 44, 2);
    ribbonGeo.translate(-2.7, 0, 0);
    geos.push(ribbonGeo);

    const ribbonMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.82 },
        uWaveAmp: { value: 0.62 }
      },
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime, uWaveAmp;
        void main() {
          vUv = uv;
          float tailFactor = 1.0 - uv.x;
          float waveEnv = smoothstep(0.0, 0.22, tailFactor);
          float phase = tailFactor * 8.8 - uTime * 11.5;
          vec3 p = position;
          p.z += sin(phase) * uWaveAmp * waveEnv;
          p.y += cos(phase * 0.85) * uWaveAmp * 0.42 * waveEnv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime, uOpacity;
        ${GLSL_VFX_NOISE}
        void main() {
          float centerDist = abs(vUv.y - 0.5) * 2.0;
          float u = vUv.x;
          float n = fbm(vec2(u * 7.5 - uTime * 4.5, vUv.y * 4.0 + uTime * 1.2));
          float core = exp(-centerDist * centerDist * 7.5);
          float wisp = smoothstep(0.26, 0.84, n + (1.0 - centerDist) * 0.52) * (1.0 - smoothstep(0.65, 1.0, centerDist));
          float headTail = smoothstep(0.0, 0.42, u) * (1.0 - smoothstep(0.90, 1.0, u));
          vec3 col = mix(vec3(0.96, 0.52, 0.12), vec3(1.0, 0.88, 0.42), clamp(wisp + core * 0.5, 0.0, 1.0));
          col = mix(col, vec3(1.0, 0.99, 0.90), core * 0.85);
          float alpha = clamp((core * 0.65 + wisp * 0.58) * headTail, 0.0, 0.92) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    mats.push(ribbonMat);
    const ribV = new T.Mesh(ribbonGeo, ribbonMat);
    const ribH = new T.Mesh(ribbonGeo, ribbonMat);
    ribH.rotation.x = Math.PI / 2;
    group.add(ribV, ribH);

    // 4. Five-Element Trailing Halo Ring orbiting around the Dragon's neck!
    const neckRingGeo = new T.PlaneGeometry(2.4, 2.4);
    const neckRingMat = createRunicRingMaterial('#ffe066', 5.0);
    const neckRing = new T.Mesh(neckRingGeo, neckRingMat);
    neckRing.rotation.y = Math.PI / 2;
    neckRing.position.set(1.1, 0.05, 0);
    group.add(neckRing);
    geos.push(neckRingGeo);
    mats.push(neckRingMat);

    group.scale.setScalar(scale);
    let tAcc = 0;
    return {
      group, geos, mats,
      update(dt, opacity = 1.0) {
        tAcc += dt;
        headMat.uniforms.uTime.value = tAcc * 2.2;
        headMat.uniforms.uOpacity.value = opacity;
        spineMat.uniforms.uTime.value = tAcc;
        spineMat.uniforms.uOpacity.value = opacity * 0.95;
        ribbonMat.uniforms.uTime.value = tAcc;
        ribbonMat.uniforms.uOpacity.value = opacity * 0.82;
        neckRingMat.uniforms.uTime.value = tAcc * 2.4;
        neckRingMat.uniforms.uOpacity.value = opacity * 0.72;
        eyeMat.opacity = opacity * 0.98;
        pearlMat.opacity = opacity * 0.95;
        lowerJaw.rotation.x = 0.14 + Math.sin(tAcc * 9.5) * 0.11;
        pearl.scale.setScalar(0.92 + Math.sin(tAcc * 14.0) * 0.15);
        headPivot.position.y = 0.08 + Math.sin(tAcc * 11.5) * 0.12;
      }
    };
  }

  // High-Contrast Cel-Shaded GLSL FBM Sweeping Energy Crescent (深墨轮廓 + 饱和金红流光 + 锋利白金刃口 — 亮地板绝不发白!)
  function createShaderSlashRibbon({
    radius = 5.4, width = 2.1, arcRad = Math.PI * 1.42,
    inkColor = '#180c05', shadowColor = '#b91c1c', midColor = '#f5b82e', highColor = '#fff9db',
    normalBlend = true
  } = {}) {
    const segs = 48;
    const pos = [], uvs = [], idx = [];
    const rIn = Math.max(0.45, radius - width);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = -arcRad * 0.5 + u * arcRad;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Taper width gracefully at tail and tip for razor crescent silhouette
      const taper = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const curRIn = radius - width * (0.28 + 0.72 * taper);
      const lift = Math.sin(u * Math.PI) * 0.26;
      pos.push(ca * Math.max(rIn, curRIn), lift * 0.45, sa * Math.max(rIn, curRIn));
      uvs.push(u, 0);
      pos.push(ca * radius, lift, sa * radius);
      uvs.push(u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);

    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: normalBlend ? T.NormalBlending : T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 1.0 },
        uInk: { value: new T.Color(inkColor) },
        uShadow: { value: new T.Color(shadowColor) },
        uMid: { value: new T.Color(midColor) },
        uHigh: { value: new T.Color(highColor) },
        uCel: { value: normalBlend ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime, uProgress, uOpacity, uCel;
        uniform vec3 uInk, uShadow, uMid, uHigh;
        ${GLSL_VFX_NOISE}
        void main() {
          float u = vUv.x;
          float v = vUv.y;
          float headPos = uProgress * 1.38;
          float headMask = 1.0 - smoothstep(headPos - 0.07, headPos + 0.03, u);
          float tailMask = smoothstep(max(0.0, headPos - 0.96), max(0.04, headPos - 0.22), u);
          float sweep = headMask * tailMask;
          if (sweep < 0.01) discard;

          float n = fbm(vec2(u * 7.2 - uTime * 4.8, v * 4.0));
          float streak = fbm(vec2(u * 13.0 - uTime * 6.5, v * 2.2));
          float tipMask = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.93, 1.0, u));
          float shape = (smoothstep(0.08, 0.42, v + (n - 0.45) * 0.42) * (1.0 - smoothstep(0.96, 1.0, v))) * tipMask;
          float alpha = clamp(shape * sweep * 1.18, 0.0, 1.0) * uOpacity;
          if (alpha < 0.02) discard;

          if (uCel > 0.5) {
            // Crisp Tokusatsu Cel-Shaded Blade: dark ink outer contour -> crimson shadow -> molten royal gold -> white razor edge!
            float outerInk = smoothstep(0.93, 0.99, v) + (1.0 - smoothstep(0.10, 0.28, v + (n - 0.45) * 0.35));
            float energy = clamp(v * 0.72 + streak * 0.34, 0.0, 1.0);
            vec3 col = mix(uShadow, uMid, smoothstep(0.28, 0.68, energy));
            float razor = smoothstep(0.76, 0.92, v) * (1.0 - smoothstep(0.94, 0.99, v)) * smoothstep(0.14, 0.96, u);
            col = mix(col, uHigh, clamp(razor * 1.1 + smoothstep(0.82, 0.95, energy) * 0.55, 0.0, 1.0));
            col = mix(col, uInk, clamp(outerInk * 0.85, 0.0, 0.88));
            gl_FragColor = vec4(col, alpha);
          } else {
            float razor = pow(clamp(v, 0.0, 1.0), 5.0) * smoothstep(0.2, 0.98, u);
            vec3 col = mix(uShadow, uMid, smoothstep(0.12, 0.72, v * 0.65 + n * 0.35));
            col = mix(col, uHigh, clamp(razor * 1.15 + smoothstep(0.75, 0.98, v) * 0.7, 0.0, 1.0));
            gl_FragColor = vec4(col, alpha);
          }
        }
      `
    });
    const mesh = new T.Mesh(geo, mat);
    return { mesh, geo, mat };
  }

  // Authentic Official-Silhouette Celestial Emperor Halberd Projection (光铸帝皇战戟 — 极光剑+极光盾1:1造型 + 金属扫光/余烬溶解 Shader!)
  function createEmperorHalberdConstruct(scale = 1.0) {
    const tex = getTextures();
    const group = new T.Group();
    const geos = [], mats = [];

    const len = 5.4 * scale;
    const h = 1.82 * scale;
    const geo = new T.PlaneGeometry(len, h);
    // Pivot cleanly at the lower grip (x = 0) so weapon always extends OUTWARD in front of Emperor, never crossing his face!
    geo.translate(len * 0.44, 0, 0);

    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      uniforms: {
        uMap: { value: tex.emperorHalberd },
        uTime: { value: 0 },
        uFlash: { value: 0.0 },
        uDissolve: { value: 0.0 },
        uOpacity: { value: 1.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform float uTime, uFlash, uDissolve, uOpacity;
        ${GLSL_VFX_NOISE}
        void main() {
          vec4 tx = texture2D(uMap, vUv);
          if (tx.a < 0.04) discard;
          float nz = fbm(vec2(vUv.x * 8.0 - uTime * 2.5, vUv.y * 5.0));
          // Organic golden ember dissolve on fade-out
          float dVal = tx.a * 0.5 + nz * 0.55;
          if (uDissolve > 0.01 && dVal < uDissolve) discard;
          float dissRim = (uDissolve > 0.01) ? smoothstep(uDissolve + 0.16, uDissolve, dVal) : 0.0;
          // Sleek metallic gold specular sweep gliding along the halberd blade
          float sweepPos = fract(uTime * 1.45) * 1.4 - 0.2;
          float sheen = smoothstep(0.14, 0.0, abs(vUv.x - sweepPos - (vUv.y - 0.5) * 0.25)) * 0.52;
          vec3 col = tx.rgb + vec3(1.0, 0.90, 0.52) * (sheen + dissRim * 1.35);
          col = mix(col, vec3(1.0, 0.96, 0.80), clamp(uFlash * 0.65, 0.0, 0.72));
          gl_FragColor = vec4(col, tx.a * uOpacity);
        }
      `
    });
    const mainPlate = new T.Mesh(geo, mat);
    // Tilt slightly toward the 48° isometric camera so the sculpted Aurora Shield + Ruby Core + Notched Blade read unmistakably!
    mainPlate.rotation.x = -0.34;
    group.add(mainPlate);
    geos.push(geo);
    mats.push(mat);

    // Subtle thin golden energy blade edge aligned along the horizontal plane for 3D depth
    const finGeo = new T.PlaneGeometry(len * 0.68, 0.55 * scale);
    finGeo.translate(len * 0.62, 0, 0);
    const finMat = new T.MeshBasicMaterial({
      map: tex.emperorBeam, color: '#ffd84a', transparent: true, opacity: 0.42,
      side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false
    });
    const finMesh = new T.Mesh(finGeo, finMat);
    finMesh.rotation.x = -Math.PI / 2;
    group.add(finMesh);
    geos.push(finGeo);
    mats.push(finMat);

    return {
      group, geos, mats,
      update(dt, opacity = 1.0, flash = 0.0, dissolve = 0.0) {
        mat.uniforms.uTime.value += dt;
        mat.uniforms.uOpacity.value = opacity;
        mat.uniforms.uFlash.value = flash;
        mat.uniforms.uDissolve.value = dissolve;
        finMat.opacity = opacity * (0.34 + flash * 0.36) * (1.0 - dissolve);
      }
    };
  }

  // High-Contrast Obsidian-Crimson-Gold Space-Rift Fissure (帝皇战戟·极光裂地斩 — 黑金红空间裂痕，亮地板刀刀入肉!)
  function createEmperorRiftBlade(length = 9.0, width = 2.35) {
    const tex = getTextures();
    const group = new T.Group();
    const geos = [], mats = [];

    const makeRiftMat = () => new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      uniforms: {
        uMap: { value: tex.emperorRiftSlash },
        uTime: { value: 0 },
        uProgress: { value: 0.0 },
        uDissolve: { value: 0.0 },
        uOpacity: { value: 1.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform float uTime, uProgress, uDissolve, uOpacity;
        ${GLSL_VFX_NOISE}
        void main() {
          if (vUv.x > uProgress + 0.04) discard;
          float leadMask = 1.0 - smoothstep(uProgress - 0.06, uProgress + 0.04, vUv.x);
          vec4 tx = texture2D(uMap, vUv);
          if (tx.a < 0.03) discard;
          float nz = fbm(vec2(vUv.x * 10.0 - uTime * 6.0, vUv.y * 5.0));
          float dVal = tx.a * 0.55 + nz * 0.5;
          if (uDissolve > 0.01 && dVal < uDissolve) discard;
          float dissRim = (uDissolve > 0.01) ? smoothstep(uDissolve + 0.15, uDissolve, dVal) : 0.0;
          float tipFlash = smoothstep(0.12, 0.0, abs(vUv.x - uProgress));
          vec3 col = tx.rgb + vec3(1.0, 0.86, 0.36) * (tipFlash * 0.75 + dissRim * 1.4);
          gl_FragColor = vec4(col, tx.a * leadMask * uOpacity);
        }
      `
    });

    // Ground tearing fissure plate (anchored at x = 0 extending along +X to x = length)
    const groundGeo = new T.PlaneGeometry(length, width);
    groundGeo.translate(length * 0.5, 0, 0);
    const groundMat = makeRiftMat();
    const groundMesh = new T.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0.11;
    group.add(groundMesh);

    // Angled vertical shock-blade fin rising out of the ground crack for crisp 3D parallax
    const finGeo = new T.PlaneGeometry(length * 0.96, width * 0.72);
    finGeo.translate(length * 0.5, 0, 0);
    const finMat = makeRiftMat();
    const finMesh = new T.Mesh(finGeo, finMat);
    finMesh.position.y = 0.62;
    finMesh.rotation.x = -0.42;
    group.add(finMesh);

    geos.push(groundGeo, finGeo);
    mats.push(groundMat, finMat);

    return {
      group, geos, mats,
      update(dt, progress = 1.0, dissolve = 0.0, opacity = 1.0) {
        for (const m of mats) {
          m.uniforms.uTime.value += dt;
          m.uniforms.uProgress.value = progress;
          m.uniforms.uDissolve.value = dissolve;
        }
        groundMat.uniforms.uOpacity.value = opacity * 0.98;
        finMat.uniforms.uOpacity.value = opacity * 0.76;
      }
    };
  }

  // 3D Mach Shockwave Cone (kept for API compatibility)
  function createMachShockCone(radius = 2.2, length = 3.4, color = '#ffe066') {
    const geo = new T.ConeGeometry(radius, length, 24, 1, true);
    geo.rotateZ(Math.PI / 2);
    const mat = createFresnelPhantomMat({
      baseColor: '#d97706', rimColor: color, coreColor: '#ffffff',
      baseAlpha: 0.12, rimAlpha: 0.94, rimPower: 1.6, additive: true
    });
    const mesh = new T.Mesh(geo, mat);
    return { mesh, geo, mat };
  }

  function createEmperorDragonSilhouetteTex() {
    return makeCanvasTex(1024, 256, (ctx, W, H) => {
      const centerY = H * 0.55;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const halo = ctx.createLinearGradient(0, 0, W, 0);
      halo.addColorStop(0, 'rgba(255, 176, 43, 0)');
      halo.addColorStop(0.16, 'rgba(255, 187, 49, 0.2)');
      halo.addColorStop(0.62, 'rgba(255, 211, 91, 0.34)');
      halo.addColorStop(1, 'rgba(255, 222, 126, 0)');
      ctx.strokeStyle = halo;
      ctx.lineWidth = 106;
      ctx.beginPath();
      ctx.moveTo(35, centerY + 26);
      ctx.bezierCurveTo(W * 0.2, centerY - 88, W * 0.26, centerY + 88, W * 0.43, centerY + 18);
      ctx.bezierCurveTo(W * 0.58, centerY - 52, W * 0.64, centerY + 104, W * 0.82, centerY - 14);
      ctx.stroke();

      const body = ctx.createLinearGradient(0, 18, 0, H - 18);
      body.addColorStop(0, '#fff0a2');
      body.addColorStop(0.16, '#b36b15');
      body.addColorStop(0.43, '#ffd75d');
      body.addColorStop(0.74, '#bd761b');
      body.addColorStop(1, '#6b3d12');
      ctx.strokeStyle = 'rgba(48, 25, 8, 0.92)';
      ctx.lineWidth = 76;
      ctx.beginPath();
      ctx.moveTo(34, centerY + 24);
      ctx.bezierCurveTo(W * 0.2, centerY - 88, W * 0.26, centerY + 88, W * 0.43, centerY + 18);
      ctx.bezierCurveTo(W * 0.58, centerY - 52, W * 0.64, centerY + 104, W * 0.82, centerY - 14);
      ctx.stroke();
      ctx.strokeStyle = body;
      ctx.lineWidth = 60;
      ctx.stroke();

      // Short mane tufts along the spine give the moving silhouette a recognizable dragon back.
      ctx.fillStyle = '#efbf4e';
      for (let i = 0; i < 10; i++) {
        const t = 0.12 + i * 0.072;
        const x = t * W;
        const y = centerY + Math.sin(t * 11.2) * 62 - 34;
        ctx.beginPath(); ctx.moveTo(x - 13, y + 8); ctx.lineTo(x - 2, y - 32); ctx.lineTo(x + 19, y + 8); ctx.closePath(); ctx.fill();
      }

      // Dragon head faces along the travel direction, with swept horns and an open jaw.
      const hx = W * 0.845, hy = centerY - 18;
      ctx.fillStyle = '#402510';
      ctx.beginPath();
      ctx.moveTo(hx - 45, hy - 44); ctx.lineTo(hx - 12, hy - 88); ctx.lineTo(hx + 2, hy - 46);
      ctx.lineTo(hx + 56, hy - 86); ctx.lineTo(hx + 42, hy - 31); ctx.lineTo(hx + 112, hy - 22);
      ctx.lineTo(hx + 168, hy + 3); ctx.lineTo(hx + 116, hy + 35); ctx.lineTo(hx + 42, hy + 32);
      ctx.lineTo(hx + 6, hy + 66); ctx.lineTo(hx - 8, hy + 23); ctx.lineTo(hx - 51, hy + 28); ctx.closePath(); ctx.fill();
      const headGold = ctx.createLinearGradient(hx - 20, hy - 80, hx + 110, hy + 42);
      headGold.addColorStop(0, '#fff0a2'); headGold.addColorStop(0.44, '#e3a832'); headGold.addColorStop(1, '#9a5718');
      ctx.fillStyle = headGold;
      ctx.beginPath();
      ctx.moveTo(hx - 37, hy - 39); ctx.lineTo(hx - 12, hy - 72); ctx.lineTo(hx + 2, hy - 39);
      ctx.lineTo(hx + 52, hy - 66); ctx.lineTo(hx + 36, hy - 24); ctx.lineTo(hx + 98, hy - 17);
      ctx.lineTo(hx + 139, hy + 3); ctx.lineTo(hx + 99, hy + 24); ctx.lineTo(hx + 39, hy + 23);
      ctx.lineTo(hx + 6, hy + 53); ctx.lineTo(hx - 7, hy + 16); ctx.lineTo(hx - 42, hy + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a51f28';
      ctx.beginPath(); ctx.ellipse(hx + 42, hy - 13, 10, 5, -0.18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a2811'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hx + 77, hy + 17); ctx.quadraticCurveTo(hx + 116, hy + 31, hx + 142, hy + 9); ctx.stroke();

      // Whiskers trail behind the snout so the silhouette reads in profile.
      ctx.strokeStyle = '#f7d780'; ctx.lineWidth = 7;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(hx + 65, hy + side * 12); ctx.quadraticCurveTo(hx + 20, hy + side * 48, hx - 42, hy + side * 52); ctx.stroke();
      }
      ctx.restore();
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
      beamSlash: createBeamSlashTex(),
      emperorBagua: createEmperorBaguaTex(),
      emperorSaintSeals: [0, 1, 2, 3, 4].map(createEmperorSaintSealTex),
      emperorShield: createEmperorShieldTex(),
      emperorBeam: createEmperorBeamTex(),
      emperorRiftSlash: createEmperorRiftSlashTex(),
      emperorHalberd: createEmperorHalberdTex(),
      emperorSwordWave: createEmperorSwordWaveTex(),
      emperorDragonSilhouette: createEmperorDragonSilhouetteTex()
    };
    return cached;
  }

  // Helper: Build a Sculpted 3D Metallic-Crystal Emperor Five-Element Holy Halberd-Spear (NormalBlending 立体质感，绝非白棍!)
  function createEmperorHolySpear(color = '#ffd600', scale = 1.0) {
    const tex = getTextures();
    const group = new T.Group();
    const geos = [];
    const mats = [];

    // Solid sculpted dark-obsidian shaft, metallic royal gold crossguard, ruby core, and vivid elemental crystal blade!
    const shaftMat = new T.MeshStandardMaterial({
      color: '#1e1b29', emissive: '#3d2806', emissiveIntensity: 0.45,
      roughness: 0.35, metalness: 0.72, transparent: true, opacity: 0.98
    });
    const goldMat = new T.MeshStandardMaterial({
      color: '#eab308', emissive: '#b45309', emissiveIntensity: 0.55,
      roughness: 0.25, metalness: 0.85, flatShading: true, transparent: true, opacity: 0.98
    });
    const rubyMat = new T.MeshStandardMaterial({
      color: '#e11d48', emissive: '#be123c', emissiveIntensity: 0.85,
      roughness: 0.18, metalness: 0.3, transparent: true, opacity: 0.98
    });
    const bladeMat = new T.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.65,
      roughness: 0.2, metalness: 0.45, flatShading: true, transparent: true, opacity: 0.96
    });
    const edgeMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.34, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    mats.push(shaftMat, goldMat, rubyMat, bladeMat, edgeMat);

    // Sculpted diamond crystal spearhead pointing downward at y = 0
    const tipGeo = new T.ConeGeometry(0.36 * scale, 1.85 * scale, 4);
    tipGeo.rotateX(Math.PI);
    tipGeo.translate(0, 0.92 * scale, 0);
    group.add(new T.Mesh(tipGeo, bladeMat));
    geos.push(tipGeo);

    // Subtle colored energy aura edge around blade (low opacity so blade facets stay crisp!)
    const auraGeo = new T.ConeGeometry(0.48 * scale, 2.05 * scale, 4, 1, true);
    auraGeo.rotateX(Math.PI);
    auraGeo.translate(0, 1.02 * scale, 0);
    group.add(new T.Mesh(auraGeo, edgeMat));
    geos.push(auraGeo);

    // Royal Gold Twin-Wing Halberd Crossguard + Central Ruby Jewel
    const wingL = new T.ConeGeometry(0.24 * scale, 1.15 * scale, 4);
    wingL.rotateZ(Math.PI * 0.42);
    wingL.translate(-0.56 * scale, 1.82 * scale, 0);
    group.add(new T.Mesh(wingL, goldMat));
    geos.push(wingL);

    const wingR = new T.ConeGeometry(0.24 * scale, 1.15 * scale, 4);
    wingR.rotateZ(-Math.PI * 0.42);
    wingR.translate(0.56 * scale, 1.82 * scale, 0);
    group.add(new T.Mesh(wingR, goldMat));
    geos.push(wingR);

    const collarGeo = new T.OctahedronGeometry(0.32 * scale, 0);
    collarGeo.translate(0, 1.85 * scale, 0);
    group.add(new T.Mesh(collarGeo, rubyMat));
    geos.push(collarGeo);

    // Dark Obsidian & Gold-Ringed Imperial Halberd Shaft
    const shaftGeo = new T.CylinderGeometry(0.09 * scale, 0.13 * scale, 3.6 * scale, 8);
    shaftGeo.translate(0, 3.7 * scale, 0);
    group.add(new T.Mesh(shaftGeo, shaftMat));
    geos.push(shaftGeo);

    const pommelGeo = new T.OctahedronGeometry(0.26 * scale, 0);
    pommelGeo.translate(0, 5.55 * scale, 0);
    group.add(new T.Mesh(pommelGeo, goldMat));
    geos.push(pommelGeo);

    // Ground engraved colored seal ring at spear base (NormalBlending!)
    const baseGeo = new T.RingGeometry(0.65 * scale, 1.12 * scale, 24);
    const baseMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false
    });
    const baseRing = new T.Mesh(baseGeo, baseMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.08;
    group.add(baseRing);
    geos.push(baseGeo);
    mats.push(baseMat);

    // Subtle colored ground glow
    const glowGeo = new T.PlaneGeometry(2.6 * scale, 2.6 * scale);
    const glowMat = new T.MeshBasicMaterial({
      map: tex.shockRing, color, transparent: true, opacity: 0.42, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const glowMesh = new T.Mesh(glowGeo, glowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.y = 0.09;
    group.add(glowMesh);
    geos.push(glowGeo);
    mats.push(glowMat);

    return { group, geos, mats };
  }

  // Sculpted gold dragon for Emperor's Five-Saint finisher.
  function createEmperorGoldenDragon() {
    const group = new T.Group();
    const geos = [];
    const mats = [];
    const bronzeMat = new T.MeshStandardMaterial({ color: '#a96113', emissive: '#5b3007', emissiveIntensity: 0.32, roughness: 0.32, metalness: 0.68, transparent: true, depthWrite: false });
    const goldMat = new T.MeshStandardMaterial({ color: '#f0b934', emissive: '#b67112', emissiveIntensity: 0.48, roughness: 0.26, metalness: 0.72, flatShading: true, transparent: true, depthWrite: false });
    const paleGoldMat = new T.MeshStandardMaterial({ color: '#ffe18a', emissive: '#ca8c27', emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.56, transparent: true, depthWrite: false });
    const redMat = new T.MeshStandardMaterial({ color: '#c82632', emissive: '#8f1423', emissiveIntensity: 0.52, roughness: 0.22, metalness: 0.25, transparent: true, depthWrite: false });
    const darkMat = new T.MeshStandardMaterial({ color: '#311b16', roughness: 0.42, metalness: 0.3, transparent: true, depthWrite: false });
    mats.push(bronzeMat, goldMat, paleGoldMat, redMat, darkMat);

    const bodyPoints = [
      new T.Vector3(-4.55, 0.58, 0),
      new T.Vector3(-3.75, 0.55, -0.62),
      new T.Vector3(-2.85, 0.44, -0.96),
      new T.Vector3(-1.9, 0.58, -0.72),
      new T.Vector3(-1.05, 0.85, 0.02),
      new T.Vector3(-0.12, 0.96, 0.8),
      new T.Vector3(0.84, 0.8, 0.9),
      new T.Vector3(1.66, 0.72, 0.52),
      new T.Vector3(2.3, 0.86, 0.12)
    ];
    const bodyCurve = new T.CatmullRomCurve3(bodyPoints);
    const bodyGeo = new T.TubeGeometry(bodyCurve, 72, 0.29, 10, false);
    const bodyMesh = new T.Mesh(bodyGeo, bronzeMat);
    group.add(bodyMesh); geos.push(bodyGeo);

    const backCurve = new T.CatmullRomCurve3(bodyPoints.map(p => new T.Vector3(p.x, p.y + 0.14, p.z)));
    const backGeo = new T.TubeGeometry(backCurve, 64, 0.075, 8, false);
    group.add(new T.Mesh(backGeo, paleGoldMat)); geos.push(backGeo);

    const bellyCurve = new T.CatmullRomCurve3(bodyPoints.map(p => new T.Vector3(p.x, p.y - 0.17, p.z)));
    const bellyGeo = new T.TubeGeometry(bellyCurve, 64, 0.105, 8, false);
    group.add(new T.Mesh(bellyGeo, goldMat)); geos.push(bellyGeo);

    const scaleGeo = new T.ConeGeometry(0.18, 0.55, 5);
    geos.push(scaleGeo);
    for (let i = 0; i < 12; i++) {
      const t = 0.1 + i * 0.068;
      const p = bodyCurve.getPointAt(t);
      const fin = new T.Mesh(scaleGeo, i % 3 === 0 ? paleGoldMat : goldMat);
      fin.position.set(p.x, p.y + 0.33, p.z);
      fin.rotation.z = Math.PI * 0.78;
      fin.rotation.x = p.z * 0.34;
      group.add(fin);
    }

    const tailGeo = new T.ConeGeometry(0.34, 1.55, 6);
    tailGeo.rotateZ(Math.PI / 2);
    const tail = new T.Mesh(tailGeo, goldMat);
    tail.position.set(-4.45, 0.62, 0);
    group.add(tail); geos.push(tailGeo);

    const head = new T.Group();
    head.position.set(2.38, 0.82, 0);
    group.add(head);
    const skullGeo = new T.SphereGeometry(0.52, 12, 9);
    const skull = new T.Mesh(skullGeo, goldMat);
    skull.scale.set(1.12, 0.83, 0.94);
    skull.position.set(0.23, 0.25, 0);
    head.add(skull); geos.push(skullGeo);

    const muzzleGeo = new T.BoxGeometry(0.78, 0.35, 0.74);
    const muzzle = new T.Mesh(muzzleGeo, paleGoldMat);
    muzzle.position.set(0.78, 0.04, 0);
    head.add(muzzle); geos.push(muzzleGeo);
    const jawGeo = new T.BoxGeometry(0.62, 0.14, 0.64);
    const jaw = new T.Mesh(jawGeo, bronzeMat);
    jaw.position.set(0.72, -0.2, 0);
    head.add(jaw); geos.push(jawGeo);

    const eyeGeo = new T.SphereGeometry(0.105, 8, 6);
    for (const side of [-1, 1]) {
      const eye = new T.Mesh(eyeGeo, redMat);
      eye.position.set(0.53, 0.34, side * 0.385);
      head.add(eye);
    }
    geos.push(eyeGeo);

    const hornGeo = new T.ConeGeometry(0.18, 0.92, 5);
    geos.push(hornGeo);
    for (const side of [-1, 1]) {
      const horn = new T.Mesh(hornGeo, paleGoldMat);
      horn.position.set(-0.03, 0.85, side * 0.3);
      horn.rotation.z = -0.34;
      horn.rotation.x = side * 0.4;
      head.add(horn);
    }

    const browGeo = new T.BoxGeometry(0.46, 0.12, 0.92);
    const brow = new T.Mesh(browGeo, bronzeMat);
    brow.position.set(0.38, 0.48, 0);
    head.add(brow); geos.push(browGeo);
    const nostrilGeo = new T.SphereGeometry(0.052, 6, 4);
    geos.push(nostrilGeo);
    for (const side of [-1, 1]) {
      const nostril = new T.Mesh(nostrilGeo, darkMat);
      nostril.position.set(1.08, 0.08, side * 0.18);
      head.add(nostril);
    }

    const whiskerGeo = new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(0.65, -0.02, 0.25),
      new T.Vector3(1.05, -0.05, 0.55),
      new T.Vector3(1.55, 0.12, 0.86),
      new T.Vector3(2.05, 0.22, 1.02)
    ]), 20, 0.035, 6, false);
    const whiskerGeoMir = new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(0.65, -0.02, -0.25),
      new T.Vector3(1.05, -0.05, -0.55),
      new T.Vector3(1.55, 0.12, -0.86),
      new T.Vector3(2.05, 0.22, -1.02)
    ]), 20, 0.035, 6, false);
    head.add(new T.Mesh(whiskerGeo, paleGoldMat), new T.Mesh(whiskerGeoMir, paleGoldMat));
    geos.push(whiskerGeo, whiskerGeoMir);

    const clawGeo = new T.ConeGeometry(0.12, 0.58, 5);
    clawGeo.rotateZ(Math.PI);
    geos.push(clawGeo);
    for (const x of [0.92, -0.88]) {
      for (const side of [-1, 1]) {
        const claw = new T.Mesh(clawGeo, paleGoldMat);
        claw.position.set(x, 0.29, side * 0.34);
        claw.rotation.x = side * 0.22;
        group.add(claw);
      }
    }

    return { group, geos, mats };
  }

  // Helper: Build Persistent 3D Open-Air Emperor Imperial Shield Array (帝皇 E · 立体悬浮极光盾阵 — 中央通透绝不遮人!)
  // Upgraded 3D Emperor Aurora Taiji Shield Dome (底部高清暗金太极八卦 + 3D 菲涅尔金光护盾罩 + 3 面倾斜极光盾护翼 + 暗金 SDF 旋转符文环 + 五行光环节点!)
  function createEmperorTaijiDome() {
    const tex = getTextures();
    const group = new T.Group();

    // 1. Crisp dark-gold Taiji Bagua circle on ground (NormalBlending so Taiji & 5 elements stay razor-sharp!)
    const baguaRing = new T.Mesh(
      new T.PlaneGeometry(6.0, 6.0),
      new T.MeshBasicMaterial({
        map: tex.emperorBagua,
        color: '#ffffff',
        transparent: true,
        opacity: 0.92,
        side: T.DoubleSide,
        depthWrite: false
      })
    );
    baguaRing.rotation.x = -Math.PI / 2;
    baguaRing.position.y = 0.11;
    group.add(baguaRing);

    // 2. 3D Semi-Transparent Golden Fresnel Energy Barrier Hemisphere (center clear so hero suit stays sharp; rim pops with dark-bronze + royal gold!)
    const barrierGeo = new T.SphereGeometry(2.38, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const barrierMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.94 }
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec2 vUv;
        uniform float uTime, uOpacity;
        ${GLSL_VFX_NOISE}
        void main() {
          float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
          float fres = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.15);
          // Subtle upward energy hex/chevron scanlines & base grounding ring
          float scan = 0.5 + 0.5 * sin(vUv.y * 46.0 - uTime * 5.2);
          float grid = smoothstep(0.76, 0.95, abs(sin((vUv.x * 18.0 + uTime * 0.45) * 3.14159)) * abs(sin(vUv.y * 10.0 * 3.14159)));
          float baseBand = smoothstep(0.24, 0.02, vUv.y);
          float nz = fbm(vec2(vUv.x * 10.0 + uTime * 0.5, vUv.y * 6.0 - uTime * 1.1));
          // Dark amber-bronze outer edge backing + luminous royal gold Fresnel core -> zero white fog on bright floors!
          vec3 darkRim = vec3(0.20, 0.11, 0.02);
          vec3 goldMid = vec3(0.96, 0.72, 0.18);
          vec3 goldHi  = vec3(1.00, 0.95, 0.72);
          vec3 col = mix(darkRim, goldMid, clamp(fres * 0.85 + grid * 0.45 + baseBand * 0.55, 0.0, 1.0));
          col = mix(col, goldHi, clamp(pow(fres, 2.2) * 0.85 + baseBand * 0.5 + scan * grid * 0.45, 0.0, 1.0));
          float alpha = clamp(0.06 + fres * 0.74 + baseBand * 0.48 + grid * (0.14 + fres * 0.25) + nz * fres * 0.18, 0.0, 0.88) * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const barrierMesh = new T.Mesh(barrierGeo, barrierMat);
    barrierMesh.position.y = 0.08;
    group.add(barrierMesh);

    // 3. 3 Sculpted Tilted Orbiting Aurora Shield Wings (clean 120-degree regal spacing!)
    const domeMesh = new T.Group();
    const plateGeo = new T.PlaneGeometry(1.52, 1.62);
    const plateMat = new T.MeshBasicMaterial({
      map: tex.emperorShield,
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
      side: T.DoubleSide,
      depthWrite: false
    });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const r = 2.46;
      const plate = new T.Mesh(plateGeo, plateMat);
      plate.position.set(Math.cos(a) * r, 1.28, Math.sin(a) * r);
      plate.rotation.y = -a + Math.PI / 2;
      plate.rotation.x = -0.14;
      domeMesh.add(plate);
    }
    group.add(domeMesh);

    // 4. High-Contrast Dark-Gold SDF Rotating Runic Equatorial Halo (replaces plain flat ring!)
    const outerRimMat = createRunicRingMaterial('#f5b82e', 5.0, true);
    const outerRim = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), outerRimMat);
    outerRim.rotation.x = -Math.PI / 2;
    outerRim.position.y = 0.92;
    group.add(outerRim);

    // 5. 5 Sleek Glowing Five-Element Celestial Ring Nodes (replaces clunky low-poly octahedron blocks!)
    const orbsGroup = new T.Group();
    const elemColors = ['#ffd600', '#00e676', '#00a8ff', '#ff2e1f', '#ff8f00'];
    const inkDiskGeo = new T.CircleGeometry(0.24, 20);
    const outerNodeGeo = new T.RingGeometry(0.18, 0.30, 24);
    const starCoreGeo = new T.PlaneGeometry(0.62, 0.62);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = 2.68;
      const node = new T.Group();
      node.position.set(Math.cos(a) * r, 1.05, Math.sin(a) * r);
      const inkDisk = new T.Mesh(
        inkDiskGeo,
        new T.MeshBasicMaterial({ color: '#140c04', transparent: true, opacity: 0.72, side: T.DoubleSide, depthWrite: false })
      );
      inkDisk.rotation.x = -0.68;
      const ring = new T.Mesh(
        outerNodeGeo,
        new T.MeshBasicMaterial({ color: elemColors[i], transparent: true, opacity: 0.96, side: T.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -0.68;
      ring.position.y = 0.015;
      const star = new T.Mesh(
        starCoreGeo,
        new T.MeshBasicMaterial({ map: tex.sparkStar, color: elemColors[i], transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false })
      );
      star.rotation.x = -0.68;
      star.position.y = 0.03;
      node.add(inkDisk, ring, star);
      orbsGroup.add(node);
    }
    group.add(orbsGroup);
    group.visible = false;

    return {
      group, domeMesh, baguaRing, outerRim, orbsGroup, barrierMesh,
      update(dt) {
        barrierMat.uniforms.uTime.value += dt;
        outerRimMat.uniforms.uTime.value += dt * 1.4;
      }
    };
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

  // 闪电：白芯 + 元素色外沿 + 宽柔光三层结构；主干低抖动更干净，1~2 条短分叉增加冲击力
  function createLightningRibbon(x1, z1, x2, z2, color = '#ffe570', width = 0.24, opts = {}) {
    const group = new T.Group();
    const dx = x2 - x1, dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz) || 0.01;
    const segs = Math.max(5, Math.min(10, Math.round(totalLen * 1.3)));
    const jitter = opts.jitter !== undefined ? opts.jitter : 0.22;
    const branchCount = opts.branches !== undefined ? opts.branches : (totalLen > 3.2 ? 2 : 1);

    const glowMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.34, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const bodyMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.92, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const coreMat = new T.MeshBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 1.0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false
    });
    const geos = [];
    const tilt = -Math.PI * 0.36;

    function addRun(ax, ay, az, bx, by, bz, w, thin) {
      const sdx = bx - ax, sdy = by - ay, sdz = bz - az;
      const len = Math.hypot(sdx, sdy, sdz) || 0.01;
      const yaw = Math.atan2(sdz, sdx);
      const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
      const layers = [
        [w * 3.0, glowMat, 0],
        [w, bodyMat, 0.02],
        [w * 0.4, coreMat, 0.04]
      ];
      for (const [lw, mat, lift] of layers) {
        const g = new T.PlaneGeometry(len + 0.1, lw * (thin ? 0.6 : 1));
        geos.push(g);
        const m = new T.Mesh(g, mat);
        m.position.set(mx, my + lift, mz);
        m.rotation.set(tilt, -yaw, 0);
        group.add(m);
      }
    }

    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jit = (i === 0 || i === segs) ? 0 : jitter;
      pts.push({
        x: x1 + dx * t + (Math.random() - 0.5) * jit,
        y: 1.05 + (Math.random() - 0.5) * 0.16,
        z: z1 + dz * t + (Math.random() - 0.5) * jit
      });
    }
    for (let i = 0; i < segs; i++) {
      addRun(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, width, false);
    }

    // 分叉：从主干中段分出，短、细、向外偏 25~40 度
    const ux = dx / totalLen, uz = dz / totalLen;
    for (let b = 0; b < branchCount; b++) {
      const idx = Math.max(1, Math.min(segs - 1, Math.round(segs * (0.3 + 0.35 * b + Math.random() * 0.15))));
      const o = pts[idx];
      const side = (b % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
      const ang = (0.45 + Math.random() * 0.3) * side;
      const blen = totalLen * (0.16 + Math.random() * 0.12);
      const bx = o.x + (ux * Math.cos(ang) - uz * Math.sin(ang)) * blen;
      const bz = o.z + (uz * Math.cos(ang) + ux * Math.sin(ang)) * blen;
      const midx = (o.x + bx) * 0.5 + (Math.random() - 0.5) * 0.18;
      const midz = (o.z + bz) * 0.5 + (Math.random() - 0.5) * 0.18;
      addRun(o.x, o.y, o.z, midx, o.y - 0.04, midz, width * 0.62, true);
      addRun(midx, o.y - 0.04, midz, bx, o.y - 0.1, bz, width * 0.4, true);
    }

    return { group, geos, mats: [glowMat, bodyMat, coreMat] };
  }

  window.ArmorVfx = {
    getTextures,
    createEarthSpikeCluster,
    createLightningRibbon,
    createEmperorHolySpear,
    createEmperorGoldenDragon,
    createEmperorTaijiDome,
    createEmperorSealGate,
    createEmperorDragonPhantom,
    createShaderSlashRibbon,
    createEmperorHalberdConstruct,
    createEmperorRiftBlade,
    createMachShockCone,
    createRunicRingMaterial
  };
})();
