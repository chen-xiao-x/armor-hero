(() => {
  'use strict';

  const PREFS_KEY = 'armor_hero_audio_prefs_v1';

  let audioCtx = null;
  let sfxBus = null;
  let bgmBus = null;
  let bgmFilter = null;
  let sharedNoiseBuf = null;

  let sfxOn = true;
  let bgmOn = true;
  let bgmMode = 'idle'; // 'idle' | 'lobby' | 'combat' | 'intense' | 'boss' | 'crisis' | 'climax' | 'victory'
  let bgmMuffled = false;
  let bgmTimerId = null;
  let nextStepTime = 0;
  let stepIndex = 0;

  // Load saved audio preferences
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.sfxOn === 'boolean') sfxOn = p.sfxOn;
      if (typeof p.bgmOn === 'boolean') bgmOn = p.bgmOn;
    }
  } catch { /* ignore storage errors */ }

  function savePrefs() {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ sfxOn, bgmOn }));
    } catch { /* ignore storage errors */ }
  }

  function ensureAudio(allowEvenIfSfxMuted = false) {
    if (!allowEvenIfSfxMuted && !sfxOn && !bgmOn) return null;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();

        sfxBus = audioCtx.createGain();
        sfxBus.gain.value = sfxOn ? 1.0 : 0.0;
        const sfxComp = audioCtx.createDynamicsCompressor();
        sfxComp.threshold.value = -12;
        sfxComp.knee.value = 14;
        sfxComp.ratio.value = 6;
        sfxComp.attack.value = 0.003;
        sfxComp.release.value = 0.12;
        sfxBus.connect(sfxComp);
        sfxComp.connect(audioCtx.destination);

        bgmFilter = audioCtx.createBiquadFilter();
        bgmFilter.type = 'lowpass';
        bgmFilter.frequency.value = bgmMuffled ? 560 : 5200;
        bgmFilter.Q.value = 0.85;

        bgmBus = audioCtx.createGain();
        bgmBus.gain.value = bgmOn ? (bgmMuffled ? 0.42 : 0.78) : 0.0;

        bgmBus.connect(bgmFilter);
        bgmFilter.connect(audioCtx.destination);

        // Pre-generate 1.2s white noise buffer once and reuse across all noise SFX & drums
        const len = Math.max(1, Math.floor(audioCtx.sampleRate * 1.2));
        sharedNoiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const ch = sharedNoiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.015);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function playNoise(duration, filterFreq = 1200, gainPeak = 0.06, delay = 0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus || !sharedNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const maxOffset = Math.max(0, sharedNoiseBuf.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(gainPeak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxBus);
    src.start(t0, offset, Math.min(duration + 0.01, sharedNoiseBuf.duration - offset));
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  // Punchy sub-body impact thump (2ms transient attack for tactile hitstop weight)
  function playImpactThump(fStart = 175, fEnd = 42, duration = 0.11, gainPeak = 0.16, delay = 0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), t0 + duration * 0.72);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.0025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.015);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  // Tokusatsu metallic armor/blade clang via inharmonic steel partials
  function playMetalRing(baseFreq = 1280, duration = 0.12, gainPeak = 0.055, delay = 0, brightness = 1.0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus) return;
    const t0 = ctx.currentTime + delay;
    const ratios = [1.0, 1.49, 2.34, 3.17];
    const weights = [1.0, 0.72, 0.48 * brightness, 0.3 * brightness];
    ratios.forEach((r, idx) => {
      const f = Math.min(9200, Math.max(180, baseFreq * r));
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(120, f * 0.92), t0 + duration);
      const pk = gainPeak * weights[idx];
      const d = duration * (idx < 2 ? 1.0 : 0.62);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(pk, t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      osc.connect(g);
      g.connect(sfxBus);
      osc.start(t0);
      osc.stop(t0 + d + 0.012);
      osc.onended = () => { osc.disconnect(); g.disconnect(); };
    });
  }

  function jitter(spread = 0.05) {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  // ---- Dynamic Adaptive Tokusatsu Synth BGM (Zero External Audio Files) ----
  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // Heroic D-minor tokusatsu progression: Dm -> Bb -> C -> A7 (32 sixteenth steps = 2 bars)
  const LOBBY_ARP = [
    50, 0, 57, 0, 62, 0, 65, 0, 62, 0, 57, 0, 53, 0, 57, 0,
    46, 0, 53, 0, 58, 0, 62, 0, 48, 0, 55, 0, 60, 0, 64, 0
  ];
  const COMBAT_BASS = [
    38, 0, 38, 50, 38, 0, 45, 38, 38, 0, 50, 0, 45, 0, 41, 0,
    34, 0, 34, 46, 34, 0, 41, 34, 36, 0, 36, 48, 33, 0, 40, 45
  ];
  const COMBAT_LEAD = [
    62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 69, 0, 74, 0, 72, 69,
    70, 0, 69, 65, 62, 0, 65, 69, 67, 0, 64, 0, 69, 0, 67, 64
  ];
  const INTENSE_ARP = [
    62, 65, 69, 74, 69, 65, 62, 69, 62, 65, 69, 74, 72, 69, 65, 62,
    58, 62, 65, 70, 65, 62, 60, 64, 67, 72, 69, 67, 64, 69, 73, 76
  ];
  const BOSS_BASS = [
    38, 38, 50, 38, 41, 38, 45, 38, 38, 38, 50, 45, 44, 0, 41, 38,
    34, 34, 46, 34, 36, 36, 48, 36, 33, 33, 45, 33, 40, 43, 45, 48
  ];
  const BOSS_LEAD = [
    74, 0, 72, 74, 77, 0, 76, 74, 72, 0, 69, 72, 74, 72, 69, 0,
    70, 0, 74, 70, 72, 0, 76, 72, 73, 0, 76, 79, 81, 0, 79, 76
  ];
  const CLIMAX_LEAD = [
    74, 76, 77, 0, 81, 0, 79, 77, 74, 0, 81, 0, 86, 0, 84, 81,
    82, 0, 81, 77, 74, 0, 77, 81, 79, 0, 81, 84, 86, 0, 88, 86
  ];

  function getBgmBpm(mode) {
    switch (mode) {
      case 'lobby': return 96;
      case 'intense': return 146;
      case 'boss': return 154;
      case 'crisis': return 160;
      case 'climax': return 164;
      default: return 134;
    }
  }

  function scheduleBgmTone(t0, freq, dur, type, peak, detune = 0) {
    if (!audioCtx || !bgmBus) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function scheduleBgmKick(t0, strong = false) {
    if (!audioCtx || !bgmBus) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(strong ? 150 : 132, t0);
    osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.11);
    g.gain.setValueAtTime(strong ? 0.13 : 0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + 0.14);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function scheduleBgmHat(t0, open = false, strong = false) {
    if (!audioCtx || !bgmBus || !sharedNoiseBuf) return;
    const dur = open ? 0.09 : 0.032;
    const src = audioCtx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = open ? 5800 : 7800;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(strong ? 0.038 : 0.022, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bgmBus);
    src.start(t0, 0.1, dur + 0.01);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  function scheduleBgmSnare(t0) {
    if (!audioCtx || !bgmBus || !sharedNoiseBuf) return;
    const src = audioCtx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.9;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.055, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
    src.connect(filter);
    filter.connect(g);
    g.connect(bgmBus);
    src.start(t0, 0.25, 0.1);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
    scheduleBgmTone(t0, 210, 0.07, 'triangle', 0.045);
  }

  function scheduleBgmStep(idx, t0) {
    const mode = bgmMode;
    const stepDur = 60 / getBgmBpm(mode) / 4; // 16th note
    const pos = idx % 32;
    const bar = Math.floor(idx / 16) % 4;

    // Lobby / ERP Lab: calm heroic ambient pad + gentle light-stone arpeggio
    if (mode === 'lobby') {
      const arp = LOBBY_ARP[pos];
      if (arp > 0) {
        scheduleBgmTone(t0, midiToFreq(arp), stepDur * 2.8, 'triangle', 0.017);
        scheduleBgmTone(t0, midiToFreq(arp + 12), stepDur * 2.2, 'sine', 0.009);
      }
      if (pos % 16 === 0) {
        const root = pos === 0 ? 38 : 34;
        scheduleBgmTone(t0, midiToFreq(root), stepDur * 13, 'sine', 0.028);
        scheduleBgmTone(t0, midiToFreq(root + 12), stepDur * 13, 'triangle', 0.015);
        scheduleBgmTone(t0, midiToFreq(root + 19), stepDur * 13, 'sine', 0.012);
      }
      if (pos % 8 === 0) scheduleBgmKick(t0, false);
      return;
    }

    const isBoss = mode === 'boss' || mode === 'climax';
    const isIntense = mode === 'intense' || mode === 'crisis' || isBoss;
    const isCrisis = mode === 'crisis';
    const isClimax = mode === 'climax';

    // Drums: adapt density and double-kick energy to battlefield intensity
    if (pos % 4 === 0) scheduleBgmKick(t0, isBoss || isCrisis);
    if (isIntense && (pos % 16 === 6 || pos % 16 === 14)) scheduleBgmKick(t0, isClimax);
    if (isCrisis && (pos % 16 === 10 || pos % 16 === 15)) scheduleBgmKick(t0, false);
    if (pos % 8 === 4) scheduleBgmSnare(t0);
    if (isClimax && pos % 16 === 15) scheduleBgmSnare(t0);
    if (isIntense ? (pos % 2 === 1 || pos % 4 === 2) : (pos % 2 === 1)) {
      scheduleBgmHat(t0, pos % 8 === 6, isBoss || isCrisis);
    }

    // Bass pulse (tighter driving 16ths in Boss/Crisis/Climax)
    const bassMidi = (isBoss || isCrisis ? BOSS_BASS : COMBAT_BASS)[pos];
    if (bassMidi > 0) {
      scheduleBgmTone(t0, midiToFreq(bassMidi), stepDur * 1.45, 'sawtooth', isBoss ? 0.048 : isIntense ? 0.042 : 0.034);
      scheduleBgmTone(t0, midiToFreq(bassMidi - 12), stepDur * 1.35, 'triangle', isIntense ? 0.048 : 0.042);
    }

    // Driving 16th synth arp layer in Intense / Boss / Crisis / Climax
    if (isIntense) {
      const arpMidi = INTENSE_ARP[pos];
      if (arpMidi > 0 && (pos % 2 === 0 || isClimax || isCrisis)) {
        scheduleBgmTone(t0, midiToFreq(arpMidi), stepDur * 0.9, 'triangle', isClimax ? 0.016 : 0.012);
      }
    }

    // Crisis heartbeat tension pulse (urgent off-beat minor-second alarm ping)
    if (isCrisis && (pos % 8 === 2 || pos % 8 === 6)) {
      scheduleBgmTone(t0, midiToFreq(pos % 16 < 8 ? 75 : 74), stepDur * 0.9, 'square', 0.015);
    }

    // Heroic synth lead
    const leadTable = isClimax ? CLIMAX_LEAD : isBoss ? BOSS_LEAD : COMBAT_LEAD;
    const leadMidi = leadTable[pos];
    if (leadMidi > 0) {
      const lift = (isCrisis && bar >= 2) ? 1 : 0; // tense half-step lift in crisis
      const f = midiToFreq(leadMidi + lift);
      scheduleBgmTone(t0, f, stepDur * 1.85, isBoss || isClimax ? 'sawtooth' : 'square', isClimax ? 0.029 : isBoss ? 0.025 : 0.018, 5);
      scheduleBgmTone(t0, f, stepDur * 1.85, 'triangle', isClimax ? 0.03 : isBoss ? 0.026 : 0.021, -5);
      if (isClimax && pos % 4 === 0) {
        scheduleBgmTone(t0, midiToFreq(leadMidi - 5), stepDur * 1.6, 'triangle', 0.016);
      }
    }

    // Fifth pad accent on beat 1 of each bar
    if (pos % 16 === 0) {
      const root = pos === 0 ? 50 : 46;
      scheduleBgmTone(t0, midiToFreq(root), stepDur * 7.5, 'triangle', isClimax ? 0.026 : 0.021);
      scheduleBgmTone(t0, midiToFreq(root + 7), stepDur * 7.5, 'sine', isClimax ? 0.02 : 0.015);
    }
  }

  function bgmTick() {
    if (!bgmOn || bgmMode === 'idle' || !audioCtx || audioCtx.state !== 'running') return;
    const stepDur = 60 / getBgmBpm(bgmMode) / 4;
    const lookAhead = 0.14;
    if (nextStepTime < audioCtx.currentTime - 0.1) {
      nextStepTime = audioCtx.currentTime + 0.03;
    }
    while (nextStepTime < audioCtx.currentTime + lookAhead) {
      scheduleBgmStep(stepIndex, nextStepTime);
      nextStepTime += stepDur;
      stepIndex = (stepIndex + 1) % 64;
    }
  }

  function syncBgmFilterAndBus() {
    if (!audioCtx || !bgmBus || !bgmFilter) return;
    const now = audioCtx.currentTime;
    const baseGain = bgmMode === 'lobby' ? 0.48 : (bgmMode === 'climax' || bgmMode === 'boss') ? 0.84 : 0.74;
    const targetGain = (!bgmOn || bgmMode === 'idle') ? 0.0 : (bgmMuffled ? baseGain * 0.45 : baseGain);
    const openFreq = bgmMode === 'lobby' ? 2400 : bgmMode === 'climax' ? 7800 : bgmMode === 'boss' ? 6800 : bgmMode === 'crisis' ? 6200 : bgmMode === 'intense' ? 5600 : 4600;
    const targetFreq = bgmMuffled ? 540 : openFreq;
    bgmBus.gain.setTargetAtTime(targetGain, now, 0.12);
    bgmFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
  }

  function startBgmSchedulerIfNeeded() {
    if (bgmTimerId !== null) return;
    bgmTimerId = window.setInterval(bgmTick, 45);
  }

  function stopBgmScheduler() {
    if (bgmTimerId !== null) {
      window.clearInterval(bgmTimerId);
      bgmTimerId = null;
    }
  }

  function setBgmState(mode, muffled = false) {
    const modeChanged = mode !== bgmMode;
    bgmMode = mode || 'idle';
    bgmMuffled = !!muffled;
    if (bgmMode === 'idle') {
      syncBgmFilterAndBus();
      stopBgmScheduler();
      return;
    }
    if (bgmOn) {
      const ctx = ensureAudio(true);
      if (ctx) {
        if (modeChanged) {
          nextStepTime = ctx.currentTime + 0.04;
          stepIndex = 0;
        }
        startBgmSchedulerIfNeeded();
      }
    }
    syncBgmFilterAndBus();
  }

  function setSfxEnabled(on) {
    sfxOn = !!on;
    if (sfxBus && audioCtx) sfxBus.gain.setTargetAtTime(sfxOn ? 1.0 : 0.0, audioCtx.currentTime, 0.02);
    savePrefs();
  }

  function setBgmEnabled(on) {
    bgmOn = !!on;
    if (bgmOn && bgmMode !== 'idle') {
      const ctx = ensureAudio(true);
      if (ctx) {
        nextStepTime = ctx.currentTime + 0.04;
        startBgmSchedulerIfNeeded();
      }
    } else if (!bgmOn) {
      stopBgmScheduler();
    }
    syncBgmFilterAndBus();
    savePrefs();
  }

  // ---- Layered Hero-Differentiated Tokusatsu Action SFX ----
  const sfx = {
    slash(stage = 0, heroId = 'yanlong') {
      const j = jitter(0.045);
      const fin = stage >= 2;
      if (heroId === 'emperor') {
        playNoise(fin ? 0.13 : 0.095, (2350 + stage * 460) * j, fin ? 0.08 : 0.064);
        playTone((480 + stage * 135) * j, 195, fin ? 0.13 : 0.105, 'triangle', 0.075);
        playMetalRing((1520 + stage * 240) * j, fin ? 0.17 : 0.11, fin ? 0.056 : 0.042, 0.004, 1.2);
        if (fin) {
          playImpactThump(165, 48, 0.12, 0.12, 0.01);
          playTone(784 * j, 1568 * j, 0.17, 'triangle', 0.058, 0.02);
        }
      } else if (heroId === 'fengying') {
        // Razor wind-blade snap + crisp light-steel whistle
        playNoise(0.08, (2950 + stage * 520) * j, 0.068);
        playTone((720 + stage * 150) * j, 260, 0.078, 'sawtooth', 0.048);
        playMetalRing((1840 + stage * 220) * j, 0.085, 0.036, 0.003, 1.25);
      } else if (heroId === 'heixi') {
        // Heavy armored water-steel sweep
        playNoise(0.115, (1180 + stage * 240) * j, 0.072);
        playTone((255 + stage * 48) * j, 82, 0.12, 'triangle', 0.078);
        playMetalRing((940 + stage * 110) * j, 0.12, 0.044, 0.005, 0.85);
      } else if (heroId === 'dihu') {
        // Gritty earth-claw rip + low punch
        playNoise(0.105, (1320 + stage * 290) * j, 0.078);
        playTone((235 + stage * 58) * j, 76, 0.11, 'sawtooth', 0.068);
        playImpactThump(150 * j, 46, 0.085, 0.1, 0.004);
      } else if (heroId === 'xueao') {
        // Massive thunder-metal cleave
        playNoise(0.13, (1750 + stage * 310) * j, 0.082);
        playTone((190 + stage * 42) * j, 62, 0.14, 'sawtooth', 0.082);
        playMetalRing((860 + stage * 140) * j, 0.15, 0.058, 0.006, 1.05);
      } else {
        // Yanlong fiery steel slash
        playNoise(fin ? 0.12 : 0.095, (1750 + stage * 390) * j, fin ? 0.078 : 0.064);
        playTone((340 + stage * 80) * j, 118, fin ? 0.115 : 0.09, 'sawtooth', 0.06);
        playMetalRing((1340 + stage * 190) * j, fin ? 0.13 : 0.09, fin ? 0.048 : 0.036, 0.004, 1.05);
      }
    },
    hit(heavy = false, heroId = 'yanlong') {
      const j = jitter(0.06);
      const h = !!heavy;
      if (heroId === 'emperor') {
        playImpactThump((h ? 210 : 250) * j, h ? 40 : 62, h ? 0.14 : 0.09, h ? 0.19 : 0.13);
        playMetalRing((h ? 1560 : 1240) * j, h ? 0.16 : 0.095, h ? 0.066 : 0.044, 0.003, 1.25);
        playNoise(h ? 0.075 : 0.048, (h ? 1450 : 2300) * j, h ? 0.095 : 0.062);
      } else if (heroId === 'xueao') {
        // Heavy thunder-steel gong smash
        playImpactThump((h ? 165 : 210) * j, h ? 34 : 52, h ? 0.16 : 0.1, h ? 0.21 : 0.145);
        playMetalRing((h ? 920 : 1140) * j, h ? 0.18 : 0.11, h ? 0.072 : 0.048, 0.002, 1.1);
        playTone((h ? 440 : 620) * j, 130, 0.08, 'sawtooth', h ? 0.065 : 0.042);
        playNoise(h ? 0.08 : 0.052, (h ? 1150 : 1900) * j, h ? 0.1 : 0.065);
      } else if (heroId === 'fengying') {
        // Crisp high-speed blade spark cut
        playImpactThump((h ? 260 : 320) * j, h ? 76 : 110, h ? 0.095 : 0.068, h ? 0.14 : 0.1);
        playMetalRing((h ? 1980 : 1720) * j, h ? 0.12 : 0.08, h ? 0.056 : 0.04, 0.002, 1.3);
        playNoise(h ? 0.055 : 0.038, (h ? 2400 : 3100) * j, h ? 0.082 : 0.055);
      } else if (heroId === 'heixi') {
        // Dense hydraulic armor bash + low steel thud
        playImpactThump((h ? 175 : 225) * j, h ? 38 : 56, h ? 0.15 : 0.095, h ? 0.2 : 0.14);
        playMetalRing((h ? 860 : 1080) * j, h ? 0.14 : 0.09, h ? 0.058 : 0.04, 0.003, 0.85);
        playNoise(h ? 0.075 : 0.048, (h ? 980 : 1650) * j, h ? 0.095 : 0.06);
      } else if (heroId === 'dihu') {
        // Seismic crunch + sharp claw snap
        playImpactThump((h ? 160 : 215) * j, h ? 35 : 54, h ? 0.155 : 0.095, h ? 0.21 : 0.145);
        playTone((h ? 310 : 410) * j, 82, h ? 0.1 : 0.07, 'sawtooth', h ? 0.075 : 0.05);
        playMetalRing((h ? 1220 : 1480) * j, h ? 0.11 : 0.075, h ? 0.048 : 0.034, 0.003, 0.95);
        playNoise(h ? 0.078 : 0.05, (h ? 1050 : 1750) * j, h ? 0.1 : 0.065);
      } else {
        // Yanlong: punchy fiery steel spark hit
        playImpactThump((h ? 190 : 245) * j, h ? 42 : 62, h ? 0.14 : 0.09, h ? 0.195 : 0.135);
        playMetalRing((h ? 1360 : 1620) * j, h ? 0.135 : 0.085, h ? 0.062 : 0.042, 0.002, 1.15);
        playNoise(h ? 0.07 : 0.045, (h ? 1350 : 2150) * j, h ? 0.095 : 0.062);
      }
    },
    dash(heroId = 'yanlong') {
      if (heroId === 'emperor') {
        playNoise(0.13, 3200, 0.068);
        playTone(580, 1680, 0.11, 'sine', 0.058);
        playTone(1120, 420, 0.14, 'triangle', 0.055, 0.03);
      } else if (heroId === 'fengying') {
        playNoise(0.11, 2900, 0.058);
        playTone(760, 290, 0.1, 'sine', 0.045);
      } else if (heroId === 'dihu') {
        playNoise(0.13, 1200, 0.068);
        playTone(180, 420, 0.11, 'triangle', 0.06);
      } else if (heroId === 'heixi' || heroId === 'xueao') {
        playNoise(0.14, 980, 0.07);
        playTone(220, 72, 0.14, 'triangle', 0.072);
      } else {
        playNoise(0.14, 2100, 0.065);
        playTone(460, 180, 0.12, 'sine', 0.04);
      }
    },
    emperorShield() {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, f * 1.06, 0.24, 'sine', 0.052, i * 0.035));
      playNoise(0.16, 2600, 0.05);
    },
    emperorLaser() {
      playTone(1420, 420, 0.14, 'sawtooth', 0.05);
      playTone(1880, 960, 0.12, 'sine', 0.048, 0.01);
      playNoise(0.08, 3200, 0.045);
    },
    emperorSpear(idx = 0) {
      const notes = [523, 587, 659, 784, 880];
      const f = notes[idx % notes.length];
      playTone(f * 2, f * 0.5, 0.2, 'sawtooth', 0.062);
      playTone(145 + idx * 14, 42, 0.24, 'triangle', 0.105, 0.04);
      playNoise(0.16, 1100 + idx * 240, 0.075, 0.03);
    },
    emperorFiveSaints(idx = 0) {
      const notes = [523, 587, 659, 784, 1046];
      const f = notes[idx % notes.length];
      playTone(f, f * 1.25, 0.22, 'triangle', 0.068);
      playTone(f * 1.5, f * 2.0, 0.18, 'sine', 0.052, 0.03);
      playTone(170, 52, 0.22, 'sawtooth', 0.085, 0.02);
      playNoise(0.15, 1400 + idx * 280, 0.068, 0.02);
    },
    emperorFinalSlash() {
      playTone(180, 32, 0.62, 'sawtooth', 0.14);
      playTone(1046, 523, 0.48, 'triangle', 0.085, 0.03);
      [523, 659, 784, 1046, 1568].forEach((f, i) => playTone(f, f * 1.03, 0.42, 'sine', 0.046, 0.04 + i * 0.028));
      playNoise(0.46, 980, 0.12);
    },
    perfectEvade() {
      playMetalRing(1760, 0.16, 0.048, 0, 1.3);
      playTone(680, 1320, 0.14, 'sine', 0.08);
      playTone(920, 1760, 0.18, 'triangle', 0.058, 0.045);
    },
    boomerangThrow() {
      playNoise(0.18, 1750, 0.075);
      playTone(340, 620, 0.12, 'sawtooth', 0.055);
      playTone(620, 380, 0.15, 'triangle', 0.05, 0.11);
    },
    boomerangSpin() {
      playNoise(0.12, 2200, 0.045);
      playTone(480, 560, 0.1, 'sine', 0.035);
    },
    boomerangCatch() {
      playTone(540, 880, 0.09, 'triangle', 0.055);
    },
    bow() {
      playTone(640, 980, 0.08, 'triangle', 0.045);
      playNoise(0.06, 2600, 0.035);
    },
    flamePunch(heroId = 'yanlong') {
      if (heroId === 'xueao') {
        playImpactThump(160, 34, 0.24, 0.22, 0.03);
        playMetalRing(980, 0.24, 0.075, 0.035, 1.2);
        playTone(130, 540, 0.11, 'sawtooth', 0.095);
        playNoise(0.24, 1450, 0.105, 0.035);
      } else if (heroId === 'heixi') {
        playImpactThump(175, 38, 0.26, 0.22, 0.015);
        playMetalRing(840, 0.2, 0.062, 0.02, 0.9);
        playNoise(0.24, 780, 0.11, 0.02);
      } else {
        playImpactThump(195, 42, 0.24, 0.22, 0.04);
        playMetalRing(1380, 0.19, 0.064, 0.04, 1.15);
        playTone(155, 460, 0.09, 'sawtooth', 0.092);
        playNoise(0.23, 980, 0.11, 0.035);
      }
    },
    ultCharge() {
      playTone(220, 720, 0.34, 'sawtooth', 0.082);
      playTone(440, 960, 0.28, 'triangle', 0.07, 0.06);
      playMetalRing(1180, 0.24, 0.045, 0.1, 1.2);
    },
    ultBoom(heroId = 'yanlong') {
      playImpactThump(heroId === 'xueao' ? 140 : 170, 28, 0.52, 0.25);
      playMetalRing(heroId === 'fengying' ? 1680 : 1120, 0.34, 0.075, 0.015, 1.25);
      playTone(heroId === 'xueao' ? 135 : 160, 38, 0.48, 'sawtooth', 0.14);
      playNoise(0.4, heroId === 'fengying' ? 1850 : 880, 0.13);
      playTone(heroId === 'fengying' ? 980 : 720, 360, 0.3, 'triangle', 0.085, 0.04);
    },
    crystal(combo = 0) {
      const f = Math.min(1480, 740 + combo * 35);
      playTone(f, f * 1.38, 0.085, 'sine', 0.042);
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, f * 1.03, 0.2, 'triangle', 0.06, i * 0.065));
    },
    evolution() {
      [440, 554, 659, 880, 1108].forEach((f, i) => playTone(f, f * 1.04, 0.26, 'sawtooth', 0.055, i * 0.06));
    },
    bossSpawn() {
      playTone(130, 52, 0.6, 'sawtooth', 0.12);
      playTone(195, 78, 0.55, 'triangle', 0.09, 0.12);
    },
    hurt() {
      playTone(130, 55, 0.16, 'sawtooth', 0.1);
      playNoise(0.11, 520, 0.07);
    },
    slam() {
      playImpactThump(130, 32, 0.28, 0.22);
      playMetalRing(760, 0.16, 0.052, 0.01, 0.85);
      playNoise(0.2, 520, 0.095);
    },
    victory() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => playTone(f, f * 1.02, 0.28, 'triangle', 0.07, i * 0.09));
    },
    // ERP Satellite Orbital Lock + Floating Light-Shadow Stone Resonance
    henshinLock() {
      [880, 1175, 1568].forEach((f, i) => {
        playTone(f, f * 1.04, 0.09, 'sine', 0.062, i * 0.09);
      });
      playTone(220, 440, 0.46, 'triangle', 0.065, 0.04);
      playMetalRing(1320, 0.26, 0.04, 0.18, 1.15);
    },
    // Orbital High-Energy Light Pillar Descent
    henshinBeam() {
      playNoise(0.56, 1650, 0.12, 0);
      playTone(1960, 210, 0.48, 'sawtooth', 0.085, 0);
      playTone(240, 880, 0.52, 'triangle', 0.075, 0.05);
      playImpactThump(185, 36, 0.32, 0.24, 0.14);
      playMetalRing(1480, 0.28, 0.055, 0.16, 1.3);
    },
    // Armor Materialization Interlock + Heroic Fanfare
    henshinComplete(heroId = 'yanlong') {
      const root = heroId === 'emperor' ? 587 : heroId === 'xueao' ? 440 : 523;
      playMetalRing(1420, 0.18, 0.068, 0, 1.25);
      playMetalRing(1980, 0.22, 0.058, 0.07, 1.35);
      playImpactThump(190, 42, 0.26, 0.22, 0.02);
      [root, root * 1.25, root * 1.5, root * 2.0].forEach((f, i) => {
        playTone(f, f * 1.015, 0.44, i === 0 ? 'sawtooth' : 'triangle', 0.062, 0.05 + i * 0.035);
      });
    }
  };

  window.ArmorAudio = {
    ensureAudio,
    playTone,
    playNoise,
    sfx,
    setSfxEnabled,
    setBgmEnabled,
    isSfxEnabled: () => sfxOn,
    isBgmEnabled: () => bgmOn,
    setBgmState
  };
})();
