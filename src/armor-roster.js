(() => {
  'use strict';

  const HEROES = {
    yanlong: {
      id: 'yanlong',
      name: '炎龙侠',
      shortTitle: '火之炎龙铠甲',
      emblem: '炎',
      element: 'fire',
      tagline: '均衡 · 烈焰刀 / 烈焰镖 / 火焰拳',
      accentColor: '#e0242c',
      glowColor: '#ff7b33',
      slashColor: '#ff6e24',
      slashCore: '#fff2a6',
      afterimageColor: '#ff5c26',
      ultChar: '斩',
      floorChar: '炎',
      ultName: '封 魔 斩',
      maxHp: 110,
      speed: 5.45,
      attackCd: 0.32,
      reach: 3.65,
      dashCd: 2.2,
      energyGainMult: 1.05,
      skills: {
        dash:  { name: '瞬步', sub: '无敌闪避', detail: 'Space · 向移动方向闪避并留火残影，极限闪避触发时停反击' },
        e:     { name: '烈焰镖', sub: '回旋切割', detail: 'E / 右键 · 掷出烈焰镖沿弧线往返切割敌群' },
        q:     { name: '火焰拳', sub: '破招重击', detail: 'Q · 突进重拳并引爆火柱，可打断红圈蓄力并返还冷却' },
        ult:   { name: '封魔斩', sub: '必杀封印', detail: 'R · 满能且冷却就绪时释放，十字炎斩并封印虚弱首领' }
      }
    },
    fengying: {
      id: 'fengying',
      name: '风鹰侠',
      shortTitle: '木之风鹰铠甲',
      emblem: '鹰',
      element: 'wood',
      tagline: '高速 · 风鹰剑 / 风鹰弩 / 风鹰腿',
      accentColor: '#1a68e8',
      glowColor: '#45b8ff',
      slashColor: '#2ea4ff',
      slashCore: '#dff8ff',
      afterimageColor: '#369cff',
      ultChar: '刺',
      floorChar: '木',
      ultName: '穿 风 刺',
      maxHp: 98,
      speed: 6.25,
      attackCd: 0.25,
      reach: 3.45,
      dashCd: 1.65,
      energyGainMult: 0.95,
      skills: {
        dash:  { name: '疾风瞬移', sub: '高速穿行', detail: 'Space · 极速瞬移并留下青蓝风影斩击路径敌人' },
        e:     { name: '风鹰弩', sub: '穿风齐射', detail: 'E / 右键 · 移动中连射穿透风箭压制敌群' },
        q:     { name: '风鹰腿', sub: '三段破招', detail: 'Q · 三段折返飞踢穿梭敌阵并打断红圈蓄力' },
        ult:   { name: '穿风刺', sub: '必杀封印', detail: 'R · 短暂定身全场并发动八段高速瞬斩' }
      }
    },
    heixi: {
      id: 'heixi',
      name: '黑犀侠',
      shortTitle: '水之黑犀铠甲',
      emblem: '犀',
      element: 'water',
      tagline: '重装 · 流星枪 / 水甲盾 / 狂瀑顶',
      accentColor: '#d4c169',
      glowColor: '#e8eb38',
      slashColor: '#e8eb38',
      slashCore: '#ffffad',
      afterimageColor: '#c9d4e0',
      ultChar: '扎',
      floorChar: '水',
      ultName: '狂 瀑 扎',
      maxHp: 145,
      speed: 4.95,
      attackCd: 0.38,
      reach: 4.35,
      dashCd: 2.5,
      energyGainMult: 0.92,
      skills: {
        dash:  { name: '重犀踏步', sub: '霸体冲击', detail: 'Space · 霸体前冲撞开敌群并附带减速' },
        e:     { name: '水甲盾', sub: '格挡反震', detail: 'E / 右键 · 展开水甲盾格挡 1.2 秒，受击立刻反震清弹' },
        q:     { name: '狂瀑顶', sub: '冲锋破招', detail: 'Q · 持枪猛冲撞散敌群并打断红圈蓄力' },
        ult:   { name: '狂瀑扎', sub: '必杀封印', detail: 'R · 举枪直刺唤出怒海巨浪龙卷吞没敌人' }
      }
    }
  };

  // =========================================================================
  // 1. 风鹰侠 (1:1 Traced from User's 6 Official Reference Photos!)
  // - Helmet: Dark inner dome + bright SILVER U-crescent twin eagle ear-wings + TALL VERTICAL COBALT-BLUE CENTER FIN
  //           + VIVID CRIMSON-RED SLANTED V-EYES + Cobalt-blue lower face + Silver chin!
  // - Shoulders: Asymmetric! Right shoulder (viewer left) has arching GOLD-SILVER SERRATED 风鹰环 CREST + BRIGHT YELLOW DOME in blue/silver frame;
  //              Left shoulder (viewer right) is sleek cobalt-blue & silver with yellow edge!
  // - Chest: Sculpted V-SHAPED SILVER-WHITE EAGLE BREASTPLATE with BRIGHT YELLOW accents over cobalt-blue sides!
  // - Belt & Legs: Silver belt + blue winged side tabs + yellow circular Taiji buckle; white-silver thigh scale plates;
  //                blue diamond knee guards with yellow diamond jewel; silver banded cuffs (blue spikes) & shins (white wing fins)!
  // - Weapon: Blue-silver-gold arm gauntlet + golden neck + curved silver-blue-gold scimitar 风鹰剑!
  // =========================================================================
  const FENGYING_DEFS = `
    <defs>
      <linearGradient id="fyBlue" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#3894ff"/><stop offset="42%" stop-color="#145ce0"/><stop offset="85%" stop-color="#0b3494"/><stop offset="100%" stop-color="#051a52"/>
      </linearGradient>
      <linearGradient id="fyDome" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#4e5a6e"/><stop offset="50%" stop-color="#222a38"/><stop offset="100%" stop-color="#0d121c"/>
      </linearGradient>
      <linearGradient id="fySilver" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ffffff"/><stop offset="34%" stop-color="#eaf1f8"/><stop offset="74%" stop-color="#b4c2d1"/><stop offset="100%" stop-color="#758496"/>
      </linearGradient>
      <linearGradient id="fyGold" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#fff4a8"/><stop offset="40%" stop-color="#ffd52e"/><stop offset="82%" stop-color="#d99710"/><stop offset="100%" stop-color="#8c5404"/>
      </linearGradient>
      <linearGradient id="fyRedEye" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ff5e66"/><stop offset="40%" stop-color="#e81522"/><stop offset="85%" stop-color="#9e0712"/><stop offset="100%" stop-color="#5c0309"/>
      </linearGradient>
      <linearGradient id="fySuit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2d3440"/><stop offset="60%" stop-color="#141820"/><stop offset="100%" stop-color="#090c12"/>
      </linearGradient>

      <!-- Canon 风鹰侠 Helmet (Tight Photo 2 Ratio: big silver U-crown & bold crimson eyes dominate 70% of head, compact tight blue lower mask!) -->
      <g id="fy-head">
        <!-- Dark Gunmetal-Black Inner Cranium Dome -->
        <ellipse cx="0" cy="-24" rx="48" ry="44" fill="url(#fyDome)" stroke="#080d18" stroke-width="5"/>
        <!-- Compact, Short Cobalt-Blue Lower Face (tight tapered V-muzzle per Photo 2, ~half previous height!) -->
        <path d="M-44,-2 L-34,26 L-15,44 L15,44 L34,26 L44,-2 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.6" stroke-linejoin="round"/>
        <!-- Clean Silver Outer Cheek Rim hugging lower jaw -->
        <path d="M-44,6 L-36,28 L-28,25 L-35,6 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.2"/>
        <path d="M44,6 L36,28 L28,25 L35,6 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.2"/>
        <!-- Crisp Narrow Silver Center Nose-Line -->
        <path d="M-4,12 L4,12 L3,39 L-3,39 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="1.8"/>
        <!-- Snug Pointed White-Silver Chin Guard tucked high under muzzle -->
        <path d="M-17,34 L0,40 L17,34 L10,49 L0,53 L-10,49 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.6" stroke-linejoin="round"/>

        <!-- DOMINANT BRIGHT SILVER U-CRESCENT EAGLE CROWN & ARCHED BROW -->
        <path d="
          M-48,-6
          L-58,-22 L-51,-26
          C-56,-52 -48,-80 -28,-94
          C-34,-70 -32,-46 -14,-32
          L0,-24 L14,-32
          C32,-46 34,-70 28,-94
          C48,-80 56,-52 51,-26
          L58,-22 L48,-6
          C44,8 40,15 35,17
          C40,2 38,-10 26,-16
          L0,14
          L-26,-16
          C-38,-10 -40,2 -35,17
          C-40,15 -44,8 -48,-6
          Z"
          fill="url(#fySilver)" stroke="#080d18" stroke-width="4.6" stroke-linejoin="round"/>

        <!-- BOLD CRIMSON-RED SLANTED EAGLE EYES (dominant centerpiece of face!) -->
        <path d="M-46,-12 C-28,-14 -11,-1 -4,17 C-22,23 -42,13 -46,-12 Z" fill="url(#fyRedEye)" stroke="#2e0308" stroke-width="3" stroke-linejoin="round"/>
        <path d="M46,-12 C28,-14 11,-1 4,17 C22,23 42,13 46,-12 Z" fill="url(#fyRedEye)" stroke="#2e0308" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-38,-8 C-27,-9 -16,-2 -11,7 C-21,7 -32,2 -38,-8 Z" fill="#ffc2c7" opacity="0.68"/>
        <path d="M38,-8 C27,-9 16,-2 11,7 C21,7 32,2 38,-8 Z" fill="#ffc2c7" opacity="0.58"/>

        <!-- Slim Silver Nose Bridge -->
        <path d="M-5.5,-22 L0,-28 L5.5,-22 L4,16 L0,23 L-4,16 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6" stroke-linejoin="round"/>

        <!-- Slimmer Vertical Cobalt-Blue Center Forehead Fin -->
        <path d="M-7.5,-36 L0,-98 L7.5,-36 L5,-18 L0,-12 L-5,-18 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4" stroke-linejoin="round"/>
        <path d="M-2.5,-44 L0,-84 L2.5,-44 L1.8,-22 L-1.8,-22 Z" fill="#8ad0ff" opacity="0.68"/>
        <line x1="-5" y1="-52" x2="5" y2="-52" stroke="#082463" stroke-width="1.8"/>
        <line x1="-3.8" y1="-68" x2="3.8" y2="-68" stroke="#082463" stroke-width="1.8"/>
      </g>

      <!-- Canon 风鹰侠 Torso & SYMMETRIC TWIN SHOULDER CHAKRAM RINGS (对称双肩回旋圈 · 风鹰环!) -->
      <g id="fy-torso">
        <path d="M-42,-36 L42,-36 L34,52 L-34,52 Z" fill="url(#fySuit)" stroke="#080d18" stroke-width="5" stroke-linejoin="round"/>

        <!-- LEFT SIDE (viewer left): Blue-Silver-Gold Shoulder + Iconic Hollow Serrated Wind Eagle Chakram Ring (风鹰环回旋圈!) -->
        <g transform="translate(-58,-18)">
          <!-- Prominent Hollow Circular Serrated Silver-Gold Chakram Ring Mounted Upright on Shoulder! -->
          <g transform="translate(-14,-34) rotate(-24)">
            <!-- Serrated Outer Blades around the Chakram Ring -->
            <path d="
              M-26,-16 L-44,-26 L-28,-2 L-46,12 L-22,18 L-28,34 L-4,24 L14,38 L16,18 L34,16 L22,-2 L36,-20 L14,-22 L6,-40 L-10,-24 Z"
              fill="url(#fySilver)" stroke="#080d18" stroke-width="3.6" stroke-linejoin="round"/>
            <!-- Outer Metallic Gold-Silver Ring Rim -->
            <circle cx="-4" cy="-2" r="24" fill="none" stroke="url(#fyGold)" stroke-width="8"/>
            <circle cx="-4" cy="-2" r="27" fill="none" stroke="#080d18" stroke-width="3"/>
            <!-- Hollow Inner Cutout Ring Rim -->
            <circle cx="-4" cy="-2" r="14" fill="#0d1524" fill-opacity="0.12" stroke="#080d18" stroke-width="3"/>
          </g>
          <!-- Layered Blue & Silver Shoulder Pauldron wrapping Bright Yellow Dome -->
          <path d="M-32,10 C-34,-18 -10,-32 18,-24 L20,20 C2,28 -22,26 -32,10 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-26,6 C-26,-12 -8,-20 12,-14 L10,12 C-6,18 -20,16 -26,6 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.2"/>
          <ellipse cx="-10" cy="2" rx="15" ry="12" fill="url(#fyGold)" stroke="#080d18" stroke-width="3"/>
        </g>

        <!-- RIGHT SIDE (viewer right): Symmetric Mirror Blue-Silver-Gold Shoulder + Second Wind Eagle Chakram Ring! -->
        <g transform="translate(58,-18) scale(-1,1)">
          <g transform="translate(-14,-34) rotate(-24)">
            <path d="
              M-26,-16 L-44,-26 L-28,-2 L-46,12 L-22,18 L-28,34 L-4,24 L14,38 L16,18 L34,16 L22,-2 L36,-20 L14,-22 L6,-40 L-10,-24 Z"
              fill="url(#fySilver)" stroke="#080d18" stroke-width="3.6" stroke-linejoin="round"/>
            <circle cx="-4" cy="-2" r="24" fill="none" stroke="url(#fyGold)" stroke-width="8"/>
            <circle cx="-4" cy="-2" r="27" fill="none" stroke="#080d18" stroke-width="3"/>
            <circle cx="-4" cy="-2" r="14" fill="#0d1524" fill-opacity="0.12" stroke="#080d18" stroke-width="3"/>
          </g>
          <path d="M-32,10 C-34,-18 -10,-32 18,-24 L20,20 C2,28 -22,26 -32,10 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-26,6 C-26,-12 -8,-20 12,-14 L10,12 C-6,18 -20,16 -26,6 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.2"/>
          <ellipse cx="-10" cy="2" rx="15" ry="12" fill="url(#fyGold)" stroke="#080d18" stroke-width="3"/>
        </g>

        <!-- Cobalt-Blue Side Torso Armor -->
        <path d="M-38,-34 L38,-34 L32,26 L0,38 L-32,26 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.8" stroke-linejoin="round"/>
        <!-- ICONIC SCULPTED V-SHAPED SILVER-WHITE EAGLE BREASTPLATE + YELLOW ACCENTS (Photo 1, 2, 4!) -->
        <path d="M-32,-28 L-10,-16 L0,-24 L10,-16 L32,-28 L24,18 L0,35 L-24,18 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="4.2" stroke-linejoin="round"/>
        <!-- Bright Yellow Horizontal & V Chest Highlights -->
        <polygon points="-18,-12 18,-12 10,-2 -10,-2" fill="url(#fyGold)" stroke="#080d18" stroke-width="2.4"/>
        <polygon points="-14,6 14,6 0,20" fill="url(#fyGold)" stroke="#080d18" stroke-width="2.4"/>
        <line x1="-22" y1="-2" x2="22" y2="-2" stroke="#6d7e94" stroke-width="2.4"/>

        <!-- Canon Qiankun Belt: White-Silver Belt + Cobalt-Blue Serrated Wing Tabs + Yellow Circular Taiji Buckle -->
        <rect x="-42" y="38" width="84" height="22" rx="6" fill="url(#fySilver)" stroke="#080d18" stroke-width="4.6"/>
        <line x1="-29" y1="40" x2="-29" y2="58" stroke="#536478" stroke-width="3"/>
        <line x1="29" y1="40" x2="29" y2="58" stroke="#536478" stroke-width="3"/>
        <!-- Blue Serrated Wing Tabs flanking Buckle (Photo 1 & 2!) -->
        <polygon points="-28,38 -14,34 -12,62 -28,58 -22,48" fill="url(#fyBlue)" stroke="#080d18" stroke-width="3"/>
        <polygon points="28,38 14,34 12,62 28,58 22,48" fill="url(#fyBlue)" stroke="#080d18" stroke-width="3"/>
        <circle cx="0" cy="49" r="15.5" fill="url(#fyGold)" stroke="#080d18" stroke-width="4"/>
        <circle cx="0" cy="49" r="9.5" fill="#f8fafc" stroke="#080d18" stroke-width="2.2"/>
        <path d="M0,39.5 A9.5,9.5 0 0,1 0,58.5 A4.75,4.75 0 0,1 0,49 A4.75,4.75 0 0,0 0,39.5 Z" fill="#111827"/>
      </g>

      <!-- Banded Silver-Black Forearm with 3 Sharp Cobalt-Blue Dorsal Spikes (Photo 1!) -->
      <g id="fy-arm">
        <rect x="-14" y="-6" width="28" height="44" rx="11" fill="url(#fySuit)" stroke="#080d18" stroke-width="4.6"/>
        <rect x="-15" y="1" width="30" height="8" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <rect x="-15" y="13" width="30" height="8" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <rect x="-14" y="25" width="28" height="8" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <!-- 3 Sharp Blue Dorsal Feathers/Spikes -->
        <path d="M12,-4 L26,-16 L18,6 L28,2 L18,18 L26,20 L13,30 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="0" cy="43" r="13" fill="url(#fySuit)" stroke="#080d18" stroke-width="4.5"/>
      </g>

      <!-- Canon Legs: White-Silver Layered Hip Scales + Blue Knee with Yellow Diamond + Banded Shins with Tall White Wing Fins -->
      <g id="fy-leg">
        <path d="M-18,0 L18,0 L16,40 L-16,40 Z" fill="url(#fySuit)" stroke="#080d18" stroke-width="4.6"/>
        <!-- White-Silver Layered Thigh Scale Armor (Photo 1!) -->
        <path d="M-20,0 L-6,6 L-10,16 L-22,12 Z M-21,12 L-8,18 L-12,28 L-23,24 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.8" stroke-linejoin="round"/>
        <!-- Silver-Black Banded Greave -->
        <path d="M-16,36 L16,36 L18,84 L-18,84 Z" fill="url(#fySuit)" stroke="#080d18" stroke-width="4.6"/>
        <rect x="-17" y="45" width="34" height="9" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <rect x="-17" y="58" width="34" height="9" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <rect x="-18" y="71" width="36" height="9" rx="3" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
        <!-- Swept White-Silver Outer Shin Wing Fin (Photo 1 & 4!) -->
        <path d="M-16,38 L-30,28 L-24,52 L-32,54 L-22,78 L-16,80 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Cobalt-Blue Diamond Knee Guard + Bright Yellow Diamond Jewel -->
        <path d="M0,18 L18,34 L0,52 L-18,34 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="3.8" stroke-linejoin="round"/>
        <polygon points="0,24 10,34 0,44 -10,34" fill="url(#fyGold)" stroke="#080d18" stroke-width="2.4"/>
        <!-- Cobalt-Blue Boots with Silver Strap -->
        <path d="M-18,80 L18,80 L27,96 C28,104 21,108 9,108 L-17,108 C-22,108 -23,102 -20,95 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.6"/>
        <path d="M-16,84 L17,84 L20,93 L-17,93 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="2.6"/>
      </g>

      <!-- Canon 风鹰剑 (1:1 Match to Photo 1, 3, 6: Blue-Silver-Gold Gauntlet + Golden Neck + Curved Scimitar Blade!) -->
      <g id="fy-sword">
        <!-- Chunky Blue-Silver-Gold Forearm Gauntlet Housing -->
        <path d="M-20,56 L-24,4 L-12,-24 L14,-24 L24,6 L18,56 L0,64 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.6" stroke-linejoin="round"/>
        <!-- Silver Finger-Rib Guard & Gold Trim on Gauntlet -->
        <path d="M-24,18 L-10,-8 L16,-8 L22,18 L4,30 L-12,30 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="-8,0 8,0 4,14 -4,14" fill="url(#fyGold)" stroke="#080d18" stroke-width="2.4"/>
        <!-- Golden Ornate Hilt Neck -->
        <path d="M-10,-22 L10,-22 L14,-68 L-14,-68 Z" fill="url(#fyGold)" stroke="#080d18" stroke-width="4" stroke-linejoin="round"/>
        <!-- Sleek Slightly Curved Silver-Blue-Gold Scimitar Blade (Photo 3 & 6!) -->
        <path d="M-12,-66 C-18,-108 -10,-152 12,-198 C24,-154 20,-108 14,-66 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M-4,-72 C-8,-108 -2,-146 10,-182 C14,-146 12,-108 6,-72 Z" fill="url(#fyBlue)"/>
        <path d="M0,-76 L4,-148" stroke="#ffd83b" stroke-width="4" stroke-linecap="round"/>
      </g>

      <!-- Canon 风鹰弩 (Blue-Silver-Gold Gauntlet Crossbow!) -->
      <g id="fy-crossbow">
        <path d="M-14,-74 L22,-22 L22,22 L-14,74 L-4,22 L-4,-22 Z" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-10,-60 L16,-18 L16,18 L-10,60 L-2,16 L-2,-16 Z" fill="url(#fySilver)" stroke="#080d18" stroke-width="3.2"/>
        <polyline points="-12,-64 -48,0 -12,64" fill="none" stroke="#85e0ff" stroke-width="5.5" stroke-linecap="round"/>
        <rect x="-14" y="-15" width="68" height="30" rx="8" fill="url(#fyBlue)" stroke="#080d18" stroke-width="4.6"/>
        <line x1="-46" y1="0" x2="88" y2="0" stroke="#e8fbff" stroke-width="7" stroke-linecap="round"/>
        <polygon points="70,-13 106,0 70,13 80,0" fill="#38b2ff" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="16" cy="0" r="9" fill="url(#fyGold)" stroke="#080d18" stroke-width="2.8"/>
      </g>
    </defs>
  `;

  const FENGYING_POSES = {
    idle: `
      <g transform="translate(244,362)">
        <g transform="translate(-24,4) rotate(8)"><use href="#fy-leg"/></g>
        <g transform="translate(24,4) rotate(-8) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-56,-46) rotate(24)"><use href="#fy-arm"/></g>
        <g transform="translate(0,-48)"><use href="#fy-torso"/></g>
        <g transform="translate(56,-44) rotate(-26)">
          <g transform="translate(4,40) rotate(118) scale(0.84)"><use href="#fy-sword"/></g>
          <use href="#fy-arm"/>
        </g>
        <g transform="translate(4,-138) rotate(3) scale(1.06)"><use href="#fy-head"/></g>
      </g>`,
    run: `
      <g transform="translate(252,358)">
        <g transform="translate(-28,-2) rotate(34)"><use href="#fy-leg"/></g>
        <g transform="translate(26,2) rotate(-32) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-52,-46) rotate(68)">
          <g transform="translate(0,42) rotate(130) scale(0.82)"><use href="#fy-sword"/></g>
          <use href="#fy-arm"/>
        </g>
        <g transform="translate(8,-50) rotate(14)"><use href="#fy-torso"/></g>
        <g transform="translate(58,-42) rotate(-42)"><use href="#fy-arm"/></g>
        <g transform="translate(22,-134) rotate(9) scale(1.06)"><use href="#fy-head"/></g>
      </g>`,
    attack: `
      <g transform="translate(226,362)">
        <g transform="translate(-32,2) rotate(24)"><use href="#fy-leg"/></g>
        <g transform="translate(32,4) rotate(-26) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-58,-46) rotate(54)"><use href="#fy-arm"/></g>
        <g transform="translate(8,-48) rotate(14)"><use href="#fy-torso"/></g>
        <g transform="translate(16,-136) rotate(7) scale(1.06)"><use href="#fy-head"/></g>
        <g transform="translate(64,-42) rotate(-72)">
          <g transform="translate(6,44) rotate(168) scale(0.9)"><use href="#fy-sword"/></g>
          <use href="#fy-arm"/>
        </g>
      </g>`,
    bow: `
      <g transform="translate(230,362)">
        <g transform="translate(-28,3) rotate(16)"><use href="#fy-leg"/></g>
        <g transform="translate(28,4) rotate(-18) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-44,-48) rotate(30)"><use href="#fy-arm"/></g>
        <g transform="translate(0,-48) rotate(-3)"><use href="#fy-torso"/></g>
        <g transform="translate(54,-46) rotate(-84)"><use href="#fy-arm"/></g>
        <g transform="translate(108,-46) scale(0.92)"><use href="#fy-crossbow"/></g>
        <g transform="translate(8,-138) rotate(4) scale(1.06)"><use href="#fy-head"/></g>
      </g>`,
    punch: `
      <g transform="translate(224,362)">
        <g transform="translate(-36,0) rotate(32)"><use href="#fy-leg"/></g>
        <g transform="translate(34,4) rotate(-28) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-56,-46) rotate(56)"><use href="#fy-arm"/></g>
        <g transform="translate(12,-48) rotate(16)"><use href="#fy-torso"/></g>
        <g transform="translate(24,-134) rotate(9) scale(1.06)"><use href="#fy-head"/></g>
        <path d="M58,-50 L-24,-78 L14,-52 L-38,-40 L14,-28 L-18,-8 L62,-30 Z" fill="#45b8ff" opacity="0.72"/>
        <g transform="translate(58,-46) rotate(-88)">
          <g transform="translate(4,42) rotate(180) scale(0.88)"><use href="#fy-sword"/></g>
          <use href="#fy-arm"/>
        </g>
      </g>`,
    ult: `
      <g transform="translate(240,362)">
        <g transform="translate(-26,4) rotate(12)"><use href="#fy-leg"/></g>
        <g transform="translate(26,4) rotate(-14) scale(-1,1)"><use href="#fy-leg"/></g>
        <g transform="translate(-58,-42) rotate(18)"><use href="#fy-arm"/></g>
        <g transform="translate(58,-56) rotate(-122)">
          <g transform="translate(4,42) rotate(192) scale(0.88)"><use href="#fy-sword"/></g>
          <use href="#fy-arm"/>
        </g>
        <g transform="translate(0,-50) rotate(-3)"><use href="#fy-torso"/></g>
        <g transform="translate(2,-140) rotate(-3) scale(1.06)"><use href="#fy-head"/></g>
      </g>`
  };

  // =========================================================================
  // 2. 黑犀侠 (1:1 Traced from User's 6 Official Reference Photos 7–12!)
  // - Helmet: Sharp 3-pointed gunmetal-black rhino V-crown + MASSIVE CENTRAL GUNMETAL-SILVER RHINO HORN with tiny silver diamond gem
  //           + SPLIT/STACKED BRIGHT LIME-YELLOW TRIANGULAR EYES (two yellow bands per side!) + dark slatted grille jaw!
  // - Shoulders: ICONIC ASYMMETRIC! Right shoulder (viewer left) is a GIANT TALL BLACK-AND-SILVER SHIELD PAULDRON with TWO CURVED IVORY RHINO HORNS!
  //              Left shoulder (viewer right) is a heavy rounded black-silver armored dome with one ivory horn!
  // - Chest: Glossy jet-black chest with ornate silver trim framing an OCTAGONAL BRIGHT LIME-YELLOW CORE + TWO BRIGHT YELLOW LOWER CHEST VENTS!
  // - Weapons: MASSIVE OPENWORK 3-PRONGED BLACK-SILVER CLAW 流星枪 (with yellow hub core) & TWIN-HORNED RHINO-HEAD 水甲盾!
  // =========================================================================
  const HEIXI_DEFS = `
    <defs>
      <linearGradient id="hxBlack" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#4e5563"/><stop offset="40%" stop-color="#1e222b"/><stop offset="84%" stop-color="#0d1016"/><stop offset="100%" stop-color="#05060a"/>
      </linearGradient>
      <linearGradient id="hxGun" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#a2adbc"/><stop offset="45%" stop-color="#5a6373"/><stop offset="88%" stop-color="#272c36"/><stop offset="100%" stop-color="#141820"/>
      </linearGradient>
      <linearGradient id="hxSilver" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#e3eaf2"/><stop offset="75%" stop-color="#9ca8b8"/><stop offset="100%" stop-color="#5d6878"/>
      </linearGradient>
      <linearGradient id="hxIvory" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#fffff0"/><stop offset="45%" stop-color="#ebe2a8"/><stop offset="88%" stop-color="#b8aa64"/><stop offset="100%" stop-color="#6e6538"/>
      </linearGradient>
      <linearGradient id="hxYellow" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#ffffad"/><stop offset="40%" stop-color="#e8eb38"/><stop offset="85%" stop-color="#b8a812"/><stop offset="100%" stop-color="#706205"/>
      </linearGradient>

      <!-- Canon 黑犀侠 Helmet (exact match to Photos 7, 10, 12!) -->
      <g id="hx-head">
        <!-- Gunmetal Inner Dome -->
        <ellipse cx="0" cy="-8" rx="64" ry="58" fill="url(#hxGun)" stroke="#07090f" stroke-width="5.5"/>
        <!-- Slatted Dark Gunmetal Grille Mouth & Silver Chin (Photo 12!) -->
        <path d="M-46,20 L-36,56 L-12,68 L12,68 L36,56 L46,20 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-30,36 L-24,58 M-16,40 L-12,62 M16,40 L12,62 M30,36 L24,58" stroke="#9aa8ba" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M-16,54 L0,60 L16,54 L10,69 L0,72 L-10,69 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3.6"/>
        <!-- ICONIC SHARP 3-POINTED DARK GUNMETAL-BLACK V-CROWN MASK (Photo 10 & 12!) -->
        <path d="
          M-78,-58 L-28,-32 L0,-46 L28,-32 L78,-58
          L60,12 L46,38 L0,54 L-46,38 L-60,12
          Z"
          fill="url(#hxBlack)" stroke="#07090f" stroke-width="5.2" stroke-linejoin="round"/>
        <!-- Subtle metallic bevel along flared V-ears -->
        <path d="M-72,-52 L-30,-28 L-54,10 Z" fill="url(#hxGun)" opacity="0.72"/>
        <path d="M72,-52 L30,-28 L54,10 Z" fill="url(#hxGun)" opacity="0.72"/>
        <!-- ICONIC SPLIT / STACKED BRIGHT LIME-YELLOW TRIANGULAR RHINO EYES (Photo 10 & 12!) -->
        <!-- Upper yellow eye wedges -->
        <polygon points="-58,-18 -20,-34 -14,-6 -50,-4" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3.4" stroke-linejoin="round"/>
        <polygon points="58,-18 20,-34 14,-6 50,-4" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Lower yellow eye wedges separated by black bar -->
        <polygon points="-50,4 -14,2 -10,24 -40,22" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3.4" stroke-linejoin="round"/>
        <polygon points="50,4 14,2 10,24 40,22" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- ICONIC MASSIVE WIDE CENTRAL GUNMETAL-SILVER RHINO HORN-CREST (Photo 10 & 12!) -->
        <path d="M-24,-34 L0,-118 L24,-34 L14,16 L0,42 L-14,16 Z" fill="url(#hxGun)" stroke="#07090f" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-10,-36 L0,-104 L10,-36 L6,12 L0,30 L-6,12 Z" fill="url(#hxSilver)" opacity="0.58"/>
        <!-- Crisp Silver-White Center Forehead Diamond Gem (Photo 10 & 12!) -->
        <polygon points="0,-54 9,-36 0,-18 -9,-36" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3.2"/>
      </g>

      <!-- Canon 黑犀侠 Heavy Torso + ICONIC ASYMMETRIC GIANT TWIN-HORNED RIGHT SHIELD PAULDRON! -->
      <g id="hx-torso">
        <path d="M-46,-36 L46,-36 L38,52 L-38,52 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="5.2" stroke-linejoin="round"/>

        <!-- RIGHT SHOULDER (viewer left): COLOSSAL TALL SHIELD-LIKE BLACK-SILVER PAULDRON WITH TWO CURVED IVORY RHINO HORNS (Photo 7, 11, 12!) -->
        <g transform="translate(-62,-16)">
          <!-- Massive Outward-Up Curved Ivory Rhino Horn! -->
          <path d="M-24,-2 C-58,-12 -82,-36 -86,-66 C-62,-44 -42,-32 -14,-24 Z" fill="url(#hxIvory)" stroke="#07090f" stroke-width="4.8" stroke-linejoin="round"/>
          <!-- Upper Secondary Ivory Rhino Horn! -->
          <path d="M-12,-30 L-22,-72 L6,-36 Z" fill="url(#hxIvory)" stroke="#07090f" stroke-width="4.4" stroke-linejoin="round"/>
          <!-- Tall Blocky Angular Black-and-Silver Shield Pauldron -->
          <path d="M-32,-38 L22,-42 L26,22 L-18,38 L-38,16 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="5.2" stroke-linejoin="round"/>
          <!-- Crisp Thick Metallic Silver Outer Shield Rim -->
          <path d="M-26,-32 L16,-35 L18,16 L-14,30 L-30,12 Z" fill="none" stroke="url(#hxSilver)" stroke-width="5.5" stroke-linejoin="round"/>
          <!-- Glowing Yellow Vent Slit inside Right Shoulder -->
          <polygon points="-22,0 -6,-8 -4,12 -18,16" fill="url(#hxYellow)" stroke="#07090f" stroke-width="2.4"/>
        </g>

        <!-- LEFT SHOULDER (viewer right): Heavy Rounded Black-Silver Layered Dome + Single Ivory Horn (Photo 7, 10, 12!) -->
        <g transform="translate(60,-16)">
          <path d="M12,-24 L30,-56 L28,-14 Z" fill="url(#hxIvory)" stroke="#07090f" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M-20,-26 C10,-34 36,-16 32,14 C22,30 -2,30 -22,20 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-14,-18 C8,-24 26,-10 24,10 L-12,12 Z" fill="url(#hxSilver)" opacity="0.45"/>
        </g>

        <!-- Glossy Jet-Black Chest Armor + Silver Lower Rib Trim -->
        <path d="M-38,-34 L38,-34 L34,26 L0,38 L-34,26 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-36,4 L-12,18 L0,24 L12,18 L36,4 L30,24 L0,36 L-30,24 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3.6" stroke-linejoin="round"/>
        <!-- Ornate Silver Scrollwork accents flanking chest core -->
        <path d="M-24,-14 C-30,-4 -26,4 -16,4 M24,-14 C30,-4 26,4 16,4" fill="none" stroke="#dce5f0" stroke-width="3" stroke-linecap="round"/>
        <!-- ICONIC OCTAGONAL SILVER-RIMMED BRIGHT LIME-YELLOW CHEST CORE (Photo 7, 9, 12!) -->
        <polygon points="-10,-22 10,-22 20,-10 20,6 10,16 -10,16 -20,6 -20,-10" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="-7,-15 7,-15 13,-7 13,3 7,10 -7,10 -13,3 -13,-7" fill="url(#hxYellow)" stroke="#07090f" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- TWO SYMMETRIC BRIGHT LIME-YELLOW LOWER CHEST VENTS (Photo 7, 8, 9, 12!) -->
        <polygon points="-28,6 -12,12 -14,24 -28,18" fill="url(#hxYellow)" stroke="#07090f" stroke-width="2.4"/>
        <polygon points="28,6 12,12 14,24 28,18" fill="url(#hxYellow)" stroke="#07090f" stroke-width="2.4"/>

        <!-- Canon Silver Qiankun Belt + Yellow Circular Buckle & Side Dial (Photo 7 & 10!) -->
        <rect x="-44" y="38" width="88" height="22" rx="6" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4.8"/>
        <line x1="-29" y1="40" x2="-29" y2="58" stroke="#475569" stroke-width="3"/>
        <line x1="29" y1="40" x2="29" y2="58" stroke="#475569" stroke-width="3"/>
        <rect x="-49" y="42" width="11" height="14" rx="3" fill="url(#hxBlack)" stroke="#07090f" stroke-width="3"/>
        <rect x="38" y="42" width="11" height="14" rx="3" fill="url(#hxBlack)" stroke="#07090f" stroke-width="3"/>
        <circle cx="43.5" cy="49" r="3.5" fill="url(#hxYellow)"/>
        <circle cx="0" cy="49" r="16" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4"/>
        <circle cx="0" cy="49" r="11.5" fill="url(#hxYellow)" stroke="#07090f" stroke-width="2.5"/>
        <circle cx="0" cy="49" r="6" fill="#181c24"/>
      </g>

      <!-- Heavy Silver-Black Banded Forearm with Sharp Black Dorsal Fin Blades (Photo 10 & 12!) -->
      <g id="hx-arm">
        <rect x="-15" y="-6" width="30" height="44" rx="11" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.8"/>
        <rect x="-16" y="1" width="32" height="9" rx="3" fill="url(#hxSilver)" stroke="#07090f" stroke-width="2.8"/>
        <rect x="-16" y="14" width="32" height="9" rx="3" fill="url(#hxSilver)" stroke="#07090f" stroke-width="2.8"/>
        <rect x="-15" y="26" width="30" height="8" rx="3" fill="url(#hxSilver)" stroke="#07090f" stroke-width="2.8"/>
        <path d="M13,2 L28,10 L17,20 L27,28 L14,34 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="0" cy="43" r="13.5" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.6"/>
      </g>

      <!-- Heavy Jet-Black & Silver Greaves with Outer Silver Fin Blades (Photo 8 & 11!) -->
      <g id="hx-leg">
        <path d="M-19,0 L19,0 L17,40 L-17,40 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.8"/>
        <path d="M-18,36 L18,36 L20,84 L-20,84 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.8"/>
        <rect x="-19" y="45" width="38" height="10" rx="3" fill="url(#hxSilver)" stroke="#07090f" stroke-width="2.8"/>
        <rect x="-19" y="60" width="38" height="10" rx="3" fill="url(#hxSilver)" stroke="#07090f" stroke-width="2.8"/>
        <path d="M-18,40 L-30,30 L-24,54 L-30,60 L-20,80 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="0" cy="34" r="13" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3.8"/>
        <circle cx="0" cy="34" r="6" fill="url(#hxBlack)"/>
        <path d="M-20,80 L20,80 L29,96 C30,105 22,109 10,109 L-19,109 C-24,109 -25,102 -22,95 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4.8"/>
        <path d="M-16,94 L24,94 L25,104 L-18,104 Z" fill="url(#hxBlack)"/>
      </g>

      <!-- Canon MASSIVE OPENWORK 3-PRONGED 流星枪 (1:1 Match to Photos 8, 9, 11!) -->
      <g id="hx-lance">
        <!-- Long Gleaming Metallic Silver Polearm Shaft -->
        <rect x="-5" y="-82" width="10" height="218" rx="4" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4"/>
        <rect x="-7" y="-22" width="14" height="36" rx="4" fill="url(#hxBlack)" stroke="#07090f" stroke-width="3"/>
        <!-- Sweeping Left & Right Mechanical Silver-Black Outer Claw Prongs (Photo 8, 9, 11!) -->
        <path d="M-16,-78 C-46,-98 -54,-138 -36,-184 C-32,-148 -24,-118 -8,-98 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M-16,-84 C-38,-102 -44,-132 -32,-162 C-28,-138 -22,-114 -10,-96 Z" fill="url(#hxBlack)"/>
        <path d="M16,-78 C46,-98 54,-138 36,-184 C32,-148 24,-118 8,-98 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M16,-84 C38,-102 44,-132 32,-162 C28,-138 22,-114 10,-96 Z" fill="url(#hxBlack)"/>
        <!-- Central Openwork Diamond/Trident Spearhead -->
        <path d="M-22,-94 L0,-206 L22,-94 L12,-76 L-12,-76 Z" fill="url(#hxSilver)" stroke="#07090f" stroke-width="4.6" stroke-linejoin="round"/>
        <polygon points="-10,-106 0,-172 10,-106 0,-94" fill="#141822" stroke="#07090f" stroke-width="3"/>
        <!-- Hexagonal Black-Silver Hub with Glowing Yellow Core -->
        <polygon points="-26,-78 0,-96 26,-78 18,-56 -18,-56" fill="url(#hxBlack)" stroke="#07090f" stroke-width="4.4" stroke-linejoin="round"/>
        <circle cx="0" cy="-76" r="10.5" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3"/>
        <polygon points="-9,128 9,128 0,154" fill="url(#hxBlack)" stroke="#07090f" stroke-width="3.6"/>
      </g>

      <!-- Canon ARM-MOUNTED RHINO-HEAD 水甲盾 (Refined 1:1 from Photo 10: clean symmetric geometric black-silver shield + forward-curving ivory rhino horn!) -->
      <g id="hx-shield">
        <!-- Rear secondary ivory horn pointing up-forward -->
        <path d="M-8,-46 L10,-80 L20,-42 Z" fill="url(#hxIvory)" stroke="#07090f" stroke-width="4.2" stroke-linejoin="round"/>
        <!-- Main sturdy curved ivory rhino horn thrusting cleanly FORWARD-OUTWARD (+X, -Y) toward enemy! -->
        <path d="M12,-24 C44,-38 66,-60 78,-88 C74,-52 62,-18 36,12 Z" fill="url(#hxIvory)" stroke="#07090f" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M22,-20 C46,-32 62,-48 72,-72 C64,-44 54,-18 36,2 Z" fill="#ffffff" opacity="0.55"/>
        <!-- Clean Bold Geometric Black-and-Silver Rhino Shield Body (tightly arm-mounted!) -->
        <path d="M-42,-44 L14,-54 L50,-22 L44,36 L4,66 L-38,44 L-48,-6 Z" fill="url(#hxBlack)" stroke="#07090f" stroke-width="5.2" stroke-linejoin="round"/>
        <!-- Crisp Thick Metallic Silver Outer Shield Frame & Center Ridge -->
        <path d="M-34,-36 L12,-44 L40,-18 L36,30 L4,54 L-30,36 L-38,-4 Z" fill="none" stroke="url(#hxSilver)" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M-24,-12 L14,-22 L32,-4 L26,24 L0,36 L-24,22 Z" fill="url(#hxGun)" stroke="#07090f" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Iconic Glowing Yellow Rhino-Shield Crystal & Silver Side Bolt -->
        <polygon points="-10,-6 18,-12 22,12 -4,18" fill="url(#hxYellow)" stroke="#07090f" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="-26" cy="-16" r="7.5" fill="url(#hxSilver)" stroke="#07090f" stroke-width="3"/>
        <circle cx="-26" cy="-16" r="3" fill="#181c24"/>
      </g>
    </defs>
  `;

  const HEIXI_POSES = {
    idle: `
      <g transform="translate(242,362)">
        <g transform="translate(-26,4) rotate(6)"><use href="#hx-leg"/></g>
        <g transform="translate(26,4) rotate(-6) scale(-1,1)"><use href="#hx-leg"/></g>
        <g transform="translate(-60,-44) rotate(22)"><use href="#hx-arm"/></g>
        <g transform="translate(0,-48)"><use href="#hx-torso"/></g>
        <g transform="translate(60,-42) rotate(-22)">
          <g transform="translate(4,40) rotate(24) scale(0.82)"><use href="#hx-lance"/></g>
          <use href="#hx-arm"/>
        </g>
        <g transform="translate(2,-148) rotate(2) scale(1.06)"><use href="#hx-head"/></g>
      </g>`,
    run: `
      <g transform="translate(250,358)">
        <g transform="translate(-28,-2) rotate(28)"><use href="#hx-leg"/></g>
        <g transform="translate(26,2) rotate(-26) scale(-1,1)"><use href="#hx-leg"/></g>
        <g transform="translate(-56,-44) rotate(58)">
          <g transform="translate(0,40) rotate(32) scale(0.8)"><use href="#hx-lance"/></g>
          <use href="#hx-arm"/>
        </g>
        <g transform="translate(8,-50) rotate(11)"><use href="#hx-torso"/></g>
        <g transform="translate(60,-40) rotate(-38)"><use href="#hx-arm"/></g>
        <g transform="translate(20,-144) rotate(7) scale(1.06)"><use href="#hx-head"/></g>
      </g>`,
    attack: `
      <g transform="translate(212,366)">
        <!-- Wide dynamic lunging stance -->
        <g transform="translate(-40,4) rotate(26)"><use href="#hx-leg"/></g>
        <g transform="translate(36,6) rotate(-28) scale(-1,1)"><use href="#hx-leg"/></g>
        <!-- Rear support arm gripping spear shaft -->
        <g transform="translate(-42,-42) rotate(-52)"><use href="#hx-arm"/></g>
        <!-- Forward-pitched armored torso -->
        <g transform="translate(12,-46) rotate(17)"><use href="#hx-torso"/></g>
        <g transform="translate(24,-142) rotate(10) scale(1.06)"><use href="#hx-head"/></g>
        <!-- Leveled horizontal Meteor Spear thrusting straight forward (+X) with gleaming hydro tip! -->
        <g transform="translate(96,-34) rotate(90) scale(0.92)"><use href="#hx-lance"/></g>
        <path d="M180,-34 L276,-48 L296,-34 L276,-20 Z" fill="#45c8ff" opacity="0.62"/>
        <path d="M204,-34 L284,-40 L298,-34 L284,-28 Z" fill="#ffffad" opacity="0.86"/>
        <!-- Lead arm thrusting forward along shaft -->
        <g transform="translate(56,-42) rotate(-84)"><use href="#hx-arm"/></g>
      </g>`,
    bow: `
      <g transform="translate(230,362)">
        <g transform="translate(-28,3) rotate(12)"><use href="#hx-leg"/></g>
        <g transform="translate(28,4) rotate(-14) scale(-1,1)"><use href="#hx-leg"/></g>
        <g transform="translate(-56,-44) rotate(22)"><use href="#hx-arm"/></g>
        <g transform="translate(0,-48) rotate(-3)"><use href="#hx-torso"/></g>
        <g transform="translate(54,-44) rotate(-62)"><use href="#hx-arm"/></g>
        <g transform="translate(80,-32) scale(0.9)"><use href="#hx-shield"/></g>
        <g transform="translate(4,-148) rotate(3) scale(1.06)"><use href="#hx-head"/></g>
      </g>`,
    punch: `
      <g transform="translate(198,370)">
        <!-- Iconic TV-Drama Two-Handed Meteor Spear Charging Lunge (压低重心、双手平举流星枪直刺冲锋!) -->
        <g transform="translate(-52,6) rotate(36)"><use href="#hx-leg"/></g>
        <g transform="translate(38,10) rotate(-34) scale(-1,1)"><use href="#hx-leg"/></g>
        <!-- Hydro slipstream ribbons rushing back off armor -->
        <path d="M40,-68 L-74,-86 L-18,-56 L-96,-44 L-16,-30 L-70,-6 L48,-24 Z" fill="#38b6ff" opacity="0.56"/>
        <path d="M56,-56 L-42,-66 L4,-44 L-58,-34 L12,-24 L62,-32 Z" fill="#e8fbff" opacity="0.72"/>
        <!-- Rear arm braced tightly on back grip of spear -->
        <g transform="translate(-32,-38) rotate(-68)"><use href="#hx-arm"/></g>
        <!-- Low aggressive charging torso & focused rhino helmet -->
        <g transform="translate(16,-42) rotate(25)"><use href="#hx-torso"/></g>
        <g transform="translate(34,-134) rotate(15) scale(1.06)"><use href="#hx-head"/></g>
        <!-- Horizontal leveled Meteor Spear protruding boldly forward + spiraling hydro-drill tip cone -->
        <g transform="translate(106,-30) rotate(90) scale(0.98)"><use href="#hx-lance"/></g>
        <path d="M170,-58 C222,-54 274,-42 308,-30 C274,-18 222,-6 170,-2 C196,-18 196,-42 170,-58 Z" fill="#45c8ff" opacity="0.74"/>
        <path d="M196,-44 C236,-40 278,-35 312,-30 C278,-25 236,-20 196,-16 C214,-24 214,-36 196,-44 Z" fill="#ffffc2" opacity="0.9"/>
        <ellipse cx="222" cy="-30" rx="14" ry="34" fill="none" stroke="#e8fbff" stroke-width="4" opacity="0.82"/>
        <ellipse cx="256" cy="-30" rx="10" ry="24" fill="none" stroke="#ffe866" stroke-width="3.5" opacity="0.88"/>
        <!-- Front gauntlet locked onto fore-shaft -->
        <g transform="translate(62,-36) rotate(-86)"><use href="#hx-arm"/></g>
      </g>`,
    ult: `
      <g transform="translate(226,364)">
        <!-- Heroic Meteor Spear Raised Charge Pose before 狂瀑扎 Lunge! -->
        <g transform="translate(-32,4) rotate(18)"><use href="#hx-leg"/></g>
        <g transform="translate(30,6) rotate(-18) scale(-1,1)"><use href="#hx-leg"/></g>
        <g transform="translate(-52,-42) rotate(-42)"><use href="#hx-arm"/></g>
        <g transform="translate(4,-48) rotate(8)"><use href="#hx-torso"/></g>
        <g transform="translate(10,-148) rotate(4) scale(1.06)"><use href="#hx-head"/></g>
        <!-- Spear held high-forward diagonally charging golden-water energy -->
        <g transform="translate(76,-64) rotate(56) scale(0.94)"><use href="#hx-lance"/></g>
        <g transform="translate(58,-50) rotate(-112)"><use href="#hx-arm"/></g>
      </g>`
  };

  function buildSvg(defs, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${defs}${body}</svg>`;
  }

  function createThemedSealCard(T, char, palette) {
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
    ctx.strokeStyle = 'rgba(240, 250, 255, 0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(30, 30, 196, 324, 14); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = palette[3]; ctx.shadowBlur = 24;
    ctx.font = '900 156px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(char, 128, 202);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createThemedFloorSeal(T, char, strokeMain, strokeSub, fillCenter) {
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

  function buildExtraSprites(T, svgToTexture) {
    const fengying = {};
    const heixi = {};
    for (const pose of ['idle', 'run', 'attack', 'bow', 'punch', 'ult']) {
      fengying[pose] = svgToTexture(buildSvg(FENGYING_DEFS, FENGYING_POSES[pose]), 512).tex;
      heixi[pose] = svgToTexture(buildSvg(HEIXI_DEFS, HEIXI_POSES[pose]), 512).tex;
    }
    const sealCards = {
      fengying: createThemedSealCard(T, '刺', ['rgba(42,164,255,0.76)', 'rgba(18,92,196,0.62)', 'rgba(72,216,255,0.8)', '#8ae4ff']),
      heixi:    createThemedSealCard(T, '扎', ['rgba(56,168,255,0.76)', 'rgba(20,76,178,0.64)', 'rgba(92,208,255,0.8)', '#8ae0ff'])
    };
    const floorSeals = {
      fengying: createThemedFloorSeal(T, '木', 'rgba(54,196,255,0.9)', 'rgba(196,242,255,0.85)', 'rgba(20,120,210,0.26)'),
      heixi:    createThemedFloorSeal(T, '水', 'rgba(66,184,255,0.92)', 'rgba(196,238,255,0.85)', 'rgba(24,96,198,0.28)')
    };
    return { fengying, heixi, sealCards, floorSeals };
  }

  // =========================================================================
  // 血脉试炼 · 暗紫幻影涂装（风鹰 / 黑犀）
  // 复用原版 DEFS + POSES，仅把复眼 / 发光件 / 招式特效换成暗紫色并叠加暗紫幻影气场
  // =========================================================================
  const FENGYING_PHANTOM_SWAPS = [
    ['#ff5e66', '#d8b4fe'], ['#e81522', '#9333ea'], ['#9e0712', '#5b21b6'], ['#5c0309', '#2e1065'], // 复眼渐变 → 暗紫
    ['#ffc2c7', '#e9d5ff'], ['#8ad0ff', '#c4b5fd'], ['#45b8ff', '#a855f7'], ['#85e0ff', '#d8b4fe'],
    ['#e8fbff', '#f3e8ff'], ['#38b2ff', '#c084fc']
  ];
  const HEIXI_PHANTOM_SWAPS = [
    ['#ffffad', '#e9d5ff'], ['#e8eb38', '#a855f7'], ['#b8a812', '#7e22ce'], ['#706205', '#3b0764'], // 复眼/胸核黄 → 暗紫
    ['#45c8ff', '#a855f7'], ['#38b6ff', '#9333ea'], ['#e8fbff', '#f3e8ff'], ['#ffffc2', '#f3e8ff'], ['#ffe866', '#d8b4fe']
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
  function buildPhantomSprites(T, svgToTexture) {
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
      fengying: make(FENGYING_DEFS, FENGYING_POSES, FENGYING_PHANTOM_SWAPS),
      heixi: make(HEIXI_DEFS, HEIXI_POSES, HEIXI_PHANTOM_SWAPS)
    };
    return phantomCache;
  }

  window.ArmorRoster = { HEROES, buildExtraSprites, buildPhantomSprites, FENGYING_DEFS, FENGYING_POSES, HEIXI_DEFS, HEIXI_POSES };
})();
