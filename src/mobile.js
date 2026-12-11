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
  const stick = { active: false, id: null, cx: 0, cy: 0 };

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

  function releaseAllKeys() {
    for (const code of Array.from(heldKeys)) emitKey(code, false);
  }

  function isGameplayActive() {
    const ids = ['start-overlay', 'upgrade-overlay', 'result-overlay', 'base-overlay', 'studio-drawer'];
    return ids.every(id => {
      const el = $(id);
      return !el || el.hidden;
    });
  }

  function applyForceLandscapeLayout() {
    const root = document.querySelector('.stage-root');
    const toggleBtn = $('btn-landscape-toggle');
    const W = window.innerWidth;
    const H = window.innerHeight;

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
        root.style.width = '';
        root.style.height = '';
        document.documentElement.style.setProperty('--fl-sx', '1');
        document.documentElement.style.setProperty('--fl-sy', '1');
      }
    }

    if (toggleBtn) {
      toggleBtn.hidden = !touchUiEnabled;
      toggleBtn.textContent = active ? '退横屏' : '横屏';
      toggleBtn.classList.toggle('is-active', active);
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
      stick.id = null;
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
    const isPortrait = window.innerHeight > window.innerWidth * 1.08 && window.innerWidth <= 920;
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

  function toStageCoords(clientX, clientY) {
    if (document.body.classList.contains('force-landscape')) {
      return { x: clientY, y: window.innerWidth - clientX };
    }
    return { x: clientX, y: clientY };
  }

  async function requestLandscapeMode() {
    portraitDismissed = true;
    if ($('rotate-prompt')) $('rotate-prompt').hidden = true;

    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isWeChat = /MicroMessenger/i.test(ua);

    if (isIOS || isWeChat || !screen.orientation || typeof screen.orientation.lock !== 'function') {
      setForceLandscape(true);
      return;
    }

    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      await screen.orientation.lock('landscape');
      setTimeout(() => {
        if (window.innerHeight > window.innerWidth) setForceLandscape(true);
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
    window.addEventListener('orientationchange', () => setTimeout(() => {
      applyForceLandscapeLayout();
      checkPortraitHint();
    }, 180));
    window.addEventListener('blur', releaseAllKeys);

    const btnStay = $('btn-stay-portrait');
    if (btnStay) {
      btnStay.addEventListener('click', () => {
        portraitDismissed = true;
        if ($('rotate-prompt')) $('rotate-prompt').hidden = true;
      });
    }

    const btnLand = $('btn-go-landscape');
    if (btnLand) {
      btnLand.addEventListener('click', requestLandscapeMode);
    }

    const toggleBtn = $('btn-landscape-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('force-landscape')) {
          setForceLandscape(false);
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        } else {
          requestLandscapeMode();
        }
      });
    }

    const zone = $('touch-zone-left');
    const stickEl = $('touch-stick');
    const knobEl = $('touch-knob');
    if (zone && stickEl && knobEl) {
      const updateStick = (clientX, clientY) => {
        const pt = toStageCoords(clientX, clientY);
        const dx = pt.x - stick.cx;
        const dy = pt.y - stick.cy;
        const maxR = 40;
        const d = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, d);
        const nx = d > 0 ? (dx / d) * (clamped / maxR) : 0;
        const ny = d > 0 ? (dy / d) * (clamped / maxR) : 0;
        knobEl.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${ny * maxR}px))`;

        const dead = 0.24;
        emitKey('KeyD', nx > dead);
        emitKey('KeyA', nx < -dead);
        emitKey('KeyS', ny > dead);
        emitKey('KeyW', ny < -dead);
      };

      const resetStick = () => {
        stick.active = false;
        stick.id = null;
        knobEl.style.transform = 'translate(-50%, -50%)';
        stickEl.hidden = true;
        releaseAllKeys();
      };

      zone.addEventListener('pointerdown', e => {
        if (!isGameplayActive()) return;
        const pt = toStageCoords(e.clientX, e.clientY);
        stick.active = true;
        stick.id = e.pointerId;
        stick.cx = pt.x;
        stick.cy = pt.y;
        stickEl.style.left = `${pt.x - zone.offsetLeft}px`;
        stickEl.style.top = `${pt.y - zone.offsetTop}px`;
        stickEl.hidden = false;
        try { zone.setPointerCapture(e.pointerId); } catch {}
        updateStick(e.clientX, e.clientY);
      });

      zone.addEventListener('pointermove', e => {
        if (stick.active && e.pointerId === stick.id) updateStick(e.clientX, e.clientY);
      });

      zone.addEventListener('pointerup', e => {
        if (e.pointerId === stick.id) resetStick();
      });
      zone.addEventListener('pointercancel', resetStick);
    }

    const overlayObserver = new MutationObserver(syncTouchZoneVisibility);
    for (const id of ['start-overlay', 'upgrade-overlay', 'result-overlay', 'base-overlay', 'studio-drawer']) {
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
