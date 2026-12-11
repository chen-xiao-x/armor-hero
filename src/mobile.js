(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  let portraitDismissed = false;
  let touchUiEnabled = false;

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
    prompt.hidden = !(isTouch && isPortrait && !portraitDismissed);
  }

  function enableTouchUi() {
    if (touchUiEnabled) return;
    touchUiEnabled = true;
    document.body.classList.add('is-touch-ui');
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

  function init() {
    if (isCoarsePointer) enableTouchUi();
    window.addEventListener('touchstart', enableTouchUi, { once: true, passive: true });
    window.addEventListener('resize', checkPortraitHint);
    window.addEventListener('orientationchange', () => setTimeout(checkPortraitHint, 180));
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
      btnLand.addEventListener('click', async () => {
        portraitDismissed = true;
        if ($('rotate-prompt')) $('rotate-prompt').hidden = true;
        try {
          if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
        } catch {
          // iOS Safari & embedded browsers rely on manual rotation
        }
      });
    }

    const zone = $('touch-zone-left');
    const stickEl = $('touch-stick');
    const knobEl = $('touch-knob');
    if (zone && stickEl && knobEl) {
      const updateStick = (clientX, clientY) => {
        const dx = clientX - stick.cx;
        const dy = clientY - stick.cy;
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
        stick.active = true;
        stick.id = e.pointerId;
        stick.cx = e.clientX;
        stick.cy = e.clientY;
        stickEl.style.left = `${e.clientX}px`;
        stickEl.style.top = `${e.clientY}px`;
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
