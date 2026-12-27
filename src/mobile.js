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
    if (typeof window.ArmorToast === 'function') {
      window.ArmorToast(msg, 2.6);
      return;
    }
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

  function isStandalonePwa() {
    if (navigator.standalone) return true;
    return !!(window.matchMedia && (
      window.matchMedia('(display-mode: standalone)').matches
      || window.matchMedia('(display-mode: fullscreen)').matches
    ));
  }

  const FS_ICON_EXPAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>';
  const FS_ICON_EXIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></svg>';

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
      if (isStandalonePwa()) {
        showMiniToast('已以全屏应用方式运行（添加到主屏幕）');
      } else {
        showMiniToast('当前浏览器不支持网页全屏，点分享→「添加到主屏幕」可享真正全屏');
      }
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
    const ids = ['start-overlay', 'map-select-overlay', 'upgrade-overlay', 'result-overlay', 'base-overlay', 'pause-overlay', 'studio-drawer'];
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
    fsBtn.innerHTML = fs ? FS_ICON_EXIT : FS_ICON_EXPAND;
    const label = fs ? '退出全屏' : '进入全屏';
    fsBtn.setAttribute('aria-label', label);
    fsBtn.title = label;
    fsBtn.classList.toggle('is-active', fs);
    fsBtn.dataset.fullscreen = fs ? 'on' : 'off';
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

    syncLayoutMetrics();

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
        width: W,
        height: H,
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

  // ---- 布局度量：摇杆区避开顶栏、技能盘按屏高缩放（始终保证 ≥44px 触控目标） ----
  function syncLayoutMetrics() {
    const root = document.querySelector('.stage-root');
    const { w: W, h: H } = getViewportSize();
    const stageH = root && root.clientHeight > 0 ? root.clientHeight : Math.min(W, H);
    const stageW = root && root.clientWidth > 0 ? root.clientWidth : Math.max(W, H);

    // 摇杆区上沿 = 顶栏实际高度 + 6px，避免摇杆区吞掉血条 / 时钟 / 首领条的点击
    const bar = document.querySelector('.top-bar');
    const barH = bar && bar.offsetHeight ? bar.offsetHeight : 76;
    const zoneTop = Math.max(56, Math.min(140, barH + 6));
    document.documentElement.style.setProperty('--touch-zone-top', zoneTop + 'px');

    // 技能盘缩放：以 430px 屏高为基准，矮屏收紧、宽屏放大；下限 0.8 保证 58px 按钮仍 ≥46px
    const deckScale = Math.max(0.8, Math.min(1.15, Math.min(stageH / 430, stageW / 620)));
    document.documentElement.style.setProperty('--deck-scale', deckScale.toFixed(3));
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
      applyForceLandscapeLayout();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      syncFullscreenButton();
      applyForceLandscapeLayout();
    });
    window.addEventListener('orientationchange', () => setTimeout(() => {
      applyForceLandscapeLayout();
      checkPortraitHint();
    }, 180));
    window.addEventListener('blur', releaseAllKeys);

    // 战斗界面禁用长按菜单 / 选中文本（避免手指按住摇杆时弹出系统菜单）
    document.addEventListener('contextmenu', e => {
      if (!touchUiEnabled) return;
      const t = e.target;
      if (t && t.closest && t.closest('.stage-root')) e.preventDefault();
    });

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
        const { w: vw, h: vh } = getViewportSize();
        if (window.ArmorUI && typeof window.ArmorUI.setResponsiveMode === 'function') {
          window.ArmorUI.setResponsiveMode({
            width: vw,
            height: vh,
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
        // Mobile browsers may synthesize a click after touchstart. Mark the
        // touch activation so the normal click listener cannot fire twice.
        btn._lastTouchActivation = performance.now();
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 140);
        if (navigator.vibrate) navigator.vibrate(10);
        tapSkillKey(code);
      }, { passive: false });
      btn.addEventListener('click', e => {
        if (btn._lastTouchActivation && performance.now() - btn._lastTouchActivation < 450) {
          e.preventDefault();
          e.stopImmediatePropagation();
          btn._lastTouchActivation = 0;
        }
      }, true);
    }

    // 锁定开始大厅与战场选择页的竖向手势，彻底杜绝手机浏览器下拉回弹/整页下滑
    for (const lockId of ['start-overlay', 'map-select-overlay']) {
      const el = $(lockId);
      if (el) {
        el.addEventListener('touchmove', e => {
          e.preventDefault();
        }, { passive: false });
      }
    }

    const overlayObserver = new MutationObserver(syncTouchZoneVisibility);
    for (const id of ['start-overlay', 'map-select-overlay', 'upgrade-overlay', 'result-overlay', 'base-overlay', 'pause-overlay', 'studio-drawer']) {
      const el = $(id);
      if (el) overlayObserver.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    }

    const eFill = $('energy-fill');
    if (eFill) {
      const energyObserver = new MutationObserver(syncUltRing);
      energyObserver.observe(eFill, { attributes: true, attributeFilter: ['style'] });
    }

    applyForceLandscapeLayout();
    syncLayoutMetrics();
    syncTouchZoneVisibility();
    syncUltRing();
    checkPortraitHint();

    // 顶栏内容随首领登场 / 通讯条出现而变高，实时重算摇杆区上沿
    const topBar = document.querySelector('.top-bar');
    if (topBar && window.ResizeObserver) {
      try { new ResizeObserver(() => syncLayoutMetrics()).observe(topBar); } catch {}
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
