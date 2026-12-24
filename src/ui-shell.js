/* ============================================================================
 * src/ui-shell.js — 《铠甲勇士·影界突围》统一 UI 状态与壳层控制器
 * ----------------------------------------------------------------------------
 * 职责：
 *  1. 维护 uiState（纯显示层状态，不侵入 game.js 战斗逻辑）
 *  2. 统一页面/弹层/抽屉切换：openScreen / openOverlay / closeOverlay
 *  3. 基地三标签（铠甲 / 图鉴 / 试炼）与暂停三标签（构筑 / 数据 / 设置）
 *  4. 战斗 HUD 上下文显示（Boss 替换时钟、太阳光影按需显示、统一事件提示）
 *  5. 四档响应式断点与英雄主题色同步（body[data-bp][data-hero][data-screen]）
 *  6. 开发模式判定（?studio=1 / ?dev=1）与弹层焦点/Esc 管理
 * ============================================================================ */
(function initArmorUIShell() {
  'use strict';

  const params = new URLSearchParams(window.location.search || '');
  const isStudioParam = params.get('studio') === '1';
  const isDevParam = params.get('dev') === '1' || isStudioParam;

  const uiState = {
    screen: 'lobby',          // 'lobby' | 'battle' | 'base' | 'studio'
    overlay: null,            // null | 'upgrade' | 'pause' | 'result' | 'settings' | 'deploy'
    baseTab: 'armor',         // 'armor' | 'bestiary' | 'trials'
    pauseTab: 'build',        // 'build' | 'stats' | 'settings'
    compactMode: false,
    mobileMenuOpen: false,
    orientation: 'landscape',
    bp: 'desktop-lg',         // 'desktop-lg' | 'desktop-sm' | 'tablet' | 'mobile-portrait'
    input: 'mouse',           // 'mouse' | 'touch'
    activeHero: 'yanlong',
    devMode: isDevParam,
    radarVisible: true,
    hudContext: {
      showBoss: false,
      showMission: false,
      showSolar: false,
      showComm: false
    }
  };

  function $(id) {
    return document.getElementById(id);
  }

  function syncBodyAttrs() {
    const b = document.body;
    if (!b) return;
    b.dataset.screen = uiState.screen || 'lobby';
    b.dataset.overlay = uiState.overlay || 'none';
    b.dataset.hero = uiState.activeHero || 'yanlong';
    b.dataset.bp = uiState.bp || 'desktop-lg';
    b.dataset.input = uiState.input || 'mouse';
    b.dataset.orientation = uiState.orientation || 'landscape';
    b.dataset.dev = uiState.devMode ? '1' : '0';
    b.dataset.boss = uiState.hudContext.showBoss ? '1' : '0';
    b.dataset.solar = uiState.hudContext.showSolar ? '1' : '0';
    b.dataset.radar = uiState.radarVisible ? '1' : '0';
    b.classList.toggle('is-compact-ui', !!uiState.compactMode);
  }

  function setActiveHero(heroId) {
    if (!heroId) return;
    uiState.activeHero = String(heroId);
    syncBodyAttrs();
    updateDeploySummary();
  }

  function setDevMode(enabled) {
    uiState.devMode = !!enabled;
    syncBodyAttrs();
  }

  function setResponsiveMode(opts) {
    const width = (opts && opts.width) || window.innerWidth || 1280;
    const height = (opts && opts.height) || window.innerHeight || 720;
    const pointer = (opts && opts.pointer) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'coarse' : 'fine');
    const isForceLand = document.body && document.body.classList.contains('force-landscape');
    const effW = isForceLand ? Math.max(width, height) : width;
    const effH = isForceLand ? Math.min(width, height) : height;

    let bp = 'desktop-lg';
    if (effW <= 600) {
      bp = 'mobile-portrait';
    } else if (effW <= 900) {
      bp = 'tablet';
    } else if (effW < 1280) {
      bp = 'desktop-sm';
    }
    uiState.bp = bp;
    uiState.input = (pointer === 'coarse' || isForceLand) ? 'touch' : 'mouse';
    uiState.orientation = effW >= effH ? 'landscape' : 'portrait';
    uiState.compactMode = bp === 'tablet' || bp === 'mobile-portrait' || effH <= 500;

    // 手机默认隐藏雷达，桌面默认显示（除非玩家手动切换过）
    if (!uiState._radarUserToggled) {
      uiState.radarVisible = !(pointer === 'coarse' || bp === 'mobile-portrait' || bp === 'tablet');
    }
    syncBodyAttrs();
    syncSettingsMirror();
  }

  function setHudContext(partial) {
    if (!partial || typeof partial !== 'object') return;
    if (typeof partial.showBoss === 'boolean') uiState.hudContext.showBoss = partial.showBoss;
    if (typeof partial.showMission === 'boolean') uiState.hudContext.showMission = partial.showMission;
    if (typeof partial.showSolar === 'boolean') uiState.hudContext.showSolar = partial.showSolar;
    if (typeof partial.showComm === 'boolean') uiState.hudContext.showComm = partial.showComm;
    syncBodyAttrs();
  }

  function openScreen(name) {
    const allowed = ['lobby', 'battle', 'base', 'studio'];
    if (!allowed.includes(name)) return;
    uiState.screen = name;
    if (name === 'lobby' || name === 'battle') {
      closeDrawers();
    }
    // 顶部导航高亮同步
    document.querySelectorAll('[data-nav-screen]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.navScreen === name);
    });
    syncBodyAttrs();
  }

  function closeDrawers() {
    const deploy = $('deploy-drawer');
    const settings = $('settings-drawer');
    const hudMenu = $('hud-menu-pop');
    if (deploy) deploy.hidden = true;
    if (settings) settings.hidden = true;
    if (hudMenu) hudMenu.hidden = true;
    uiState.mobileMenuOpen = false;
    document.body && document.body.classList.remove('mobile-menu-open');
  }

  function openOverlay(name) {
    closeDrawers();
    uiState.overlay = name || null;
    if (name === 'deploy') {
      const el = $('deploy-drawer');
      if (el) {
        el.hidden = false;
        focusFirst(el);
      }
    } else if (name === 'settings') {
      syncSettingsMirror();
      const el = $('settings-drawer');
      if (el) {
        el.hidden = false;
        focusFirst(el);
      }
    } else if (name === 'pause') {
      setPauseTab(uiState.pauseTab || 'build');
      syncSettingsMirror();
    }
    syncBodyAttrs();
  }

  function closeOverlay() {
    closeDrawers();
    uiState.overlay = null;
    syncBodyAttrs();
  }

  function setBaseTab(tab) {
    // 兼容旧名称映射：talents -> armor, arenas -> trials
    let normalized = tab;
    if (tab === 'talents') normalized = 'armor';
    if (tab === 'arenas') normalized = 'trials';
    if (!['armor', 'bestiary', 'trials'].includes(normalized)) normalized = 'armor';
    uiState.baseTab = normalized;

    const mapToLegacy = { armor: 'talents', bestiary: 'bestiary', trials: 'arenas' };
    const legacyKey = mapToLegacy[normalized];

    document.querySelectorAll('[data-base-tab]').forEach((btn) => {
      const key = btn.dataset.baseTab;
      const active = key === normalized || key === legacyKey;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const pTalents = $('base-panel-talents');
    const pBestiary = $('base-panel-bestiary');
    const pArenas = $('base-panel-arenas');
    if (pTalents) pTalents.hidden = normalized !== 'armor';
    if (pBestiary) pBestiary.hidden = normalized !== 'bestiary';
    if (pArenas) pArenas.hidden = normalized !== 'trials';
    syncBodyAttrs();
  }

  function setPauseTab(tab) {
    if (!['build', 'stats', 'settings'].includes(tab)) tab = 'build';
    uiState.pauseTab = tab;
    document.querySelectorAll('[data-pause-tab]').forEach((btn) => {
      const active = btn.dataset.pauseTab === tab;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const pBuild = $('pause-tab-build');
    const pStats = $('pause-tab-stats');
    const pSettings = $('pause-tab-settings');
    if (pBuild) pBuild.hidden = tab !== 'build';
    if (pStats) pStats.hidden = tab !== 'stats';
    if (pSettings) pSettings.hidden = tab !== 'settings';
    syncBodyAttrs();
  }

  function focusFirst(container) {
    if (!container) return;
    const focusable = container.querySelector('button:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"])');
    if (focusable && typeof focusable.focus === 'function') {
      try { focusable.focus({ preventScroll: true }); } catch (_) { focusable.focus(); }
    }
  }

  function updateDeploySummary() {
    const heroBtn = document.querySelector('#hero-select-grid .hero-pick.is-selected');
    const arenaBtn = document.querySelector('#arena-select-strip .is-selected');
    const modeBtn = document.querySelector('#mode-select-row .mode-pill.is-selected');
    const diffBtn = document.querySelector('#diff-select-row .is-selected');
    const trialBtn = document.querySelector('#trial-tier-row .is-selected');
    const trialGroup = $('trial-tier-group');
    const isTrial = trialGroup && !trialGroup.hidden;

    const heroName = heroBtn ? (heroBtn.querySelector('strong')?.textContent || '炎龙侠') : '炎龙侠';
    const heroSub = heroBtn ? (heroBtn.querySelector('small')?.textContent || '') : '';
    const arenaName = arenaBtn ? (arenaBtn.querySelector('strong')?.textContent || arenaBtn.textContent.trim()) : '幸福市广场';
    const modeName = isTrial
      ? ('神山试炼 · ' + (trialBtn ? (trialBtn.querySelector('strong')?.textContent || '第一境') : '第一境'))
      : (modeBtn ? (modeBtn.querySelector('strong')?.textContent || '章节战役') : '章节战役');
    const modeDesc = isTrial
      ? '神山特训独立试炼地图'
      : (modeBtn ? (modeBtn.querySelector('span')?.textContent || '150秒后迎战关底首领') : '150秒后迎战关底首领');
    const diffName = diffBtn ? (diffBtn.querySelector('strong')?.textContent || diffBtn.textContent.trim()) : '普通';

    const elHero = $('deploy-summary-hero');
    const elArena = $('deploy-summary-arena');
    const elMode = $('deploy-summary-mode');
    const elDiff = $('deploy-summary-diff');
    const elDesc = $('deploy-summary-desc');
    if (elHero) elHero.textContent = heroSub ? `${heroName} · ${heroSub}` : heroName;
    if (elArena) elArena.textContent = `${arenaName} ▸`;
    if (elMode) elMode.textContent = modeName;
    if (elDiff) elDiff.textContent = diffName;
    if (elDesc) elDesc.textContent = modeDesc;

    // 同步移动端横向铠甲列表居中
    if (heroBtn && uiState.bp === 'mobile-portrait' && typeof heroBtn.scrollIntoView === 'function') {
      try { heroBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (_) {}
    }
  }

  function syncSettingsMirror() {
    const bgmSrc = $('btn-bgm');
    const sfxSrc = $('btn-sound');
    const ctrlSrc = $('control-mode-label');
    const bgmSet = $('btn-settings-bgm');
    const sfxSet = $('btn-settings-sfx');
    const ctrlSet = $('btn-settings-control');
    const radarSet = $('btn-settings-radar');
    const pauseRadar = $('btn-pause-radar');

    if (bgmSet && bgmSrc) bgmSet.textContent = '背景音乐：' + (bgmSrc.textContent.includes('关') ? '关' : '开');
    if (sfxSet && sfxSrc) sfxSet.textContent = '战斗音效：' + (sfxSrc.textContent.includes('关') ? '关' : '开');
    if (ctrlSet && ctrlSrc) ctrlSet.textContent = ctrlSrc.textContent || '操控：自动挥刀';
    const radarLabel = '战场雷达：' + (uiState.radarVisible ? '开' : '关');
    if (radarSet) radarSet.textContent = radarLabel;
    if (pauseRadar) pauseRadar.textContent = radarLabel;
  }

  function toggleRadar() {
    uiState._radarUserToggled = true;
    uiState.radarVisible = !uiState.radarVisible;
    syncBodyAttrs();
    syncSettingsMirror();
  }

  function bindShellEvents() {
    // 顶部大厅导航：出击 / 选择战场 / 光影基地 / 设置
    const navLobby = $('btn-nav-lobby');
    const navMaps = $('btn-nav-maps');
    const navBase = $('btn-nav-base');
    const navSettings = $('btn-nav-settings');
    if (navLobby) navLobby.addEventListener('click', () => {
      closeOverlay();
      const mapOv = $('map-select-overlay');
      if (mapOv) mapOv.hidden = true;
      openScreen('lobby');
    });
    const openMapModal = () => {
      closeDrawers();
      const mapOv = $('map-select-overlay');
      if (mapOv) {
        mapOv.hidden = false;
        window.dispatchEvent(new CustomEvent('armor:open-map-select'));
      }
    };
    const closeMapModal = () => {
      const mapOv = $('map-select-overlay');
      if (mapOv) mapOv.hidden = true;
      updateDeploySummary();
    };
    if (navMaps) navMaps.addEventListener('click', openMapModal);
    const openMapBtn = $('btn-open-map-select');
    if (openMapBtn) openMapBtn.addEventListener('click', openMapModal);
    const rowArena = $('row-summary-arena');
    if (rowArena) {
      rowArena.addEventListener('click', openMapModal);
      rowArena.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMapModal(); }
      });
    }
    const closeMapBtn = $('btn-close-map-select');
    if (closeMapBtn) closeMapBtn.addEventListener('click', closeMapModal);
    const confirmMapBtn = $('btn-map-confirm');
    if (confirmMapBtn) confirmMapBtn.addEventListener('click', closeMapModal);
    const mapBackdrop = $('map-select-overlay');
    if (mapBackdrop) {
      mapBackdrop.addEventListener('click', (e) => {
        if (e.target === mapBackdrop) closeMapModal();
      });
    }
    if (navBase) navBase.addEventListener('click', () => {
      closeMapModal();
      const legacyBtn = $('btn-start-skills');
      if (legacyBtn) legacyBtn.click();
    });
    if (navSettings) navSettings.addEventListener('click', () => {
      closeMapModal();
      openOverlay('settings');
    });

    // 出击设置抽屉
    const openDeploy = $('btn-open-deploy');
    const closeDeploy = $('btn-close-deploy');
    const deployBackdrop = $('deploy-drawer');
    if (openDeploy) openDeploy.addEventListener('click', () => openOverlay('deploy'));
    if (closeDeploy) closeDeploy.addEventListener('click', () => closeOverlay());
    if (deployBackdrop) {
      deployBackdrop.addEventListener('click', (e) => {
        if (e.target === deployBackdrop) closeOverlay();
      });
    }

    // 设置抽屉
    const closeSettings = $('btn-close-settings');
    const settingsBackdrop = $('settings-drawer');
    if (closeSettings) closeSettings.addEventListener('click', () => closeOverlay());
    if (settingsBackdrop) {
      settingsBackdrop.addEventListener('click', (e) => {
        if (e.target === settingsBackdrop) closeOverlay();
      });
    }

    // 设置抽屉内控件代理到现有按钮
    const bindProxy = (id, targetId) => {
      const btn = $(id);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const t = $(targetId);
        if (t) t.click();
        setTimeout(syncSettingsMirror, 20);
      });
    };
    bindProxy('btn-settings-bgm', 'btn-bgm');
    bindProxy('btn-settings-sfx', 'btn-sound');
    bindProxy('btn-settings-control', 'btn-control-mode');
    bindProxy('btn-settings-fullscreen', 'btn-fullscreen-toggle');
    bindProxy('btn-settings-landscape', 'btn-landscape-toggle');

    const radarBtn = $('btn-settings-radar');
    if (radarBtn) radarBtn.addEventListener('click', toggleRadar);
    const pauseRadarBtn = $('btn-pause-radar');
    if (pauseRadarBtn) pauseRadarBtn.addEventListener('click', toggleRadar);
    bindProxy('btn-pause-fullscreen', 'btn-fullscreen-toggle');
    bindProxy('btn-pause-landscape', 'btn-landscape-toggle');

    // 基地标签切换同步 aria-selected 与面板显示
    document.querySelectorAll('[data-base-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setBaseTab(btn.dataset.baseTab));
    });

    // 暂停抽屉标签切换
    document.querySelectorAll('[data-pause-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setPauseTab(btn.dataset.pauseTab));
    });

    // 战斗 HUD 右上角统一圆形菜单按钮
    const hudMenuBtn = $('btn-hud-menu');
    const hudMenuPop = $('hud-menu-pop');
    if (hudMenuBtn && hudMenuPop) {
      hudMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = hudMenuPop.hidden;
        hudMenuPop.hidden = !willOpen;
        hudMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
      document.addEventListener('click', (e) => {
        if (!hudMenuPop.hidden && !hudMenuPop.contains(e.target) && e.target !== hudMenuBtn) {
          hudMenuPop.hidden = true;
          hudMenuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }
    const hudMenuPause = $('btn-hud-menu-pause');
    const hudMenuBuild = $('btn-hud-menu-build');
    const hudMenuSettings = $('btn-hud-menu-settings');
    const hudMenuLobby = $('btn-hud-menu-lobby');
    if (hudMenuPause) hudMenuPause.addEventListener('click', () => {
      if (hudMenuPop) hudMenuPop.hidden = true;
      const p = $('btn-pause');
      if (p) p.click();
    });
    if (hudMenuBuild) hudMenuBuild.addEventListener('click', () => {
      if (hudMenuPop) hudMenuPop.hidden = true;
      setPauseTab('build');
      const p = $('btn-pause');
      if (p) p.click();
    });
    if (hudMenuSettings) hudMenuSettings.addEventListener('click', () => {
      if (hudMenuPop) hudMenuPop.hidden = true;
      setPauseTab('settings');
      const p = $('btn-pause');
      if (p) p.click();
    });
    if (hudMenuLobby) hudMenuLobby.addEventListener('click', () => {
      if (hudMenuPop) hudMenuPop.hidden = true;
      const m = $('btn-pause-menu');
      if (m) m.click();
    });

    // 结算页“更多”菜单与详细战报折叠
    const moreBtn = $('btn-result-more');
    const morePop = $('result-more-pop');
    if (moreBtn && morePop) {
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        morePop.hidden = !morePop.hidden;
      });
      document.addEventListener('click', (e) => {
        if (!morePop.hidden && !morePop.contains(e.target) && e.target !== moreBtn) {
          morePop.hidden = true;
        }
      });
    }
    const dpsToggle = $('btn-result-dps-toggle');
    const dpsWrap = $('result-dps-wrap');
    if (dpsToggle && dpsWrap) {
      dpsToggle.addEventListener('click', () => {
        dpsWrap.hidden = !dpsWrap.hidden;
        dpsToggle.textContent = dpsWrap.hidden ? '展开详细战报 ▾' : '收起详细战报 ▴';
      });
    }

    // 监听出击选项点击，自动刷新摘要与英雄主题色
    ['hero-select-grid', 'arena-select-strip', 'mode-select-row', 'diff-select-row', 'trial-tier-row'].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', (e) => {
        const heroBtn = e.target && e.target.closest ? e.target.closest('[data-hero]') : null;
        if (heroBtn && heroBtn.dataset.hero) {
          setActiveHero(heroBtn.dataset.hero);
        }
        setTimeout(updateDeploySummary, 30);
      });
    });

    // Esc 关闭设置/出击抽屉或 HUD 菜单
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (hudMenuPop && !hudMenuPop.hidden) {
          hudMenuPop.hidden = true;
          e.stopPropagation();
          return;
        }
        const mapOv = $('map-select-overlay');
        if (mapOv && !mapOv.hidden) {
          mapOv.hidden = true;
          updateDeploySummary();
          e.stopPropagation();
          return;
        }
        if (uiState.overlay === 'deploy' || uiState.overlay === 'settings') {
          closeOverlay();
          e.stopPropagation();
        }
      }
    }, true);

    // 监听各主容器 hidden 变化，自动同步 screen / overlay / boss 状态
    const observeHidden = (id, onChange) => {
      const el = $(id);
      if (!el || typeof MutationObserver === 'undefined') return;
      const mo = new MutationObserver(() => onChange(!el.hidden));
      mo.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    };

    observeHidden('start-overlay', (visible) => {
      if (visible) {
        uiState.screen = 'lobby';
        uiState.overlay = null;
        setTimeout(updateDeploySummary, 30);
      } else if (uiState.screen === 'lobby') {
        uiState.screen = 'battle';
      }
      syncBodyAttrs();
    });
    observeHidden('base-overlay', (visible) => {
      if (visible) {
        uiState.screen = 'base';
      } else {
        const startEl = $('start-overlay');
        uiState.screen = (startEl && !startEl.hidden) ? 'lobby' : 'battle';
      }
      syncBodyAttrs();
    });
    observeHidden('studio-drawer', (visible) => {
      if (visible) {
        uiState.screen = 'studio';
      } else {
        const startEl = $('start-overlay');
        uiState.screen = (startEl && !startEl.hidden) ? 'lobby' : 'battle';
      }
      syncBodyAttrs();
    });
    observeHidden('upgrade-overlay', (visible) => {
      uiState.overlay = visible ? 'upgrade' : (uiState.overlay === 'upgrade' ? null : uiState.overlay);
      syncBodyAttrs();
    });
    observeHidden('pause-overlay', (visible) => {
      if (visible) {
        uiState.overlay = 'pause';
        syncSettingsMirror();
      } else if (uiState.overlay === 'pause') {
        uiState.overlay = null;
      }
      syncBodyAttrs();
    });
    observeHidden('result-overlay', (visible) => {
      uiState.overlay = visible ? 'result' : (uiState.overlay === 'result' ? null : uiState.overlay);
      syncBodyAttrs();
    });
    observeHidden('boss-hud', (visible) => {
      setHudContext({ showBoss: visible });
    });

    // 响应视口变化
    const onResize = () => setResponsiveMode({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
  }

  // ---- 7. 统一悬停（桌面）/ 长按（移动端）详情浮层 ----
  let _tipTimer = null;
  let _tipActiveTarget = null;
  let _tipTouchMoved = false;
  let _tipTouchStart = { x: 0, y: 0 };

  function hideTooltip() {
    if (_tipTimer) { clearTimeout(_tipTimer); _tipTimer = null; }
    _tipActiveTarget = null;
    const tip = $('armor-tooltip');
    if (tip) {
      tip.hidden = true;
      tip.classList.remove('is-visible');
      tip.setAttribute('aria-hidden', 'true');
    }
  }

  function showTooltipFor(target) {
    const tip = $('armor-tooltip');
    if (!tip || !target) return;
    const body = target.dataset.tip || '';
    const title = target.dataset.tipTitle || '';
    const meta = target.dataset.tipMeta || '';
    if (!body && !title) return;

    const titleEl = $('armor-tooltip-title');
    const metaEl = $('armor-tooltip-meta');
    const bodyEl = $('armor-tooltip-body');
    if (titleEl) titleEl.textContent = title;
    if (metaEl) {
      metaEl.textContent = meta;
      metaEl.hidden = !meta;
    }
    if (bodyEl) bodyEl.textContent = body;

    tip.hidden = false;
    tip.setAttribute('aria-hidden', 'false');
    _tipActiveTarget = target;

    const rect = target.getBoundingClientRect();
    const tw = tip.offsetWidth || 260;
    const th = tip.offsetHeight || 74;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const pad = 12;

    let left = rect.left + rect.width / 2 - tw / 2;
    left = Math.max(pad, Math.min(vw - tw - pad, left));

    let top = rect.top - th - 10;
    if (top < pad) {
      top = Math.min(vh - th - pad, rect.bottom + 10);
    }
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.classList.add('is-visible');
  }

  function initTooltipController() {
    const findTipTarget = (node) => (node && node.closest ? node.closest('[data-tip], [data-tip-title]') : null);

    // Desktop hover
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const target = findTipTarget(e.target);
      if (!target) return;
      if (_tipActiveTarget === target) return;
      if (_tipTimer) clearTimeout(_tipTimer);
      _tipTimer = setTimeout(() => showTooltipFor(target), 160);
    });

    document.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      if (!_tipActiveTarget && !_tipTimer) return;
      const related = findTipTarget(e.relatedTarget);
      if (related && related === _tipActiveTarget) return;
      hideTooltip();
    });

    // Mobile / Touch long-press (360ms)
    document.addEventListener('touchstart', (e) => {
      const target = findTipTarget(e.target);
      if (!target) {
        if (_tipActiveTarget) hideTooltip();
        return;
      }
      const t = e.touches && e.touches[0];
      _tipTouchMoved = false;
      _tipTouchStart = t ? { x: t.clientX, y: t.clientY } : { x: 0, y: 0 };
      if (_tipTimer) clearTimeout(_tipTimer);
      _tipTimer = setTimeout(() => {
        if (!_tipTouchMoved) showTooltipFor(target);
      }, 360);
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!_tipTimer) return;
      const t = e.touches && e.touches[0];
      if (!t) return;
      if (Math.hypot(t.clientX - _tipTouchStart.x, t.clientY - _tipTouchStart.y) > 10) {
        _tipTouchMoved = true;
        clearTimeout(_tipTimer);
        _tipTimer = null;
      }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (_tipTimer) { clearTimeout(_tipTimer); _tipTimer = null; }
      if (_tipActiveTarget) {
        setTimeout(() => { if (_tipActiveTarget) hideTooltip(); }, 1800);
      }
    }, { passive: true });

    document.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('blur', hideTooltip);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTooltip(); });
  }

  function boot() {
    bindShellEvents();
    initTooltipController();
    setResponsiveMode({ width: window.innerWidth, height: window.innerHeight });
    setBaseTab('armor');
    setPauseTab('build');
    syncBodyAttrs();
    setTimeout(updateDeploySummary, 120);

    // 如果 URL 带 ?studio=1，自动打开开发检视台
    if (isStudioParam) {
      setTimeout(() => {
        const studioBtn = $('btn-start-studio');
        if (studioBtn) studioBtn.click();
      }, 260);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  const api = {
    uiState,
    openScreen,
    openOverlay,
    closeOverlay,
    setBaseTab,
    setPauseTab,
    setHudContext,
    setResponsiveMode,
    setActiveHero,
    setDevMode,
    updateDeploySummary,
    syncSettingsMirror,
    toggleRadar,
    showTooltipFor,
    hideTooltip
  };

  window.uiState = uiState;
  window.ArmorUI = api;
})();
