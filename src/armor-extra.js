(() => {
  'use strict';

  // =========================================================================
  // 地虎侠 (土) & 雪獒侠 (金) — 1:1 对照 refs/armor-hero-1/ 实拍剧照精绘
  // 独立模块，无缝扩展 window.ArmorRoster 与 window.YanlongSprites
  // =========================================================================
  const EXTRA_HEROES = {
    dihu: {
      id: 'dihu',
      name: '地虎侠',
      shortTitle: '土之地虎铠甲',
      emblem: '虎',
      element: 'earth',
      tagline: '爆发 · 裂地刀 / 裂地爪 / 裂地掌',
      accentColor: '#e08a1e',
      glowColor: '#ffc145',
      slashColor: '#f59e24',
      slashCore: '#fff6b8',
      afterimageColor: '#f0a030',
      ultChar: '劈',
      floorChar: '土',
      ultName: '裂 地 劈',
      maxHp: 112,
      speed: 5.95,
      attackCd: 0.25,
      reach: 3.7,
      dashCd: 1.95,
      energyGainMult: 0.96,
      skills: {
        dash:  { name: '腾空虎跃', sub: '跃砸留裂', detail: 'Space · 腾空下砸留下金色地裂纹，落地可触发连锁引爆' },
        e:     { name: '裂地爪', sub: '聚怪破甲', detail: 'E / 右键 · 双爪交叉撕裂聚怪并强化下一次普攻' },
        q:     { name: '裂地掌', sub: '破招引爆', detail: 'Q · 震地岩刺打断蓄力，并引爆场上全部地裂纹' },
        ult:   { name: '裂地劈', sub: '必杀封印', detail: 'R · 劈开熔岩峡谷引发连环爆裂' }
      }
    },
    xueao: {
      id: 'xueao',
      name: '雪獒侠',
      shortTitle: '金之雪獒铠甲',
      emblem: '獒',
      element: 'metal',
      tagline: '重锤 · 震雷斧 / 震雷棍 / 震雷拳',
      accentColor: '#c4d2e3',
      glowColor: '#ffe570',
      slashColor: '#ffda47',
      slashCore: '#ffffff',
      afterimageColor: '#ffd866',
      ultChar: '削',
      floorChar: '金',
      ultName: '震 雷 削',
      maxHp: 150,
      speed: 5.45,
      attackCd: 0.35,
      reach: 4.2,
      dashCd: 2.3,
      energyGainMult: 0.92,
      skills: {
        dash:  { name: '雷霆肩撞', sub: '霸体撞击', detail: 'Space · 霸体前冲引爆目标身上的感电状态' },
        e:     { name: '震雷斧', sub: '飞斧清弹', detail: 'E / 右键 · 旋棍清弹并甩出锁链飞斧聚怪' },
        q:     { name: '震雷拳', sub: '蓄力破招', detail: 'Q · 短蓄霸体前冲重拳，打断蓄力并落雷' },
        ult:   { name: '震雷削', sub: '必杀封印', detail: 'R · 召唤九霄天雷锁阵，巨斧劈空裁决' }
      }
    }
  };

  // =========================================================================
  // 1. 地虎侠 (1:1 Traced from 地虎铠甲-02 / 03 / 10!)
  // - Helmet: Amber-orange gold tiger cranium + twin upright tiger ear tips + 3 dark vertical forehead tiger-stripe grooves
  //           + bold V-shaped cobalt-blue tiger visor + 3-layered swept chrome-silver cheek whisker fins + silver-fang amber jaw!
  // - Torso & Shoulders: Broad amber-gold pauldrons with upright gold collar fins & blue-silver outer caps;
  //                      amber chestplate + silver shoulder straps + cobalt-blue center ribbed tiger crest + 2 blue side vents + silver chevron sternum!
  // - Legs & Arms: Dark espresso-black undersuit + chrome-silver hip fins + gold/silver tiger knee guards + tall chrome-silver banded shin greaves & forearm cuffs!
  // - Weapons: Segmented golden-amber serrated spine-blade 裂地刀 (with tiger-head hilt & blue eye core) + 3-claw golden-silver 裂地爪!
  // =========================================================================
  const DIHU_DEFS = `
    <defs>
      <linearGradient id="dhGold" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ffd96e"/><stop offset="38%" stop-color="#e89422"/><stop offset="82%" stop-color="#b5590c"/><stop offset="100%" stop-color="#6e2e04"/>
      </linearGradient>
      <linearGradient id="dhBright" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#fff0a6"/><stop offset="48%" stop-color="#f5aa2c"/><stop offset="100%" stop-color="#b85a0c"/>
      </linearGradient>
      <linearGradient id="dhSilver" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ffffff"/><stop offset="36%" stop-color="#e6edf5"/><stop offset="76%" stop-color="#aebbc9"/><stop offset="100%" stop-color="#6c7b8c"/>
      </linearGradient>
      <linearGradient id="dhBlue" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#7ce4ff"/><stop offset="42%" stop-color="#1e80f5"/><stop offset="100%" stop-color="#0b318f"/>
      </linearGradient>
      <linearGradient id="dhSuit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#362822"/><stop offset="55%" stop-color="#1c1411"/><stop offset="100%" stop-color="#0b0807"/>
      </linearGradient>

      <!-- Canon 地虎侠 Helmet (Photo 10 & 02!) -->
      <g id="dh-head">
        <!-- Swept 3-Layered Chrome-Silver Tiger Cheek Whisker Fins on Both Sides! -->
        <path d="M-46,-14 L-78,-30 L-62,-4 L-76,4 L-56,16 L-68,26 L-40,32 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M46,-14 L78,-30 L62,-4 L76,4 L56,16 L68,26 L40,32 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4.2" stroke-linejoin="round"/>
        <!-- Main Amber-Gold Tiger Cranium + Twin Upright Tiger Ear Peaks -->
        <path d="M-54,-8 C-56,-42 -48,-70 -36,-86 L-18,-66 L0,-72 L18,-66 L36,-86 C48,-70 56,-42 54,-8 C52,26 36,52 0,58 C-36,52 -52,26 -54,-8 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="5" stroke-linejoin="round"/>
        <!-- 3 Iconic Dark Vertical Forehead Tiger-Stripe Grooves -->
        <path d="M-16,-68 L-12,-42 M0,-71 L0,-38 M16,-68 L12,-42" stroke="#1c110a" stroke-width="5.5" stroke-linecap="round"/>
        <!-- Sculpted Amber Brow V-Ridge -->
        <path d="M-52,-18 L-22,-26 L0,-10 L22,-26 L52,-18 L44,4 L0,22 L-44,4 Z" fill="url(#dhBright)" stroke="#140c06" stroke-width="4.2" stroke-linejoin="round"/>
        <!-- Iconic Cobalt-Blue V-Shaped Tiger Visor -->
        <path d="M-44,-12 L-16,-16 L0,-2 L16,-16 L44,-12 L34,8 L0,20 L-34,8 Z" fill="url(#dhBlue)" stroke="#081438" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M-34,-8 L-14,-10 L-4,0 L-26,3 Z" fill="#a8f0ff" opacity="0.58"/>
        <path d="M34,-8 L14,-10 L4,0 L26,3 Z" fill="#a8f0ff" opacity="0.48"/>
        <!-- Iconic Open-Fang Silver-Rimmed Tiger Muzzle & Gold Chin -->
        <path d="M-32,14 L0,28 L32,14 L24,52 L0,58 L-24,52 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M-20,22 L0,30 L20,22 L14,48 L0,52 L-14,48 Z" fill="#1b120e" stroke="#140c06" stroke-width="2.6"/>
        <!-- Silver Downward Tiger Fangs + Amber Chin Tip -->
        <path d="M-22,20 L-16,46 L-10,26 M22,20 L16,46 L10,26" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M-14,42 L0,36 L14,42 L10,58 L0,61 L-10,58 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="3.6" stroke-linejoin="round"/>
      </g>

      <!-- Canon 地虎侠 Torso & Broad Tiger Shoulders (Photo 02 & 03!) -->
      <g id="dh-torso">
        <path d="M-44,-36 L44,-36 L36,52 L-36,52 Z" fill="url(#dhSuit)" stroke="#140c06" stroke-width="5" stroke-linejoin="round"/>
        <!-- Left & Right Broad Amber-Gold Tiger Shoulders with Upright Collar Fins & Silver-Blue Outer Caps -->
        <g transform="translate(-58,-18)">
          <path d="M-14,-34 L-4,-58 L14,-34 Z" fill="url(#dhBright)" stroke="#140c06" stroke-width="4" stroke-linejoin="round"/>
          <path d="M-36,12 C-40,-18 -14,-34 18,-26 L20,20 C0,28 -26,28 -36,12 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-32,6 C-34,-12 -16,-22 4,-16 L2,14 C-14,18 -26,16 -32,6 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.2"/>
          <polygon points="-24,-6 -10,-10 -8,8 -22,10" fill="url(#dhBlue)" stroke="#140c06" stroke-width="2.4"/>
        </g>
        <g transform="translate(58,-18) scale(-1,1)">
          <path d="M-14,-34 L-4,-58 L14,-34 Z" fill="url(#dhBright)" stroke="#140c06" stroke-width="4" stroke-linejoin="round"/>
          <path d="M-36,12 C-40,-18 -14,-34 18,-26 L20,20 C0,28 -26,28 -36,12 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-32,6 C-34,-12 -16,-22 4,-16 L2,14 C-14,18 -26,16 -32,6 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.2"/>
          <polygon points="-24,-6 -10,-10 -8,8 -22,10" fill="url(#dhBlue)" stroke="#140c06" stroke-width="2.4"/>
        </g>
        <!-- Layered Amber-Gold Chest Armor + Silver Vertical Shoulder Straps -->
        <path d="M-40,-34 L40,-34 L34,28 L0,40 L-34,28 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-34,-34 L-18,-34 L-16,18 L-30,14 Z M34,-34 L18,-34 L16,18 L30,14 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.4"/>
        <!-- Iconic Cobalt-Blue Center Tiger Chest Core + Two Flanking Blue Vents -->
        <polygon points="-14,-20 14,-20 16,2 0,10 -16,2" fill="url(#dhBlue)" stroke="#140c06" stroke-width="3.4" stroke-linejoin="round"/>
        <line x1="-10" y1="-12" x2="10" y2="-12" stroke="#a6f2ff" stroke-width="2.2"/>
        <line x1="-9" y1="-4" x2="9" y2="-4" stroke="#a6f2ff" stroke-width="2.2"/>
        <polygon points="-32,-2 -18,2 -20,12 -32,8" fill="url(#dhBlue)" stroke="#140c06" stroke-width="2.2"/>
        <polygon points="32,-2 18,2 20,12 32,8" fill="url(#dhBlue)" stroke="#140c06" stroke-width="2.2"/>
        <!-- Sculpted Chrome-Silver Lower Sternum Chevron -->
        <polygon points="-18,8 0,16 18,8 14,32 0,40 -14,32" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Canon Silver Qiankun Belt + Gold Tiger-Framed Circular Taiji Buckle -->
        <rect x="-42" y="38" width="84" height="22" rx="6" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4.6"/>
        <line x1="-29" y1="40" x2="-29" y2="58" stroke="#536478" stroke-width="3"/>
        <line x1="29" y1="40" x2="29" y2="58" stroke="#536478" stroke-width="3"/>
        <polygon points="-24,35 24,35 18,63 -18,63" fill="url(#dhGold)" stroke="#140c06" stroke-width="3.4" stroke-linejoin="round"/>
        <circle cx="0" cy="49" r="11" fill="#f8fafc" stroke="#140c06" stroke-width="2.6"/>
        <path d="M0,38 A11,11 0 0,1 0,60 A5.5,5.5 0 0,1 0,49 A5.5,5.5 0 0,0 0,38 Z" fill="#18120e"/>
      </g>

      <g id="dh-arm">
        <rect x="-14" y="-6" width="28" height="44" rx="11" fill="url(#dhSuit)" stroke="#140c06" stroke-width="4.6"/>
        <rect x="-16" y="1" width="32" height="8" rx="3" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.6"/>
        <rect x="-16" y="13" width="32" height="8" rx="3" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.6"/>
        <rect x="-15" y="25" width="30" height="8" rx="3" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.6"/>
        <path d="M12,4 L24,10 L16,18 L24,26 L13,32 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="0" cy="43" r="13" fill="url(#dhSuit)" stroke="#140c06" stroke-width="4.5"/>
      </g>

      <g id="dh-leg">
        <path d="M-19,0 L19,0 L17,40 L-17,40 Z" fill="url(#dhSuit)" stroke="#140c06" stroke-width="4.6"/>
        <path d="M-20,2 L-9,8 L-12,30 L-22,26 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.8"/>
        <path d="M-17,36 L17,36 L19,84 L-19,84 Z" fill="url(#dhSuit)" stroke="#140c06" stroke-width="4.6"/>
        <rect x="-18" y="42" width="36" height="40" rx="5" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3.6"/>
        <line x1="-16" y1="54" x2="16" y2="54" stroke="#536478" stroke-width="3"/>
        <line x1="-16" y1="68" x2="16" y2="68" stroke="#536478" stroke-width="3"/>
        <!-- Amber-Gold & Silver Tiger Knee Guard -->
        <path d="M0,18 L18,34 L0,50 L-18,34 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="0,24 10,34 0,44 -10,34" fill="url(#dhSilver)" stroke="#140c06" stroke-width="2.4"/>
        <!-- Bright Chrome-Silver Boots -->
        <path d="M-19,80 L19,80 L28,96 C29,104 22,108 10,108 L-18,108 C-23,108 -24,102 -21,95 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4.6"/>
      </g>

      <!-- Canon 裂地刀 (1:1 Match to Photo 03: Tiger-Head Hilt + Blue Eye Core + Segmented Golden Serrated Spine-Blade!) -->
      <g id="dh-blade">
        <!-- Amber-Gold Handle Grip -->
        <path d="M-8,28 L8,28 L10,74 L-10,74 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.2"/>
        <circle cx="0" cy="56" r="6" fill="url(#dhBlue)" stroke="#140c06" stroke-width="2.4"/>
        <!-- Sculpted Tiger-Head Guard Housing + Glowing Blue Eye Core -->
        <path d="M-26,28 C-34,-2 -24,-28 0,-36 C24,-28 32,-2 24,28 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-18,14 L0,-24 L18,14 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="3"/>
        <circle cx="0" cy="4" r="11" fill="url(#dhBlue)" stroke="#140c06" stroke-width="3.2"/>
        <circle cx="-3" cy="1" r="4" fill="#d8f9ff"/>
        <!-- Iconic Segmented Golden Serrated Spine-Blade curving to sharp hooked tip! -->
        <path d="M-14,-34 L-22,-64 L-12,-70 L-22,-100 L-12,-108 L-20,-138 L-8,-146 L4,-204 C20,-174 26,-132 18,-34 Z" fill="url(#dhBright)" stroke="#140c06" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M-4,-42 L0,-176 C12,-146 14,-102 8,-42 Z" fill="url(#dhSilver)" opacity="0.72"/>
        <line x1="-14" y1="-68" x2="12" y2="-68" stroke="#8a3e08" stroke-width="3"/>
        <line x1="-14" y1="-104" x2="14" y2="-104" stroke="#8a3e08" stroke-width="3"/>
        <line x1="-12" y1="-142" x2="14" y2="-142" stroke="#8a3e08" stroke-width="3"/>
      </g>

      <!-- Canon 裂地爪 (3 Razor Curved Tiger Claws Mounted on Amber-Gold Tiger Gauntlet!) -->
      <g id="dh-claw">
        <path d="M-22,-32 L24,-26 L30,26 L-22,32 Z" fill="url(#dhGold)" stroke="#140c06" stroke-width="4.6" stroke-linejoin="round"/>
        <circle cx="0" cy="0" r="10" fill="url(#dhBlue)" stroke="#140c06" stroke-width="3"/>
        <!-- 3 Massive Curved Chrome-Gold Tiger Claws Thrusting Forward -->
        <path d="M24,-24 C56,-34 84,-24 102,-8 C74,-12 52,-10 24,-10 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4" stroke-linejoin="round"/>
        <path d="M28,-4 C66,-10 96,0 116,12 C84,12 58,10 28,8 Z" fill="url(#dhBright)" stroke="#140c06" stroke-width="4" stroke-linejoin="round"/>
        <path d="M24,14 C56,14 82,24 98,38 C72,34 50,28 24,26 Z" fill="url(#dhSilver)" stroke="#140c06" stroke-width="4" stroke-linejoin="round"/>
      </g>
    </defs>
  `;

  const DIHU_POSES = {
    idle: `
      <g transform="translate(244,362)">
        <g transform="translate(-24,4) rotate(8)"><use href="#dh-leg"/></g>
        <g transform="translate(24,4) rotate(-8) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-56,-46) rotate(24)"><use href="#dh-arm"/></g>
        <g transform="translate(0,-48)"><use href="#dh-torso"/></g>
        <g transform="translate(56,-44) rotate(-26)">
          <g transform="translate(4,40) rotate(116) scale(0.84)"><use href="#dh-blade"/></g>
          <use href="#dh-arm"/>
        </g>
        <g transform="translate(4,-142) rotate(3) scale(1.06)"><use href="#dh-head"/></g>
      </g>`,
    run: `
      <g transform="translate(252,358)">
        <g transform="translate(-28,-2) rotate(34)"><use href="#dh-leg"/></g>
        <g transform="translate(26,2) rotate(-32) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-52,-46) rotate(68)">
          <g transform="translate(0,42) rotate(130) scale(0.82)"><use href="#dh-blade"/></g>
          <use href="#dh-arm"/>
        </g>
        <g transform="translate(8,-50) rotate(14)"><use href="#dh-torso"/></g>
        <g transform="translate(58,-42) rotate(-42)"><use href="#dh-arm"/></g>
        <g transform="translate(22,-138) rotate(9) scale(1.06)"><use href="#dh-head"/></g>
      </g>`,
    attack: `
      <g transform="translate(224,362)">
        <g transform="translate(-32,2) rotate(24)"><use href="#dh-leg"/></g>
        <g transform="translate(32,4) rotate(-26) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-58,-46) rotate(54)"><use href="#dh-arm"/></g>
        <g transform="translate(8,-48) rotate(14)"><use href="#dh-torso"/></g>
        <g transform="translate(16,-140) rotate(7) scale(1.06)"><use href="#dh-head"/></g>
        <g transform="translate(64,-42) rotate(-72)">
          <g transform="translate(6,44) rotate(166) scale(0.9)"><use href="#dh-blade"/></g>
          <use href="#dh-arm"/>
        </g>
      </g>`,
    bow: `
      <g transform="translate(226,362)">
        <g transform="translate(-28,3) rotate(18)"><use href="#dh-leg"/></g>
        <g transform="translate(28,4) rotate(-20) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-48,-48) rotate(32)"><use href="#dh-arm"/></g>
        <g transform="translate(2,-48) rotate(8)"><use href="#dh-torso"/></g>
        <g transform="translate(54,-46) rotate(-84)"><use href="#dh-arm"/></g>
        <g transform="translate(100,-42) scale(0.95)"><use href="#dh-claw"/></g>
        <g transform="translate(10,-142) rotate(5) scale(1.06)"><use href="#dh-head"/></g>
      </g>`,
    punch: `
      <g transform="translate(222,362)">
        <g transform="translate(-36,0) rotate(32)"><use href="#dh-leg"/></g>
        <g transform="translate(34,4) rotate(-28) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-56,-46) rotate(56)"><use href="#dh-arm"/></g>
        <g transform="translate(12,-48) rotate(16)"><use href="#dh-torso"/></g>
        <g transform="translate(24,-138) rotate(9) scale(1.06)"><use href="#dh-head"/></g>
        <path d="M58,-50 L-24,-78 L14,-52 L-38,-40 L14,-28 L-18,-8 L62,-30 Z" fill="#ffb838" opacity="0.78"/>
        <g transform="translate(60,-46) rotate(-88)">
          <g transform="translate(4,42) rotate(180) scale(0.9)"><use href="#dh-blade"/></g>
          <use href="#dh-arm"/>
        </g>
      </g>`,
    ult: `
      <g transform="translate(240,362)">
        <g transform="translate(-26,4) rotate(12)"><use href="#dh-leg"/></g>
        <g transform="translate(26,4) rotate(-14) scale(-1,1)"><use href="#dh-leg"/></g>
        <g transform="translate(-58,-42) rotate(18)"><use href="#dh-arm"/></g>
        <g transform="translate(58,-56) rotate(-122)">
          <g transform="translate(4,42) rotate(192) scale(0.9)"><use href="#dh-blade"/></g>
          <use href="#dh-arm"/>
        </g>
        <g transform="translate(0,-50) rotate(-3)"><use href="#dh-torso"/></g>
        <g transform="translate(2,-144) rotate(-3) scale(1.06)"><use href="#dh-head"/></g>
      </g>`
  };

  // =========================================================================
  // 2. 雪獒侠 (1:1 Traced from 雪獒铠甲-01 / 02 / 21!)
  // - Helmet: Platinum snow-silver Tibetan Mastiff helmet + twin angled mastiff ears + twin small brow spikes
  //           + dark royal-blue horizontal T-visor with diagonal cheek cuts + heavy ridged silver muzzle!
  // - Torso & Shoulders: Massive sculpted silver mastiff-head shoulder pauldrons with blue vents + ICONIC WARM GOLDEN-BROWN FUR TUFTS!
  //                      Heavy silver chestplate + hexagonal dark royal-blue center core + twin dark gill vents + spiked ribs!
  // - Arms & Legs: Spiked silver dog-collar forearm cuffs (pointed studs!) + silver-white Taiji belt + spiked knees + tall silver greaves!
  // - Weapons: Colossal silver crescent 震雷斧 with ornate golden filigree & spear-tip + spiked silver-blue 震雷棍!
  // =========================================================================
  const XUEAO_DEFS = `
    <defs>
      <linearGradient id="xaSilver" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#e5edf5"/><stop offset="76%" stop-color="#a5b4c4"/><stop offset="100%" stop-color="#647282"/>
      </linearGradient>
      <linearGradient id="xaSteel" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#cad6e3"/><stop offset="50%" stop-color="#7f8fa3"/><stop offset="100%" stop-color="#3c4654"/>
      </linearGradient>
      <linearGradient id="xaBlue" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#5c9eff"/><stop offset="45%" stop-color="#1e4eb8"/><stop offset="100%" stop-color="#091d59"/>
      </linearGradient>
      <linearGradient id="xaGold" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#fff4ad"/><stop offset="45%" stop-color="#e8b82e"/><stop offset="100%" stop-color="#8c5e08"/>
      </linearGradient>
      <linearGradient id="xaFur" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c9933a"/><stop offset="55%" stop-color="#87541c"/><stop offset="100%" stop-color="#40230a"/>
      </linearGradient>
      <linearGradient id="xaSuit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#303238"/><stop offset="55%" stop-color="#18191f"/><stop offset="100%" stop-color="#090a0e"/>
      </linearGradient>

      <!-- Canon 雪獒侠 Helmet (Photo 01 & 21!) -->
      <g id="xa-head">
        <!-- Main Snow-Silver Tibetan Mastiff Cranium + Twin Sharp Outward Ears -->
        <path d="
          M-46,-14 L-56,-40 L-54,-88 L-30,-66 L0,-76 L30,-66 L54,-88 L56,-40 L46,-14
          L54,8 L38,44 L16,58 L-16,58 L-38,44 L-54,8 Z"
          fill="url(#xaSilver)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
        <!-- Iconic Twin Small Brow Horns (Photo 01!) -->
        <polygon points="-38,-56 -48,-66 -28,-48" fill="url(#xaSteel)" stroke="#0d131f" stroke-width="3"/>
        <polygon points="38,-56 48,-66 28,-48" fill="url(#xaSteel)" stroke="#0d131f" stroke-width="3"/>
        <!-- Subtle Center Forehead Crest & Narrow Metallic Vent -->
        <path d="M-6,-74 L0,-82 L6,-74 L4,-30 L-4,-30 Z" fill="#ffffff" opacity="0.65"/>
        <path d="M-24,-34 L24,-34 L18,-26 L-18,-26 Z" fill="url(#xaSteel)" stroke="#0d131f" stroke-width="2.4"/>
        <!-- Iconic Horizontal Dark Royal-Blue Mastiff T-Visor with Diagonal Cheek Cuts -->
        <path d="M-44,-18 L44,-18 L40,2 L26,4 L34,20 L18,6 L-18,6 L-34,20 L-26,4 L-40,2 Z" fill="url(#xaBlue)" stroke="#070e24" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M-36,-13 L36,-13 L32,-6 L-32,-6 Z" fill="#94ccff" opacity="0.48"/>
        <!-- Heavy Sculpted Silver Mastiff Muzzle Jaw with Ridges -->
        <path d="M-22,6 L0,0 L22,6 L26,48 L0,58 L-26,48 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4" stroke-linejoin="round"/>
        <path d="M-16,22 C-6,18 6,18 16,22 M-14,34 C-4,30 4,30 14,34 M-10,46 L10,46" fill="none" stroke="#536275" stroke-width="3.2" stroke-linecap="round"/>
      </g>

      <!-- Canon 雪獒侠 Heavy Torso + Massive Mastiff Pauldrons + Warm Brown Fur Collar Tufts (Photo 01, 02, 21!) -->
      <g id="xa-torso">
        <path d="M-46,-36 L46,-36 L38,52 L-38,52 Z" fill="url(#xaSuit)" stroke="#0d131f" stroke-width="5.2" stroke-linejoin="round"/>
        <!-- Iconic Warm Golden-Brown Shaggy Mastiff Fur Collar Tufts flaring clearly at shoulder-neck joints! -->
        <path d="M-38,-46 L-56,-44 L-50,-28 L-64,-18 L-52,0 L-60,16 L-36,20 L-30,-32 Z" fill="url(#xaFur)" stroke="#1c0f05" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M38,-46 L56,-44 L50,-28 L64,-18 L52,0 L60,16 L36,20 L30,-32 Z" fill="url(#xaFur)" stroke="#1c0f05" stroke-width="3.6" stroke-linejoin="round"/>

        <!-- Massive Sculpted Silver Mastiff-Head Shoulders (Left & Right) -->
        <g transform="translate(-66,-16)">
          <path d="M-36,24 C-42,-16 -14,-40 24,-34 L28,24 C4,36 -22,36 -36,24 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-28,-16 L12,-24 L16,12 L-22,18 Z" fill="url(#xaSteel)" opacity="0.38"/>
          <polygon points="-24,-4 -8,-12 -6,4 -20,8" fill="url(#xaBlue)" stroke="#0d131f" stroke-width="2.6"/>
        </g>
        <g transform="translate(66,-16) scale(-1,1)">
          <path d="M-36,24 C-42,-16 -14,-40 24,-34 L28,24 C4,36 -22,36 -36,24 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-28,-16 L12,-24 L16,12 L-22,18 Z" fill="url(#xaSteel)" opacity="0.38"/>
          <polygon points="-24,-4 -8,-12 -6,4 -20,8" fill="url(#xaBlue)" stroke="#0d131f" stroke-width="2.6"/>
        </g>

        <!-- Heavy Sculpted Platinum-Silver Mastiff Breastplate -->
        <path d="M-42,-34 L42,-34 L36,26 L0,40 L-36,26 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4.8" stroke-linejoin="round"/>
        <!-- Sculpted Pectoral Facets & Dark Horizontal Gill Vents -->
        <path d="M-30,-22 L-8,-14 L-12,-4 L-32,-10 Z M30,-22 L8,-14 L12,-4 L32,-10 Z" fill="url(#xaSteel)" opacity="0.55"/>
        <path d="M-32,4 L-18,6 M-30,12 L-16,14 M32,4 L18,6 M30,12 L16,14" stroke="#2c3747" stroke-width="3.6" stroke-linecap="round"/>
        <!-- Iconic Hexagonal Royal-Blue Chest Core -->
        <polygon points="-11,-4 11,-4 16,8 8,22 -8,22 -16,8" fill="url(#xaBlue)" stroke="#0d131f" stroke-width="3.6" stroke-linejoin="round"/>
        <polygon points="-6,0 6,0 9,8 0,15 -9,8" fill="#7cb8ff" opacity="0.5"/>
        <!-- Spiked Lower Silver Rib Studs -->
        <polygon points="-38,24 -48,30 -34,34" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>
        <polygon points="38,24 48,30 34,34" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>

        <!-- Canon Silver Qiankun Belt + White-Silver Taiji Buckle -->
        <rect x="-44" y="38" width="88" height="22" rx="6" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4.8"/>
        <line x1="-29" y1="40" x2="-29" y2="58" stroke="#536478" stroke-width="3"/>
        <line x1="29" y1="40" x2="29" y2="58" stroke="#536478" stroke-width="3"/>
        <circle cx="0" cy="49" r="15.5" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4"/>
        <circle cx="0" cy="49" r="10.5" fill="#ffffff" stroke="#0d131f" stroke-width="2.4"/>
        <path d="M0,38.5 A10.5,10.5 0 0,1 0,59.5 A5.25,5.25 0 0,1 0,49 A5.25,5.25 0 0,0 0,38.5 Z" fill="#111827"/>
      </g>

      <!-- Iconic Spiked Silver Dog-Collar Forearm Cuff (Photo 01 & 02!) -->
      <g id="xa-arm">
        <rect x="-15" y="-6" width="30" height="44" rx="11" fill="url(#xaSuit)" stroke="#0d131f" stroke-width="4.8"/>
        <rect x="-17" y="4" width="34" height="10" rx="3" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>
        <rect x="-17" y="18" width="34" height="12" rx="3" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>
        <!-- Iconic Pointed Silver Collar Spikes around Wrist! -->
        <polygon points="-17,24 -29,20 -17,30" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>
        <polygon points="17,24 29,20 17,30" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.8"/>
        <circle cx="0" cy="24" r="4.5" fill="#ffffff" stroke="#0d131f" stroke-width="2.2"/>
        <circle cx="0" cy="43" r="13.5" fill="url(#xaSuit)" stroke="#0d131f" stroke-width="4.6"/>
      </g>

      <!-- Heavy Silver Greaves with Spiked Knees -->
      <g id="xa-leg">
        <path d="M-19,0 L19,0 L17,40 L-17,40 Z" fill="url(#xaSuit)" stroke="#0d131f" stroke-width="4.8"/>
        <path d="M-20,4 L-10,10 L-12,30 L-21,26 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.6"/>
        <path d="M-18,36 L18,36 L20,84 L-20,84 Z" fill="url(#xaSuit)" stroke="#0d131f" stroke-width="4.8"/>
        <rect x="-19" y="42" width="38" height="40" rx="5" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="3.8"/>
        <line x1="-17" y1="56" x2="17" y2="56" stroke="#536478" stroke-width="3"/>
        <line x1="-17" y1="70" x2="17" y2="70" stroke="#536478" stroke-width="3"/>
        <!-- Spiked Silver Mastiff Knee Guard -->
        <rect x="-16" y="22" width="32" height="22" rx="6" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="3.6"/>
        <polygon points="-16,32 -28,28 -16,38" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.6"/>
        <polygon points="16,32 28,28 16,38" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="2.6"/>
        <path d="M-20,80 L20,80 L29,96 C30,105 22,109 10,109 L-19,109 C-24,109 -25,102 -22,95 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4.8"/>
      </g>

      <!-- Canon 震雷斧 (1:1 Match to Photo 21: Giant Silver Crescent Axe + Golden Filigree + Spear-Tip + Mastiff Socket + Gold Pommel Ring!) -->
      <g id="xa-axe">
        <!-- Long Silver Polearm Shaft + Gold Pommel Ring -->
        <rect x="-5.5" y="-110" width="11" height="228" rx="4" fill="url(#xaSteel)" stroke="#0d131f" stroke-width="4.2"/>
        <circle cx="0" cy="126" r="10" fill="none" stroke="url(#xaGold)" stroke-width="4.5"/>
        <!-- Top Spear-Spike Tip -->
        <polygon points="-9,-106 0,-176 9,-106" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4"/>
        <!-- Mastiff-Head Socket Housing -->
        <path d="M-16,-116 L16,-116 L24,-62 L0,-46 L-24,-62 Z" fill="url(#xaSteel)" stroke="#0d131f" stroke-width="4.4" stroke-linejoin="round"/>
        <polygon points="-10,-94 10,-94 6,-74 -6,-74" fill="url(#xaBlue)" stroke="#0d131f" stroke-width="2.6"/>
        <!-- COLOSSAL CURVED SILVER BATTLEAXE BLADE WITH ORNATE GOLDEN FILIGREE (Photo 21!) -->
        <path d="M12,-112 C48,-132 82,-146 108,-168 C118,-108 106,-54 68,-16 C48,-36 32,-52 14,-58 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
        <!-- Ornate Golden Lightning/Cloud Filigree Engraved on Axe Blade -->
        <path d="M36,-102 C60,-116 80,-124 94,-138 C94,-98 84,-68 62,-44 C50,-56 42,-68 36,-102 Z" fill="url(#xaGold)" stroke="#4f3204" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M48,-96 C66,-104 78,-108 86,-116 C82,-92 74,-74 60,-60" fill="none" stroke="#fff6b8" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Rear Counter-Hook -->
        <path d="M-16,-96 L-44,-108 L-30,-74 L-16,-78 Z" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4" stroke-linejoin="round"/>
      </g>

      <!-- Canon 震雷棍 (Heavy Spiked Silver-Blue Thunder Staff with Glowing Gold Energy Ends!) -->
      <g id="xa-staff">
        <rect x="-7" y="-155" width="14" height="310" rx="6" fill="url(#xaSilver)" stroke="#0d131f" stroke-width="4.6"/>
        <rect x="-11" y="-44" width="22" height="88" rx="5" fill="url(#xaBlue)" stroke="#0d131f" stroke-width="4"/>
        <!-- Spiked Gold-Silver Thunder Collars at Both Ends -->
        <polygon points="-16,-142 0,-188 16,-142 12,-118 -12,-118" fill="url(#xaGold)" stroke="#0d131f" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="-16,142 0,188 16,142 12,118 -12,118" fill="url(#xaGold)" stroke="#0d131f" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="0" cy="0" r="10" fill="url(#xaGold)" stroke="#0d131f" stroke-width="3"/>
      </g>
    </defs>
  `;

  const XUEAO_POSES = {
    idle: `
      <g transform="translate(242,362)">
        <g transform="translate(-26,4) rotate(6)"><use href="#xa-leg"/></g>
        <g transform="translate(26,4) rotate(-6) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-62,-44) rotate(22)"><use href="#xa-arm"/></g>
        <g transform="translate(0,-48)"><use href="#xa-torso"/></g>
        <g transform="translate(62,-42) rotate(-22)">
          <g transform="translate(12,38) rotate(32) scale(0.84)"><use href="#xa-axe"/></g>
          <use href="#xa-arm"/>
        </g>
        <g transform="translate(2,-146) rotate(2) scale(1.06)"><use href="#xa-head"/></g>
      </g>`,
    run: `
      <g transform="translate(250,358)">
        <g transform="translate(-28,-2) rotate(28)"><use href="#xa-leg"/></g>
        <g transform="translate(26,2) rotate(-26) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-58,-44) rotate(58)">
          <g transform="translate(0,40) rotate(32) scale(0.82)"><use href="#xa-axe"/></g>
          <use href="#xa-arm"/>
        </g>
        <g transform="translate(8,-50) rotate(11)"><use href="#xa-torso"/></g>
        <g transform="translate(62,-40) rotate(-38)"><use href="#xa-arm"/></g>
        <g transform="translate(20,-142) rotate(7) scale(1.06)"><use href="#xa-head"/></g>
      </g>`,
    attack: `
      <g transform="translate(220,362)">
        <g transform="translate(-32,2) rotate(20)"><use href="#xa-leg"/></g>
        <g transform="translate(32,4) rotate(-22) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-62,-44) rotate(48)"><use href="#xa-arm"/></g>
        <g transform="translate(8,-48) rotate(12)"><use href="#xa-torso"/></g>
        <g transform="translate(16,-144) rotate(6) scale(1.06)"><use href="#xa-head"/></g>
        <g transform="translate(66,-42) rotate(-78)">
          <g transform="translate(4,42) rotate(162) scale(0.88)"><use href="#xa-axe"/></g>
          <use href="#xa-arm"/>
        </g>
      </g>`,
    bow: `
      <g transform="translate(228,362)">
        <g transform="translate(-28,3) rotate(14)"><use href="#xa-leg"/></g>
        <g transform="translate(28,4) rotate(-16) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-56,-44) rotate(36)"><use href="#xa-arm"/></g>
        <g transform="translate(0,-48) rotate(-4)"><use href="#xa-torso"/></g>
        <!-- Throwing Chained 震雷斧 Pose (homage to Photo 02!) -->
        <path d="M-46,-2 C0,36 62,22 108,-38" fill="none" stroke="#dce6f2" stroke-width="5.5" stroke-dasharray="10 6" stroke-linecap="round"/>
        <g transform="translate(56,-46) rotate(-86)"><use href="#xa-arm"/></g>
        <g transform="translate(114,-44) rotate(72) scale(0.76)"><use href="#xa-axe"/></g>
        <g transform="translate(4,-146) rotate(3) scale(1.06)"><use href="#xa-head"/></g>
      </g>`,
    punch: `
      <g transform="translate(218,362)">
        <g transform="translate(-36,0) rotate(28)"><use href="#xa-leg"/></g>
        <g transform="translate(34,4) rotate(-24) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-60,-44) rotate(50)"><use href="#xa-arm"/></g>
        <g transform="translate(10,-48) rotate(14)"><use href="#xa-torso"/></g>
        <g transform="translate(22,-142) rotate(8) scale(1.06)"><use href="#xa-head"/></g>
        <path d="M56,-48 L-28,-76 L14,-50 L-36,-38 L14,-26 L-18,-6 L60,-28 Z" fill="#ffe570" opacity="0.78"/>
        <g transform="translate(62,-44) rotate(-88)">
          <g transform="translate(4,44) rotate(180) scale(0.82)"><use href="#xa-staff"/></g>
          <use href="#xa-arm"/>
        </g>
      </g>`,
    ult: `
      <g transform="translate(240,362)">
        <g transform="translate(-26,4) rotate(10)"><use href="#xa-leg"/></g>
        <g transform="translate(26,4) rotate(-12) scale(-1,1)"><use href="#xa-leg"/></g>
        <g transform="translate(-60,-42) rotate(18)"><use href="#xa-arm"/></g>
        <g transform="translate(60,-56) rotate(-122)">
          <g transform="translate(4,40) rotate(126) scale(0.86)"><use href="#xa-axe"/></g>
          <use href="#xa-arm"/>
        </g>
        <g transform="translate(0,-50) rotate(-3)"><use href="#xa-torso"/></g>
        <g transform="translate(2,-148) rotate(-3) scale(1.06)"><use href="#xa-head"/></g>
      </g>`
  };

  function thunderAxeSpinSvg() {
    // High-visibility spinning silver-gold 震雷斧 projectile for 雪獒侠 E 震雷锁链斧!
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="taSil" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#dce6f2"/><stop offset="100%" stop-color="#7c8da3"/></linearGradient>
        <linearGradient id="taGld" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff6b8"/><stop offset="50%" stop-color="#f5c02e"/><stop offset="100%" stop-color="#9e6208"/></linearGradient>
      </defs>
      <circle cx="128" cy="128" r="108" fill="none" stroke="#ffe570" stroke-width="9" stroke-dasharray="42 24" opacity="0.7"/>
      <g transform="translate(128,128)">
        <path d="M-8,-14 C28,-38 72,-54 102,-96 C106,-28 74,26 16,24 Z" fill="url(#taSil)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
        <path d="M12,-14 C40,-32 68,-44 86,-72 C84,-28 60,8 22,12 Z" fill="url(#taGld)"/>
        <g transform="rotate(180)">
          <path d="M-8,-14 C28,-38 72,-54 102,-96 C106,-28 74,26 16,24 Z" fill="url(#taSil)" stroke="#0d131f" stroke-width="5" stroke-linejoin="round"/>
          <path d="M12,-14 C40,-32 68,-44 86,-72 C84,-28 60,8 22,12 Z" fill="url(#taGld)"/>
        </g>
        <circle cx="0" cy="0" r="22" fill="#1e4eb8" stroke="#0d131f" stroke-width="5"/>
        <circle cx="0" cy="0" r="10" fill="#fff6b8"/>
      </g>
    </svg>`;
  }

  function buildSvg(defs, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${defs}${body}</svg>`;
  }

  function createSealCard(T, char, palette) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 384;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, palette[0]);
    grad.addColorStop(0.5, palette[1]);
    grad.addColorStop(1, palette[2]);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(14, 14, 228, 356, 22); ctx.fill();
    ctx.strokeStyle = palette[3]; ctx.lineWidth = 8; ctx.shadowColor = palette[3]; ctx.shadowBlur = 18; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.88)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(30, 30, 196, 324, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = palette[3]; ctx.shadowBlur = 24;
    ctx.font = '900 156px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(char, 128, 202);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createFloorSeal(T, char, strokeMain, strokeSub, fillCenter) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256, 256);
    ctx.strokeStyle = strokeMain; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 236, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = strokeSub; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 212, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = strokeMain; ctx.lineWidth = 5;
    for (let r = 0; r < 2; r++) { ctx.save(); ctx.rotate((r * Math.PI) / 4); ctx.strokeRect(-148, -148, 296, 296); ctx.restore(); }
    ctx.fillStyle = fillCenter;
    ctx.beginPath(); ctx.arc(0, 0, 126, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = strokeSub; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = strokeMain; ctx.shadowBlur = 18;
    ctx.font = '900 132px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(char, 0, 8);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function buildMoreSprites(T, svgToTexture) {
    const dihu = {};
    const xueao = {};
    for (const pose of ['idle', 'run', 'attack', 'bow', 'punch', 'ult']) {
      dihu[pose] = svgToTexture(buildSvg(DIHU_DEFS, DIHU_POSES[pose]), 512).tex;
      xueao[pose] = svgToTexture(buildSvg(XUEAO_DEFS, XUEAO_POSES[pose]), 512).tex;
    }
    const thunderAxe = svgToTexture(thunderAxeSpinSvg(), 256).tex;
    const sealCards = {
      dihu:  createSealCard(T, '劈', ['rgba(245,168,38,0.82)', 'rgba(180,92,16,0.68)', 'rgba(255,204,78,0.84)', '#ffe078']),
      xueao: createSealCard(T, '削', ['rgba(230,240,255,0.82)', 'rgba(148,168,196,0.68)', 'rgba(255,226,102,0.85)', '#fff2a6'])
    };
    const floorSeals = {
      dihu:  createFloorSeal(T, '土', 'rgba(245,168,42,0.92)', 'rgba(255,236,160,0.88)', 'rgba(196,108,18,0.28)'),
      xueao: createFloorSeal(T, '金', 'rgba(255,226,102,0.94)', 'rgba(235,246,255,0.9)', 'rgba(145,168,205,0.26)')
    };
    return { dihu, xueao, thunderAxe, sealCards, floorSeals };
  }

  // Auto-merge into window.ArmorRoster.HEROES when loaded after src/armor-roster.js
  if (window.ArmorRoster && window.ArmorRoster.HEROES) {
    Object.assign(window.ArmorRoster.HEROES, EXTRA_HEROES);
  }

  // =========================================================================
  // 血脉试炼 · 暗紫幻影涂装（地虎 / 雪獒）
  // 复用原版 DEFS + POSES，仅把复眼 / 发光件 / 招式特效换成暗紫色并叠加暗紫幻影气场
  // =========================================================================
  const DIHU_PHANTOM_SWAPS = [
    ['#7ce4ff', '#e9d5ff'], ['#1e80f5', '#9333ea'], ['#0b318f', '#3b0764'], // 复眼/胸核蓝 → 暗紫
    ['#a8f0ff', '#e9d5ff'], ['#a6f2ff', '#e9d5ff'], ['#d8f9ff', '#f3e8ff'], ['#ffb838', '#c084fc']
  ];
  const XUEAO_PHANTOM_SWAPS = [
    ['#5c9eff', '#e9d5ff'], ['#1e4eb8', '#9333ea'], ['#091d59', '#3b0764'], // 复眼/胸核蓝 → 暗紫
    ['#94ccff', '#d8b4fe'], ['#7cb8ff', '#c4b5fd'], ['#ffe570', '#a855f7'], ['#f5c02e', '#9333ea']
  ];

  function phantomSvg(defs, poses, mode = 'idle', swaps = []) {
    const isWeak = mode === 'weakened';
    const isWind = mode === 'windup';
    const poseKey = isWind ? 'attack' : (poses[mode] ? mode : 'idle');
    const isHot = isWind || poseKey === 'attack' || poseKey === 'bow' || poseKey === 'punch' || poseKey === 'ult';
    let d = defs;
    let body = poses[poseKey] || poses.idle;
    for (const [a, b] of swaps) { d = d.split(a).join(b); body = body.split(a).join(b); }
    const aura = `<defs><radialGradient id="phAura" cx="50%" cy="54%" r="52%"><stop offset="0%" stop-color="#6d28d9" stop-opacity="${isHot ? 0.46 : 0.26}"/><stop offset="68%" stop-color="#2e1065" stop-opacity="0.16"/><stop offset="100%" stop-color="#0b0416" stop-opacity="0"/></radialGradient></defs>
      <circle cx="252" cy="280" r="204" fill="url(#phAura)"/>
      ${isHot ? `<circle cx="252" cy="276" r="186" fill="none" stroke="#a855f7" stroke-width="8" stroke-dasharray="28 16" opacity="0.62"/>` : ''}
      ${isWeak ? `<circle cx="252" cy="296" r="164" fill="none" stroke="#ffe266" stroke-width="9" stroke-dasharray="22 14" opacity="0.88"/>` : ''}`;
    const wrappedBody = isWeak
      ? `<g transform="translate(0,22) rotate(5 256 320)">${body}</g><text x="256" y="74" text-anchor="middle" font-size="38" font-weight="900" fill="#ffe666" stroke="#180a24" stroke-width="6">虚弱!</text>`
      : body;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${d}${aura}${wrappedBody}</svg>`;
  }

  let phantomCache = null;
  function buildMorePhantomSprites(T, svgToTexture) {
    if (phantomCache) return phantomCache;
    const make = (defs, poses, swaps) => {
      const bank = {};
      for (const pose of ['idle', 'run', 'attack', 'bow', 'punch', 'ult']) {
        bank[pose] = svgToTexture(phantomSvg(defs, poses, pose, swaps), 512).tex;
      }
      bank.windup = bank.attack;
      bank.weakened = svgToTexture(phantomSvg(defs, poses, 'weakened', swaps), 512).tex;
      return bank;
    };
    phantomCache = {
      dihu: make(DIHU_DEFS, DIHU_POSES, DIHU_PHANTOM_SWAPS),
      xueao: make(XUEAO_DEFS, XUEAO_POSES, XUEAO_PHANTOM_SWAPS)
    };
    return phantomCache;
  }

  window.ArmorExtra = { EXTRA_HEROES, buildMoreSprites, buildMorePhantomSprites, DIHU_DEFS, DIHU_POSES, XUEAO_DEFS, XUEAO_POSES };
})();
