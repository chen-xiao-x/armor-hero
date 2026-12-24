(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  // ---- 1. Wrap Three.js resize & camera aspect so CSS 90° forced-landscape renders crisp, unstretched widescreen 3D ----
  const T = window.THREE;
  if (T && T.WebGLRenderer && T.PerspectiveCamera) {
    const origSetSize = T.WebGLRenderer.prototype.setSize;
    T.WebGLRenderer.prototype.setSize = function (w, h, updateStyle) {
      if (document.body && document.body.classList.contains('force-landscape')) {
        const root = document.querySelector('.stage-root');
        if (root && root.clientWidth > 0 && root.clientHeight > 0) {
          w = root.clientWidth;
          h = root.clientHeight;
        }
      }
      return origSetSize.call(this, w, h, updateStyle);
    };

    const origUpdateProj = T.PerspectiveCamera.prototype.updateProjectionMatrix;
    T.PerspectiveCamera.prototype.updateProjectionMatrix = function () {
      if (document.body && document.body.classList.contains('force-landscape')) {
        const root = document.querySelector('.stage-root');
        if (root && root.clientWidth > 0 && root.clientHeight > 0) {
          this.aspect = root.clientWidth / root.clientHeight;
        }
      }
      return origUpdateProj.call(this);
    };
  }

  const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  let portraitDismissed = false;
  let touchUiEnabled = false;
  let forceLandscape = false;
  let resizeDispatchGuard = false;

  const heldKeys = new Set();
  const stick = { active: false, touchId: null, pointerId: null, cx: 0, cy: 0 };

  function emitKey(code, down) {
    const has = heldKeys.has(code);
    if (down && !has) {
      heldKeys.add(code);
      window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
    } else if (!down && has) {
      heldKeys.delete(code);
      window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
    }
  }

  function tapSkillKey(code) {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), bubbles: true }));
  }

  function releaseAllKeys() {
    for (const code of Array.from(heldKeys)) emitKey(code, false);
  }

  function showMiniToast(msg) {
    const el = $('toast-banner');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('is-hidden');
    clearTimeout(showMiniToast._t);
    showMiniToast._t = setTimeout(() => el.classList.add('is-hidden'), 3200);
  }

  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function canNativeFullscreen() {
    const el = document.documentElement;
    return !!(el.requestFullscreen || el.webkitRequestFullscreen);
  }

  async function tryEnterFullscreen(showFallbackHint = false) {
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
        return true;
      }
      if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
        return true;
      }
    } catch {
      // Blocked or unsupported (e.g. iOS Safari)
    }
    if (showFallbackHint) {
      showMiniToast('当前浏览器不支持网页全屏，点分享→「添加到主屏幕」可享真正全屏');
    }
    return false;
  }

  async function exitFullscreenSafe() {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch {}
  }

  function getViewportSize() {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : window.innerWidth);
    const h = Math.round(vv ? vv.height : window.innerHeight);
    return { w: Math.max(1, w), h: Math.max(1, h) };
  }

  function isGameplayActive() {
    const ids = ['start-overlay', 'result-overlay', 'base-overlay', 'pause-overlay', 'studio-drawer'];
    return ids.every(id => {
      const el = $(id);
      return !el || el.hidden;
    });
  }

  function syncFullscreenButton() {
    const fsBtn = $('btn-fullscreen-toggle');
    if (!fsBtn) return;
    fsBtn.hidden = !touchUiEnabled;
    const fs = isFullscreenNow();
    fsBtn.textContent = fs ? '退全屏' : '全屏';
    fsBtn.classList.toggle('is-active', fs);
  }

  function applyForceLandscapeLayout() {
    const root = document.querySelector('.stage-root');
    const toggleBtn = $('btn-landscape-toggle');
    const menuBtn = $('btn-mobile-menu');
    const { w: W, h: H } = getViewportSize();

    // If user physically rotated phone into real hardware landscape, automatically exit CSS soft-rotation
    if (forceLandscape && W >= H) {
      forceLandscape = false;
    }

    const active = forceLandscape && H > W;
    document.body.classList.toggle('force-landscape', active);

    if (root) {
      if (active) {
        root.style.width = `${H}px`;
        root.style.height = `${W}px`;
        document.documentElement.style.setProperty('--fl-sx', String(H / W));
        document.documentElement.style.setProperty('--fl-sy', String(W / H));
      } else {
        root.style.width = `${W}px`;
        root.style.height = `${H}px`;
        document.documentElement.style.setProperty('--fl-sx', '1');
        document.documentElement.style.setProperty('--fl-sy', '1');
      }
    }

    if (toggleBtn) {
      toggleBtn.hidden = !touchUiEnabled;
      toggleBtn.textContent = active ? '退横屏' : '横屏';
      toggleBtn.classList.toggle('is-active', active);
    }
    if (menuBtn) {
      menuBtn.hidden = !touchUiEnabled;
    }
    const pauseQuickBtn = $('btn-pause-quick');
    if (pauseQuickBtn) {
      pauseQuickBtn.hidden = !touchUiEnabled;
    }
    syncFullscreenButton();
    if (window.ArmorUI && typeof window.ArmorUI.setResponsiveMode === 'function') {
      window.ArmorUI.setResponsiveMode({
        width: window.innerWidth,
        height: window.innerHeight,
        pointer: touchUiEnabled ? 'coarse' : 'fine'
      });
    }

    if (!resizeDispatchGuard) {
      resizeDispatchGuard = true;
      window.dispatchEvent(new Event('resize'));
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        resizeDispatchGuard = false;
      });
    }
  }

  function setForceLandscape(on) {
    forceLandscape = !!on;
    if (forceLandscape) portraitDismissed = true;
    applyForceLandscapeLayout();
    checkPortraitHint();
  }

  function syncTouchZoneVisibility() {
    const zone = $('touch-zone-left');
    const stickEl = $('touch-stick');
    const playing = isGameplayActive();
    const shouldHideZone = !(touchUiEnabled && playing);
    if (zone && zone.hidden !== shouldHideZone) zone.hidden = shouldHideZone;
    if (!playing) {
      stick.active = false;
      stick.touchId = null;
      stick.pointerId = null;
      releaseAllKeys();
      if (stickEl && !stickEl.hidden) stickEl.hidden = true;
    } else if (stickEl && !stick.active && !stickEl.hidden) {
      stickEl.hidden = true;
    }
  }

  function checkPortraitHint() {
    const prompt = $('rotate-prompt');
    if (!prompt) return;
    const isTouch = touchUiEnabled || isCoarsePointer;
    const { w, h } = getViewportSize();
    const isPortrait = h > w * 1.08 && w <= 920;
    const activeSoft = document.body.classList.contains('force-landscape');
    prompt.hidden = !(isTouch && isPortrait && !portraitDismissed && !activeSoft);
  }

  function enableTouchUi() {
    if (touchUiEnabled) return;
    touchUiEnabled = true;
    document.body.classList.add('is-touch-ui');
    applyForceLandscapeLayout();
    syncTouchZoneVisibility();
    checkPortraitHint();
  }

  function syncUltRing() {
    const eFill = $('energy-fill');
    const ultRing = $('ult-ring-progress');
    if (!eFill || !ultRing) return;
    const pct = Math.max(0, Math.min(100, parseFloat(eFill.style.width) || 0));
    const circ = 238.76;
    ultRing.style.strokeDashoffset = String(circ * (1 - pct / 100));
  }

  // Map screen touch (clientX, clientY) into .stage-root local coordinates
  function toStageCoords(clientX, clientY) {
    if (document.body.classList.contains('force-landscape')) {
      const { w: W } = getViewportSize();
      return { x: clientY, y: W - clientX };
    }
    return { x: clientX, y: clientY };
  }

  async function requestLandscapeMode() {
    portraitDismissed = true;
    if ($('rotate-prompt')) $('rotate-prompt').hidden = true;

    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isWeChat = /MicroMessenger/i.test(ua);

    if (canNativeFullscreen() && !isFullscreenNow()) {
      await tryEnterFullscreen(false);
    }

    if (isIOS || isWeChat || !screen.orientation || typeof screen.orientation.lock !== 'function') {
      setForceLandscape(true);
      return;
    }

    try {
      await screen.orientation.lock('landscape');
      setTimeout(() => {
        const { w, h } = getViewportSize();
        if (h > w) setForceLandscape(true);
      }, 220);
    } catch {
      setForceLandscape(true);
    }
  }

  function init() {
    if (isCoarsePointer) enableTouchUi();
    window.addEventListener('touchstart', enableTouchUi, { once: true, passive: true });
    window.addEventListener('resize', () => {
      if (resizeDispatchGuard) return;
      applyForceLandscapeLayout();
      checkPortraitHint();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (resizeDispatchGuard) return;
        applyForceLandscapeLayout();
        checkPortraitHint();
      });
    }
    document.addEventListener('fullscreenchange', () => {
      syncFullscreenButton();
    if (window.ArmorUI && typeof window.ArmorUI.setResponsiveMode === 'function') {
      window.ArmorUI.setResponsiveMode({
        width: window.innerWidth,
        height: window.innerHeight,
        pointer: touchUiEnabled ? 'coarse' : 'fine'
      });
    }
      applyForceLandscapeLayout();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      syncFullscreenButton();
    if (window.ArmorUI && typeof window.ArmorUI.setResponsiveMode === 'function') {
      window.ArmorUI.setResponsiveMode({
        width: window.innerWidth,
        height: window.innerHeight,
        pointer: touchUiEnabled ? 'coarse' : 'fine'
      });
    }
      applyForceLandscapeLayout();
    });
    window.addEventListener('orientationchange', () => setTimeout(() => {
      applyForceLandscapeLayout();
      checkPortraitHint();
    }, 180));
    window.addEventListener('blur', releaseAllKeys);

    // Portrait prompt buttons
    const btnStay = $('btn-stay-portrait');
    if (btnStay) {
      btnStay.addEventListener('click', () => {
        portraitDismissed = true;
        if ($('rotate-prompt')) $('rotate-prompt').hidden = true;
      });
    }
    const btnLand = $('btn-go-landscape');
    if (btnLand) btnLand.addEventListener('click', requestLandscapeMode);

    // Auto-enter fullscreen on Android when user taps Start Play
    const btnPlay = $('btn-start-play');
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        if (touchUiEnabled && canNativeFullscreen() && !isFullscreenNow()) {
          tryEnterFullscreen(false);
        }
      });
    }

    // Top-right Fullscreen toggle
    const fsBtn = $('btn-fullscreen-toggle');
    if (fsBtn) {
      fsBtn.addEventListener('click', async () => {
        if (isFullscreenNow()) {
          await exitFullscreenSafe();
        } else {
          await tryEnterFullscreen(true);
        }
        syncFullscreenButton();
    if (window.ArmorUI && typeof window.ArmorUI.setResponsiveMode === 'function') {
      window.ArmorUI.setResponsiveMode({
        width: window.innerWidth,
        height: window.innerHeight,
        pointer: touchUiEnabled ? 'coarse' : 'fine'
      });
    }
      });
    }

    // Top-right Landscape toggle
    const toggleBtn = $('btn-landscape-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('force-landscape')) {
          setForceLandscape(false);
        } else {
          requestLandscapeMode();
        }
      });
    }

    // Collapsible Mobile Top Menu (keeps top HUD super clean & hides minimap while menu is open!)
    const menuBtn = $('btn-mobile-menu');
    const actionsGroup = $('top-actions-group');
    if (menuBtn && actionsGroup) {
      const setMenuOpen = open => {
        actionsGroup.classList.toggle('is-open', open);
        menuBtn.classList.toggle('is-active', open);
        document.body.classList.toggle('mobile-menu-open', open);
      };
      menuBtn.addEventListener('click', e => {
        e.stopPropagation();
        setMenuOpen(!actionsGroup.classList.contains('is-open'));
      });
      actionsGroup.addEventListener('click', () => setMenuOpen(false));
      document.addEventListener('pointerdown', e => {
        if (!actionsGroup.classList.contains('is-open')) return;
        if (!actionsGroup.contains(e.target) && e.target !== menuBtn) setMenuOpen(false);
      });
    }

    // ---- 2. TRUE SIMULTANEOUS MULTI-TOUCH: Left Joystick + Right Circular Skill Buttons! ----
    const zone = $('touch-zone-left');
    const stickEl = $('touch-stick');
    const knobEl = $('touch-knob');

    if (zone && stickEl && knobEl) {
      const updateStickPos = (clientX, clientY) => {
        const pt = toStageCoords(clientX, clientY);
        const dx = pt.x - stick.cx;
        const dy = pt.y - stick.cy;
        const maxR = 40;
        const d = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, d);
        const nx = d > 0 ? (dx / d) * (clamped / maxR) : 0;
        const ny = d > 0 ? (dy / d) * (clamped / maxR) : 0;
        knobEl.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${ny * maxR}px))`;

        const dead = 0.22;
        emitKey('KeyD', nx > dead);
        emitKey('KeyA', nx < -dead);
        emitKey('KeyS', ny > dead);
        emitKey('KeyW', ny < -dead);
      };

      const startStickAt = (clientX, clientY) => {
        const pt = toStageCoords(clientX, clientY);
        stick.active = true;
        stick.cx = pt.x;
        stick.cy = pt.y;
        stickEl.style.left = `${pt.x - zone.offsetLeft}px`;
        stickEl.style.top = `${pt.y - zone.offsetTop}px`;
        stickEl.hidden = false;
        updateStickPos(clientX, clientY);
      };

      const resetStick = () => {
        stick.active = false;
        stick.touchId = null;
        stick.pointerId = null;
        knobEl.style.transform = 'translate(-50%, -50%)';
        stickEl.hidden = true;
        releaseAllKeys();
      };

      // Native Multi-Touch API on mobile (tracks ONLY stick.touchId — zero interference with right-hand skill touches!)
      zone.addEventListener('touchstart', e => {
        if (!isGameplayActive()) return;
        e.preventDefault();
        if (stick.touchId !== null) return; // Already tracking a left-thumb finger
        const t = e.changedTouches[0];
        if (!t) return;
        stick.touchId = t.identifier;
        startStickAt(t.clientX, t.clientY);
      }, { passive: false });

      zone.addEventListener('touchmove', e => {
        if (stick.touchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === stick.touchId) {
            e.preventDefault();
            updateStickPos(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const onTouchEnd = e => {
        if (stick.touchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === stick.touchId) {
            resetStick();
            break;
          }
        }
      };
      zone.addEventListener('touchend', onTouchEnd, { passive: true });
      zone.addEventListener('touchcancel', onTouchEnd, { passive: true });

      // Non-touch fallback (e.g. stylus or Chrome DevTools mouse emulation without touch events)
      zone.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch' || !isGameplayActive()) return;
        stick.pointerId = e.pointerId;
        startStickAt(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', e => {
        if (stick.pointerId !== null && e.pointerId === stick.pointerId) updateStickPos(e.clientX, e.clientY);
      });
      window.addEventListener('pointerup', e => {
        if (stick.pointerId !== null && e.pointerId === stick.pointerId) resetStick();
      });
      window.addEventListener('pointercancel', e => {
        if (stick.pointerId !== null && e.pointerId === stick.pointerId) resetStick();
      });
    }

    // Direct 0ms Multi-Touch Skill Triggers (works simultaneously while dragging the left joystick!)
    const skillBindings = [
      ['slot-dash', 'Space'],
      ['slot-boom', 'KeyE'],
      ['slot-punch', 'KeyQ'],
      ['slot-ult', 'KeyR']
    ];
    for (const [id, code] of skillBindings) {
      const btn = $(id);
      if (!btn) continue;
      btn.addEventListener('touchstart', e => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 140);
        tapSkillKey(code);
      }, { passive: false });
    }

    const overlayObserver = new MutationObserver(syncTouchZoneVisibility);
    for (const id of ['start-overlay', 'result-overlay', 'base-overlay', 'pause-overlay', 'studio-drawer']) {
      const el = $(id);
      if (el) overlayObserver.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    }

    const eFill = $('energy-fill');
    if (eFill) {
      const energyObserver = new MutationObserver(syncUltRing);
      energyObserver.observe(eFill, { attributes: true, attributeFilter: ['style'] });
    }

    applyForceLandscapeLayout();
    syncTouchZoneVisibility();
    syncUltRing();
    checkPortraitHint();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
