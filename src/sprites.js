(() => {
  'use strict';

  const T = window.THREE;
  if (!T) throw new Error('YanlongSprites requires window.THREE');

  // Shared SVG material definitions & reusable Yanlong 2.5-head chibi armor parts
  // Strictly grounded in zoom/yanlong-reference.jpg, zoom/ref_head1.png, zoom/real1.jpg, zoom/u1.png
  const YANLONG_DEFS = `
    <defs>
      <linearGradient id="helmetMetal" x1="0.2" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#c3d0de"/>
        <stop offset="36%" stop-color="#7a8798"/>
        <stop offset="78%" stop-color="#434d5b"/>
        <stop offset="100%" stop-color="#2a323e"/>
      </linearGradient>
      <linearGradient id="silverPlate" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="30%" stop-color="#e8f0f8"/>
        <stop offset="68%" stop-color="#b2c0cf"/>
        <stop offset="100%" stop-color="#788698"/>
      </linearGradient>
      <linearGradient id="silverBlade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="42%" stop-color="#eaf3fc"/>
        <stop offset="82%" stop-color="#9db0c5"/>
        <stop offset="100%" stop-color="#65758a"/>
      </linearGradient>
      <linearGradient id="redArmor" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ff4d4d"/>
        <stop offset="40%" stop-color="#e01e28"/>
        <stop offset="84%" stop-color="#a61019"/>
        <stop offset="100%" stop-color="#6e0810"/>
      </linearGradient>
      <linearGradient id="redBright" x1="0" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ff645b"/>
        <stop offset="50%" stop-color="#e6222c"/>
        <stop offset="100%" stop-color="#9e0e18"/>
      </linearGradient>
      <linearGradient id="visorBlue" x1="0.15" y1="0" x2="0.82" y2="1">
        <stop offset="0%" stop-color="#7ae6ff"/>
        <stop offset="22%" stop-color="#1e84ff"/>
        <stop offset="62%" stop-color="#0b3cd8"/>
        <stop offset="100%" stop-color="#051a78"/>
      </linearGradient>
      <radialGradient id="goldCore" cx="38%" cy="34%" r="65%">
        <stop offset="0%" stop-color="#fffad0"/>
        <stop offset="35%" stop-color="#ffd23f"/>
        <stop offset="76%" stop-color="#f29a13"/>
        <stop offset="100%" stop-color="#b55904"/>
      </radialGradient>
      <linearGradient id="goldRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff0a6"/>
        <stop offset="50%" stop-color="#ebb026"/>
        <stop offset="100%" stop-color="#9c600b"/>
      </linearGradient>
      <linearGradient id="suitDark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#303744"/>
        <stop offset="55%" stop-color="#181c25"/>
        <stop offset="100%" stop-color="#0c0f15"/>
      </linearGradient>

      <g id="yh-head">
        <ellipse cx="-2" cy="-2" rx="76" ry="70" fill="url(#helmetMetal)" stroke="#090e18" stroke-width="6"/>
        <path d="M-74,-10 L-82,14 L-66,34 L-56,16 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M68,-12 L80,10 L66,32 L56,14 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-67,-26 C-76,-8 -72,12 -58,28 L-48,18 C-56,6 -58,-10 -54,-22 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="3.6"/>
        <path d="M63,-28 C72,-10 70,12 58,28 L49,18 C57,6 57,-10 52,-22 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="3.6"/>
        <path d="M-36,-54 L-56,-106 L-40,-98 L-22,-58 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-43,-85 L-53,-102 L-44,-97 L-37,-80 Z" fill="url(#redBright)"/>
        <path d="M36,-54 L60,-110 L44,-100 L22,-58 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M44,-86 L56,-105 L46,-98 L37,-80 Z" fill="url(#redBright)"/>
        <path d="M-34,-49 C-38,-35 -31,-24 -22,-22 C-22,-31 -19,-39 -26,-53 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M34,-49 C38,-35 31,-24 22,-22 C22,-31 19,-39 26,-53 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M-11,-74 L0,-87 L12,-74 L10,-18 L0,-10 L-10,-18 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-4,-70 L0,-80 L5,-70 L4,-22 L0,-17 L-4,-22 Z" fill="#ffffff" opacity="0.68"/>
        <path d="M-48,26 L-32,58 L-10,67 L16,67 L38,56 L50,26 L36,36 L14,48 L-10,48 L-34,36 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-18,46 L3,52 L22,46 L15,67 L3,71 L-11,67 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M-33,44 L-20,55 L-23,60 L-36,48 Z" fill="#18202c"/>
        <path d="M35,43 L22,55 L26,60 L38,48 Z" fill="#18202c"/>
        <path d="M-86,-28 L-52,-18 L-45,-38 L-24,-18 L-14,-36 L2,-15 L18,-36 L28,-18 L49,-38 L56,-18 L90,-28 L72,-1 L82,11 L60,18 L52,32 L32,35 L18,48 L2,54 L-14,48 L-28,35 L-48,32 L-56,18 L-78,11 L-68,-1 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="5.2" stroke-linejoin="round"/>
        <path d="M-64,-12 L-40,-8 L-32,-20 L-15,-7 L2,-19 L19,-7 L36,-20 L44,-8 L68,-12 L56,10 L41,24 L20,32 L2,43 L-16,32 L-37,24 L-52,10 Z" fill="url(#visorBlue)" stroke="#07123a" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M-47,-6 L-28,-5 L-16,12 L-36,16 Z" fill="#8eeaff" opacity="0.52"/>
        <path d="M-12,-4 L2,-13 L18,-3 L8,18 L-6,14 Z" fill="#52b8ff" opacity="0.34"/>
        <path d="M26,-7 L52,-6 L43,10 L23,12 Z" fill="#8be8ff" opacity="0.4"/>
        <path d="M-40,-1 L-24,-1 L-28,6 L-42,6 Z" fill="#ffffff" opacity="0.78"/>
        <path d="M31,-2 L46,-2 L43,4 L29,4 Z" fill="#ffffff" opacity="0.58"/>
        <path d="M-46,-48 C-26,-66 26,-66 46,-48" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" opacity="0.48"/>
      </g>

      <g id="yh-blade">
        <rect x="-10" y="-26" width="12" height="52" rx="5" fill="#1e2430" stroke="#090e18" stroke-width="4.2"/>
        <line x1="-8" y1="-12" x2="0" y2="-12" stroke="#b9c6d6" stroke-width="2.5"/>
        <line x1="-8" y1="0" x2="0" y2="0" stroke="#b9c6d6" stroke-width="2.5"/>
        <line x1="-8" y1="12" x2="0" y2="12" stroke="#b9c6d6" stroke-width="2.5"/>
        <path d="M10,-26 C34,-66 36,-116 -24,-166 C6,-118 14,-74 -4,-28 Z" fill="url(#silverBlade)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M4,-34 C20,-68 20,-106 -14,-146 C4,-110 8,-74 -2,-36 Z" fill="url(#redBright)" opacity="0.94"/>
        <path d="M12,-58 C18,-80 14,-104 -2,-128" fill="none" stroke="#ffe066" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M10,26 C34,66 36,116 -24,166 C6,118 14,74 -4,28 Z" fill="url(#silverBlade)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M4,34 C20,68 20,106 -14,146 C4,110 8,74 -2,36 Z" fill="url(#redBright)" opacity="0.94"/>
        <path d="M12,58 C18,80 14,104 -2,128" fill="none" stroke="#ffe066" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M-2,-46 L22,-32 L34,0 L22,32 L-2,46 L6,22 L12,0 L6,-22 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M4,-32 L18,-22 L25,0 L18,22 L4,32 L10,14 L13,0 L10,-14 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <ellipse cx="19" cy="0" rx="8" ry="11" fill="url(#goldCore)" stroke="#090e18" stroke-width="3"/>
        <circle cx="15" cy="-21" r="4.2" fill="url(#goldCore)" stroke="#090e18" stroke-width="2.2"/>
        <circle cx="15" cy="21" r="4.2" fill="url(#goldCore)" stroke="#090e18" stroke-width="2.2"/>
      </g>

      <g id="yh-arm">
        <rect x="-15" y="-6" width="30" height="44" rx="12" fill="url(#suitDark)" stroke="#090e18" stroke-width="4.8"/>
        <rect x="-16" y="1" width="32" height="8" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <rect x="-16" y="13" width="32" height="8" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <rect x="-15" y="25" width="30" height="8" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <path d="M13,0 L24,6 L19,14 L25,20 L18,28 L12,32 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="0" cy="43" r="13.5" fill="url(#suitDark)" stroke="#090e18" stroke-width="4.8"/>
        <path d="M-8,38 L8,38 L7,44 L-7,44 Z" fill="url(#silverPlate)"/>
      </g>

      <g id="yh-leg">
        <path d="M-19,0 L19,0 L17,40 L-17,40 Z" fill="url(#suitDark)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-19,4 L-8,8 L-10,32 L-19,28 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <path d="M-18,10 L-11,13 L-12,26 L-18,24 Z" fill="url(#redBright)"/>
        <path d="M-17,36 L17,36 L19,84 L-19,84 Z" fill="url(#suitDark)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <rect x="-18" y="45" width="36" height="9" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <rect x="-18" y="58" width="36" height="9" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <rect x="-19" y="71" width="38" height="9" rx="3" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <path d="M-18,44 L-27,51 L-21,60 L-27,68 L-19,78 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M0,21 L18,34 L0,50 L-18,34 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="0" cy="35" r="9" fill="url(#goldCore)" stroke="#090e18" stroke-width="2.8"/>
        <path d="M-19,80 L19,80 L28,96 C29,104 22,108 10,108 L-18,108 C-23,108 -24,102 -21,95 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-17,84 L18,84 L21,93 L-18,93 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.8"/>
        <path d="M12,95 L25,95 L26,102 L12,102 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.4"/>
      </g>

      <g id="yh-torso">
        <path d="M-44,-36 L44,-36 L36,52 L-36,52 Z" fill="url(#suitDark)" stroke="#090e18" stroke-width="5.2" stroke-linejoin="round"/>
        <g transform="translate(-58,-20)">
          <path d="M4,-6 L-34,-54 L-2,-30 L20,-8 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-8,-22 L-28,-46 L-6,-30 Z" fill="url(#redBright)"/>
          <path d="M-28,6 C-28,-18 -6,-28 18,-22 L20,16 C2,22 -20,20 -28,6 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
          <ellipse cx="-6" cy="6" rx="12" ry="11" fill="#252c38" stroke="#090e18" stroke-width="3"/>
          <path d="M-22,-10 L-6,-18 L8,-8 L-8,-1 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.6"/>
          <path d="M-26,4 L-14,12 L-16,19 L-28,12 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.4"/>
        </g>
        <g transform="translate(58,-20) scale(-1,1)">
          <path d="M4,-6 L-34,-54 L-2,-30 L20,-8 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M-8,-22 L-28,-46 L-6,-30 Z" fill="url(#redBright)"/>
          <path d="M-28,6 C-28,-18 -6,-28 18,-22 L20,16 C2,22 -20,20 -28,6 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
          <ellipse cx="-6" cy="6" rx="12" ry="11" fill="#252c38" stroke="#090e18" stroke-width="3"/>
          <path d="M-22,-10 L-6,-18 L8,-8 L-8,-1 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.6"/>
          <path d="M-26,4 L-14,12 L-16,19 L-28,12 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="2.4"/>
        </g>
        <path d="M-34,-34 L34,-34 L28,20 L0,36 L-28,20 Z" fill="url(#redArmor)" stroke="#090e18" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M-54,-46 L-30,-22 L-12,2 L-24,22 L-46,8 L-42,-16 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M54,-46 L30,-22 L12,2 L24,22 L46,8 L42,-16 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.2" stroke-linejoin="round"/>
        <path d="M-36,8 L-12,18 L0,24 L12,18 L36,8 L28,24 L0,35 L-28,24 Z" fill="url(#silverPlate)" stroke="#090e18" stroke-width="3.8" stroke-linejoin="round"/>
        <circle cx="0" cy="4" r="19.5" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.2"/>
        <circle cx="0" cy="4" r="13.8" fill="url(#goldCore)" stroke="#090e18" stroke-width="2.8"/>
        <ellipse cx="-4" cy="-1" rx="4.5" ry="2.8" fill="#ffffff" opacity="0.85"/>
        <rect x="-42" y="38" width="84" height="22" rx="6" fill="url(#silverPlate)" stroke="#090e18" stroke-width="4.8"/>
        <line x1="-29" y1="40" x2="-29" y2="58" stroke="#475569" stroke-width="3"/>
        <line x1="-21" y1="40" x2="-21" y2="58" stroke="#475569" stroke-width="3"/>
        <line x1="21" y1="40" x2="21" y2="58" stroke="#475569" stroke-width="3"/>
        <line x1="29" y1="40" x2="29" y2="58" stroke="#475569" stroke-width="3"/>
        <rect x="-47" y="42" width="10" height="14" rx="3" fill="url(#redBright)" stroke="#090e18" stroke-width="3"/>
        <rect x="37" y="42" width="10" height="14" rx="3" fill="url(#redBright)" stroke="#090e18" stroke-width="3"/>
        <circle cx="0" cy="49" r="16.5" fill="url(#redBright)" stroke="#090e18" stroke-width="4.2"/>
        <circle cx="0" cy="49" r="12.5" fill="url(#goldRim)" stroke="#090e18" stroke-width="2.5"/>
        <circle cx="0" cy="49" r="8.2" fill="#f1f5f9" stroke="#090e18" stroke-width="2"/>
        <path d="M0,40.8 A8.2,8.2 0 0,1 0,57.2 A4.1,4.1 0 0,1 0,49 A4.1,4.1 0 0,0 0,40.8 Z" fill="#111827"/>
        <circle cx="0" cy="44.9" r="1.5" fill="#111827"/>
        <circle cx="0" cy="53.1" r="1.5" fill="#f1f5f9"/>
      </g>
    </defs>
  `;

  // All 4 Yanlong poses share exact 512x512 canvas with foot baseline at y = 472 (92.2%)
  const YANLONG_POSE_BODIES = {
    idle: `
      <g transform="translate(244, 362) scale(1.0)">
        <g transform="translate(-24, 4) rotate(7)"><use href="#yh-leg"/></g>
        <g transform="translate(24, 4) rotate(-8) scale(-1,1)"><use href="#yh-leg"/></g>
        <g transform="translate(-56, -46) rotate(24)"><use href="#yh-arm"/></g>
        <g transform="translate(0, -48)"><use href="#yh-torso"/></g>
        <g transform="translate(58, -44) rotate(-24)">
          <g transform="translate(6, 44) rotate(20) scale(0.84)"><use href="#yh-blade"/></g>
          <use href="#yh-arm"/>
        </g>
        <g transform="translate(4, -148) rotate(3) scale(0.92)"><use href="#yh-head"/></g>
      </g>
    `,
    run: `
      <g transform="translate(252, 358) scale(1.0)">
        <g transform="translate(-28, -2) rotate(32)"><use href="#yh-leg"/></g>
        <g transform="translate(26, 2) rotate(-30) scale(-1,1)"><use href="#yh-leg"/></g>
        <g transform="translate(-52, -46) rotate(68)">
          <g transform="translate(-4, 44) rotate(12) scale(0.82)"><use href="#yh-blade"/></g>
          <use href="#yh-arm"/>
        </g>
        <g transform="translate(8, -50) rotate(12)"><use href="#yh-torso"/></g>
        <g transform="translate(58, -42) rotate(-42)"><use href="#yh-arm"/></g>
        <g transform="translate(22, -144) rotate(9) scale(0.92)"><use href="#yh-head"/></g>
      </g>
    `,
    attack: `
      <g transform="translate(226, 362) scale(1.0)">
        <g transform="translate(-32, 2) rotate(22)"><use href="#yh-leg"/></g>
        <g transform="translate(32, 4) rotate(-24) scale(-1,1)"><use href="#yh-leg"/></g>
        <g transform="translate(-58, -46) rotate(52)"><use href="#yh-arm"/></g>
        <g transform="translate(8, -48) rotate(13)"><use href="#yh-torso"/></g>
        <g transform="translate(16, -146) rotate(7) scale(0.92)"><use href="#yh-head"/></g>
        <g transform="translate(66, -42) rotate(-62)">
          <g transform="translate(10, 46) rotate(36) scale(0.88)"><use href="#yh-blade"/></g>
          <use href="#yh-arm"/>
        </g>
      </g>
    `,
    ult: `
      <g transform="translate(240, 362) scale(1.0)">
        <g transform="translate(-26, 4) rotate(12)"><use href="#yh-leg"/></g>
        <g transform="translate(26, 4) rotate(-14) scale(-1,1)"><use href="#yh-leg"/></g>
        <g transform="translate(-58, -42) rotate(18)"><use href="#yh-arm"/></g>
        <g transform="translate(60, -56) rotate(-118)">
          <g transform="translate(6, 44) rotate(116) scale(0.88)"><use href="#yh-blade"/></g>
          <use href="#yh-arm"/>
        </g>
        <g transform="translate(0, -50) rotate(-3)"><use href="#yh-torso"/></g>
        <g transform="translate(2, -150) rotate(-3) scale(0.92)"><use href="#yh-head"/></g>
      </g>
    `,
    bow: `
      <g transform="translate(232, 362) scale(1.0)">
        <!-- Grounded Archer Stance -->
        <g transform="translate(-28, 3) rotate(16)"><use href="#yh-leg"/></g>
        <g transform="translate(28, 4) rotate(-18) scale(-1,1)"><use href="#yh-leg"/></g>
        <!-- Torso turned slightly sideways into bow draw -->
        <g transform="translate(0, -48) rotate(-4)"><use href="#yh-torso"/></g>
        <!-- Back Arm pulling glowing golden energy bowstring -->
        <g transform="translate(-44, -48) rotate(-52)"><use href="#yh-arm"/></g>
        <!-- Front Extended Arm holding Canon 烈焰弓 -->
        <g transform="translate(52, -46) rotate(-84)"><use href="#yh-arm"/></g>
        <!-- Canon Symmetrical Red-Silver 烈焰弓 held right in front fist + Drawn Golden Energy String & Flame Arrow -->
        <g transform="translate(106, -54) scale(0.84)">
          <polyline points="-18,-102 -82,0 -18,102" fill="none" stroke="#ffe570" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12,-18 C52,-46 46,-88 -24,-114 C6,-84 18,-52 -6,-20 Z" fill="url(#silverBlade)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
          <path d="M8,-26 C36,-50 32,-80 -12,-102 C6,-78 12,-52 -2,-28 Z" fill="url(#redBright)"/>
          <path d="M36,-54 L58,-70 L42,-38 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
          <path d="M12,18 C52,46 46,88 -24,114 C6,84 18,52 -6,20 Z" fill="url(#silverBlade)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
          <path d="M8,26 C36,50 32,80 -12,102 C6,78 12,52 -2,28 Z" fill="url(#redBright)"/>
          <path d="M36,54 L58,70 L42,38 Z" fill="url(#redBright)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="-8,-34 28,-18 38,0 28,18 -8,34 -16,0" fill="url(#redArmor)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
          <polygon points="-2,-20 18,-10 24,0 18,10 -2,20" fill="url(#silverPlate)" stroke="#090e18" stroke-width="3"/>
          <circle cx="14" cy="0" r="11" fill="url(#goldCore)" stroke="#090e18" stroke-width="3.2"/>
          <line x1="-82" y1="0" x2="78" y2="0" stroke="#fff6b8" stroke-width="7.5" stroke-linecap="round"/>
          <polygon points="62,-15 104,0 62,15 74,0" fill="#ff7324" stroke="#fff7c2" stroke-width="2.5"/>
        </g>
        <!-- Focused Head aiming along arrow -->
        <g transform="translate(8, -148) rotate(4) scale(0.92)"><use href="#yh-head"/></g>
      </g>
    `,
    punch: `
      <g transform="translate(226, 362) scale(1.0)">
        <!-- Explosive Forward Punch Lunge (homage to zoom/real3.jpg!) -->
        <g transform="translate(-34, 0) rotate(28)"><use href="#yh-leg"/></g>
        <g transform="translate(34, 4) rotate(-26) scale(-1,1)"><use href="#yh-leg"/></g>
        <g transform="translate(-54, -46) rotate(48)"><use href="#yh-arm"/></g>
        <g transform="translate(10, -48) rotate(14)"><use href="#yh-torso"/></g>
        <g transform="translate(22, -145) rotate(8) scale(0.92)"><use href="#yh-head"/></g>
        <!-- Blazing Flame Plume behind Thrusting Fist -->
        <path d="M58,-52 L-22,-84 L16,-56 L-34,-44 L16,-32 L-16,-10 L62,-32 Z" fill="#ff7b24" opacity="0.88"/>
        <!-- Forward Thrusting Right Banded Arm -->
        <g transform="translate(56, -46) rotate(-86)"><use href="#yh-arm"/></g>
        <!-- Incandescent Golden-White Fireball around Punching Fist -->
        <circle cx="110" cy="-42" r="36" fill="#ff6b24" opacity="0.52"/>
        <circle cx="110" cy="-42" r="24" fill="url(#goldCore)" opacity="0.92"/>
        <circle cx="112" cy="-42" r="13" fill="#fffbe6"/>
      </g>
    `
  };

  function yanlongSvg(pose) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${YANLONG_DEFS}${YANLONG_POSE_BODIES[pose] || YANLONG_POSE_BODIES.idle}</svg>`;
  }

  // 4 Canon Season 1 铠甲勇士 异能兽 (鳄鱼兽 / 魔蛛兽 / 魔牛兽 / 黑魔兽)
  function enemySvg(kind, windup = false) {
    const glowEye = windup ? '#ff2a5f' : '#ffcf40';
    const auraRing = windup ? `<circle cx="128" cy="136" r="82" fill="none" stroke="#ff3366" stroke-width="8" stroke-dasharray="18 10" opacity="0.75"/>` : '';

    if (kind === 'grunt') {
      // 鳄鱼兽 (1:1 Canon Redraw from searched-images/铠甲勇士_鳄鱼兽_全身_剧照_异能兽_..._2.jpg!)
      // Bronze-brown plated crocodile hide + iconic black-and-white banded bone collar around neck
      // + dark reddish dorsal spine fins + long fanged crocodile jaws + upturned ivory nose horn + glowing cold-white eye!
      const clawRot = windup ? -56 : -14;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="crHide" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8c6d48"/><stop offset="52%" stop-color="#574129"/><stop offset="100%" stop-color="#261b10"/></linearGradient>
          <linearGradient id="crBelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d8d4c5"/><stop offset="65%" stop-color="#9e9888"/><stop offset="100%" stop-color="#575248"/></linearGradient>
          <linearGradient id="crFin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8a3824"/><stop offset="100%" stop-color="#38150d"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(116,172)">
          <!-- Heavy Spined Brown-Plated Crocodile Tail -->
          <path d="M-28,6 C-68,26 -96,42 -112,56 C-92,24 -76,0 -44,-14 Z" fill="url(#crHide)" stroke="#120c07" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-64,6 L-76,-12 L-56,-4 L-84,12 L-92,-4 L-74,18" fill="url(#crFin)" stroke="#120c07" stroke-width="2.8" stroke-linejoin="round"/>
          <!-- Grid-Plated Muscular Reptilian Legs & 3-Toed Talons -->
          <path d="M-38,8 L-54,62 L-22,64 L-10,16 Z" fill="url(#crHide)" stroke="#120c07" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-50,36 L-24,36 M-48,50 L-22,50" stroke="#24180e" stroke-width="3"/>
          <path d="M-58,60 L-68,72 L-44,68 L-34,76 L-24,68 L-12,72 L-22,60 Z" fill="#c7bc9c" stroke="#120c07" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M8,10 L26,64 L54,64 L28,12 Z" fill="url(#crHide)" stroke="#120c07" stroke-width="5" stroke-linejoin="round"/>
          <path d="M22,42 L48,42 M26,54 L52,54" stroke="#24180e" stroke-width="3"/>
          <path d="M24,60 L72,66 L54,74 L24,72 Z" fill="#c7bc9c" stroke="#120c07" stroke-width="3.5" stroke-linejoin="round"/>
          <!-- Back Clawed Forearm -->
          <g transform="translate(12,-14) rotate(22)">
            <rect x="-10" y="0" width="20" height="34" rx="7" fill="url(#crHide)" stroke="#120c07" stroke-width="4.2"/>
            <path d="M-10,30 L-14,50 L-2,38 L4,54 L12,30 Z" fill="#dcd3b6" stroke="#120c07" stroke-width="3"/>
          </g>
          <!-- Dorsal Dark-Reddish Back Fin Spikes -->
          <path d="M-46,-26 L-58,-54 L-32,-40 L-38,-68 L-14,-52 L-16,-78 L4,-58 Z" fill="url(#crFin)" stroke="#120c07" stroke-width="4" stroke-linejoin="round"/>
          <!-- Plated Brown Torso + Grey-White Segmented Belly + Iconic Black/White Banded Bone Collar! -->
          <path d="M-42,-36 L34,-36 L26,24 L-34,24 Z" fill="url(#crHide)" stroke="#120c07" stroke-width="5.2" stroke-linejoin="round"/>
          <path d="M-16,-20 L22,-20 L18,22 L-16,22 Z" fill="url(#crBelly)" stroke="#120c07" stroke-width="3.2"/>
          <path d="M-14,-6 L18,-6 M-14,8 L16,8" stroke="#3c372d" stroke-width="3"/>
          <!-- Iconic Thick White-and-Dark Striped Collar Loop around Neck -->
          <path d="M-24,-54 C-26,-16 -8,4 16,-4 C28,-10 30,-28 20,-48" fill="none" stroke="#e6e2d5" stroke-width="15" stroke-linecap="round"/>
          <path d="M-24,-54 C-26,-16 -8,4 16,-4 C28,-10 30,-28 20,-48" fill="none" stroke="#2d241b" stroke-width="15" stroke-dasharray="7 8" stroke-linecap="butt"/>
          <!-- Iconic Crocodile Beast Head: Long Fanged Snout, Red Tongue, Upturned Nose Horn & Cold-White Eye! -->
          <g transform="translate(18,-64)">
            <path d="M-28,-18 L18,-18 L78,4 C82,10 78,18 68,20 L16,14 L-22,12 Z" fill="url(#crHide)" stroke="#120c07" stroke-width="4.8" stroke-linejoin="round"/>
            <!-- Iconic Upturned Ivory Horn on Snout Tip! -->
            <path d="M62,2 L78,-22 L76,6 Z" fill="#eae4d2" stroke="#120c07" stroke-width="4" stroke-linejoin="round"/>
            <!-- Open Lower Jaw + Crimson Tongue + Dense Sharp Fangs -->
            <path d="M4,12 L68,28 L60,38 L0,24 Z" fill="#473624" stroke="#120c07" stroke-width="4.2" stroke-linejoin="round"/>
            <path d="M16,15 L52,24 L46,28 L14,20 Z" fill="#b8322e"/>
            <path d="M14,13 L19,22 L25,14 L30,24 L36,16 L41,26 L47,18 L53,27 L59,19 L65,28" fill="none" stroke="#fffdf5" stroke-width="3.2" stroke-linejoin="round"/>
            <!-- Glowing Cold-White Eye (turns crimson on windup) -->
            <ellipse cx="8" cy="-8" rx="8.5" ry="5.5" fill="#17100b" stroke="#120c07" stroke-width="2.5"/>
            <ellipse cx="9" cy="-8" rx="5.5" ry="3.5" fill="${windup ? '#ff2a5f' : '#eef8ff'}"/>
          </g>
          <!-- Front Slashing Crocodile Claw -->
          <g transform="translate(26,-18) rotate(${clawRot})">
            <rect x="-11" y="0" width="22" height="34" rx="8" fill="url(#crHide)" stroke="#120c07" stroke-width="4.5"/>
            <path d="M-12,30 L-18,54 L-4,38 L2,58 L10,38 L18,52 L12,30 Z" fill="#eae4d2" stroke="#120c07" stroke-width="3.4" stroke-linejoin="round"/>
          </g>
        </g>
      </svg>`;
    }

    if (kind === 'ranger') {
      // 魔蛛兽 / 蜘蛛兽 (1:1 Canon Redraw from searched-images/铠甲勇士_蜘蛛兽_魔蛛兽_全身_剧照_...png!)
      // Vivid bright-orange armor + jet-black leather undersuit + pale blue-violet fur trim & joint nodules
      // + 6 sweeping orange/blue-violet bladed spider legs + orange hexagonal chest web + twin white eyes + blue-violet fangs + twin curved golden sickles!
      const sickleRot = windup ? -54 : 10;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="spOrg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffb830"/><stop offset="48%" stop-color="#ff6200"/><stop offset="100%" stop-color="#a82a00"/></linearGradient>
          <linearGradient id="spBlack" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2e2d2b"/><stop offset="60%" stop-color="#141312"/><stop offset="100%" stop-color="#060606"/></linearGradient>
          <linearGradient id="spPeri" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#cfd8ff"/><stop offset="55%" stop-color="#7c8bc9"/><stop offset="100%" stop-color="#3e497a"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(128,166)">
          <!-- 6 Iconic Sweeping Orange & Blue-Violet Bladed Spider Legs on Back! -->
          <path d="M-26,-44 L-68,-74 L-110,-18 L-96,-14 L-64,-52 L-24,-28 Z" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M-26,-44 L-52,-64 L-66,-48 L-34,-30 Z" fill="url(#spOrg)"/>
          <path d="M-30,-22 L-84,-34 L-112,24 L-98,26 L-76,-16 L-28,-8 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M-86,-8 L-112,24 L-98,26 L-78,2 Z" fill="url(#spPeri)"/>
          <path d="M26,-44 L68,-74 L110,-18 L96,-14 L64,-52 L24,-28 Z" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M26,-44 L52,-64 L66,-48 L34,-30 Z" fill="url(#spOrg)"/>
          <path d="M30,-22 L84,-34 L112,24 L98,26 L76,-16 L28,-8 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4.2" stroke-linejoin="round"/>
          <path d="M86,-8 L112,24 L98,26 L78,2 Z" fill="url(#spPeri)"/>

          <!-- Legs (Orange Thigh/Shin Plates + Blue-Violet Knee Beads + Black Leather Undersuit) -->
          <path d="M-32,14 L-40,68 L-14,68 L-8,18 Z" fill="url(#spBlack)" stroke="#0d0a09" stroke-width="4.5"/>
          <path d="M-34,14 L-10,18 L-14,42 L-36,38 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="3.5"/>
          <circle cx="-25" cy="44" r="7" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.8"/>
          <path d="M32,14 L40,68 L14,68 L8,18 Z" fill="url(#spBlack)" stroke="#0d0a09" stroke-width="4.5"/>
          <path d="M34,14 L10,18 L14,42 L36,38 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="3.5"/>
          <circle cx="25" cy="44" r="7" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.8"/>

          <!-- Black Leather Torso + Iconic Orange Hexagonal Spider Web Marking + Blue-Violet Waist Fur -->
          <path d="M-36,-38 L36,-38 L28,24 L-28,24 Z" fill="url(#spBlack)" stroke="#0d0a09" stroke-width="5" stroke-linejoin="round"/>
          <polygon points="-10,-26 10,-26 16,-14 10,-2 -10,-2 -16,-14" fill="none" stroke="#ff7a00" stroke-width="4"/>
          <path d="M-28,-30 L-10,-20 M28,-30 L10,-20 M-24,4 L-10,-4 M24,4 L10,-4 M0,-2 L0,20" stroke="#ff7a00" stroke-width="3.8" stroke-linecap="round"/>
          <path d="M-32,16 Q0,30 32,16" fill="none" stroke="url(#spPeri)" stroke-width="10" stroke-linecap="round"/>

          <!-- Bright Orange Pauldrons with Blue-Violet Fur Rim & Shoulder Beads -->
          <path d="M-34,-38 C-56,-38 -62,-22 -56,-8 L-32,-12 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4.2"/>
          <circle cx="-48" cy="-32" r="7" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.8"/>
          <path d="M34,-38 C56,-38 62,-22 56,-8 L32,-12 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4.2"/>
          <circle cx="48" cy="-32" r="7" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.8"/>

          <!-- Arms + Twin Curved Golden Spider Sickles! -->
          <g transform="translate(-48,-12) rotate(14)">
            <rect x="-11" y="0" width="22" height="38" rx="9" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4"/>
            <circle cx="0" cy="14" r="6" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.5"/>
            <path d="M-4,36 C-26,44 -36,56 -22,64 C-12,56 -2,48 6,40 Z" fill="#ffd24c" stroke="#0d0a09" stroke-width="3.5" stroke-linejoin="round"/>
          </g>
          <g transform="translate(48,-12) rotate(${sickleRot})">
            <rect x="-11" y="0" width="22" height="38" rx="9" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4"/>
            <circle cx="0" cy="14" r="6" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.5"/>
            <path d="M4,36 C26,44 36,56 22,64 C12,56 2,48 -6,40 Z" fill="#ffd24c" stroke="#0d0a09" stroke-width="3.5" stroke-linejoin="round"/>
          </g>

          <!-- Iconic Bright-Orange Spider Beast Head + White Glowing Eyes + Curved Blue-Violet Fangs -->
          <g transform="translate(0,-70)">
            <path d="M0,-38 C22,-34 30,-10 26,18 L0,30 L-26,18 C-30,-10 -22,-34 0,-38 Z" fill="url(#spOrg)" stroke="#0d0a09" stroke-width="4.8" stroke-linejoin="round"/>
            <!-- Blue-Violet Crown Beads -->
            <circle cx="-14" cy="-22" r="5" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.2"/>
            <circle cx="14" cy="-22" r="5" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="2.2"/>
            <!-- Glowing Pure-White Spider Eyes -->
            <ellipse cx="-11" cy="-2" rx="7" ry="5.5" fill="${windup ? '#ff2a5f' : '#ffffff'}" stroke="#0d0a09" stroke-width="2.5"/>
            <ellipse cx="11" cy="-2" rx="7" ry="5.5" fill="${windup ? '#ff2a5f' : '#ffffff'}" stroke="#0d0a09" stroke-width="2.5"/>
            <!-- Twin Downward Curved Blue-Violet Venom Fangs -->
            <path d="M-14,14 C-20,28 -16,42 -6,42 C-8,32 -6,22 -4,14 Z" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="3.2"/>
            <path d="M14,14 C20,28 16,42 6,42 C8,32 6,22 4,14 Z" fill="url(#spPeri)" stroke="#0d0a09" stroke-width="3.2"/>
          </g>
        </g>
      </svg>`;
    }

    // 魔牛兽 (Bull Yineng Beast - massive curved ivory horns, nose ring, heavy bronze-iron armor & battle hammer!)
    if (kind === 'swarm') {
      // 细菌异能兽 (1:1 Canon Redraw from refs/armor-hero-1/异能兽/细菌异能兽/细菌异能兽-02-青甲长剑全身.png!)
      // Black leather undersuit + teal-cyan segmented rib armor + pointed flanged helmet + white-violet glowing eyes
      // + dark plum curled tendrils on shoulders/knees + cyan-violet long blade!
      const swRot = windup ? -54 : 18;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="swTeal" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#72e6d6"/><stop offset="52%" stop-color="#2fa39a"/><stop offset="100%" stop-color="#134d4a"/></linearGradient>
          <linearGradient id="swSuit" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#26332f"/><stop offset="60%" stop-color="#111715"/><stop offset="100%" stop-color="#060807"/></linearGradient>
          <linearGradient id="swPlum" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9e6b8e"/><stop offset="60%" stop-color="#5c3352"/><stop offset="100%" stop-color="#291224"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(126,164)">
          <!-- Dark Suit Legs with Cyan Vein Lines & Teal Knee/Shin Plates + Plum Tendrils -->
          <path d="M-28,16 L-36,70 L-10,70 L-6,22 Z" fill="url(#swSuit)" stroke="#070a09" stroke-width="4.5"/>
          <path d="M28,16 L36,70 L10,70 L6,22 Z" fill="url(#swSuit)" stroke="#070a09" stroke-width="4.5"/>
          <path d="M-34,42 L-12,42 L-10,68 L-36,68 Z" fill="url(#swTeal)" stroke="#070a09" stroke-width="3.5"/>
          <path d="M12,42 L34,42 L36,68 L10,68 Z" fill="url(#swTeal)" stroke="#070a09" stroke-width="3.5"/>
          <circle cx="-22" cy="40" r="8" fill="url(#swTeal)" stroke="#070a09" stroke-width="3"/>
          <circle cx="22" cy="40" r="8" fill="url(#swTeal)" stroke="#070a09" stroke-width="3"/>
          <path d="M-30,38 C-44,32 -44,22 -36,24" fill="none" stroke="url(#swPlum)" stroke-width="5" stroke-linecap="round"/>
          <path d="M30,38 C44,32 44,22 36,24" fill="none" stroke="url(#swPlum)" stroke-width="5" stroke-linecap="round"/>
          <!-- Back Clawed Arm -->
          <g transform="translate(-44,-24) rotate(18)">
            <rect x="-10" y="0" width="20" height="44" rx="8" fill="url(#swSuit)" stroke="#070a09" stroke-width="4.2"/>
            <path d="M-10,42 L-14,56 L-2,48 L4,58 L10,42 Z" fill="#18221e" stroke="#070a09" stroke-width="3"/>
          </g>
          <!-- Black Leather Torso + Teal Segmented Organic Rib Chestplate -->
          <path d="M-38,-36 L38,-36 L28,24 L0,34 L-28,24 Z" fill="url(#swSuit)" stroke="#070a09" stroke-width="5"/>
          <path d="M-36,-38 L36,-38 L30,16 L0,28 L-30,16 Z" fill="url(#swTeal)" stroke="#070a09" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M-24,-22 C-8,-6 8,-6 24,-22 M-22,-4 C-6,8 6,8 22,-4" fill="none" stroke="#103633" stroke-width="4.5" stroke-linecap="round"/>
          <polygon points="0,-6 12,8 0,24 -12,8" fill="#5fd6c7" stroke="#0b2926" stroke-width="3"/>
          <!-- Iconic Teal Scroll Shoulders with Curled Plum Tendrils! -->
          <circle cx="-42" cy="-28" r="15" fill="url(#swTeal)" stroke="#070a09" stroke-width="4.2"/>
          <path d="M-54,-34 C-72,-54 -56,-68 -48,-50 M-54,-20 C-74,-16 -72,-2 -58,-6" fill="none" stroke="url(#swPlum)" stroke-width="5.5" stroke-linecap="round"/>
          <circle cx="42" cy="-28" r="15" fill="url(#swTeal)" stroke="#070a09" stroke-width="4.2"/>
          <path d="M54,-34 C72,-54 56,-68 48,-50 M54,-20 C74,-16 72,-2 58,-6" fill="none" stroke="url(#swPlum)" stroke-width="5.5" stroke-linecap="round"/>
          <!-- Iconic Pointed Flanged Teal Helmet + Luminous White-Violet Eyes -->
          <g transform="translate(0,-68)">
            <path d="M0,-42 C24,-26 30,-2 38,16 C20,24 10,20 0,12 C-10,20 -20,24 -38,16 C-30,-2 -24,-26 0,-42 Z" fill="url(#swTeal)" stroke="#070a09" stroke-width="5" stroke-linejoin="round"/>
            <line x1="0" y1="-38" x2="0" y2="14" stroke="#133d3a" stroke-width="4"/>
            <path d="M-22,-6 L-6,-2 L-10,10 L-24,6 Z" fill="#1b1426" stroke="#070a09" stroke-width="2.5"/>
            <path d="M22,-6 L6,-2 L10,10 L24,6 Z" fill="#1b1426" stroke="#070a09" stroke-width="2.5"/>
            <ellipse cx="-14" cy="2" rx="6" ry="4" fill="${windup ? '#ff427a' : '#eef4ff'}"/>
            <ellipse cx="14" cy="2" rx="6" ry="4" fill="${windup ? '#ff427a' : '#eef4ff'}"/>
          </g>
          <!-- Right Arm Holding Cyan-Violet Bacteria Long Blade -->
          <g transform="translate(44,-22) rotate(${swRot})">
            <rect x="-9" y="0" width="18" height="40" rx="7" fill="url(#swSuit)" stroke="#070a09" stroke-width="4.2"/>
            <path d="M-4,36 L10,36 L14,96 L2,110 L-8,94 Z" fill="url(#swTeal)" stroke="#291224" stroke-width="4" stroke-linejoin="round"/>
            <line x1="2" y1="42" x2="2" y2="98" stroke="#e6fffb" stroke-width="2.5"/>
          </g>
        </g>
      </svg>`;
    }

    if (kind === 'splitter') {
      // 恶参兽 (1:1 Canon Full-Body Redraw from searched-images/铠甲勇士_恶参兽_全身_剧照_...jpg!)
      // Deep royal-navy sea-cucumber body + iconic twin large white oval chest plates + 6-pack white belly abs
      // + huge white black-dotted triangular ear fins + twin orange eyes + olive sucker + toothed mouth beneath
      // + 3 long ivory claws on raised arm & long twin ivory blade-claws on other arm!
      const armRot = windup ? -64 : -24;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="esBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3c66ad"/><stop offset="52%" stop-color="#1e3c73"/><stop offset="100%" stop-color="#0b1836"/></linearGradient>
          <linearGradient id="esFin" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="75%" stop-color="#e3e8f0"/><stop offset="100%" stop-color="#9caac0"/></linearGradient>
          <radialGradient id="esMouth" cx="42%" cy="38%" r="60%"><stop offset="0%" stop-color="#d4d292"/><stop offset="65%" stop-color="#7f7c46"/><stop offset="100%" stop-color="#38361c"/></radialGradient>
        </defs>
        ${auraRing}
        <g transform="translate(128,166)">
          <!-- Deep Navy Legs with Inner Pale Ridges & Blue Nodules -->
          <path d="M-28,18 L-44,68 L-16,68 L-6,22 Z" fill="url(#esBlue)" stroke="#070d1a" stroke-width="5"/>
          <path d="M28,18 L44,68 L16,68 L6,22 Z" fill="url(#esBlue)" stroke="#070d1a" stroke-width="5"/>
          <circle cx="-30" cy="44" r="4" fill="#c7d6ec"/><circle cx="30" cy="44" r="4" fill="#c7d6ec"/>
          <!-- Raised Left Arm with 3 Long Iconic Ivory Claws! -->
          <g transform="translate(-44,-22) rotate(${windup ? 58 : 34})">
            <rect x="-10" y="-44" width="20" height="46" rx="8" fill="url(#esBlue)" stroke="#070d1a" stroke-width="4.4"/>
            <path d="M-10,-42 L-28,-74 L-4,-46 L0,-82 L6,-46 L26,-70 L10,-42 Z" fill="#f2eed8" stroke="#070d1a" stroke-width="3.2" stroke-linejoin="round"/>
          </g>
          <!-- Deep Navy Torso + Iconic Twin Large White Oval Chest Plates + White 6-Pack Belly Abs! -->
          <path d="M-42,-34 L42,-34 L30,26 L-30,26 Z" fill="url(#esBlue)" stroke="#070d1a" stroke-width="5.2" stroke-linejoin="round"/>
          <path d="M-32,-26 C-12,-28 -4,-20 -4,-8 C-4,4 -16,8 -28,2 C-34,-4 -36,-18 -32,-26 Z" fill="url(#esFin)" stroke="#0b1836" stroke-width="3.5"/>
          <path d="M32,-26 C12,-28 4,-20 4,-8 C4,4 16,8 28,2 C34,-4 36,-18 32,-26 Z" fill="url(#esFin)" stroke="#0b1836" stroke-width="3.5"/>
          <rect x="-16" y="4" width="15" height="9" rx="4" fill="url(#esFin)" stroke="#0b1836" stroke-width="2.5"/>
          <rect x="1" y="4" width="15" height="9" rx="4" fill="url(#esFin)" stroke="#0b1836" stroke-width="2.5"/>
          <rect x="-14" y="14" width="13" height="9" rx="4" fill="url(#esFin)" stroke="#0b1836" stroke-width="2.5"/>
          <rect x="1" y="14" width="13" height="9" rx="4" fill="url(#esFin)" stroke="#0b1836" stroke-width="2.5"/>
          <!-- Iconic 恶参兽 Head: Huge White Black-Dotted Ear Fins + Orange Eyes + Central Sucker + Fanged Mouth Below! -->
          <g transform="translate(0,-66)">
            <path d="M-26,-20 L-84,2 C-88,8 -84,18 -76,22 L-24,26 Z" fill="url(#esFin)" stroke="#070d1a" stroke-width="4.6" stroke-linejoin="round"/>
            <circle cx="-50" cy="-2" r="4.8" fill="#121722"/><circle cx="-66" cy="8" r="4.4" fill="#121722"/><circle cx="-44" cy="14" r="4.6" fill="#121722"/>
            <path d="M26,-20 L84,2 C88,8 84,18 76,22 L24,26 Z" fill="url(#esFin)" stroke="#070d1a" stroke-width="4.6" stroke-linejoin="round"/>
            <circle cx="50" cy="-2" r="4.8" fill="#121722"/><circle cx="66" cy="8" r="4.4" fill="#121722"/><circle cx="44" cy="14" r="4.6" fill="#121722"/>
            <path d="M-28,-32 C-28,-52 28,-52 28,-32 L32,28 C18,38 -18,38 -32,28 Z" fill="url(#esBlue)" stroke="#070d1a" stroke-width="5"/>
            <ellipse cx="-14" cy="-26" rx="6.5" ry="9" fill="${windup ? '#ff2a5f' : '#ff8c24'}" stroke="#070d1a" stroke-width="2.8"/>
            <ellipse cx="14" cy="-26" rx="6.5" ry="9" fill="${windup ? '#ff2a5f' : '#ff8c24'}" stroke="#070d1a" stroke-width="2.8"/>
            <circle cx="0" cy="-2" r="12.5" fill="url(#esMouth)" stroke="#070d1a" stroke-width="4"/>
            <!-- Iconic Fanged White-Teeth Mouth directly below the Sucker! -->
            <path d="M-13,26 C-13,13 13,13 13,26 Z" fill="#2b0c12" stroke="#070d1a" stroke-width="3"/>
            <path d="M-10,25 L-6,17 L-2,25 L2,17 L6,25 L10,18" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
          </g>
          <!-- Right Arm with Twin Long Ivory Blade Claws -->
          <g transform="translate(44,-18) rotate(${armRot})">
            <rect x="-10" y="0" width="20" height="40" rx="8" fill="url(#esBlue)" stroke="#070d1a" stroke-width="4.4"/>
            <path d="M-6,36 L-10,64 L0,46 L14,80 L10,36 Z" fill="#f2eed8" stroke="#070d1a" stroke-width="3.2" stroke-linejoin="round"/>
          </g>
        </g>
      </svg>`;
    }

    if (kind === 'shielder') {
      // 岩石兽 (1:1 Canon Redraw from refs/armor-hero-1/异能兽/岩石兽-01-全身正面站姿.jpg!)
      // Hulking cracked light-grey stone golem with round boulder belly, thick boulder limbs,
      // blocky carved stone helmet with side slab ear-plates & glowing orange-red grid face grate!
      const fistRaise = windup ? -34 : 0;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="ysStone" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0%" stop-color="#c4c7bf"/><stop offset="52%" stop-color="#8b8e84"/><stop offset="100%" stop-color="#4c4f48"/></linearGradient>
          <linearGradient id="ysDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#787b72"/><stop offset="100%" stop-color="#32352f"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(128,162)">
          <!-- Thick Boulder Legs & Flat Rock Feet -->
          <path d="M-50,16 L-58,68 L-16,68 L-12,24 Z" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5.2" stroke-linejoin="round"/>
          <path d="M50,16 L58,68 L16,68 L12,24 Z" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5.2" stroke-linejoin="round"/>
          <rect x="-66" y="58" width="52" height="16" rx="5" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
          <rect x="14" y="58" width="52" height="16" rx="5" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
          <!-- Bulky Cracked Boulder Arms & Clenched Stone Fists -->
          <g transform="translate(-62,-28) rotate(${windup ? 28 : 16})">
            <rect x="-18" y="0" width="36" height="58" rx="14" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5"/>
            <path d="M-16,22 L16,28 M-14,42 L14,38" stroke="#363932" stroke-width="3.5"/>
            <circle cx="0" cy="60" r="17" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
          </g>
          <g transform="translate(62,-28) rotate(${windup ? -44 : -16}) translate(0,${fistRaise * 0.2})">
            <rect x="-18" y="0" width="36" height="58" rx="14" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5"/>
            <path d="M-16,22 L16,28 M-14,42 L14,38" stroke="#363932" stroke-width="3.5"/>
            <circle cx="0" cy="60" r="17" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
          </g>
          <!-- Wide Rock Shoulder Slabs -->
          <path d="M-74,-52 L-34,-56 L-34,-26 L-68,-26 Z" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5" stroke-linejoin="round"/>
          <path d="M74,-52 L34,-56 L34,-26 L68,-26 Z" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5" stroke-linejoin="round"/>
          <!-- Iconic Round Cracked Boulder Torso & Belly -->
          <ellipse cx="0" cy="-2" rx="54" ry="48" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5.5"/>
          <path d="M-36,-28 L36,-28 L42,-4 L-42,-4 Z" fill="url(#ysStone)" stroke="#2c2e28" stroke-width="4"/>
          <path d="M0,-4 L-10,22 L6,42 M-32,8 L-10,22 L30,14" fill="none" stroke="#2f322c" stroke-width="4.5" stroke-linecap="round"/>
          <!-- Iconic Blocky Stone Helmet with Side Ear Slabs & Glowing Orange-Red Face Grate! -->
          <g transform="translate(0,-72)">
            <rect x="-42" y="-14" width="16" height="44" rx="4" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
            <rect x="26" y="-14" width="16" height="44" rx="4" fill="url(#ysDark)" stroke="#1a1c18" stroke-width="4.5"/>
            <path d="M-28,-38 L28,-38 L32,26 L-32,26 Z" fill="url(#ysStone)" stroke="#1a1c18" stroke-width="5.2" stroke-linejoin="round"/>
            <!-- Carved Forehead Pattern -->
            <rect x="-20" y="-32" width="40" height="18" rx="4" fill="url(#ysDark)" stroke="#2b2e28" stroke-width="3"/>
            <!-- Glowing Orange-Red Recessed Face Grate -->
            <rect x="-20" y="-8" width="40" height="26" rx="4" fill="#2b120e" stroke="#1a1c18" stroke-width="3.5"/>
            <rect x="-15" y="-4" width="12" height="18" rx="2" fill="${windup ? '#ff2a5f' : '#ff5e2b'}"/>
            <rect x="3" y="-4" width="12" height="18" rx="2" fill="${windup ? '#ff2a5f' : '#ff5e2b'}"/>
            <line x1="-18" y1="5" x2="18" y2="5" stroke="#2b120e" stroke-width="3.5"/>
          </g>
        </g>
      </svg>`;
    }

    // 魔牛兽 (1:1 Canon Redraw from refs/armor-hero-1/异能兽/魔牛兽-01-头部局部.png!)
    // Golden-ochre muscular bull head + blazing crimson eyes + dark-iron spiked helmet crown
    // + thick upturned ash-ivory curved horns + black snout with silver nose ring + dark iron collar & heavy hammer!
    const hammerTrans = windup ? 'translate(54,-84) rotate(-135)' : 'translate(68,-10) rotate(-16)';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="bnHide" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c48a34"/><stop offset="52%" stop-color="#87541c"/><stop offset="100%" stop-color="#3d220a"/></linearGradient>
        <linearGradient id="bnIron" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6e737c"/><stop offset="55%" stop-color="#33363d"/><stop offset="100%" stop-color="#14151a"/></linearGradient>
        <linearGradient id="bnHorn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c2d2e"/><stop offset="45%" stop-color="#d4cfc2"/><stop offset="100%" stop-color="#8a8272"/></linearGradient>
      </defs>
      ${auraRing}
      <g transform="translate(122,168)">
        <!-- Muscular Ochre-Brown Legs & Heavy Hooves -->
        <rect x="-46" y="18" width="32" height="50" rx="8" fill="url(#bnHide)" stroke="#140b04" stroke-width="5"/>
        <rect x="14" y="18" width="32" height="50" rx="8" fill="url(#bnHide)" stroke="#140b04" stroke-width="5"/>
        <rect x="-48" y="54" width="36" height="14" rx="4" fill="#181312" stroke="#140b04" stroke-width="4"/>
        <rect x="12" y="54" width="36" height="14" rx="4" fill="#181312" stroke="#140b04" stroke-width="4"/>
        <!-- Colossal Muscular Ochre Bull Torso + Dark Iron Chain Collar -->
        <path d="M-58,-48 L58,-48 L46,30 L-46,30 Z" fill="url(#bnHide)" stroke="#140b04" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M-40,-44 C-22,-18 22,-18 40,-44 L34,-26 C16,-4 -16,-4 -34,-26 Z" fill="url(#bnIron)" stroke="#140b04" stroke-width="4"/>
        <path d="M-24,-6 L24,-6 M-20,10 L20,10" stroke="#47280b" stroke-width="4" stroke-linecap="round"/>
        <!-- Heavy Iron Pauldrons -->
        <circle cx="-62" cy="-30" r="24" fill="url(#bnIron)" stroke="#140b04" stroke-width="5"/>
        <circle cx="62" cy="-30" r="24" fill="url(#bnIron)" stroke="#140b04" stroke-width="5"/>
        <!-- Iconic TV-Canon 魔牛兽 Head: Ochre Bull Face + Spiked Dark-Iron Crown + Blazing Red Eyes + Upturned Ash-Tipped Horns + Black Snout & Silver Ring! -->
        <g transform="translate(0,-70)">
          <!-- Thick Upturned Curved Horns (Dark Tips -> Pale Bone Base) -->
          <path d="M-26,-16 C-54,-20 -66,-44 -52,-68 C-40,-54 -36,-38 -22,-32 Z" fill="url(#bnHorn)" stroke="#140b04" stroke-width="4.8" stroke-linejoin="round"/>
          <path d="M26,-16 C54,-20 66,-44 52,-68 C40,-54 36,-38 22,-32 Z" fill="url(#bnHorn)" stroke="#140b04" stroke-width="4.8" stroke-linejoin="round"/>
          <!-- Golden-Ochre Muscular Bull Face -->
          <path d="M-34,-26 C-34,-46 34,-46 34,-26 L36,16 C24,34 -24,34 -36,16 Z" fill="url(#bnHide)" stroke="#140b04" stroke-width="5.2"/>
          <!-- Dark-Iron Crown Cap with Iconic Central Top Spike! -->
          <path d="M-26,-28 C-14,-48 14,-48 26,-28 L16,-22 L-16,-22 Z" fill="url(#bnIron)" stroke="#140b04" stroke-width="4.2"/>
          <polygon points="-5,-42 0,-66 5,-42" fill="#d8dde6" stroke="#140b04" stroke-width="3.2"/>
          <!-- Blazing Crimson Bull Eyes under Heavy Furrowed Brows! -->
          <ellipse cx="-16" cy="-8" rx="9" ry="7.5" fill="#1a0906"/>
          <ellipse cx="16" cy="-8" rx="9" ry="7.5" fill="#1a0906"/>
          <circle cx="-15" cy="-7" r="6" fill="#ff2438"/>
          <circle cx="15" cy="-7" r="6" fill="#ff2438"/>
          <circle cx="-16" cy="-9" r="2.2" fill="#ffb8c0"/>
          <circle cx="14" cy="-9" r="2.2" fill="#ffb8c0"/>
          <!-- Black Bovine Nose + Iconic Silver-Ivory Nose Ring -->
          <ellipse cx="0" cy="11" rx="13" ry="8" fill="#141312" stroke="#140b04" stroke-width="3"/>
          <path d="M-7,15 A7,7 0 0,0 7,15" fill="none" stroke="#f0ebd8" stroke-width="4" stroke-linecap="round"/>
        </g>
        <!-- Heavy Iron Battle-Hammer -->
        <g transform="${hammerTrans}">
          <rect x="-6" y="-56" width="12" height="96" rx="4" fill="#4f4859" stroke="#140b04" stroke-width="4"/>
          <rect x="-32" y="-78" width="64" height="36" rx="7" fill="url(#bnIron)" stroke="#140b04" stroke-width="5"/>
          <polygon points="-32,-68 -48,-60 -32,-52" fill="#ff3b6f" stroke="#140b04" stroke-width="3.2"/>
          <polygon points="32,-68 48,-60 32,-52" fill="#ff3b6f" stroke="#140b04" stroke-width="3.2"/>
        </g>
      </g>
    </svg>`;
  }

  function bossSvg(pose = 'idle') {
    // 黑魔兽 (1:1 Canon Redraw from refs/armor-hero-1/异能兽/黑魔兽-02-全身斜正面修复图.png!)
    // Blood-crimson veined bio-organic body + obsidian-green chitin armor + glowing emerald nodules + grey-furred beast chest cluster
    // + glowing bright yellow eyes + colossal curved jet-black right scythe-claw arm + massive 3-toed stomper feet!
    const isWindup = pose === 'windup';
    const isWeak = pose === 'weakened';
    const eyeCol = isWeak ? '#72f0ff' : isWindup ? '#ff4242' : '#fff052';
    const gemCol = isWeak ? '#ffe266' : '#28c760';
    const bodyShiftY = isWeak ? 36 : 0;
    const bodyTilt = isWeak ? 10 : isWindup ? -6 : 0;
    const rightClawRot = isWeak ? 24 : isWindup ? -115 : 8;
    const leftClawRot = isWeak ? -18 : isWindup ? -55 : -10;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
      <defs>
        <linearGradient id="bmFlesh" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stop-color="#b83428"/><stop offset="48%" stop-color="#7a1b14"/><stop offset="100%" stop-color="#360908"/>
        </linearGradient>
        <linearGradient id="bmChitin" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stop-color="#37473c"/><stop offset="45%" stop-color="#19241d"/><stop offset="100%" stop-color="#070a08"/>
        </linearGradient>
        <radialGradient id="bmGem" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#d4ffe2"/><stop offset="45%" stop-color="${gemCol}"/><stop offset="100%" stop-color="#0b4d22"/>
        </radialGradient>
        <linearGradient id="bmFur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c2c7cc"/><stop offset="55%" stop-color="#767d85"/><stop offset="100%" stop-color="#2c3036"/>
        </linearGradient>
      </defs>
      ${isWindup ? `<circle cx="256" cy="260" r="192" fill="none" stroke="#ff3842" stroke-width="11" stroke-dasharray="36 18" opacity="0.78"/>` : ''}
      ${isWeak ? `<circle cx="256" cy="296" r="162" fill="none" stroke="#ffd85e" stroke-width="10" stroke-dasharray="22 14" opacity="0.88"/>` : ''}
      <g transform="translate(250, ${326 + bodyShiftY}) rotate(${bodyTilt})">
        <!-- Massive Wide Red-and-Obsidian Stomper Legs & 3-Toed Clawed Feet -->
        <g transform="translate(-56, 36)">
          <path d="M-26,-6 L28,-6 L40,94 L-38,94 Z" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="6.5" stroke-linejoin="round"/>
          <!-- Dark chitin shin plate + emerald gem -->
          <path d="M-32,34 L34,34 L44,96 L-44,96 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="6"/>
          <ellipse cx="0" cy="14" rx="14" ry="18" fill="url(#bmGem)" stroke="#0a0505" stroke-width="4"/>
          <!-- Three huge black toe claws -->
          <path d="M-42,88 L-64,116 L-24,104 L-4,122 L12,104 L50,116 L38,88 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5.5" stroke-linejoin="round"/>
        </g>
        <g transform="translate(56, 36)">
          <path d="M-28,-6 L26,-6 L42,96 L-36,96 Z" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="6.5" stroke-linejoin="round"/>
          <!-- Red porous lower bell-leg + dark knee cap -->
          <path d="M-30,-4 L26,-4 L28,44 L-26,44 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5.5"/>
          <circle cx="8" cy="64" r="9" fill="#3a0a08" opacity="0.7"/>
          <circle cx="-12" cy="76" r="8" fill="#3a0a08" opacity="0.7"/>
          <path d="M-36,88 L-48,116 L-12,104 L8,122 L24,104 L62,114 L42,88 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5.5" stroke-linejoin="round"/>
        </g>

        <!-- Blood-Crimson Porous Veined Bio-Organic Torso -->
        <path d="M-92,-96 L92,-96 L78,48 L0,64 L-78,48 Z" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="7.5" stroke-linejoin="round"/>
        <!-- Organic dark web-veins & porous craters across crimson torso -->
        <path d="M-64,-72 C-24,-54 24,-54 64,-72 M-72,-28 C-18,-4 22,-4 70,-28 M-56,14 C-12,32 16,32 54,14" fill="none" stroke="#240706" stroke-width="6.5" stroke-linecap="round"/>
        <!-- Fused Obsidian-Green Chitin Plates & Glowing Emerald Gem Nodules -->
        <path d="M-54,-64 C-22,-74 4,-62 10,-32 C-16,-14 -46,-22 -54,-64 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5"/>
        <ellipse cx="26" cy="20" rx="16" ry="12" fill="url(#bmGem)" stroke="#0a0505" stroke-width="4"/>
        <ellipse cx="-24" cy="28" rx="12" ry="10" fill="url(#bmGem)" stroke="#0a0505" stroke-width="3.8"/>

        <!-- Iconic Asymmetric Right Shoulder (viewer left): Obsidian-Green Chitin Cap + Glowing Emerald Gem + Fang Spurs! -->
        <g transform="translate(-96,-64)">
          <path d="M-38,24 C-44,-18 -14,-44 30,-32 L34,26 C6,38 -24,38 -38,24 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="6.5" stroke-linejoin="round"/>
          <ellipse cx="-8" cy="-14" rx="22" ry="13" fill="url(#bmGem)" stroke="#0a0505" stroke-width="4.2"/>
          <path d="M-26,18 L-34,42 L-14,24 M-4,22 L-4,44 L10,22" fill="#e6dab8" stroke="#0a0505" stroke-width="3.6" stroke-linejoin="round"/>
        </g>

        <!-- Iconic Asymmetric Left Chest/Shoulder (viewer right): Fused Grey-Furred Beast Head Cluster + Spiked Black Shell! -->
        <g transform="translate(46,-56)">
          <!-- Spiked Obsidian Outer Shoulder -->
          <path d="M18,-36 L74,-18 L86,34 L28,36 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="6" stroke-linejoin="round"/>
          <path d="M24,-34 L34,-58 L46,-32 L60,-52 L66,-24" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="4.5" stroke-linejoin="round"/>
          <!-- Iconic Grey-Silver Furry Mane Crest on Left Chest! -->
          <path d="M-34,-24 C-38,-56 20,-62 34,-28 C38,-14 26,-4 0,-4 C-22,-4 -32,-12 -34,-24 Z" fill="url(#bmFur)" stroke="#0a0505" stroke-width="5" stroke-linejoin="round"/>
          <!-- Fused Black Beast Face beneath Fur -->
          <path d="M-26,-10 L26,-10 L22,28 L0,40 L-22,28 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5" stroke-linejoin="round"/>
          <circle cx="-8" cy="10" r="4.5" fill="#d9e4ec"/>
          <circle cx="10" cy="10" r="4.5" fill="#d9e4ec"/>
        </g>

        <!-- COLOSSAL CURVED JET-BLACK SCYTHE-BLADE RIGHT ARM (viewer left — iconic weapon arm!) -->
        <g transform="translate(-108, -26) rotate(${rightClawRot})">
          <!-- Muscular Crimson Upper Arm -->
          <rect x="-24" y="-6" width="48" height="62" rx="20" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="6"/>
          <!-- Giant Curved Jet-Black Scythe-Blade Forearm & Dorsal Spurs -->
          <path d="M-26,42 L26,42 L34,112 C28,162 4,202 -28,236 C-34,186 -36,128 -26,42 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="6.5" stroke-linejoin="round"/>
          <path d="M-28,54 L-58,28 L-28,84 L-56,74 L-28,112" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="5" stroke-linejoin="round"/>
          <path d="M8,66 L16,138 C10,168 -4,192 -18,212" fill="none" stroke="#5a7062" stroke-width="4" stroke-linecap="round"/>
        </g>

        <!-- Left Arm: Obsidian Curved Pincer Claw -->
        <g transform="translate(106, -24) rotate(${leftClawRot})">
          <rect x="-22" y="-6" width="44" height="58" rx="18" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="6"/>
          <path d="M-22,42 L26,42 L36,112 C20,144 -8,148 -24,126 C-8,118 4,104 -2,84 L-24,88 Z" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="6" stroke-linejoin="round"/>
          <path d="M24,62 L54,50 L28,86" fill="url(#bmChitin)" stroke="#0a0505" stroke-width="4.8" stroke-linejoin="round"/>
          <ellipse cx="4" cy="76" rx="9" ry="12" fill="url(#bmGem)" stroke="#0a0505" stroke-width="3.2"/>
        </g>

        <!-- Iconic Black Demon Beast Head: Tall Crimson-Veined Bio-Skull + Glowing Bright Yellow Eyes! -->
        <g transform="translate(-4, -158)">
          <!-- Thick Veined Crimson Neck -->
          <path d="M-38,24 L38,24 L48,72 L-48,72 Z" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="6"/>
          <circle cx="-18" cy="50" r="7" fill="#210605"/>
          <circle cx="16" cy="54" r="8" fill="#210605"/>
          <!-- Narrow Tall Bio-Organic Skull Dome -->
          <ellipse cx="0" cy="-16" rx="54" ry="64" fill="url(#bmFlesh)" stroke="#0a0505" stroke-width="7"/>
          <!-- Intricate Black Web-Armor Veins Wrapping Skull -->
          <path d="M-46,-40 C-18,-28 18,-28 46,-40 M-32,-68 L-10,-12 L0,38 L10,-12 L32,-68 M-48,2 L-16,18 L0,46 L16,18 L48,2" fill="none" stroke="#140909" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- Dark Eye Sockets + Piercing Glowing Bright Yellow Eyes -->
          <path d="M-42,-16 L-10,-4 L-18,16 L-44,6 Z" fill="#120707"/>
          <path d="M42,-16 L10,-4 L18,16 L44,6 Z" fill="#120707"/>
          <ellipse cx="-24" cy="-2" rx="13" ry="7.5" transform="rotate(14 -24 -2)" fill="${eyeCol}"/>
          <ellipse cx="24" cy="-2" rx="13" ry="7.5" transform="rotate(-14 24 -2)" fill="${eyeCol}"/>
        </g>

        ${isWeak ? `<circle cx="0" cy="-18" r="28" fill="#ffe266" stroke="#ffffff" stroke-width="5" opacity="0.92"/>` : ''}
      </g>
    </svg>`;
  }

  // ---- Canon Floating Weapons around Yanlong (烈焰弓 / 烈焰镖 / 火焰龙拳套 / 烈焰月牙刀影) ----
  function flameBowSvg(drawn = false) {
    // Canon 烈焰弓: symmetrical red-silver dragon-wing energy bow + golden energy bowstring (+ fiery light arrow when drawn)
    const pullX = drawn ? -64 : -18;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="fbSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#dce7f5"/><stop offset="100%" stop-color="#7c8da3"/></linearGradient>
        <linearGradient id="fbRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff5e52"/><stop offset="50%" stop-color="#df1e28"/><stop offset="100%" stop-color="#8c0b14"/></linearGradient>
        <radialGradient id="fbGold" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#fffce0"/><stop offset="45%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#d96b08"/></radialGradient>
      </defs>
      <g transform="translate(132,128)">
        <!-- Glowing Golden Energy Bowstring -->
        <polyline points="-18,-102 ${pullX},0 -18,102" fill="none" stroke="#ffe570" stroke-width="${drawn ? 6 : 4}" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Upper Curved Silver-Red Dragon-Wing Limb -->
        <path d="M12,-18 C52,-46 46,-88 -24,-114 C6,-84 18,-52 -6,-20 Z" fill="url(#fbSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M8,-26 C36,-50 32,-80 -12,-102 C6,-78 12,-52 -2,-28 Z" fill="url(#fbRed)"/>
        <path d="M36,-54 L58,-70 L42,-38 Z" fill="url(#fbRed)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
        <!-- Lower Symmetric Dragon-Wing Limb -->
        <path d="M12,18 C52,46 46,88 -24,114 C6,84 18,52 -6,20 Z" fill="url(#fbSilver)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <path d="M8,26 C36,50 32,80 -12,102 C6,78 12,52 -2,28 Z" fill="url(#fbRed)"/>
        <path d="M36,54 L58,70 L42,38 Z" fill="url(#fbRed)" stroke="#090e18" stroke-width="4" stroke-linejoin="round"/>
        <!-- Central Dragon Crest Grip + Amber Core -->
        <polygon points="-8,-34 28,-18 38,0 28,18 -8,34 -16,0" fill="url(#fbRed)" stroke="#090e18" stroke-width="5" stroke-linejoin="round"/>
        <polygon points="-2,-20 18,-10 24,0 18,10 -2,20" fill="url(#fbSilver)" stroke="#090e18" stroke-width="3"/>
        <circle cx="14" cy="0" r="11" fill="url(#fbGold)" stroke="#090e18" stroke-width="3.2"/>
        ${drawn ? `
          <!-- Blazing Drawn Flame Arrow -->
          <line x1="${pullX}" y1="0" x2="72" y2="0" stroke="#fff4a8" stroke-width="7" stroke-linecap="round"/>
          <polygon points="58,-14 96,0 58,14 68,0" fill="#ff7324" stroke="#fff7c2" stroke-width="2.5"/>
        ` : ''}
      </g>
    </svg>`;
  }

  function flameGauntletSvg() {
    // Canon 火焰拳 floating fiery red-silver dragon gauntlet (homage to zoom/real3.jpg)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="fgSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#cfdce9"/><stop offset="100%" stop-color="#708096"/></linearGradient>
        <linearGradient id="fgRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6b38"/><stop offset="50%" stop-color="#e31e28"/><stop offset="100%" stop-color="#8a0a12"/></linearGradient>
        <radialGradient id="fgFire" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#fffbe0"/><stop offset="45%" stop-color="#ffbe33"/><stop offset="100%" stop-color="#ff4d1c" stop-opacity="0"/></radialGradient>
      </defs>
      <circle cx="136" cy="126" r="96" fill="url(#fgFire)" opacity="0.65"/>
      <g transform="translate(124,130) rotate(-14)">
        <!-- Blazing Flame Tail behind Gauntlet -->
        <path d="M-24,-28 L-96,-48 L-68,-10 L-108,8 L-64,22 L-92,50 L-24,28 Z" fill="#ff7b24" opacity="0.88"/>
        <!-- Banded Silver-Black Yanlong Forearm Cuff -->
        <rect x="-56" y="-26" width="66" height="52" rx="14" fill="#181c26" stroke="#090e18" stroke-width="5.5"/>
        <rect x="-46" y="-28" width="12" height="56" rx="4" fill="url(#fgSilver)" stroke="#090e18" stroke-width="3.2"/>
        <rect x="-26" y="-28" width="12" height="56" rx="4" fill="url(#fgSilver)" stroke="#090e18" stroke-width="3.2"/>
        <!-- Crimson Dorsal Fin -->
        <path d="M-48,-26 L-28,-54 L-12,-32 L6,-52 L14,-26 Z" fill="url(#fgRed)" stroke="#090e18" stroke-width="4.5" stroke-linejoin="round"/>
        <!-- Armored Clenched Dragon Fist -->
        <path d="M4,-34 L54,-30 C72,-28 80,-14 78,4 C76,22 64,34 46,34 L4,30 Z" fill="url(#fgRed)" stroke="#090e18" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M18,-22 L56,-18 L60,16 L18,18 Z" fill="url(#fgSilver)" stroke="#090e18" stroke-width="3.5"/>
        <!-- Knuckle Gold Energy Studs -->
        <circle cx="58" cy="-14" r="7.5" fill="#ffe266" stroke="#090e18" stroke-width="2.5"/>
        <circle cx="62" cy="2" r="7.5" fill="#ffe266" stroke="#090e18" stroke-width="2.5"/>
        <circle cx="56" cy="18" r="7.5" fill="#ffe266" stroke="#090e18" stroke-width="2.5"/>
      </g>
    </svg>`;
  }

  function bowHoloSvg() {
    // Option 1: Translucent Glowing Red-Gold Holographic Energy Bow (summoned only at the instant of firing!)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <radialGradient id="bhGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ff9b3d" stop-opacity="0.45"/>
          <stop offset="65%" stop-color="#ff2e38" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#ff2e38" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="bhBeam" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff4b8"/><stop offset="45%" stop-color="#ff6e26"/><stop offset="100%" stop-color="#e61c2e"/>
        </linearGradient>
      </defs>
      <circle cx="136" cy="128" r="112" fill="url(#bhGlow)"/>
      <g transform="translate(132,128)">
        <circle cx="14" cy="0" r="66" fill="none" stroke="#ff6b38" stroke-width="3" stroke-dasharray="14 10" opacity="0.72"/>
        <polyline points="-18,-102 -68,0 -18,102" fill="none" stroke="#fff3a8" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M12,-18 C52,-46 46,-88 -24,-114 C6,-84 18,-52 -6,-20 Z" fill="url(#bhBeam)" fill-opacity="0.76" stroke="#fff2b2" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M12,18 C52,46 46,88 -24,114 C6,84 18,52 -6,20 Z" fill="url(#bhBeam)" fill-opacity="0.76" stroke="#fff2b2" stroke-width="3.5" stroke-linejoin="round"/>
        <polygon points="-8,-34 28,-18 38,0 28,18 -8,34 -16,0" fill="#ff3b2e" fill-opacity="0.82" stroke="#ffe794" stroke-width="3.5"/>
        <circle cx="14" cy="0" r="11" fill="#fff7cc"/>
        <line x1="-68" y1="0" x2="82" y2="0" stroke="#fff9cc" stroke-width="6.5" stroke-linecap="round"/>
        <polygon points="62,-13 102,0 62,13 72,0" fill="#ff9d2e" stroke="#fff8c4" stroke-width="2.5"/>
      </g>
    </svg>`;
  }

  function flameWingsSvg() {
    // Option 3: Translucent Flowing Red-Gold Awakened Dragon Flame Wings behind Yanlong!
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 360" width="512" height="360">
      <defs>
        <linearGradient id="fwOuter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff29c" stop-opacity="0.92"/>
          <stop offset="38%" stop-color="#ff6e24" stop-opacity="0.82"/>
          <stop offset="80%" stop-color="#d91828" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="#7a0714" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="fwInner" x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stop-color="#fffbe0" stop-opacity="0.95"/>
          <stop offset="55%" stop-color="#ffba33" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="#ff481c" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <!-- Left Swept Dragon Flame Wing -->
      <g transform="translate(256,195)">
        <path d="M-24,8 C-74,-52 -156,-132 -238,-156 C-198,-94 -184,-58 -226,-42 C-166,-22 -148,4 -198,38 C-132,32 -98,42 -136,84 C-78,66 -46,48 -20,34 Z" fill="url(#fwOuter)" stroke="#ffd670" stroke-width="3" stroke-opacity="0.75"/>
        <path d="M-26,10 C-68,-34 -128,-88 -188,-108 C-152,-58 -140,-34 -168,-20 C-118,-4 -92,16 -122,42 C-74,34 -46,28 -22,22 Z" fill="url(#fwInner)"/>
      </g>
      <!-- Right Symmetric Dragon Flame Wing -->
      <g transform="translate(256,195) scale(-1,1)">
        <path d="M-24,8 C-74,-52 -156,-132 -238,-156 C-198,-94 -184,-58 -226,-42 C-166,-22 -148,4 -198,38 C-132,32 -98,42 -136,84 C-78,66 -46,48 -20,34 Z" fill="url(#fwOuter)" stroke="#ffd670" stroke-width="3" stroke-opacity="0.75"/>
        <path d="M-26,10 C-68,-34 -128,-88 -188,-108 C-152,-58 -140,-34 -168,-20 C-118,-4 -92,16 -122,42 C-74,34 -46,28 -22,22 Z" fill="url(#fwInner)"/>
      </g>
    </svg>`;
  }

  function floatingBladeSvg() {
    // Standalone C-shaped Crescent 烈焰刀 sprite for evolved floating spectral blade!
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      ${YANLONG_DEFS}
      <g transform="translate(128,128) scale(0.68) rotate(-22)"><use href="#yh-blade"/></g>
    </svg>`;
  }

  const svgSourceByTexture = new Map();

  function svgToTexture(svgString, size = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const tex = new T.CanvasTexture(canvas);
    svgSourceByTexture.set(tex, svgString);
    tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      tex.needsUpdate = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
    return { tex, canvas };
  }

  function eagleRingSvg() {
    // Canon 风鹰环 (Silver-Blue Serrated Spinning Chakram Ring from Photo 4!)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="erSilver" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#dce8f5"/><stop offset="100%" stop-color="#7c8fa6"/></linearGradient>
        <linearGradient id="erBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#64c2ff"/><stop offset="55%" stop-color="#1868e8"/><stop offset="100%" stop-color="#0a2d82"/></linearGradient>
      </defs>
      <circle cx="128" cy="128" r="108" fill="none" stroke="#45c4ff" stroke-width="8" stroke-dasharray="42 26" opacity="0.62"/>
      <g transform="translate(128,128)">
        <!-- 8 Sharp Swept Serrated Silver Chakram Blades -->
        <path d="
          M0,-102 L26,-78 L68,-80 L64,-44 L102,-24 L78,10 L96,48 L56,56 L50,96 L14,76
          L-18,102 L-34,68 L-76,72 L-66,34 L-102,12 L-72,-20 L-88,-58 L-48,-58 L-40,-96 L-12,-76 Z"
          fill="url(#erSilver)" stroke="#08101c" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="0" cy="0" r="64" fill="url(#erBlue)" stroke="#08101c" stroke-width="5"/>
        <circle cx="0" cy="0" r="46" fill="url(#erSilver)" stroke="#08101c" stroke-width="4"/>
        <!-- Hollow Chakram Center -->
        <circle cx="0" cy="0" r="28" fill="#08101c" fill-opacity="0.01" stroke="#45c4ff" stroke-width="4"/>
      </g>
    </svg>`;
  }

  function boomerangSvg() {
    // High-visibility twin-crescent fiery Yanlong Boomerang (烈焰回旋镖)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="bmSilver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#dfe9f5"/><stop offset="100%" stop-color="#8da0b8"/>
        </linearGradient>
        <linearGradient id="bmRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ff6a33"/><stop offset="50%" stop-color="#e61f29"/><stop offset="100%" stop-color="#9c0b16"/>
        </linearGradient>
        <radialGradient id="bmCore" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="#fffbe0"/><stop offset="45%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#e86f0c"/>
        </radialGradient>
      </defs>
      <!-- Outer Fiery Spin Blur Ring -->
      <circle cx="128" cy="128" r="106" fill="none" stroke="#ff7a24" stroke-width="10" stroke-dasharray="46 28" opacity="0.65"/>
      <!-- Twin Curved Crescent Boomerang Wings (S-balanced spinning pair) -->
      <g transform="translate(128,128)">
        <!-- Wing 1 (Upper-Right Crescent Sweeping Blade) -->
        <path d="M-8,-16 C24,-34 74,-52 104,-96 C100,-34 62,14 14,18 Z" fill="url(#bmSilver)" stroke="#12090d" stroke-width="5" stroke-linejoin="round"/>
        <path d="M0,-12 C28,-28 62,-42 88,-74 C80,-34 52,2 14,8 Z" fill="url(#bmRed)"/>
        <path d="M18,-18 C42,-28 64,-42 78,-62" fill="none" stroke="#ffe57f" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Wing 2 (Lower-Left Symmetric Crescent Sweeping Blade) -->
        <g transform="rotate(180)">
          <path d="M-8,-16 C24,-34 74,-52 104,-96 C100,-34 62,14 14,18 Z" fill="url(#bmSilver)" stroke="#12090d" stroke-width="5" stroke-linejoin="round"/>
          <path d="M0,-12 C28,-28 62,-42 88,-74 C80,-34 52,2 14,8 Z" fill="url(#bmRed)"/>
          <path d="M18,-18 C42,-28 64,-42 78,-62" fill="none" stroke="#ffe57f" stroke-width="3.5" stroke-linecap="round"/>
        </g>
        <!-- Central Flame Dragon Hub -->
        <polygon points="0,-32 26,0 0,32 -26,0" fill="url(#bmRed)" stroke="#12090d" stroke-width="5" stroke-linejoin="round"/>
        <circle cx="0" cy="0" r="15" fill="url(#bmCore)" stroke="#12090d" stroke-width="4"/>
        <circle cx="-4" cy="-4" r="4.5" fill="#ffffff" opacity="0.85"/>
      </g>
    </svg>`;
  }

  function createSealFloorTexture() {
    // Ground fire-seal formation for 封魔斩 Ultimate (红莲炎印光阵)
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256, 256);

    // Outer double ring
    ctx.strokeStyle = 'rgba(255, 86, 48, 0.92)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 236, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 118, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 212, 0, Math.PI * 2); ctx.stroke();

    // 8-point tokusatsu star octagon
    ctx.strokeStyle = 'rgba(255, 118, 56, 0.82)';
    ctx.lineWidth = 5;
    for (let r = 0; r < 2; r++) {
      ctx.save();
      ctx.rotate((r * Math.PI) / 4);
      ctx.strokeRect(-148, -148, 296, 296);
      ctx.restore();
    }

    // Inner ring + glowing 「炎」 character
    ctx.fillStyle = 'rgba(224, 34, 44, 0.24)';
    ctx.beginPath(); ctx.arc(0, 0, 126, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffdf78';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#fff3d4';
    ctx.shadowColor = '#ff4424';
    ctx.shadowBlur = 18;
    ctx.font = '900 132px "KaiTi","STKaiti","Microsoft YaHei UI",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('炎', 0, 8);

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createSealCardTexture(char = '斩') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');

    const isCapture = char === '封';
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    if (isCapture) {
      grad.addColorStop(0, 'rgba(255, 198, 56, 0.78)');
      grad.addColorStop(0.5, 'rgba(224, 52, 42, 0.62)');
      grad.addColorStop(1, 'rgba(255, 152, 38, 0.82)');
    } else {
      grad.addColorStop(0, 'rgba(255, 68, 56, 0.72)');
      grad.addColorStop(0.5, 'rgba(225, 24, 38, 0.56)');
      grad.addColorStop(1, 'rgba(255, 118, 38, 0.78)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 356, 22);
    ctx.fill();

    ctx.strokeStyle = isCapture ? '#ffe580' : '#ff9884';
    ctx.lineWidth = 8;
    ctx.shadowColor = isCapture ? '#ff9d24' : '#ff3824';
    ctx.shadowBlur = 18;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 232, 198, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(30, 30, 196, 324, 14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 206, 178, 0.9)';
    ctx.lineWidth = 3;
    for (const [cx, cy] of [[48, 48], [208, 48], [48, 336], [208, 336]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#fff8ec';
    ctx.shadowColor = isCapture ? '#ff8c1a' : '#ff5626';
    ctx.shadowBlur = 24;
    ctx.font = '900 156px "KaiTi", "STKaiti", "Microsoft YaHei UI", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 128, 202);

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createRiftPortalTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.translate(128, 128);

    // Swirling dark-violet shadow rift vortex
    const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 120);
    g.addColorStop(0, 'rgba(18, 6, 32, 0.98)');
    g.addColorStop(0.45, 'rgba(92, 24, 148, 0.88)');
    g.addColorStop(0.76, 'rgba(232, 42, 118, 0.72)');
    g.addColorStop(1, 'rgba(232, 42, 118, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dimensional spiral arcs
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 110, 186, 0.85)' : 'rgba(178, 108, 255, 0.8)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(14, 0, 52 + (i % 2) * 18, 0.2, 1.85);
      ctx.stroke();
      ctx.restore();
    }

    // Inner glowing rift eye
    ctx.fillStyle = '#08030f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff6aa8';
    ctx.lineWidth = 4;
    ctx.stroke();

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  function createGroundShadowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(3, 6, 14, 0.78)');
    g.addColorStop(0.58, 'rgba(3, 6, 14, 0.42)');
    g.addColorStop(1, 'rgba(3, 6, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(canvas);
  }

  function createArenaFloorTexture(baseColor = '#182438', gridColor = 'rgba(138, 178, 224, 0.2)', style = 'rooftop') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = style === 'shadow_realm' ? 3 : 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }

    if (style === 'harbor') {
      // Coastal dock steel seams + faint amber warning ticks
      ctx.fillStyle = 'rgba(255, 206, 86, 0.14)';
      for (let x = 0; x < 512; x += 128) ctx.fillRect(x, 0, 26, 8);
    } else if (style === 'shadow_realm') {
      // Subtle glowing crimson-violet obsidian rune intersections
      ctx.fillStyle = 'rgba(255, 86, 168, 0.22)';
      for (let x = 64; x < 512; x += 128) {
        for (let y = 64; y < 512; y += 128) {
          ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = 'rgba(210, 232, 255, 0.1)';
      for (let x = 0; x < 512; x += 64) {
        for (let y = 0; y < 512; y += 64) ctx.fillRect(x + 6, y + 6, 4, 4);
      }
    }

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(9, 9);
    return tex;
  }

  function jiewangSvg(mode = 'idle') {
    // 界王兽 (1:1 Canon Redraw from refs/armor-hero-1/异能兽/界王兽-01-全身正面修复图.png!)
    // Iconic golden-ivory horned cobra hood + fanged serpent head + ribbed cobra neck
    // + signature red-and-white checkered oval chest shield & pointed waist apron + crimson forearms/shins + spined bone hip fins + 3-toed claws + tail!
    const isWind = mode === 'windup';
    const isWeak = mode === 'weakened';
    const armRot = isWind ? -42 : isWeak ? 24 : 18;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
      <defs>
        <linearGradient id="jwBone" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stop-color="#f2e4b8"/><stop offset="48%" stop-color="#bca46e"/><stop offset="100%" stop-color="#5c4c2e"/>
        </linearGradient>
        <linearGradient id="jwDarkBone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#877348"/><stop offset="100%" stop-color="#2e2414"/>
        </linearGradient>
        <linearGradient id="jwCrimson" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d64d56"/><stop offset="58%" stop-color="#9e262f"/><stop offset="100%" stop-color="#541016"/>
        </linearGradient>
        <pattern id="jwPlaid" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="22" height="22" fill="#f2dde0"/>
          <rect width="11" height="22" fill="#b82c3e" opacity="0.72"/>
          <rect width="22" height="11" fill="#8f182a" opacity="0.62"/>
        </pattern>
      </defs>
      ${isWind ? `<circle cx="256" cy="250" r="196" fill="none" stroke="#ff3864" stroke-width="11" stroke-dasharray="34 18" opacity="0.78"/>` : ''}
      ${isWeak ? `<circle cx="256" cy="288" r="168" fill="none" stroke="#ffe266" stroke-width="10" stroke-dasharray="22 14" opacity="0.88"/>` : ''}
      <g transform="translate(256, ${278 + (isWeak ? 26 : 0)}) rotate(${isWeak ? 7 : isWind ? -3 : 0})">
        <!-- Curving Reptilian Cobra Tail behind Legs -->
        <path d="M-10,124 C-22,172 34,190 116,174 C76,172 28,164 16,120 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6.5" stroke-linejoin="round"/>
        <!-- Crimson Shins & Golden-Bone 3-Toed Taloned Feet -->
        <path d="M-66,88 L-74,162 L-34,162 L-24,96 Z" fill="url(#jwCrimson)" stroke="#1b140a" stroke-width="6.5"/>
        <path d="M66,88 L74,162 L34,162 L24,96 Z" fill="url(#jwCrimson)" stroke="#1b140a" stroke-width="6.5"/>
        <path d="M-84,158 L-114,186 L-78,176 L-64,194 L-50,176 L-28,184 L-32,158 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M84,158 L114,186 L78,176 L64,194 L50,176 L28,184 L32,158 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="5.5" stroke-linejoin="round"/>

        <!-- Iconic Massive Spined Bone Hip Wings (Wide Silhouette!) -->
        <path d="M-56,16 C-88,28 -116,6 -126,28 C-110,64 -96,104 -68,128 L-28,108 L-34,24 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6.5" stroke-linejoin="round"/>
        <path d="M56,16 C88,28 116,6 126,28 C110,64 96,104 68,128 L28,108 L34,24 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6.5" stroke-linejoin="round"/>
        <path d="M-98,42 L-64,52 M-92,70 L-58,76 M98,42 L64,52 M92,70 L58,76" stroke="#2e2414" stroke-width="5" stroke-linecap="round"/>

        <!-- Arms (Golden Bone Upper + Crimson Forearm Guard + Bone Clawed Hands) -->
        <g transform="translate(-76,-48) rotate(${armRot})">
          <path d="M-18,-8 L18,-8 L16,52 L-16,52 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6"/>
          <path d="M-16,44 L16,44 L14,88 L-14,88 Z" fill="url(#jwCrimson)" stroke="#1b140a" stroke-width="5.5"/>
          <path d="M-14,84 L-26,126 L-6,108 L6,128 L16,84 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="5" stroke-linejoin="round"/>
        </g>
        <g transform="translate(76,-48) rotate(${-armRot})">
          <path d="M-18,-8 L18,-8 L16,52 L-16,52 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6"/>
          <path d="M-16,44 L16,44 L14,88 L-14,88 Z" fill="url(#jwCrimson)" stroke="#1b140a" stroke-width="5.5"/>
          <path d="M-14,84 L-16,128 L6,108 L26,126 L14,84 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="5" stroke-linejoin="round"/>
        </g>

        <!-- Flame-Spiked Golden Bone Shoulders -->
        <path d="M-66,-68 L-126,-116 L-104,-68 L-128,-48 L-68,-34 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6" stroke-linejoin="round"/>
        <path d="M66,-68 L126,-116 L104,-68 L128,-48 L68,-34 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6" stroke-linejoin="round"/>

        <!-- Torso + Iconic Red-White Checkered Oval Chest Shield & Pointed Waist Apron! -->
        <path d="M-64,-68 L64,-68 L54,32 L-54,32 Z" fill="url(#jwDarkBone)" stroke="#1b140a" stroke-width="6.5"/>
        <rect x="-54" y="14" width="108" height="22" rx="6" fill="url(#jwBone)" stroke="#1b140a" stroke-width="5"/>
        <path d="M-48,30 L48,30 L0,162 Z" fill="url(#jwPlaid)" stroke="#7a1b2a" stroke-width="6" stroke-linejoin="round"/>
        <ellipse cx="0" cy="-22" rx="50" ry="44" fill="url(#jwPlaid)" stroke="#7a1b2a" stroke-width="6"/>

        <!-- Iconic Giant Golden-Ivory Spined Cobra Hood & Ribbed Neck! -->
        <g transform="translate(0,-136)">
          <!-- Spined Outer Cobra Hood Flare -->
          <path d="M-50,64 C-88,28 -116,-36 -108,-78 L-86,-106 L-68,-74 L-52,-112 L-24,-78 L0,-92 L24,-78 L52,-112 L68,-74 L86,-106 L108,-78 C116,-36 88,28 50,64 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="7" stroke-linejoin="round"/>
          <!-- Dark Hood Shadow Recess & Ribbed Golden Cobra Belly Scales -->
          <path d="M-68,-58 C-74,-14 -54,34 -34,62 L34,62 C54,34 74,-14 68,-58 Z" fill="url(#jwDarkBone)" stroke="#1b140a" stroke-width="5"/>
          <path d="M-56,-34 Q0,-18 56,-34 M-52,-14 Q0,2 52,-14 M-46,6 Q0,22 46,6 M-38,26 Q0,40 38,26 M-30,44 Q0,56 30,44" fill="none" stroke="#f2e4b8" stroke-width="8" stroke-linecap="round"/>
          <!-- Fierce Cobra Serpent Head with Open Fanged Red Mouth! -->
          <path d="M-32,-68 C-26,-96 26,-96 32,-68 L22,-26 L0,-14 L-22,-26 Z" fill="url(#jwBone)" stroke="#1b140a" stroke-width="6" stroke-linejoin="round"/>
          <path d="M-16,-48 L16,-48 L8,-22 L-8,-22 Z" fill="#8f1422" stroke="#1b140a" stroke-width="3.5"/>
          <path d="M-12,-46 L-8,-34 L-4,-46 M4,-46 L8,-34 L12,-46" fill="#fff8e8"/>
          <polygon points="-24,-66 -10,-60 -16,-52" fill="${isWind ? '#ff2a5f' : '#ff4d2e'}"/>
          <polygon points="24,-66 10,-60 16,-52" fill="${isWind ? '#ff2a5f' : '#ff4d2e'}"/>
        </g>
        ${isWeak ? `<text x="0" y="-232" text-anchor="middle" font-size="38" font-weight="900" fill="#ffe666" stroke="#240b36" stroke-width="6">虚弱!</text>` : ''}
      </g>
    </svg>`;
  }

  function darkYanlongSvg(mode = 'idle') {
    // 黑暗炎龙（第44集张健黑化版 — 与正式炎龙侠完全相同的红银金铠甲与全套亲自换手武器姿态，仅蓝色复眼变为漆黑 + 微弱黑紫邪气！）
    const isWeak = mode === 'weakened';
    const isWind = mode === 'windup';
    const poseKey = isWind ? 'attack' : (YANLONG_POSE_BODIES[mode] ? mode : 'idle');
    const isHotPose = isWind || poseKey === 'attack' || poseKey === 'bow' || poseKey === 'punch' || poseKey === 'ult';
    // Reuse 100% identical YANLONG_DEFS, swapping ONLY visorBlue & its bright cyan eye glints into pitch-black corrupted eyes!
    const darkDefs = YANLONG_DEFS
      .replace(
        /<linearGradient id="visorBlue"[\s\S]*?<\/linearGradient>/,
        `<linearGradient id="visorBlue" x1="0.15" y1="0" x2="0.82" y2="1">
          <stop offset="0%" stop-color="#2b2d38"/>
          <stop offset="28%" stop-color="#111218"/>
          <stop offset="70%" stop-color="#050508"/>
          <stop offset="100%" stop-color="#000000"/>
        </linearGradient>`
      )
      .replace(/fill="#8eeaff" opacity="0.52"/g, 'fill="#3b1d4a" opacity="0.34"')
      .replace(/fill="#52b8ff" opacity="0.34"/g, 'fill="#1c0d26" opacity="0.45"')
      .replace(/fill="#8be8ff" opacity="0.4"/g, 'fill="#3b1d4a" opacity="0.3"')
      .replace(/fill="#ffffff" opacity="0.78"/g, `fill="${isHotPose ? '#ff2e63' : '#525266'}" opacity="0.55"`)
      .replace(/fill="#ffffff" opacity="0.58"/g, `fill="${isHotPose ? '#ff2e63' : '#404052'}" opacity="0.45"`);

    const aura = `<defs><radialGradient id="dyEvilAura" cx="50%" cy="54%" r="52%"><stop offset="0%" stop-color="#581c87" stop-opacity="${isHotPose ? 0.48 : 0.28}"/><stop offset="68%" stop-color="#1e062c" stop-opacity="0.16"/><stop offset="100%" stop-color="#09030f" stop-opacity="0"/></radialGradient></defs>
      <circle cx="252" cy="280" r="204" fill="url(#dyEvilAura)"/>
      ${isHotPose ? `<circle cx="252" cy="276" r="186" fill="none" stroke="#c026d3" stroke-width="8" stroke-dasharray="28 16" opacity="0.68"/>` : ''}
      ${isWeak ? `<circle cx="252" cy="296" r="164" fill="none" stroke="#ffe266" stroke-width="9" stroke-dasharray="22 14" opacity="0.88"/>` : ''}`;

    const body = YANLONG_POSE_BODIES[poseKey] || YANLONG_POSE_BODIES.idle;
    const wrappedBody = isWeak
      ? `<g transform="translate(0,22) rotate(5 256 320)">${body}</g><text x="256" y="74" text-anchor="middle" font-size="38" font-weight="900" fill="#ffe666" stroke="#180a24" stroke-width="6">虚弱!</text>`
      : body;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${darkDefs}${aura}${wrappedBody}</svg>`;
  }

  function buildAll() {
    const hero = {};
    const heroDefaults = {};
    for (const pose of ['idle', 'run', 'attack', 'ult', 'bow', 'punch']) {
      const built = svgToTexture(yanlongSvg(pose), 512);
      hero[pose] = built.tex;
      heroDefaults[pose] = built.tex;
    }

    const enemies = {
      swarm: { idle: svgToTexture(enemySvg('swarm', false), 256).tex, windup: svgToTexture(enemySvg('swarm', true), 256).tex },
      grunt: { idle: svgToTexture(enemySvg('grunt', false), 256).tex, windup: svgToTexture(enemySvg('grunt', true), 256).tex },
      ranger: { idle: svgToTexture(enemySvg('ranger', false), 256).tex, windup: svgToTexture(enemySvg('ranger', true), 256).tex },
      splitter: { idle: svgToTexture(enemySvg('splitter', false), 256).tex, windup: svgToTexture(enemySvg('splitter', true), 256).tex },
      shielder: { idle: svgToTexture(enemySvg('shielder', false), 256).tex, windup: svgToTexture(enemySvg('shielder', true), 256).tex },
      brute: { idle: svgToTexture(enemySvg('brute', false), 256).tex, windup: svgToTexture(enemySvg('brute', true), 256).tex },
      boss: {
        idle: svgToTexture(bossSvg('idle'), 512).tex,
        windup: svgToTexture(bossSvg('windup'), 512).tex,
        weakened: svgToTexture(bossSvg('weakened'), 512).tex
      },
      jiewang: {
        idle: svgToTexture(jiewangSvg('idle'), 512).tex,
        windup: svgToTexture(jiewangSvg('windup'), 512).tex,
        weakened: svgToTexture(jiewangSvg('weakened'), 512).tex
      },
      dark_yanlong: {
        idle: svgToTexture(darkYanlongSvg('idle'), 512).tex,
        run: svgToTexture(darkYanlongSvg('run'), 512).tex,
        attack: svgToTexture(darkYanlongSvg('attack'), 512).tex,
        bow: svgToTexture(darkYanlongSvg('bow'), 512).tex,
        punch: svgToTexture(darkYanlongSvg('punch'), 512).tex,
        ult: svgToTexture(darkYanlongSvg('ult'), 512).tex,
        windup: svgToTexture(darkYanlongSvg('attack'), 512).tex,
        weakened: svgToTexture(darkYanlongSvg('weakened'), 512).tex
      }
    };

    const sealCard = createSealCardTexture('斩');
    const sealCaptureCard = createSealCardTexture('封');
    const sealFloor = createSealFloorTexture();
    const riftPortal = createRiftPortalTexture();
    const boomerang = svgToTexture(boomerangSvg(), 256).tex;
    const eagleRing = svgToTexture(eagleRingSvg(), 256).tex;
    const weapons = {
      bow: svgToTexture(flameBowSvg(false), 256).tex,
      bowDraw: svgToTexture(flameBowSvg(true), 256).tex,
      bowHolo: svgToTexture(bowHoloSvg(), 256).tex,
      flameWings: svgToTexture(flameWingsSvg(), 512).tex,
      gauntlet: svgToTexture(flameGauntletSvg(), 256).tex,
      bladeOrbit: svgToTexture(floatingBladeSvg(), 256).tex,
      boomerang,
      eagleRing
    };
    const groundShadow = createGroundShadowTexture();
    const arenaFloor = createArenaFloorTexture();

    const extra = window.ArmorRoster ? window.ArmorRoster.buildExtraSprites(T, svgToTexture) : null;
    const more = window.ArmorExtra ? window.ArmorExtra.buildMoreSprites(T, svgToTexture) : null;
    const emp = window.ArmorEmperor ? window.ArmorEmperor.buildEmperorSprites(T, svgToTexture) : null;
    if (more && more.thunderAxe) weapons.thunderAxe = more.thunderAxe;
    if (emp && emp.shenshanMaster) enemies.shenshan_master = emp.shenshanMaster;

    // ---- 血脉试炼 · 四副铠甲的暗紫幻影贴图（trial_fengying / trial_heixi / trial_dihu / trial_xueao）----
    // 首屏空闲后再生成，不拖慢开局加载；若玩家抢先进入试炼，ensurePhantomBank 会同步补建
    const phantomKindMap = {
      trial_fengying: ['roster', 'fengying'],
      trial_heixi: ['roster', 'heixi'],
      trial_dihu: ['extra', 'dihu'],
      trial_xueao: ['extra', 'xueao']
    };
    function ensurePhantomBank(kind) {
      if (enemies[kind]) return enemies[kind];
      const m = phantomKindMap[kind];
      if (!m) return null;
      const built = m[0] === 'roster'
        ? (window.ArmorRoster && window.ArmorRoster.buildPhantomSprites ? window.ArmorRoster.buildPhantomSprites(T, svgToTexture) : null)
        : (window.ArmorExtra && window.ArmorExtra.buildMorePhantomSprites ? window.ArmorExtra.buildMorePhantomSprites(T, svgToTexture) : null);
      if (built && built[m[1]]) enemies[kind] = built[m[1]];
      return enemies[kind] || null;
    }
    let phantomWarmScheduled = false;
    function warmPhantomBanks() {
      if (phantomWarmScheduled) return;
      phantomWarmScheduled = true;
      const run = () => { for (const k of Object.keys(phantomKindMap)) { try { ensurePhantomBank(k); } catch (e) {} } };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
      else setTimeout(run, 1800);
    }
    warmPhantomBanks();
    const heroes = {
      yanlong: hero,
      fengying: extra ? extra.fengying : hero,
      heixi: extra ? extra.heixi : hero,
      dihu: more ? more.dihu : hero,
      xueao: more ? more.xueao : hero,
      emperor: emp ? emp.emperor : hero
    };
    const heroesDefaults = {
      yanlong: { ...heroDefaults },
      fengying: extra ? { ...extra.fengying } : { ...heroDefaults },
      heixi: extra ? { ...extra.heixi } : { ...heroDefaults },
      dihu: more ? { ...more.dihu } : { ...heroDefaults },
      xueao: more ? { ...more.xueao } : { ...heroDefaults },
      emperor: emp ? { ...emp.emperor } : { ...heroDefaults }
    };
    // 待机立绘矢量源码：供开始大厅直接用 <img> 展示五套铠甲
    const heroArt = {};
    for (const id of Object.keys(heroes)) {
      heroArt[id] = svgSourceByTexture.get(heroes[id].idle) || '';
    }
    const heroSealCards = {
      yanlong: sealCard,
      fengying: extra ? extra.sealCards.fengying : sealCard,
      heixi: extra ? extra.sealCards.heixi : sealCard,
      dihu: more ? more.sealCards.dihu : sealCard,
      xueao: more ? more.sealCards.xueao : sealCard,
      emperor: emp ? emp.sealCard : sealCard
    };
    const heroFloorSeals = {
      yanlong: sealFloor,
      fengying: extra ? extra.floorSeals.fengying : sealFloor,
      heixi: extra ? extra.floorSeals.heixi : sealFloor,
      dihu: more ? more.floorSeals.dihu : sealFloor,
      xueao: more ? more.floorSeals.xueao : sealFloor,
      emperor: emp ? emp.floorSeal : sealFloor
    };

    function loadCustomHeroPng(heroId, pose, file, onReady) {
      const targetHero = heroes[heroId] || hero;
      if (!file || !targetHero[pose]) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 512;
          canvas.height = 512;
          const ctx = canvas.getContext('2d');
          const maxH = 512 * 0.84;
          const maxW = 512 * 0.88;
          const scale = Math.min(maxW / img.width, maxH / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          const dx = (512 - dw) / 2;
          const dy = 512 * 0.92 - dh;
          ctx.clearRect(0, 0, 512, 512);
          ctx.drawImage(img, dx, dy, dw, dh);
          const customTex = new T.CanvasTexture(canvas);
          customTex.colorSpace = T.SRGBColorSpace;
          customTex.minFilter = T.LinearFilter;
          customTex.magFilter = T.LinearFilter;
          targetHero[pose] = customTex;
          if (onReady) onReady(customTex, file.name);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    function resetHeroPose(heroId = 'yanlong', pose = 'all') {
      const targetHero = heroes[heroId] || hero;
      const defs = heroesDefaults[heroId] || heroDefaults;
      if (pose === 'all') {
        for (const k of Object.keys(defs)) targetHero[k] = defs[k];
      } else if (defs[pose]) {
        targetHero[pose] = defs[pose];
      }
    }

    const enemyThumbs = {
      swarm:        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('swarm', false)),
      grunt:        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('grunt', false)),
      splitter:     'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('splitter', false)),
      ranger:       'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('ranger', false)),
      shielder:     'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('shielder', false)),
      brute:        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('brute', false)),
      dark_yanlong: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(darkYanlongSvg('idle')),
      jiewang:      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(jiewangSvg('idle')),
      boss:         'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bossSvg('idle')),
      shenshan_master: emp ? emp.masterThumb : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bossSvg('idle'))
    };

    const arenaFloors = {
      rooftop: createArenaFloorTexture('#182438', 'rgba(138, 178, 224, 0.2)', 'rooftop'),
      harbor: createArenaFloorTexture('#152734', 'rgba(108, 210, 232, 0.2)', 'harbor'),
      shadow_realm: createArenaFloorTexture('#221029', 'rgba(232, 86, 168, 0.24)', 'shadow_realm')
    };

    return {
      hero, heroes, heroDefaults, heroArt, enemies, enemyThumbs, weapons,
      sealCard, sealCaptureCard, sealFloor, heroSealCards, heroFloorSeals,
      riftPortal, boomerang, groundShadow, arenaFloor, arenaFloors, loadCustomHeroPng, resetHeroPose,
      ensurePhantomBank, warmPhantomBanks
    };
  }

  window.YanlongSprites = { buildAll };
})();
