(() => {
  'use strict';

  // =========================================================================
  // 帝皇侠（五行终极光之铠甲） + 神山老人（云海虚拟练武场宗师）
  // 严格对照官方皮套图（帝皇侠_全身皮套照 / 头胸装甲特写 / 帝皇战戟姿态）
  // 与剧照（神山老人_半身剧照 / 虚影显现），与 sprites.js 炎龙 2.5 头身精确对齐！
  // =========================================================================
  const EMPEROR_HERO = {
    id: 'emperor',
    name: '帝皇侠',
    shortTitle: '终极光之帝皇铠甲',
    emblem: '皇',
    element: 'light',
    tagline: '终极 · 极光剑 / 极光盾 / 五圣必杀',
    accentColor: '#e6b43c',
    glowColor: '#fff08a',
    slashColor: '#ffd84a',
    slashCore: '#ffffff',
    afterimageColor: '#ffe066',
    ultChar: '皇',
    floorChar: '光',
    ultName: '五 圣 必 杀',
    maxHp: 180,
    speed: 6.2,
    attackCd: 0.27,
    reach: 4.8,
    dashCd: 1.7,
    energyGainMult: 1.15,
    skills: {
      dash: { name: '光影折跃', sub: '极光瞬移', detail: 'Space · 金雷极光瞬移穿透敌群并清路径弹幕' },
      e:    { name: '极光盾', sub: '吸弹反击', detail: 'E / 右键 · 展开金光太极盾吸收弹幕并反击五行剑气' },
      q:    { name: '五行必杀', sub: '五铠轮换', detail: 'Q · 轮换发动封魔斩/穿风刺/狂瀑扎/裂地劈/震雷削破招' },
      ult:  { name: '五圣必杀', sub: '终极封印', detail: 'R · 时停五行符门，召唤帝皇光龙贯杀封印' }
    }
  };

  // Shared SVG Material Defs & 1:1 Official-Suit Chibi Parts (same coordinate rig as Yanlong!)
  const EMP_DEFS = `
    <defs>
      <linearGradient id="empGold" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#fff8cc"/>
        <stop offset="32%" stop-color="#ecd06a"/>
        <stop offset="70%" stop-color="#c49526"/>
        <stop offset="100%" stop-color="#76510b"/>
      </linearGradient>
      <linearGradient id="empGoldDeep" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#f2d675"/>
        <stop offset="50%" stop-color="#b6851c"/>
        <stop offset="100%" stop-color="#5e3d06"/>
      </linearGradient>
      <linearGradient id="empSilver" x1="0.12" y1="0" x2="0.88" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="30%" stop-color="#e8eff6"/>
        <stop offset="72%" stop-color="#adbac8"/>
        <stop offset="100%" stop-color="#6b7888"/>
      </linearGradient>
      <linearGradient id="empBlade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="38%" stop-color="#fff6cc"/>
        <stop offset="78%" stop-color="#cfa034"/>
        <stop offset="100%" stop-color="#7a5610"/>
      </linearGradient>
      <linearGradient id="empVisor" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ff5252"/>
        <stop offset="36%" stop-color="#d6111e"/>
        <stop offset="78%" stop-color="#870610"/>
        <stop offset="100%" stop-color="#400207"/>
      </linearGradient>
      <radialGradient id="empRuby" cx="35%" cy="32%" r="68%">
        <stop offset="0%" stop-color="#ffb8b8"/>
        <stop offset="30%" stop-color="#f01b29"/>
        <stop offset="75%" stop-color="#9c0812"/>
        <stop offset="100%" stop-color="#4d0207"/>
      </radialGradient>
      <linearGradient id="empSuit" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2c323e"/>
        <stop offset="52%" stop-color="#141820"/>
        <stop offset="100%" stop-color="#080a0f"/>
      </linearGradient>

      <!-- 帝皇侠头盔：高光银白主盔 + 双弧上扬皇耳 + 金色火焰额冠 + 锐利猩红复眼 + 金银锯齿护腮下颌 -->
      <g id="em-head">
        <!-- Base helmet shell -->
        <ellipse cx="0" cy="0" rx="72" ry="66" fill="url(#empSilver)" stroke="#090e18" stroke-width="5.6"/>
        <!-- Twin sculpted curved royal ear-crest wings (iconic Emperor silhouette!) -->
        <path d="M-56,-24 C-72,-54 -64,-96 -34,-110 C-24,-96 -16,-78 -14,-56 C-28,-54 -40,-44 -56,-24 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-49,-34 C-58,-56 -53,-84 -35,-96 C-28,-84 -24,-70 -24,-55 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="2.6"/>
        <path d="M56,-24 C72,-54 64,-96 34,-110 C24,-96 16,-78 14,-56 C28,-54 40,-44 56,-24 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M49,-34 C58,-56 53,-84 35,-96 C28,-84 24,-70 24,-55 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="2.6"/>
        <!-- Central forehead silver-gold crown ridge -->
        <path d="M-16,-68 L-7,-88 L0,-76 L7,-88 L16,-68 L14,-22 L0,-14 L-14,-22 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.4" stroke-linejoin="round"/>
        <!-- Golden flame-wing forehead ornament + tiny crimson brow jewel -->
        <path d="M-44,-36 L-18,-26 L0,-44 L18,-26 L44,-36 L28,-16 L0,-24 L-28,-16 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <polygon points="0,-38 5,-28 0,-21 -5,-28" fill="url(#empRuby)" stroke="#090e18" stroke-width="2"/>
        <!-- Sculpted silver-gold cheek blades -->
        <path d="M-74,-6 L-82,16 L-64,34 L-48,46 L-36,36 L-50,18 L-58,-2 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M-70,0 L-73,14 L-58,28 L-51,20 L-58,8 Z" fill="url(#empGold)"/>
        <path d="M74,-6 L82,16 L64,34 L48,46 L36,36 L50,18 L58,-2 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M70,0 L73,14 L58,28 L51,20 L58,8 Z" fill="url(#empGold)"/>
        <!-- Jagged gold visor bezel -->
        <path d="M-66,-18 L-34,-12 L-16,-24 L0,-12 L16,-24 L34,-12 L66,-18 L56,12 L42,26 L20,34 L0,42 L-20,34 L-42,26 L-56,12 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="4.6" stroke-linejoin="round"/>
        <!-- Iconic Deep Crimson Jagged Visor -->
        <path d="M-55,-11 L-30,-7 L-14,-16 L0,-6 L14,-16 L30,-7 L55,-11 L46,10 L32,21 L14,27 L0,34 L-14,27 L-32,21 L-46,10 Z" fill="url(#empVisor)" stroke="#2a0308" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Specular visor sheen -->
        <path d="M-42,-5 L-20,-4 L-12,8 L-34,11 Z" fill="#ff9494" opacity="0.52"/>
        <path d="M22,-5 L44,-5 L36,8 L18,9 Z" fill="#ff9494" opacity="0.42"/>
        <path d="M-36,-1 L-24,-1 L-26,4 L-38,4 Z" fill="#ffffff" opacity="0.72"/>
        <!-- Lower silver-gold jaw & sharp chin guard -->
        <path d="M-42,28 L-24,56 L0,67 L24,56 L42,28 L24,40 L0,47 L-24,40 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M-24,42 L0,50 L24,42 L15,63 L0,69 L-15,63 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3.6" stroke-linejoin="round"/>
        <line x1="-10" y1="53" x2="-6" y2="62" stroke="#090e18" stroke-width="2.4"/>
        <line x1="10" y1="53" x2="6" y2="62" stroke="#090e18" stroke-width="2.4"/>
      </g>

      <!-- 帝皇侠躯干：高耸银金双背翼领甲 + 狮首獠牙金肩甲 + 金银浮雕胸甲 + 黑曜底衣 + 五行太极乾坤腰带 -->
      <g id="em-torso">
        <!-- Iconic tall sweeping silver-gold back collar wings rising behind shoulders! -->
        <path d="M-34,-34 L-94,-118 L-68,-64 L-84,-52 L-50,-22 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-44,-44 L-82,-100 L-62,-62 L-48,-36 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="2.4"/>
        <path d="M34,-34 L94,-118 L68,-64 L84,-52 L50,-22 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M44,-44 L82,-100 L62,-62 L48,-36 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="2.4"/>

        <!-- Black obsidian undersuit torso -->
        <path d="M-44,-36 L44,-36 L36,54 L-36,54 Z" fill="url(#empSuit)" stroke="#090e18" stroke-width="5.2" stroke-linejoin="round"/>

        <!-- Left Lion/Beast-Head Golden Pauldron (with red eye + silver fangs!) -->
        <g transform="translate(-62, -16)">
          <path d="M22,-22 L-16,-24 L-34,-2 L-22,20 L-6,12 L4,22 L20,10 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="4.6" stroke-linejoin="round"/>
          <path d="M16,-16 L-10,-16 L-24,-2 L-4,2 L16,-6 Z" fill="url(#empGoldDeep)"/>
          <!-- Fierce crimson beast eye -->
          <polygon points="-16,-8 -4,-13 -2,-6 -14,-2" fill="url(#empRuby)" stroke="#090e18" stroke-width="2"/>
          <!-- Silver fangs under jaw -->
          <path d="M-24,4 L-16,18 L-9,8 L-1,18 L8,6 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3" stroke-linejoin="round"/>
        </g>
        <!-- Right Lion/Beast-Head Golden Pauldron -->
        <g transform="translate(62, -16) scale(-1, 1)">
          <path d="M22,-22 L-16,-24 L-34,-2 L-22,20 L-6,12 L4,22 L20,10 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="4.6" stroke-linejoin="round"/>
          <path d="M16,-16 L-10,-16 L-24,-2 L-4,2 L16,-6 Z" fill="url(#empGoldDeep)"/>
          <polygon points="-16,-8 -4,-13 -2,-6 -14,-2" fill="url(#empRuby)" stroke="#090e18" stroke-width="2"/>
          <path d="M-24,4 L-16,18 L-9,8 L-1,18 L8,6 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3" stroke-linejoin="round"/>
        </g>

        <!-- Sculpted Champagne-Gold & Silver Breastplate -->
        <path d="M-46,-34 L-14,-24 L0,-34 L14,-24 L46,-34 L38,16 L0,32 L-38,16 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <!-- Ornate Silver Wing Ribbing across chest -->
        <path d="M-46,-28 L-20,-16 L-6,6 L-22,18 L-40,6 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M46,-28 L20,-16 L6,6 L22,18 L40,6 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M-32,12 L0,24 L32,12 L24,27 L0,37 L-24,27 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Central Gold Filigree Crest + Subtle Chest Core -->
        <path d="M0,-24 L8,0 L0,18 L-8,0 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6"/>
        <circle cx="0" cy="-2" r="7.5" fill="url(#empRuby)" stroke="#090e18" stroke-width="2.4"/>

        <!-- Five-Element Taiji Emperor Belt (exact match to official belt!) -->
        <rect x="-42" y="38" width="84" height="22" rx="6" fill="url(#empGold)" stroke="#090e18" stroke-width="4.6"/>
        <rect x="-34" y="42" width="14" height="14" rx="3" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.4"/>
        <rect x="20" y="42" width="14" height="14" rx="3" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.4"/>
        <!-- Pentagonal Five-Element Buckle Ring + Black/White Taiji Core -->
        <polygon points="0,28 19,38 14,62 -14,62 -19,38" fill="url(#empSilver)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="0" cy="48" r="11" fill="#f8fafc" stroke="#090e18" stroke-width="2.6"/>
        <path d="M0,37 A11,11 0 0,1 0,59 A5.5,5.5 0 0,1 0,48 A5.5,5.5 0 0,0 0,37 Z" fill="#111827"/>
        <circle cx="0" cy="42.5" r="2" fill="#111827"/>
        <circle cx="0" cy="53.5" r="2" fill="#f8fafc"/>
        <!-- 5 Element Gems around buckle -->
        <circle cx="0" cy="33" r="3.4" fill="#ef4444" stroke="#090e18" stroke-width="1.5"/>
        <circle cx="-13" cy="42" r="3.4" fill="#38bdf8" stroke="#090e18" stroke-width="1.5"/>
        <circle cx="13" cy="42" r="3.4" fill="#22c55e" stroke="#090e18" stroke-width="1.5"/>
        <circle cx="-9" cy="57" r="3.4" fill="#facc15" stroke="#090e18" stroke-width="1.5"/>
        <circle cx="9" cy="57" r="3.4" fill="#e2e8f0" stroke="#090e18" stroke-width="1.5"/>
      </g>

      <!-- 帝皇侠手臂：黑曜护臂 + 银金环纹护腕 + 锐利翼鳍 -->
      <g id="em-arm">
        <rect x="-15" y="-6" width="30" height="44" rx="12" fill="url(#empSuit)" stroke="#090e18" stroke-width="4.6"/>
        <rect x="-16" y="2" width="32" height="8" rx="3" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6"/>
        <rect x="-16" y="14" width="32" height="8" rx="3" fill="url(#empGold)" stroke="#090e18" stroke-width="2.6"/>
        <rect x="-15" y="26" width="30" height="8" rx="3" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6"/>
        <path d="M13,-2 L27,-12 L22,12 L26,24 L14,32 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="0" cy="43" r="13.5" fill="url(#empSuit)" stroke="#090e18" stroke-width="4.6"/>
        <path d="M-8,38 L8,38 L7,44 L-7,44 Z" fill="url(#empSilver)"/>
      </g>

      <!-- 帝皇侠护腿：无缝衔接腰部 + 金色胯甲 + 标志性黑白太极圆膝甲 + 金银护胫与战靴！ -->
      <g id="em-leg">
        <!-- Upper thigh (black obsidian + golden outer hip guard) -->
        <path d="M-19,0 L19,0 L17,40 L-17,40 Z" fill="url(#empSuit)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-22,2 L-7,6 L-10,32 L-23,24 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Lower shin + gold-silver royal greaves -->
        <path d="M-17,36 L17,36 L19,84 L-19,84 Z" fill="url(#empSuit)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-19,44 L19,44 L17,82 L-17,82 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M-14,48 L0,56 L14,48 L10,78 L0,72 L-10,78 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="0" cy="62" r="3.5" fill="url(#empRuby)" stroke="#090e18" stroke-width="1.6"/>
        <!-- Iconic Black-and-White Taiji Knee Guard with Silver Wing Fins! -->
        <path d="M-22,30 L-12,26 L-12,44 L-22,40 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6"/>
        <path d="M22,30 L12,26 L12,44 L22,40 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6"/>
        <circle cx="0" cy="35" r="13.5" fill="url(#empGold)" stroke="#090e18" stroke-width="3.6"/>
        <circle cx="0" cy="35" r="9.6" fill="#ffffff" stroke="#090e18" stroke-width="2.2"/>
        <path d="M0,25.4 A9.6,9.6 0 0,1 0,44.6 A4.8,4.8 0 0,1 0,35 A4.8,4.8 0 0,0 0,25.4 Z" fill="#111827"/>
        <circle cx="0" cy="30.2" r="1.8" fill="#111827"/>
        <circle cx="0" cy="39.8" r="1.8" fill="#ffffff"/>
        <!-- Golden armored boot with pointed silver toe-fin -->
        <path d="M-19,80 L19,80 L29,96 C30,104 22,108 10,108 L-18,108 C-23,108 -24,102 -21,95 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M-17,84 L17,84 L20,93 L-18,93 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.4"/>
        <polygon points="18,91 30,86 27,99 16,99" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.6" stroke-linejoin="round"/>
      </g>

      <!-- 极光剑 (Aurora Sword): 红宝石圆核 + 弯月双翼银金剑格 + 雕花金刃倒钩剑尖！ -->
      <g id="em-sword">
        <!-- Pommel & grip -->
        <rect x="-7" y="10" width="14" height="44" rx="5" fill="#1b202c" stroke="#090e18" stroke-width="4"/>
        <circle cx="0" cy="58" r="7" fill="url(#empRuby)" stroke="#090e18" stroke-width="3"/>
        <!-- Swept crescent silver-gold crossguard -->
        <path d="M-46,-2 C-28,-12 -14,-18 0,-18 C14,-18 28,-12 46,-2 C28,8 14,14 0,16 C-14,14 -28,8 -46,-2 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M-38,0 C-22,10 -12,16 0,24 C12,16 22,10 38,0 L24,4 L0,10 L-24,4 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3"/>
        <!-- Notched broad golden-silver blade -->
        <path d="M-16,-18 L-26,-36 L-12,-46 L-16,-116 L-24,-128 L-10,-152 L0,-184 L10,-152 L24,-128 L16,-116 L12,-46 L26,-36 L16,-18 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-10,-26 L-10,-118 L-15,-128 L0,-172 L15,-128 L10,-118 L10,-26 Z" fill="url(#empBlade)" stroke="#090e18" stroke-width="2.6"/>
        <line x1="0" y1="-34" x2="0" y2="-156" stroke="#ffffff" stroke-width="3" opacity="0.85"/>
        <circle cx="0" cy="-136" r="5.5" fill="#ffffff" stroke="#090e18" stroke-width="2.2"/>
        <!-- Central Large Glowing Ruby Core -->
        <circle cx="0" cy="-2" r="14" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.6"/>
        <circle cx="0" cy="-2" r="10" fill="url(#empRuby)" stroke="#090e18" stroke-width="2.4"/>
        <ellipse cx="-3" cy="-5" rx="3.2" ry="2" fill="#ffffff" opacity="0.82"/>
      </g>

      <!-- 极光盾 (Aurora Shield): 翼形金银兽面盾 + 中央红宝石圆核 + 双红眼 + 底部双银弯刃！ -->
      <g id="em-shield">
        <!-- Outer sculpted silver-gold shield body with twin lower crescent blades -->
        <path d="M0,-62 L32,-44 L52,-54 L46,-14 L58,6 L42,26 L56,56 L22,70 L10,44 L0,52 L-10,44 L-22,70 L-56,56 L-42,26 L-58,6 L-46,-14 L-52,-54 L-32,-44 Z" fill="url(#empSilver)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M0,-50 L28,-34 L38,-14 L42,14 L26,44 L0,38 L-26,44 L-42,14 L-38,-14 L-28,-34 Z" fill="url(#empGold)" stroke="#090e18" stroke-width="3.4" stroke-linejoin="round"/>
        <!-- Twin Fierce Red Shield Visor-Eyes -->
        <polygon points="-34,-6 -12,-10 -10,4 -30,8" fill="url(#empVisor)" stroke="#090e18" stroke-width="2.4"/>
        <polygon points="34,-6 12,-10 10,4 30,8" fill="url(#empVisor)" stroke="#090e18" stroke-width="2.4"/>
        <!-- Vertical silver spine -->
        <rect x="-8" y="4" width="16" height="36" rx="4" fill="url(#empSilver)" stroke="#090e18" stroke-width="2.8"/>
        <!-- Central Large Ruby Gem -->
        <circle cx="0" cy="-12" r="15" fill="url(#empSilver)" stroke="#090e18" stroke-width="3.6"/>
        <circle cx="0" cy="-12" r="10.5" fill="url(#empRuby)" stroke="#090e18" stroke-width="2.2"/>
        <ellipse cx="-3" cy="-15" rx="3.4" ry="2.2" fill="#ffffff" opacity="0.82"/>
      </g>

      <!-- 帝皇战戟 (Emperor Halberd): 极光剑+极光盾合体神戟！ -->
      <g id="em-halberd">
        <rect x="-6" y="-20" width="12" height="165" rx="5" fill="url(#empGoldDeep)" stroke="#090e18" stroke-width="4.4"/>
        <g transform="translate(0, -18) scale(0.95)"><use href="#em-sword"/></g>
        <g transform="translate(0, -12) scale(0.76)"><use href="#em-shield"/></g>
      </g>
    </defs>
  `;

  // Exact Yanlong 512x512 rig coordinates so legs, torso, arms & head connect tightly with foot baseline at y = 472!
  const EMP_POSE_BODIES = {
    idle: `
      <g transform="translate(244, 362) scale(1.0)">
        <g transform="translate(-24, 4) rotate(7)"><use href="#em-leg"/></g>
        <g transform="translate(24, 4) rotate(-8) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-58, -46) rotate(22)">
          <use href="#em-arm"/>
          <g transform="translate(-14, 24) rotate(-14) scale(0.74)"><use href="#em-shield"/></g>
        </g>
        <g transform="translate(0, -48)"><use href="#em-torso"/></g>
        <g transform="translate(58, -44) rotate(-26)">
          <g transform="translate(8, 40) rotate(32) scale(0.86)"><use href="#em-sword"/></g>
          <use href="#em-arm"/>
        </g>
        <g transform="translate(3, -148) rotate(2) scale(0.92)"><use href="#em-head"/></g>
      </g>
    `,
    run: `
      <g transform="translate(252, 358) scale(1.0)">
        <g transform="translate(-28, -2) rotate(32)"><use href="#em-leg"/></g>
        <g transform="translate(26, 2) rotate(-30) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-52, -46) rotate(66)">
          <g transform="translate(-6, 42) rotate(18) scale(0.82)"><use href="#em-sword"/></g>
          <use href="#em-arm"/>
        </g>
        <g transform="translate(8, -50) rotate(12)"><use href="#em-torso"/></g>
        <g transform="translate(58, -42) rotate(-40)">
          <use href="#em-arm"/>
          <g transform="translate(10, 26) rotate(16) scale(0.7)"><use href="#em-shield"/></g>
        </g>
        <g transform="translate(22, -144) rotate(8) scale(0.92)"><use href="#em-head"/></g>
      </g>
    `,
    attack: `
      <g transform="translate(226, 362) scale(1.0)">
        <g transform="translate(-32, 2) rotate(22)"><use href="#em-leg"/></g>
        <g transform="translate(32, 4) rotate(-24) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-58, -46) rotate(48)">
          <use href="#em-arm"/>
          <g transform="translate(-14, 24) rotate(-18) scale(0.7)"><use href="#em-shield"/></g>
        </g>
        <g transform="translate(8, -48) rotate(13)"><use href="#em-torso"/></g>
        <g transform="translate(16, -146) rotate(7) scale(0.92)"><use href="#em-head"/></g>
        <g transform="translate(66, -42) rotate(-66)">
          <g transform="translate(12, 42) rotate(48) scale(0.92)"><use href="#em-sword"/></g>
          <use href="#em-arm"/>
        </g>
      </g>
    `,
    bow: `
      <g transform="translate(242, 362) scale(1.0)">
        <g transform="translate(-26, 4) rotate(14)"><use href="#em-leg"/></g>
        <g transform="translate(26, 4) rotate(-16) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-56, -46) rotate(24)">
          <g transform="translate(-8, 40) rotate(-24) scale(0.8)"><use href="#em-sword"/></g>
          <use href="#em-arm"/>
        </g>
        <g transform="translate(0, -48) rotate(-3)"><use href="#em-torso"/></g>
        <g transform="translate(4, -148) rotate(-2) scale(0.92)"><use href="#em-head"/></g>
        <g transform="translate(54, -44) rotate(-78)">
          <use href="#em-arm"/>
          <g transform="translate(12, 44) rotate(76) scale(1.05)"><use href="#em-shield"/></g>
        </g>
      </g>
    `,
    punch: `
      <g transform="translate(230, 362) scale(1.0)">
        <g transform="translate(-30, 3) rotate(20)"><use href="#em-leg"/></g>
        <g transform="translate(30, 4) rotate(-22) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-54, -46) rotate(36)">
          <use href="#em-arm"/>
          <g transform="translate(-14, 24) rotate(-18) scale(0.76)"><use href="#em-shield"/></g>
        </g>
        <g transform="translate(8, -48) rotate(12)"><use href="#em-torso"/></g>
        <g transform="translate(16, -146) rotate(6) scale(0.92)"><use href="#em-head"/></g>
        <g transform="translate(64, -46) rotate(-78)">
          <g transform="translate(12, 42) rotate(54) scale(1.06)"><use href="#em-sword"/></g>
          <use href="#em-arm"/>
        </g>
      </g>
    `,
    ult: `
      <g transform="translate(242, 362) scale(1.0)">
        <circle cx="14" cy="-68" r="145" fill="none" stroke="#ffe066" stroke-width="5" stroke-dasharray="18 10" opacity="0.65"/>
        <g transform="translate(-26, 4) rotate(12)"><use href="#em-leg"/></g>
        <g transform="translate(26, 4) rotate(-14) scale(-1,1)"><use href="#em-leg"/></g>
        <g transform="translate(-58, -44) rotate(26)">
          <use href="#em-arm"/>
          <g transform="translate(-14, 24) rotate(-18) scale(0.76)"><use href="#em-shield"/></g>
        </g>
        <g transform="translate(58, -56) rotate(-122)">
          <g transform="translate(8, 42) rotate(120) scale(0.92)"><use href="#em-halberd"/></g>
          <use href="#em-arm"/>
        </g>
        <g transform="translate(0, -50) rotate(-3)"><use href="#em-torso"/></g>
        <g transform="translate(2, -150) rotate(-3) scale(0.92)"><use href="#em-head"/></g>
      </g>
    `
  };

  function empPose(pose) {
    return EMP_POSE_BODIES[pose] || EMP_POSE_BODIES.idle;
  }

  // =========================================================================
  // 神山老人（严格对照 2009 原作剧照：银白束发道冠 + 垂肩白发 + 长白须眉 +
  // 纯白绣云纹广袖汉服道袍 + 玉带 + 淡金云气太极光环，同风格 2.5 头身精绘！）
  // =========================================================================
  function shenshanMasterSvg(mode = 'idle') {
    const isWindup = mode === 'windup';
    const isWeak = mode === 'weakened';
    const auraColor = isWindup ? '#fde047' : isWeak ? '#93c5fd' : '#e0f2fe';
    const poseRightArm = isWindup
      ? 'translate(48, 224) rotate(-72)'
      : isWeak
        ? 'translate(44, 246) rotate(-16)'
        : 'translate(48, 232) rotate(-42)';
    const poseLeftArm = isWindup
      ? 'translate(-48, 224) rotate(72)'
      : isWeak
        ? 'translate(-44, 246) rotate(16)'
        : 'translate(-48, 236) rotate(24)';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
      <defs>
        <radialGradient id="ssAura" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="${auraColor}" stop-opacity="0.48"/>
          <stop offset="60%" stop-color="#bae6fd" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="ssRobe" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="48%" stop-color="#f1f5f9"/>
          <stop offset="84%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
        <linearGradient id="ssRobeShade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e2e8f0"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
        <linearGradient id="ssHair" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#dbe4ef"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
        <linearGradient id="ssSkin" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#fbe4d0"/>
          <stop offset="68%" stop-color="#e4ba98"/>
          <stop offset="100%" stop-color="#c4906c"/>
        </linearGradient>
        <linearGradient id="ssGoldTrim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fef3c7"/>
          <stop offset="50%" stop-color="#e6b84c"/>
          <stop offset="100%" stop-color="#9a6b15"/>
        </linearGradient>
      </defs>

      <!-- Soft ethereal cloud halo & floating Taiji ring behind Master Shenshan -->
      <circle cx="256" cy="242" r="204" fill="url(#ssAura)"/>
      <g transform="translate(256, 206)" opacity="${isWindup ? 0.92 : 0.62}">
        <circle cx="0" cy="0" r="142" fill="none" stroke="url(#ssGoldTrim)" stroke-width="5" stroke-dasharray="22 12"/>
        <circle cx="0" cy="0" r="118" fill="none" stroke="#e0f2fe" stroke-width="3" opacity="0.72"/>
      </g>

      <!-- Cloud mist wisps at feet (floating immortal stance!) -->
      <g opacity="0.82">
        <path d="M132,452 C156,432 204,432 232,444 C264,428 318,430 348,448 C374,442 396,456 382,470 C334,480 184,480 138,468 C122,464 122,456 132,452 Z" fill="#e2effa" stroke="#1e293b" stroke-width="3.6"/>
        <path d="M168,458 C206,446 298,446 344,458" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
      </g>

      <!-- Flowing back white hair strands behind shoulders -->
      <path d="M192,160 C172,210 166,274 178,314 L212,298 L216,176 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="4.4" stroke-linejoin="round"/>
      <path d="M320,160 C340,210 346,274 334,314 L300,298 L296,176 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="4.4" stroke-linejoin="round"/>

      <!-- Main Flowing Pure-White Hanfu Daoist Robe (with gold cloud-brocade trim!) -->
      <g>
        <!-- Outer wide robe skirt -->
        <path d="M196,232 L316,232 L350,446 C310,462 202,462 162,446 Z" fill="url(#ssRobe)" stroke="#0f172a" stroke-width="5.2" stroke-linejoin="round"/>
        <!-- Subtle folded robe pleat shading -->
        <path d="M214,322 L192,448 L224,452 L236,326 Z" fill="url(#ssRobeShade)" opacity="0.55"/>
        <path d="M298,322 L320,448 L288,452 L276,326 Z" fill="url(#ssRobeShade)" opacity="0.55"/>
        <!-- Crossed-collar embroidered lapel (right-over-left Hanfu!) -->
        <path d="M210,224 L256,282 L302,224 L318,242 L262,318 L244,318 L194,242 Z" fill="#ffffff" stroke="#0f172a" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M216,226 L256,276 L296,226" fill="none" stroke="url(#ssGoldTrim)" stroke-width="5.5" stroke-linecap="round"/>
        <!-- Jade-gold sash belt with hanging silk ribbon & Taiji medallion -->
        <rect x="200" y="302" width="112" height="22" rx="7" fill="url(#ssGoldTrim)" stroke="#0f172a" stroke-width="4.2"/>
        <path d="M242,324 L270,324 L276,436 L256,448 L236,436 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
        <line x1="256" y1="330" x2="256" y2="438" stroke="url(#ssGoldTrim)" stroke-width="3.4"/>
        <circle cx="256" cy="313" r="14" fill="#ffffff" stroke="#0f172a" stroke-width="3.4"/>
        <path d="M256,299 A14,14 0 0,1 256,327 A7,7 0 0,1 256,313 A7,7 0 0,0 256,299 Z" fill="#0f172a"/>
        <circle cx="256" cy="306" r="2.2" fill="#0f172a"/>
        <circle cx="256" cy="320" r="2.2" fill="#ffffff"/>
      </g>

      <!-- Left Wide-Sleeve Martial Arm -->
      <g transform="translate(256, 0)">
        <g transform="${poseLeftArm}">
          <path d="M-24,-10 L18,-10 L26,48 C6,64 -20,66 -38,52 Z" fill="url(#ssRobe)" stroke="#0f172a" stroke-width="4.6" stroke-linejoin="round"/>
          <path d="M-34,44 C-16,56 4,56 22,42" fill="none" stroke="url(#ssGoldTrim)" stroke-width="4.2"/>
          <circle cx="-6" cy="58" r="13" fill="url(#ssSkin)" stroke="#0f172a" stroke-width="4"/>
        </g>
        <!-- Right Wide-Sleeve Martial Arm (casting Taiji palm!) -->
        <g transform="${poseRightArm}">
          <path d="M-18,-10 L24,-10 L38,52 C20,66 -6,64 -26,48 Z" fill="url(#ssRobe)" stroke="#0f172a" stroke-width="4.6" stroke-linejoin="round"/>
          <path d="M-22,42 C-4,56 16,56 34,44" fill="none" stroke="url(#ssGoldTrim)" stroke-width="4.2"/>
          <circle cx="6" cy="58" r="13" fill="url(#ssSkin)" stroke="#0f172a" stroke-width="4"/>
          ${isWindup ? '<circle cx="6" cy="64" r="26" fill="#fde047" opacity="0.45"/><circle cx="6" cy="64" r="14" fill="#ffffff" opacity="0.8"/>' : ''}
        </g>
      </g>

      <!-- Master Shenshan Head: Silver-White Braided Topknot, Serene Wise Face, Flowing Long White Beard! -->
      <g transform="translate(256, 152)">
        <!-- Silver topknot bun + braided headband crown -->
        <circle cx="0" cy="-76" r="22" fill="url(#ssHair)" stroke="#0f172a" stroke-width="4.6"/>
        <path d="M-14,-74 L14,-74 L10,-62 L-10,-62 Z" fill="url(#ssGoldTrim)" stroke="#0f172a" stroke-width="3"/>
        <ellipse cx="0" cy="-12" rx="64" ry="60" fill="url(#ssHair)" stroke="#0f172a" stroke-width="5"/>
        <!-- Face -->
        <path d="M-48,-24 C-48,-54 48,-54 48,-24 L46,16 C44,44 20,56 0,58 C-20,56 -44,44 -46,16 Z" fill="url(#ssSkin)" stroke="#0f172a" stroke-width="4.6"/>
        <!-- Braided silver forehead hairline -->
        <path d="M-54,-26 C-34,-54 34,-54 54,-26 C34,-38 -34,-38 -54,-26 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="3.6"/>
        <!-- Long sweeping white eyebrows -->
        <path d="M-36,-10 C-24,-18 -12,-14 -6,-8" fill="none" stroke="#f8fafc" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M36,-10 C24,-18 12,-14 6,-8" fill="none" stroke="#f8fafc" stroke-width="6.5" stroke-linecap="round"/>
        <!-- Wise focused eyes -->
        ${isWeak
          ? '<path d="M-28,2 Q-18,8 -10,2" fill="none" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/><path d="M10,2 Q18,8 28,2" fill="none" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>'
          : `<ellipse cx="-20" cy="2" rx="7.5" ry="5.5" fill="#ffffff" stroke="#0f172a" stroke-width="2.6"/><circle cx="-19" cy="2" r="3.6" fill="#0f172a"/><circle cx="-21" cy="0.5" r="1.3" fill="#ffffff"/>
             <ellipse cx="20" cy="2" rx="7.5" ry="5.5" fill="#ffffff" stroke="#0f172a" stroke-width="2.6"/><circle cx="19" cy="2" r="3.6" fill="#0f172a"/><circle cx="17" cy="0.5" r="1.3" fill="#ffffff"/>`
        }
        <!-- Nose hint -->
        <path d="M0,2 L-3,14 L4,16" fill="none" stroke="#a67252" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Iconic Flowing Silver-White Mustache & Long Wise Beard -->
        <path d="M-30,26 C-16,18 16,18 30,26 C36,48 28,88 0,104 C-28,88 -36,48 -30,26 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="4.4" stroke-linejoin="round"/>
        <path d="M-26,26 C-12,20 12,20 26,26 C18,34 8,32 0,28 C-8,32 -18,34 -26,26 Z" fill="#ffffff" stroke="#0f172a" stroke-width="2.6"/>
        <path d="M-10,44 C-12,64 -8,82 0,94 M10,44 C12,64 8,82 0,94" fill="none" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <!-- Flowing side temple locks -->
        <path d="M-50,-14 C-58,18 -56,52 -46,72 L-34,54 C-40,34 -42,10 -40,-10 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="3.6"/>
        <path d="M50,-14 C58,18 56,52 46,72 L34,54 C40,34 42,10 40,-10 Z" fill="url(#ssHair)" stroke="#0f172a" stroke-width="3.6"/>
      </g>
    </svg>`;
  }

  function createEmperorSealCard(T) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 384;
    const ctx = canvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 256, 384);
    bg.addColorStop(0, '#fff7c2');
    bg.addColorStop(0.5, '#e8b632');
    bg.addColorStop(1, '#7c4e06');
    ctx.fillStyle = bg;
    ctx.fillRect(10, 10, 236, 364);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, 224, 352);
    ctx.strokeStyle = '#9e0e18';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 204, 332);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffd94a';
    ctx.shadowBlur = 24;
    ctx.font = '900 132px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('皇', 128, 174);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4a2602';
    ctx.font = '900 22px "Microsoft YaHei UI",sans-serif';
    ctx.fillText('帝 皇 降 魔 斩', 128, 306);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createEmperorFloorSeal(T) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256, 256);
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.96)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 236, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 206, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 238, 146, 0.34)';
    ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffd94a'; ctx.shadowBlur = 22;
    ctx.font = '900 120px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('皇', 0, 8);
    const chars = ['金', '木', '水', '火', '土'];
    const elemCols = ['#ffe066', '#36dfa0', '#42b8ff', '#ff5238', '#f5a623'];
    ctx.font = '900 38px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      const rx = Math.cos(a) * 168, ry = Math.sin(a) * 168;
      ctx.save();
      ctx.fillStyle = elemCols[i];
      ctx.shadowColor = elemCols[i];
      ctx.shadowBlur = 18;
      ctx.fillText(chars[i], rx, ry);
      ctx.restore();
    }
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function buildEmperorSprites(T, svgToTexture) {
    const emperor = {};
    let idleSvg = '';
    for (const pose of ['idle', 'run', 'attack', 'bow', 'punch', 'ult']) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${EMP_DEFS}${empPose(pose)}</svg>`;
      if (pose === 'idle') idleSvg = svg;
      emperor[pose] = svgToTexture(svg, 512).tex;
    }
    const shenshanMaster = {
      idle: svgToTexture(shenshanMasterSvg('idle'), 512).tex,
      windup: svgToTexture(shenshanMasterSvg('windup'), 512).tex,
      weakened: svgToTexture(shenshanMasterSvg('weakened'), 512).tex
    };
    return {
      emperor,
      emperorArt: idleSvg,
      shenshanMaster,
      sealCard: createEmperorSealCard(T),
      floorSeal: createEmperorFloorSeal(T),
      masterThumb: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(shenshanMasterSvg('idle'))
    };
  }

  if (window.ArmorRoster && window.ArmorRoster.HEROES) {
    window.ArmorRoster.HEROES.emperor = EMPEROR_HERO;
  }

  window.ArmorEmperor = { EMPEROR_HERO, buildEmperorSprites, shenshanMasterSvg };
})();
