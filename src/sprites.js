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
      // 鳄鱼兽 (Crocodile Yineng Beast - Season 1 Ep.1 classic!)
      const clawRot = windup ? -58 : -16;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="crScale" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6c8f78"/><stop offset="52%" stop-color="#3c5749"/><stop offset="100%" stop-color="#1b2922"/></linearGradient>
          <linearGradient id="crBelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a8b59e"/><stop offset="100%" stop-color="#5d6958"/></linearGradient>
          <linearGradient id="crClaw" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f2f5eb"/><stop offset="100%" stop-color="#8b9987"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(122,174)">
          <!-- Sweeping Armored Crocodile Tail -->
          <path d="M-24,10 C-68,26 -96,8 -106,-20 C-88,-8 -68,-4 -42,-12 Z" fill="url(#crScale)" stroke="#08100c" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-54,4 L-66,-12 L-48,-4 L-78,-14 L-86,-28 L-68,-12" fill="#9fb89f" stroke="#08100c" stroke-width="2.5" stroke-linejoin="round"/>
          <!-- Muscular Reptilian Legs -->
          <path d="M-28,12 L-44,60 L-20,62 L-8,20 Z" fill="#23332b" stroke="#08100c" stroke-width="5" stroke-linejoin="round"/>
          <path d="M12,12 L34,60 L12,62 L-2,20 Z" fill="#2d4237" stroke="#08100c" stroke-width="5" stroke-linejoin="round"/>
          <!-- Back Claw Arm -->
          <g transform="translate(-44,-22) rotate(26)">
            <rect x="-11" y="0" width="22" height="32" rx="8" fill="#2d4238" stroke="#08100c" stroke-width="4.5"/>
            <path d="M-12,28 L-18,52 L-4,36 L0,56 L8,36 L18,50 L12,28 Z" fill="url(#crClaw)" stroke="#08100c" stroke-width="3.2" stroke-linejoin="round"/>
          </g>
          <!-- Armored Crocodile Torso + Ribbed Belly + Dark Shadow Core -->
          <path d="M-38,-34 L38,-34 L30,22 L-30,22 Z" fill="url(#crScale)" stroke="#08100c" stroke-width="5.2" stroke-linejoin="round"/>
          <path d="M-18,-26 L18,-26 L14,18 L-14,18 Z" fill="url(#crBelly)" stroke="#08100c" stroke-width="3.2"/>
          <line x1="-15" y1="-10" x2="15" y2="-10" stroke="#2c3830" stroke-width="3"/>
          <line x1="-14" y1="4" x2="14" y2="4" stroke="#2c3830" stroke-width="3"/>
          <circle cx="0" cy="-16" r="8" fill="${windup ? '#ff2a5f' : '#c92a49'}" stroke="#08100c" stroke-width="3"/>
          <!-- Jagged Shoulder Ridges -->
          <path d="M-42,-30 L-58,-48 L-28,-40 Z" fill="#82a68d" stroke="#08100c" stroke-width="4" stroke-linejoin="round"/>
          <path d="M42,-30 L58,-48 L28,-40 Z" fill="#82a68d" stroke="#08100c" stroke-width="4" stroke-linejoin="round"/>
          <!-- Iconic Crocodile Beast Snout Helmet -->
          <g transform="translate(8,-68)">
            <!-- Dorsal Head Crest Spikes -->
            <path d="M-28,-22 L-42,-54 L-12,-34 L-4,-58 L10,-34 L30,-48 L22,-22 Z" fill="#82a68d" stroke="#08100c" stroke-width="4.2" stroke-linejoin="round"/>
            <!-- Cranium -->
            <ellipse cx="-6" cy="-4" rx="40" ry="34" fill="url(#crScale)" stroke="#08100c" stroke-width="5.2"/>
            <!-- Long Protruding Toothed Crocodile Snout facing right -->
            <path d="M12,-14 L68,-4 C74,2 70,14 58,16 L8,18 Z" fill="url(#crScale)" stroke="#08100c" stroke-width="4.8" stroke-linejoin="round"/>
            <!-- Lower Jaw + Interlocking Fangs -->
            <path d="M6,16 L58,18 L48,30 L4,28 Z" fill="#2b3d33" stroke="#08100c" stroke-width="4.2" stroke-linejoin="round"/>
            <path d="M18,16 L24,25 L30,16 L36,25 L42,16 L48,25 L54,15" fill="none" stroke="#f7fae8" stroke-width="3.5" stroke-linejoin="round"/>
            <!-- Fierce Reptilian Eye -->
            <path d="M-8,-14 L18,-6 L6,6 L-12,-2 Z" fill="#111714" stroke="#08100c" stroke-width="2.5"/>
            <polygon points="-4,-9 12,-4 3,3" fill="${glowEye}"/>
          </g>
          <!-- Front Slashing Crocodile Claw -->
          <g transform="translate(36,-22) rotate(${clawRot})">
            <rect x="-11" y="0" width="22" height="34" rx="8" fill="url(#crScale)" stroke="#08100c" stroke-width="4.5"/>
            <path d="M-12,30 L-18,58 L-4,38 L0,62 L8,38 L18,56 L12,30 Z" fill="url(#crClaw)" stroke="#08100c" stroke-width="3.4" stroke-linejoin="round"/>
          </g>
        </g>
      </svg>`;
    }

    if (kind === 'ranger') {
      // 魔蛛兽 (Spider Yineng Beast - iconic 4 curved metallic back spider legs + compound eyes + shadow orb!)
      const orbR = windup ? 22 : 14;
      const orbColor = windup ? '#ff2e7a' : '#c04dff';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="spBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#603a85"/><stop offset="55%" stop-color="#2c1747"/><stop offset="100%" stop-color="#120821"/></linearGradient>
          <linearGradient id="spLeg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c4a6e8"/><stop offset="50%" stop-color="#5a3980"/><stop offset="100%" stop-color="#1e1033"/></linearGradient>
          <radialGradient id="spOrb" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="${orbColor}"/><stop offset="100%" stop-color="#580c82"/></radialGradient>
        </defs>
        ${auraRing}
        <g transform="translate(126,166)">
          <!-- 4 Iconic Sharp Curved Back Spider Legs (Unmistakable Silhouette!) -->
          <path d="M-24,-34 L-76,-84 L-108,-26 L-94,-24 L-72,-64 L-26,-18 Z" fill="url(#spLeg)" stroke="#080412" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M-28,-14 L-88,-32 L-112,26 L-98,26 L-80,-14 L-28,2 Z" fill="url(#spLeg)" stroke="#080412" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M24,-34 L76,-84 L108,-26 L94,-24 L72,-64 L26,-18 Z" fill="url(#spLeg)" stroke="#080412" stroke-width="4.5" stroke-linejoin="round"/>
          <path d="M28,-14 L88,-32 L112,26 L98,26 L80,-14 L28,2 Z" fill="url(#spLeg)" stroke="#080412" stroke-width="4.5" stroke-linejoin="round"/>

          <!-- Legs -->
          <path d="M-22,14 L-32,64 L-12,64 L-6,22 Z" fill="#1e1033" stroke="#080412" stroke-width="4.8"/>
          <path d="M22,14 L32,64 L12,64 L6,22 Z" fill="#1e1033" stroke="#080412" stroke-width="4.8"/>
          <!-- Sleek Arachnid Carapace Torso -->
          <path d="M-34,-34 L34,-34 L24,26 L0,38 L-24,26 Z" fill="url(#spBody)" stroke="#080412" stroke-width="5" stroke-linejoin="round"/>
          <!-- Crimson Hourglass Spider Marking on Chest -->
          <polygon points="-14,-22 14,-22 0,-4 14,14 -14,14 0,-4" fill="#e62958" stroke="#080412" stroke-width="2.5"/>

          <!-- Spider Beast Multi-Eyed Helmet -->
          <g transform="translate(0,-66)">
            <ellipse cx="0" cy="-2" rx="44" ry="38" fill="url(#spBody)" stroke="#080412" stroke-width="5.2"/>
            <!-- Fang Mandibles -->
            <path d="M-22,22 L-14,44 L-4,26 Z" fill="#d8c8f0" stroke="#080412" stroke-width="3.5"/>
            <path d="M22,22 L14,44 L4,26 Z" fill="#d8c8f0" stroke="#080412" stroke-width="3.5"/>
            <!-- Dark Mask + Cluster of 6 Glowing Spider Eyes -->
            <path d="M-34,-12 L34,-12 L26,18 L0,24 L-26,18 Z" fill="#0d0618" stroke="#080412" stroke-width="3.5"/>
            <circle cx="-18" cy="-2" r="7.5" fill="${windup ? '#ff2a68' : '#e642ff'}"/>
            <circle cx="18" cy="-2" r="7.5" fill="${windup ? '#ff2a68' : '#e642ff'}"/>
            <circle cx="-7" cy="-8" r="5" fill="#ff94d8"/>
            <circle cx="7" cy="-8" r="5" fill="#ff94d8"/>
            <circle cx="-12" cy="9" r="4" fill="#ff4d94"/>
            <circle cx="12" cy="9" r="4" fill="#ff4d94"/>
          </g>
          <!-- Shadow Venom Energy Orb in Front Hand -->
          <g transform="translate(46, -4)">
            <circle cx="0" cy="0" r="${orbR}" fill="url(#spOrb)" stroke="#ffffff" stroke-width="${windup ? 3 : 1.5}"/>
          </g>
        </g>
      </svg>`;
    }

    // 魔牛兽 (Bull Yineng Beast - massive curved ivory horns, nose ring, heavy bronze-iron armor & battle hammer!)
    if (kind === 'swarm') {
      // 细菌异能兽（蜂群杂兵 — 成群冲锋、一刀割一片的爽快脆皮怪！）
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="swBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="55%" stop-color="#581c87"/><stop offset="100%" stop-color="#1e0b36"/></linearGradient>
          <linearGradient id="swAcid" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bef264"/><stop offset="65%" stop-color="#65a30d"/><stop offset="100%" stop-color="#365314"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(128,158)">
          <path d="M-36,24 L-54,62 L-30,52 L-22,26 Z" fill="#2e1065" stroke="#0d051a" stroke-width="4.5"/>
          <path d="M36,24 L54,62 L30,52 L22,26 Z" fill="#2e1065" stroke="#0d051a" stroke-width="4.5"/>
          <path d="M-44,-14 C-56,-56 -24,-84 0,-84 C24,-84 56,-56 44,-14 C40,20 22,38 0,38 C-22,38 -40,20 -44,-14 Z" fill="url(#swBody)" stroke="#0d051a" stroke-width="5.5"/>
          <path d="M-26,-52 L-46,-82 L-14,-66 Z" fill="url(#swAcid)" stroke="#0d051a" stroke-width="4"/>
          <path d="M26,-52 L46,-82 L14,-66 Z" fill="url(#swAcid)" stroke="#0d051a" stroke-width="4"/>
          <circle cx="0" cy="-10" r="18" fill="url(#swAcid)" stroke="#0d051a" stroke-width="4"/>
          <polygon points="-24,-34 -6,-26 -18,-18" fill="${glowEye}"/>
          <polygon points="24,-34 6,-26 18,-18" fill="${glowEye}"/>
          <path d="M-46,-2 L-72,18 L-48,26 Z" fill="url(#swAcid)" stroke="#0d051a" stroke-width="4"/>
          <path d="M46,-2 L72,18 L48,26 Z" fill="url(#swAcid)" stroke="#0d051a" stroke-width="4"/>
        </g>
      </svg>`;
    }

    if (kind === 'splitter') {
      // 恶参兽（第一部初战异能兽 — 死亡分裂出 2 只小体！）
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="spBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34d399"/><stop offset="50%" stop-color="#0f766e"/><stop offset="100%" stop-color="#134e4a"/></linearGradient>
          <linearGradient id="spSpike" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="65%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(128,162)">
          <rect x="-38" y="20" width="24" height="48" rx="8" fill="#115e59" stroke="#062220" stroke-width="5"/>
          <rect x="14" y="20" width="24" height="48" rx="8" fill="#115e59" stroke="#062220" stroke-width="5"/>
          <path d="M-54,-40 L54,-40 L44,32 L-44,32 Z" fill="url(#spBody)" stroke="#062220" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M-46,-36 L-78,-58 L-40,-14 Z" fill="url(#spSpike)" stroke="#062220" stroke-width="4"/>
          <path d="M46,-36 L78,-58 L40,-14 Z" fill="url(#spSpike)" stroke="#062220" stroke-width="4"/>
          <path d="M-32,-42 L-22,-92 L-6,-62 L0,-96 L6,-62 L22,-92 L32,-42 Z" fill="url(#spSpike)" stroke="#062220" stroke-width="4.5" stroke-linejoin="round"/>
          <ellipse cx="0" cy="-38" rx="34" ry="26" fill="url(#spBody)" stroke="#062220" stroke-width="5"/>
          <circle cx="-14" cy="-42" r="7" fill="${glowEye}" stroke="#062220" stroke-width="2.5"/>
          <circle cx="14" cy="-42" r="7" fill="${glowEye}" stroke="#062220" stroke-width="2.5"/>
          <polygon points="0,-6 18,12 0,24 -18,12" fill="#facc15" stroke="#062220" stroke-width="3.5"/>
        </g>
      </svg>`;
    }

    if (kind === 'shielder') {
      // 岩石兽（重盾异能兽 — 携带高亮岩盾吸收 50% 伤害，需破招或集火击碎护盾！）
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
        <defs>
          <linearGradient id="shRock" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="52%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
          <linearGradient id="shGlow" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient>
        </defs>
        ${auraRing}
        <g transform="translate(122,166)">
          <rect x="-44" y="20" width="30" height="48" rx="6" fill="url(#shRock)" stroke="#0b1120" stroke-width="5"/>
          <rect x="14" y="20" width="30" height="48" rx="6" fill="url(#shRock)" stroke="#0b1120" stroke-width="5"/>
          <polygon points="-58,-46 58,-46 48,30 -48,30" fill="url(#shRock)" stroke="#0b1120" stroke-width="5.5" stroke-linejoin="round"/>
          <polygon points="-32,-88 0,-106 32,-88 28,-44 -28,-44" fill="url(#shRock)" stroke="#0b1120" stroke-width="5" stroke-linejoin="round"/>
          <rect x="-20" y="-74" width="40" height="12" rx="4" fill="#0b1120"/>
          <polygon points="-16,-70 -4,-66 -12,-64" fill="${glowEye}"/>
          <polygon points="16,-70 4,-66 12,-64" fill="${glowEye}"/>
          <!-- Massive Glowing Obsidian-Amber Rock Tower Shield on Front Arm -->
          <g transform="${windup ? 'translate(54,-28) rotate(-12)' : 'translate(58,-12)'}">
            <polygon points="-24,-54 24,-46 32,12 14,58 -26,44 -34,-8" fill="url(#shRock)" stroke="#0b1120" stroke-width="5.5" stroke-linejoin="round"/>
            <polygon points="-14,-36 14,-30 18,10 6,38 -16,28 -20,-4" fill="none" stroke="url(#shGlow)" stroke-width="5"/>
            <polygon points="0,-18 12,4 0,24 -12,4" fill="url(#shGlow)" stroke="#0b1120" stroke-width="3"/>
          </g>
        </g>
      </svg>`;
    }

    const hammerTrans = windup ? 'translate(54,-84) rotate(-135)' : 'translate(68,-10) rotate(-16)';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
      <defs>
        <linearGradient id="bnArmor" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#876b5e"/><stop offset="52%" stop-color="#473630"/><stop offset="100%" stop-color="#1f1715"/></linearGradient>
        <linearGradient id="bnIron" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9ca3b5"/><stop offset="55%" stop-color="#4f5466"/><stop offset="100%" stop-color="#222530"/></linearGradient>
        <linearGradient id="bnHorn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff8e6"/><stop offset="65%" stop-color="#d4c09c"/><stop offset="100%" stop-color="#786348"/></linearGradient>
      </defs>
      ${auraRing}
      <g transform="translate(122,168)">
        <!-- Thick Hooved Legs -->
        <rect x="-46" y="18" width="32" height="50" rx="8" fill="url(#bnArmor)" stroke="#0d0807" stroke-width="5"/>
        <rect x="14" y="18" width="32" height="50" rx="8" fill="url(#bnArmor)" stroke="#0d0807" stroke-width="5"/>
        <rect x="-48" y="54" width="36" height="14" rx="4" fill="#181312" stroke="#0d0807" stroke-width="4"/>
        <rect x="12" y="54" width="36" height="14" rx="4" fill="#181312" stroke="#0d0807" stroke-width="4"/>
        <!-- Colossal Heavy Bull Chest -->
        <path d="M-60,-48 L60,-48 L48,30 L-48,30 Z" fill="url(#bnArmor)" stroke="#0d0807" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M-38,-36 L38,-36 L28,16 L0,26 L-28,16 Z" fill="url(#bnIron)" stroke="#0d0807" stroke-width="4"/>
        <polygon points="0,-24 16,-6 0,12 -16,-6" fill="${windup ? '#ff2e5f' : '#e04238'}" stroke="#0d0807" stroke-width="3.5"/>
        <!-- Huge Armored Bull Pauldrons -->
        <g transform="translate(-64,-30)">
          <circle cx="0" cy="0" r="27" fill="url(#bnIron)" stroke="#0d0807" stroke-width="5"/>
          <path d="M-12,-20 L-26,-48 L4,-24 Z" fill="url(#bnHorn)" stroke="#0d0807" stroke-width="3.8"/>
        </g>
        <g transform="translate(64,-30)">
          <circle cx="0" cy="0" r="27" fill="url(#bnIron)" stroke="#0d0807" stroke-width="5"/>
          <path d="M12,-20 L26,-48 L-4,-24 Z" fill="url(#bnHorn)" stroke="#0d0807" stroke-width="3.8"/>
        </g>
        <!-- Iconic Bull Beast Head with Grand Curved Horns & Gold Nose Ring -->
        <g transform="translate(0,-72)">
          <path d="M-30,-8 C-68,-12 -86,-42 -66,-68 C-56,-42 -42,-30 -24,-24 Z" fill="url(#bnHorn)" stroke="#0d0807" stroke-width="5" stroke-linejoin="round"/>
          <path d="M30,-8 C68,-12 86,-42 66,-68 C56,-42 42,-30 24,-24 Z" fill="url(#bnHorn)" stroke="#0d0807" stroke-width="5" stroke-linejoin="round"/>
          <path d="M-38,-32 L38,-32 L34,20 L16,32 L-16,32 L-34,20 Z" fill="url(#bnArmor)" stroke="#0d0807" stroke-width="5.5" stroke-linejoin="round"/>
          <rect x="-26" y="-12" width="52" height="16" rx="5" fill="#120b0a"/>
          <polygon points="-22,-8 -6,-4 -14,2" fill="${glowEye}"/>
          <polygon points="22,-8 6,-4 14,2" fill="${glowEye}"/>
          <!-- Iconic Bull Nose Ring -->
          <circle cx="0" cy="24" r="10" fill="none" stroke="#ffd24c" stroke-width="4.5"/>
        </g>
        <!-- Heavy Shadow Battle-Hammer -->
        <g transform="${hammerTrans}">
          <rect x="-6" y="-56" width="12" height="96" rx="4" fill="#4f4859" stroke="#0d0807" stroke-width="4"/>
          <rect x="-32" y="-78" width="64" height="36" rx="7" fill="url(#bnIron)" stroke="#0d0807" stroke-width="5"/>
          <polygon points="-32,-68 -48,-60 -32,-52" fill="#ff3b6f" stroke="#0d0807" stroke-width="3.2"/>
          <polygon points="32,-68 48,-60 32,-52" fill="#ff3b6f" stroke="#0d0807" stroke-width="3.2"/>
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

  function svgToTexture(svgString, size = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const tex = new T.CanvasTexture(canvas);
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
    if (more && more.thunderAxe) weapons.thunderAxe = more.thunderAxe;
    const heroes = {
      yanlong: hero,
      fengying: extra ? extra.fengying : hero,
      heixi: extra ? extra.heixi : hero,
      dihu: more ? more.dihu : hero,
      xueao: more ? more.xueao : hero
    };
    const heroesDefaults = {
      yanlong: { ...heroDefaults },
      fengying: extra ? { ...extra.fengying } : { ...heroDefaults },
      heixi: extra ? { ...extra.heixi } : { ...heroDefaults },
      dihu: more ? { ...more.dihu } : { ...heroDefaults },
      xueao: more ? { ...more.xueao } : { ...heroDefaults }
    };
    const heroSealCards = {
      yanlong: sealCard,
      fengying: extra ? extra.sealCards.fengying : sealCard,
      heixi: extra ? extra.sealCards.heixi : sealCard,
      dihu: more ? more.sealCards.dihu : sealCard,
      xueao: more ? more.sealCards.xueao : sealCard
    };
    const heroFloorSeals = {
      yanlong: sealFloor,
      fengying: extra ? extra.floorSeals.fengying : sealFloor,
      heixi: extra ? extra.floorSeals.heixi : sealFloor,
      dihu: more ? more.floorSeals.dihu : sealFloor,
      xueao: more ? more.floorSeals.xueao : sealFloor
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
      grunt:  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('grunt', false)),
      ranger: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('ranger', false)),
      brute:  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(enemySvg('brute', false)),
      boss:   'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(bossSvg('idle'))
    };

    const arenaFloors = {
      rooftop: createArenaFloorTexture('#182438', 'rgba(138, 178, 224, 0.2)', 'rooftop'),
      harbor: createArenaFloorTexture('#152734', 'rgba(108, 210, 232, 0.2)', 'harbor'),
      shadow_realm: createArenaFloorTexture('#221029', 'rgba(232, 86, 168, 0.24)', 'shadow_realm')
    };

    return {
      hero, heroes, heroDefaults, enemies, enemyThumbs, weapons,
      sealCard, sealCaptureCard, sealFloor, heroSealCards, heroFloorSeals,
      riftPortal, boomerang, groundShadow, arenaFloor, arenaFloors, loadCustomHeroPng, resetHeroPose
    };
  }

  window.YanlongSprites = { buildAll };
})();
