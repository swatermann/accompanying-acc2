import type { GrowthTheme } from './types';

const registry: Record<string, GrowthTheme> = {};

export function registerTheme(themeObj: GrowthTheme): void {
  if (!themeObj || !themeObj.id) return;
  registry[themeObj.id] = themeObj;
}

export function getTheme(id?: string): GrowthTheme {
  return (id && registry[id]) || registry.dragon || Object.values(registry)[0];
}

export function getAllThemes(): GrowthTheme[] {
  return Object.values(registry);
}

export function getNextTheme(currentId?: string): GrowthTheme {
  const list = getAllThemes();
  if (list.length <= 1) return list[0];
  const idx = list.findIndex((t) => t.id === currentId);
  return list[(idx + 1) % list.length];
}

// ==================== 主题 1：驯龙小勇士 ====================
function renderDragonSvg(stageNum: number, uid = 'm'): string {
  const p = `dragon_${stageNum}_${uid}`;
  const dragonPalettes = [
    null,
    { c1: '#fef08a', c2: '#f59e0b', c3: '#9a3412', belly: '#fef9c3', horn: '#fde047' },
    { c1: '#6ee7b7', c2: '#10b981', c3: '#065f46', belly: '#fef3c7', horn: '#fbbf24' },
    { c1: '#7dd3fc', c2: '#0284c7', c3: '#1e3a8a', belly: '#fef08a', horn: '#fde047' },
    { c1: '#ecfeff', c2: '#06b6d4', c3: '#155e75', belly: '#e0f2fe', horn: '#a5f3fc' },
    { c1: '#fda4af', c2: '#e11d48', c3: '#881337', belly: '#fde68a', horn: '#fbbf24' },
    { c1: '#e9d5ff', c2: '#9333ea', c3: '#4c1d95', belly: '#fef08a', horn: '#facc15' },
    { c1: '#fbcfe8', c2: '#ec4899', c3: '#9d174d', belly: '#fef9c3', horn: '#38bdf8' },
    { c1: '#fef9c3', c2: '#f59e0b', c3: '#92400e', belly: '#fef08a', horn: '#ffffff' },
    { c1: '#f5d0fe', c2: '#6366f1', c3: '#1e1b4b', belly: '#e0e7ff', horn: '#fde047' },
  ];
  const pal = dragonPalettes[stageNum] || dragonPalettes[2]!;

  if (stageNum === 1) {
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><radialGradient id="${p}_egg" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#9a3412"/></radialGradient></defs>
      <g class="svg-sparkle-1"><path d="M46 60 L49 68 L57 71 L49 74 L46 82 L43 74 L35 71 L43 68 Z" fill="#fef08a"/></g>
      <g class="svg-sparkle-2"><path d="M174 52 L177 60 L185 63 L177 66 L174 74 L171 66 L163 63 L171 60 Z" fill="#fde047"/></g>
      <ellipse cx="110" cy="182" rx="68" ry="18" fill="#451a03"/>
      <path d="M44 178 Q110 162 176 178" stroke="#d97706" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M110 26 C62 26, 46 98, 54 142 C60 172, 86 182, 110 182 C134 182, 160 172, 166 142 C174 98, 158 26, 110 26 Z" fill="url(#${p}_egg)" stroke="#fde047" stroke-width="3"/>
      <ellipse cx="86" cy="90" rx="13" ry="17" transform="rotate(-15 86 90)" fill="#ea580c" opacity="0.45"/>
      <ellipse cx="134" cy="126" rx="15" ry="19" transform="rotate(18 134 126)" fill="#ea580c" opacity="0.45"/>
      <ellipse cx="84" cy="60" rx="9" ry="20" transform="rotate(-24 84 60)" fill="#ffffff" opacity="0.6"/>
    </svg>`;
  }
  if (stageNum === 2) {
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><radialGradient id="${p}_skin" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="${pal.c1}"/><stop offset="55%" stop-color="${pal.c2}"/><stop offset="100%" stop-color="${pal.c3}"/></radialGradient></defs>
      <polygon points="80,62 66,34 94,54" fill="${pal.horn}" stroke="#d97706" stroke-width="2"/>
      <polygon points="140,62 154,34 126,54" fill="${pal.horn}" stroke="#d97706" stroke-width="2"/>
      <circle cx="110" cy="90" r="40" fill="url(#${p}_skin)" stroke="#a7f3d0" stroke-width="2.5"/>
      <circle cx="95" cy="84" r="11" fill="#fff"/><circle cx="125" cy="84" r="11" fill="#fff"/>
      <circle cx="97" cy="84" r="6" fill="#064e3b"/><circle cx="123" cy="84" r="6" fill="#064e3b"/>
      <circle cx="94" cy="81" r="2.5" fill="#fff"/><circle cx="120" cy="81" r="2.5" fill="#fff"/>
      <ellipse cx="80" cy="96" rx="5.5" ry="3" fill="#fb7185" opacity="0.65"/><ellipse cx="140" cy="96" rx="5.5" ry="3" fill="#fb7185" opacity="0.65"/>
      <path d="M101 105 Q110 113 119 105" stroke="#064e3b" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M52 120 L68 134 L82 118 L96 134 L110 118 L124 134 L138 118 L152 134 L168 120 C168 166, 140 188, 110 188 C80 188, 52 166, 52 120 Z" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>
    </svg>`;
  }
  const hasCrown = stageNum >= 7;
  const hasHalo = stageNum >= 8;
  return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
    <defs><radialGradient id="${p}_body" cx="36%" cy="26%" r="74%"><stop offset="0%" stop-color="${pal.c1}"/><stop offset="52%" stop-color="${pal.c2}"/><stop offset="100%" stop-color="${pal.c3}"/></radialGradient></defs>
    ${hasHalo ? `<circle cx="110" cy="96" r="82" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="8 5"/>` : ''}
    <g class="svg-sparkle-1"><circle cx="42" cy="48" r="4" fill="#fde047"/><circle cx="178" cy="48" r="4" fill="#38bdf8"/></g>
    <path d="M138 152 Q176 154 186 122 Q170 134 142 140 Z" fill="${pal.c2}"/>
    <polygon points="186,122 198,112 190,132" fill="${pal.horn}"/>
    <g class="svg-wing-l"><path d="M78 100 C18 36, 12 104, 54 128 L78 118 Z" fill="${pal.c1}" stroke="#ffffff" stroke-width="2"/></g>
    <g class="svg-wing-r"><path d="M142 100 C202 36, 208 104, 166 128 L142 118 Z" fill="${pal.c1}" stroke="#ffffff" stroke-width="2"/></g>
    <ellipse cx="110" cy="142" rx="36" ry="42" fill="url(#${p}_body)"/>
    <ellipse cx="110" cy="144" rx="20" ry="28" fill="${pal.belly}"/>
    <polygon points="84,52 66,20 98,44" fill="${pal.horn}" stroke="#ffffff" stroke-width="1.5"/>
    <polygon points="136,52 154,20 122,44" fill="${pal.horn}" stroke="#ffffff" stroke-width="1.5"/>
    ${hasCrown ? `<polygon points="92,42 101,20 110,32 119,20 128,42" fill="#fde047" stroke="#b45309" stroke-width="1.8"/>` : ''}
    <circle cx="110" cy="80" r="36" fill="url(#${p}_body)" stroke="#ffffff" stroke-width="2"/>
    <circle cx="96" cy="77" r="9.5" fill="#ffffff"/><circle cx="124" cy="77" r="9.5" fill="#ffffff"/>
    <circle cx="98" cy="77" r="5" fill="${pal.c3}"/><circle cx="122" cy="77" r="5" fill="${pal.c3}"/>
    <circle cx="95" cy="74" r="2.2" fill="#ffffff"/><circle cx="120" cy="74" r="2.2" fill="#ffffff"/>
    <path d="M101 95 Q110 103 119 95" stroke="#ffffff" stroke-width="2.8" fill="none" stroke-linecap="round"/>
  </svg>`;
}

// ==================== 主题 2：霍格沃茨魔法成长 ====================
function renderHogwartsSvg(stageNum: number, uid = 'm'): string {
  const p = `hogwarts_${stageNum}_${uid}`;
  switch (stageNum) {
    case 1:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_env" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef3c7"/><stop offset="55%" stop-color="#fde68a"/><stop offset="100%" stop-color="#d97706"/></linearGradient><radialGradient id="${p}_wax" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#f87171"/><stop offset="60%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/></radialGradient></defs>
        <g class="svg-sparkle-1"><circle cx="42" cy="52" r="4" fill="#fde047"/><circle cx="182" cy="48" r="3.5" fill="#f59e0b"/></g>
        <g class="svg-sparkle-2"><path d="M178 164 L181 171 L188 174 L181 177 L178 184 L175 177 L168 174 L175 171 Z" fill="#fef08a"/></g>
        <g transform="rotate(-5 110 112)">
          <rect x="30" y="56" width="160" height="112" rx="14" fill="url(#${p}_env)" stroke="#b45309" stroke-width="3"/>
          <path d="M32 58 L110 118 L188 58" fill="#fcd34d" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M32 166 L88 112 M188 166 L132 112" stroke="#d97706" stroke-width="2" opacity="0.6"/>
          <circle cx="110" cy="116" r="22" fill="url(#${p}_wax)" stroke="#fecaca" stroke-width="1.5"/>
          <circle cx="110" cy="116" r="16" fill="none" stroke="#fca5a5" stroke-width="1.2" stroke-dasharray="3 2"/>
          <text x="110" y="122" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="18" fill="#fef2f2">H</text>
        </g>
      </svg>`;
    case 2:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><radialGradient id="${p}_owl" cx="40%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/></radialGradient></defs>
        <g class="svg-wing-l"><path d="M68 104 C32 98, 28 144, 62 158 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/></g>
        <g class="svg-wing-r"><path d="M152 104 C188 98, 192 144, 158 158 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/></g>
        <ellipse cx="110" cy="138" rx="44" ry="50" fill="url(#${p}_owl)" stroke="#cbd5e1" stroke-width="2"/>
        <path d="M88 132 Q94 138 100 132 M120 132 Q126 138 132 132 M102 148 Q110 154 118 148" stroke="#64748b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <circle cx="110" cy="82" r="36" fill="url(#${p}_owl)" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="96" cy="80" r="12" fill="#fef08a" stroke="#eab308" stroke-width="2"/>
        <circle cx="124" cy="80" r="12" fill="#fef08a" stroke="#eab308" stroke-width="2"/>
        <circle cx="96" cy="80" r="6" fill="#0f172a"/><circle cx="124" cy="80" r="6" fill="#0f172a"/>
        <circle cx="94" cy="77" r="2.2" fill="#fff"/><circle cx="122" cy="77" r="2.2" fill="#fff"/>
        <polygon points="105,88 115,88 110,98" fill="#f59e0b"/>
        <path d="M90 186 L84 196 M94 186 L94 196 M126 186 L126 196 M130 186 L136 196" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case 3:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_hat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#92400e"/><stop offset="55%" stop-color="#78350f"/><stop offset="100%" stop-color="#451a03"/></linearGradient></defs>
        <g class="svg-sparkle-1"><path d="M52 64 L55 72 L63 75 L55 78 L52 86 L49 78 L41 75 L49 72 Z" fill="#fde047"/></g>
        <ellipse cx="110" cy="166" rx="84" ry="20" fill="#451a03" stroke="#d97706" stroke-width="2.5"/>
        <path d="M46 162 L74 88 L96 42 L134 26 L124 64 L148 96 L174 162 Q110 148 46 162 Z" fill="url(#${p}_hat)" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M78 106 Q94 96 104 108" stroke="#290e02" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M118 106 Q130 96 144 108" stroke="#290e02" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M76 132 Q110 144 146 130 Q112 152 76 132 Z" fill="#290e02"/>
      </svg>`;
    case 4:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><radialGradient id="${p}_snitch" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs>
        <g class="svg-wing-l"><path d="M84 114 C44 68, 12 78, 18 104 C36 106, 58 114, 84 122 Z" fill="#f8fafc" stroke="#bae6fd" stroke-width="2"/><path d="M82 118 L26 96 M82 121 L36 110" stroke="#94a3b8" stroke-width="1.2"/></g>
        <g class="svg-wing-r"><path d="M136 114 C176 68, 208 78, 202 104 C184 106, 162 114, 136 122 Z" fill="#f8fafc" stroke="#bae6fd" stroke-width="2"/><path d="M138 118 L194 96 M138 121 L184 110" stroke="#94a3b8" stroke-width="1.2"/></g>
        <circle cx="110" cy="122" r="30" fill="url(#${p}_snitch)" stroke="#fef08a" stroke-width="2.5"/>
        <path d="M84 112 Q110 128 136 112 M86 134 Q110 118 134 134" fill="none" stroke="#92400e" stroke-width="2" opacity="0.65"/>
        <ellipse cx="100" cy="108" rx="7" ry="11" transform="rotate(-25 100 108)" fill="#ffffff" opacity="0.65"/>
      </svg>`;
    case 5:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#b45309"/><stop offset="100%" stop-color="#451a03"/></linearGradient><linearGradient id="${p}_twig" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/></linearGradient></defs>
        <g transform="rotate(-32 110 110)">
          <path d="M22 106 L132 104 L132 114 L22 112 Z" fill="url(#${p}_wood)" stroke="#fbbf24" stroke-width="1.5"/>
          <path d="M128 96 C154 84, 186 90, 202 109 C186 128, 154 134, 128 122 Z" fill="url(#${p}_twig)" stroke="#fde047" stroke-width="2"/>
          <rect x="126" y="96" width="8" height="26" rx="3" fill="#facc15"/>
          <path d="M136 103 L194 101 M136 109 L198 109 M136 115 L194 117" stroke="#fef3c7" stroke-width="1.5" opacity="0.7"/>
        </g>
      </svg>`;
    case 6:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></linearGradient></defs>
        <g transform="rotate(35 110 110)">
          <polygon points="110,20 120,44 117,138 103,138 100,44" fill="url(#${p}_blade)" stroke="#ffffff" stroke-width="1.5"/>
          <line x1="110" y1="34" x2="110" y2="136" stroke="#94a3b8" stroke-width="2"/>
          <rect x="82" y="138" width="56" height="10" rx="5" fill="#facc15" stroke="#b45309" stroke-width="2"/>
          <circle cx="90" cy="143" r="4" fill="#e11d48"/><circle cx="110" cy="143" r="5" fill="#e11d48"/><circle cx="130" cy="143" r="4" fill="#e11d48"/>
          <rect x="104" y="148" width="12" height="32" rx="4" fill="#991b1b" stroke="#facc15" stroke-width="1.5"/>
          <circle cx="110" cy="186" r="9" fill="#facc15" stroke="#b45309" stroke-width="2"/>
        </g>
      </svg>`;
    case 7:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><radialGradient id="${p}_pat" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#bae6fd"/><stop offset="100%" stop-color="#0284c7"/></radialGradient></defs>
        <circle cx="110" cy="112" r="82" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-dasharray="6 5" opacity="0.7"/>
        <path d="M92 84 L74 44 M82 64 L64 58 M86 54 L94 36" stroke="#e0f2fe" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M128 84 L146 44 M138 64 L156 58 M134 54 L126 36" stroke="#e0f2fe" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M84 96 L110 82 L136 96 L128 138 L110 154 L92 138 Z" fill="url(#${p}_pat)" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="98" cy="112" r="4.5" fill="#0369a1"/><circle cx="122" cy="112" r="4.5" fill="#0369a1"/>
        <polygon points="105,134 115,134 110,142" fill="#0284c7"/>
      </svg>`;
    case 8:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_phx" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="50%" stop-color="#f97316"/><stop offset="100%" stop-color="#dc2626"/></linearGradient></defs>
        <g class="svg-wing-l"><path d="M90 104 C28 52, 16 112, 64 134 L90 120 Z" fill="url(#${p}_phx)" stroke="#fef08a" stroke-width="2"/></g>
        <g class="svg-wing-r"><path d="M130 104 C192 52, 204 112, 156 134 L130 120 Z" fill="url(#${p}_phx)" stroke="#fef08a" stroke-width="2"/></g>
        <path d="M96 146 Q84 182 74 198 M110 148 Q110 186 110 204 M124 146 Q136 182 146 198" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="110" cy="122" rx="26" ry="34" fill="url(#${p}_phx)"/>
        <circle cx="110" cy="80" r="24" fill="url(#${p}_phx)" stroke="#fef08a" stroke-width="2"/>
        <path d="M102 58 L96 36 M110 56 L110 32 M118 58 L124 36" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="101" cy="78" r="4.5" fill="#1e1b4b"/><circle cx="119" cy="78" r="4.5" fill="#1e1b4b"/>
        <polygon points="105,84 115,84 110,94" fill="#fef08a"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
        <defs><linearGradient id="${p}_cas" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="55%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/></linearGradient></defs>
        <circle cx="110" cy="110" r="88" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="10 5"/>
        <rect x="64" y="106" width="92" height="68" rx="6" fill="url(#${p}_cas)" stroke="#fef08a" stroke-width="2"/>
        <polygon points="56,106 72,62 88,106" fill="#facc15"/><polygon points="94,106 110,44 126,106" fill="#fef08a"/><polygon points="132,106 148,62 164,106" fill="#facc15"/>
        <path d="M98 174 V146 A12 12 0 0 1 122 146 V174 Z" fill="#1e1b4b"/>
        <g class="svg-sparkle-1"><circle cx="52" cy="54" r="5" fill="#fef08a"/><circle cx="168" cy="54" r="5" fill="#fef08a"/></g>
      </svg>`;
  }
}

// ==================== 主题 3：星际探索小舰长 ====================
function renderSpaceSvg(stageNum: number, uid = 'm'): string {
  const p = `space_${stageNum}_${uid}`;
  if (stageNum <= 2) {
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><linearGradient id="${p}_rk" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="65%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/></linearGradient></defs>
      <g class="svg-sparkle-1"><circle cx="44" cy="48" r="3.5" fill="#38bdf8"/><circle cx="176" cy="58" r="4" fill="#fde047"/></g>
      <path d="M96 156 Q110 198 124 156 Z" fill="#f97316"/>
      <path d="M102 156 Q110 184 118 156 Z" fill="#fde047"/>
      <polygon points="84,126 62,158 88,150" fill="#ef4444" stroke="#fca5a5" stroke-width="1.5"/>
      <polygon points="136,126 158,158 132,150" fill="#ef4444" stroke="#fca5a5" stroke-width="1.5"/>
      <path d="M110 26 C84 62, 84 122, 88 156 L132 156 C136 122, 136 62, 110 26 Z" fill="url(#${p}_rk)" stroke="#ffffff" stroke-width="2"/>
      <path d="M110 26 C98 44, 94 56, 93 64 L127 64 C126 56, 122 44, 110 26 Z" fill="#ef4444"/>
      <circle cx="110" cy="96" r="15" fill="#0284c7" stroke="#e2e8f0" stroke-width="3"/>
      <circle cx="106" cy="92" r="4" fill="#bae6fd" opacity="0.8"/>
    </svg>`;
  }
  if (stageNum <= 6) {
    const planetColors: Array<[string, string] | null> = [
      null, null, null,
      ['#e2e8f0', '#94a3b8'],
      ['#fdba74', '#ea580c'],
      ['#fde68a', '#d97706'],
      ['#fef08a', '#ca8a04'],
    ];
    const [cA, cB] = planetColors[stageNum] || ['#7dd3fc', '#0284c7'];
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><radialGradient id="${p}_pl" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="${cA}"/><stop offset="100%" stop-color="${cB}"/></radialGradient></defs>
      <g class="svg-sparkle-1"><circle cx="42" cy="52" r="4" fill="#fde047"/><circle cx="178" cy="166" r="4" fill="#38bdf8"/></g>
      <circle cx="110" cy="112" r="54" fill="url(#${p}_pl)" stroke="#ffffff" stroke-width="2"/>
      <ellipse cx="110" cy="114" rx="88" ry="20" transform="rotate(-18 110 114)" fill="none" stroke="#bae6fd" stroke-width="6" opacity="0.75"/>
      <circle cx="88" cy="96" r="9" fill="#0f172a" opacity="0.16"/>
      <circle cx="128" cy="128" r="12" fill="#0f172a" opacity="0.14"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
    <defs><radialGradient id="${p}_gal" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#38bdf8"/><stop offset="75%" stop-color="#6366f1"/><stop offset="100%" stop-color="#1e1b4b" stop-opacity="0"/></radialGradient></defs>
    <circle cx="110" cy="110" r="84" fill="url(#${p}_gal)"/>
    <ellipse cx="110" cy="110" rx="86" ry="30" transform="rotate(-25 110 110)" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="8 4"/>
    <ellipse cx="110" cy="110" rx="86" ry="30" transform="rotate(25 110 110)" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-dasharray="8 4"/>
    <circle cx="110" cy="110" r="24" fill="#fef08a" stroke="#ffffff" stroke-width="3"/>
    <g class="svg-sparkle-1"><circle cx="50" cy="56" r="5" fill="#fde047"/><circle cx="170" cy="164" r="5" fill="#38bdf8"/></g>
  </svg>`;
}

// ==================== 主题 4：绿茵 FIFA 冠军之路 ====================
function renderFootballSvg(stageNum: number, uid = 'm'): string {
  const p = `fifa_${stageNum}_${uid}`;
  if (stageNum === 1) {
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><radialGradient id="${p}_ball" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="72%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#94a3b8"/></radialGradient></defs>
      <ellipse cx="110" cy="178" rx="68" ry="15" fill="#15803d" opacity="0.7"/>
      <circle cx="110" cy="110" r="64" fill="url(#${p}_ball)" stroke="#cbd5e1" stroke-width="2.5"/>
      <polygon points="110,88 128,101 121,122 99,122 92,101" fill="#1e293b"/>
      <polygon points="110,48 124,62 110,72 96,62" fill="#1e293b"/>
      <polygon points="56,92 74,88 78,108 62,118" fill="#1e293b"/>
      <polygon points="164,92 146,88 142,108 158,118" fill="#1e293b"/>
      <polygon points="82,158 94,142 110,148 102,166" fill="#1e293b"/>
      <polygon points="138,158 126,142 110,148 118,166" fill="#1e293b"/>
      <path d="M110 72 L110 88 M92 101 L78 108 M128 101 L142 108 M99 122 L94 142 M121 122 L126 142" stroke="#334155" stroke-width="2.2"/>
      <g class="svg-sparkle-1"><circle cx="52" cy="52" r="4" fill="#fde047"/><circle cx="172" cy="56" r="3.5" fill="#4ade80"/></g>
    </svg>`;
  }
  if (stageNum <= 4) {
    const bootColors: Array<[string, string] | null> = [
      null, null,
      ['#38bdf8', '#0284c7'],
      ['#f97316', '#c2410c'],
      ['#a855f7', '#6b21a8'],
    ];
    const [b1, b2] = bootColors[stageNum] || ['#38bdf8', '#0284c7'];
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><linearGradient id="${p}_boot" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${b1}"/><stop offset="100%" stop-color="${b2}"/></linearGradient></defs>
      <path d="M26 142 Q80 112 144 92" stroke="#fde047" stroke-width="4" stroke-dasharray="8 6" fill="none" opacity="0.85"/>
      <g transform="rotate(-14 98 118)">
        <path d="M46 88 L76 88 L88 114 L138 124 C148 126, 150 142, 136 144 L44 144 C38 144, 38 122, 46 88 Z" fill="url(#${p}_boot)" stroke="#ffffff" stroke-width="2.5"/>
        <path d="M74 106 L104 126 M84 100 L114 120" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="46" y="144" width="10" height="8" rx="2" fill="#e2e8f0"/><rect x="78" y="144" width="10" height="8" rx="2" fill="#e2e8f0"/><rect x="116" y="144" width="10" height="8" rx="2" fill="#e2e8f0"/>
      </g>
      <circle cx="164" cy="82" r="24" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <polygon points="164,73 172,79 169,88 159,88 156,79" fill="#0f172a"/>
      <g class="svg-sparkle-1"><circle cx="152" cy="44" r="4" fill="#fde047"/></g>
    </svg>`;
  }
  if (stageNum <= 7) {
    const jerseyColors: Array<[string, string] | null> = [
      null, null, null, null, null,
      ['#ef4444', '#991b1b'],
      ['#10b981', '#065f46'],
      ['#2563eb', '#1e3a8a'],
    ];
    const [j1, j2] = jerseyColors[stageNum] || ['#ef4444', '#991b1b'];
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><linearGradient id="${p}_jer" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${j1}"/><stop offset="100%" stop-color="${j2}"/></linearGradient></defs>
      <g class="svg-sparkle-1"><circle cx="44" cy="48" r="4" fill="#fde047"/><circle cx="176" cy="48" r="4" fill="#fde047"/></g>
      <path d="M72 48 L36 74 L52 98 L68 88 L68 176 L152 176 L152 88 L168 98 L184 74 L148 48 Q110 64 72 48 Z" fill="url(#${p}_jer)" stroke="#fde047" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M88 49 Q110 68 132 49" fill="none" stroke="#fde047" stroke-width="3.5"/>
      <text x="110" y="132" text-anchor="middle" font-family="Arial Black,sans-serif" font-weight="900" font-size="44" fill="#fef08a" stroke="#b45309" stroke-width="1.5">10</text>
      <text x="110" y="84" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="11" fill="#ffffff" letter-spacing="2">CAPTAIN</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
    <defs><linearGradient id="${p}_gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#facc15"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
    <circle cx="110" cy="110" r="86" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="9 5"/>
    <g class="svg-sparkle-1"><path d="M46 58 L49 66 L57 69 L49 72 L46 80 L43 72 L35 69 L43 66 Z" fill="#fef08a"/></g>
    <g class="svg-sparkle-2"><path d="M174 58 L177 66 L185 69 L177 72 L174 80 L171 72 L163 69 L171 66 Z" fill="#fef08a"/></g>
    <rect x="74" y="168" width="72" height="16" rx="4" fill="#14532d" stroke="#facc15" stroke-width="2"/>
    <rect x="82" y="154" width="56" height="14" rx="3" fill="url(#${p}_gold)" stroke="#b45309" stroke-width="1.5"/>
    <path d="M92 154 C96 124, 92 104, 80 86 L140 86 C128 104, 124 124, 128 154 Z" fill="url(#${p}_gold)" stroke="#fef08a" stroke-width="2"/>
    <circle cx="110" cy="64" r="32" fill="url(#${p}_gold)" stroke="#ffffff" stroke-width="2.5"/>
    <polygon points="110,52 121,60 117,73 103,73 99,60" fill="#b45309" opacity="0.5"/>
  </svg>`;
}

// ==================== 主题 5：彩虹独角兽仙境 ====================
function renderUnicornSvg(stageNum: number, uid = 'm'): string {
  const p = `unicorn_${stageNum}_${uid}`;
  if (stageNum === 1) {
    return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
      <defs><linearGradient id="${p}_uegg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbcfe8"/><stop offset="45%" stop-color="#e9d5ff"/><stop offset="100%" stop-color="#bae6fd"/></linearGradient></defs>
      <g class="svg-sparkle-1"><path d="M48 56 L51 64 L59 67 L51 70 L48 78 L45 70 L37 67 L45 64 Z" fill="#f472b6"/></g>
      <g class="svg-sparkle-2"><path d="M174 52 L177 60 L185 63 L177 66 L174 74 L171 66 L163 63 L171 60 Z" fill="#fde047"/></g>
      <ellipse cx="110" cy="182" rx="66" ry="16" fill="#f9a8d4" opacity="0.55"/>
      <path d="M110 26 C64 26, 48 98, 56 142 C62 172, 86 182, 110 182 C134 182, 158 172, 164 142 C172 98, 156 26, 110 26 Z" fill="url(#${p}_uegg)" stroke="#ffffff" stroke-width="3"/>
      <path d="M62 108 Q110 88 158 108" fill="none" stroke="#f472b6" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
      <path d="M58 124 Q110 104 162 124" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
      <path d="M60 140 Q110 120 160 140" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="86" cy="60" rx="8" ry="18" transform="rotate(-24 86 60)" fill="#ffffff" opacity="0.75"/>
    </svg>`;
  }
  const hasWings = stageNum >= 5;
  const hasCrown = stageNum >= 7;
  const hasRainbow = stageNum >= 8;
  const maneColors: Array<[string, string] | null> = [
    null, null,
    ['#f472b6', '#c084fc'], ['#fb7185', '#38bdf8'], ['#c084fc', '#2dd4bf'],
    ['#f43f5e', '#facc15'], ['#38bdf8', '#a855f7'], ['#ec4899', '#f59e0b'],
    ['#f472b6', '#38bdf8'], ['#f43f5e', '#8b5cf6'],
  ];
  const [m1, m2] = maneColors[stageNum] || ['#f472b6', '#c084fc'];
  return `<svg viewBox="0 0 220 220" class="w-full h-full drop-shadow-xl">
    <defs>
      <radialGradient id="${p}_ubody" cx="40%" cy="30%" r="72%"><stop offset="0%" stop-color="#ffffff"/><stop offset="70%" stop-color="#fdf2f8"/><stop offset="100%" stop-color="#f5d0fe"/></radialGradient>
      <linearGradient id="${p}_horn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#f472b6"/></linearGradient>
    </defs>
    ${hasRainbow ? `<path d="M24 148 A88 88 0 0 1 196 148" fill="none" stroke="#f472b6" stroke-width="6" opacity="0.45"/><path d="M32 148 A80 80 0 0 1 188 148" fill="none" stroke="#facc15" stroke-width="6" opacity="0.45"/><path d="M40 148 A72 72 0 0 1 180 148" fill="none" stroke="#38bdf8" stroke-width="6" opacity="0.45"/>` : ''}
    <g class="svg-sparkle-1"><path d="M42 54 L45 62 L53 65 L45 68 L42 76 L39 68 L31 65 L39 62 Z" fill="#fde047"/></g>
    <g class="svg-sparkle-2"><circle cx="178" cy="54" r="4.5" fill="#f472b6"/></g>
    ${hasWings ? `<g class="svg-wing-l"><path d="M78 112 C24 64, 18 118, 62 138 L80 126 Z" fill="#ffffff" stroke="#e9d5ff" stroke-width="2.5"/></g><g class="svg-wing-r"><path d="M142 112 C196 64, 202 118, 158 138 L140 126 Z" fill="#ffffff" stroke="#e9d5ff" stroke-width="2.5"/></g>` : ''}
    <path d="M76 74 C52 84, 48 124, 68 142 C74 126, 78 106, 84 94 Z" fill="${m1}"/>
    <path d="M144 74 C168 84, 172 124, 152 142 C146 126, 142 106, 136 94 Z" fill="${m2}"/>
    <ellipse cx="110" cy="148" rx="34" ry="38" fill="url(#${p}_ubody)" stroke="#f5d0fe" stroke-width="2"/>
    <polygon points="82,66 70,38 96,58" fill="#ffffff" stroke="#f472b6" stroke-width="2"/>
    <polygon points="138,66 150,38 124,58" fill="#ffffff" stroke="#f472b6" stroke-width="2"/>
    <polygon points="110,16 101,56 119,56" fill="url(#${p}_horn)" stroke="#ffffff" stroke-width="1.5"/>
    <path d="M105 44 L116 40 M107 32 L114 29" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
    ${hasCrown ? `<polygon points="94,54 102,38 110,48 118,38 126,54" fill="#fde047" stroke="#ec4899" stroke-width="1.5"/>` : ''}
    <circle cx="110" cy="88" r="36" fill="url(#${p}_ubody)" stroke="#f5d0fe" stroke-width="2"/>
    <circle cx="96" cy="86" r="9.5" fill="#4c1d95"/><circle cx="124" cy="86" r="9.5" fill="#4c1d95"/>
    <circle cx="93" cy="83" r="3.2" fill="#ffffff"/><circle cx="121" cy="83" r="3.2" fill="#ffffff"/>
    <circle cx="98" cy="89" r="1.6" fill="#fbcfe8"/><circle cx="126" cy="89" r="1.6" fill="#fbcfe8"/>
    <ellipse cx="81" cy="96" rx="6" ry="3.5" fill="#f472b6" opacity="0.55"/>
    <ellipse cx="139" cy="96" rx="6" ry="3.5" fill="#f472b6" opacity="0.55"/>
    <path d="M103 102 Q110 109 117 102" stroke="#db2777" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </svg>`;
}

registerTheme({
  id: 'dragon',
  bodyClass: '',
  emblem: '🐉',
  appTitle: { zh: '驯龙小勇士', de: 'Drachenzähmer' },
  greeting: { zh: '今日任务加油，收集龙珠孵化飞龙！', de: 'Viel Erfolg heute! Sammle Dragonballs!' },
  currencyIcon: '🔮',
  currencyUnit: { zh: '龙珠', de: 'DB' },
  currencyBalanceLabel: { zh: '龙珠余额', de: 'Dragonballs' },
  tapEmojis: ['🔥', '✨', '🔮', '⭐'],
  renderStageSvg: renderDragonSvg,
  stages: [
    { stage: 1, zh: '神秘烈焰龙蛋', de: 'Mystisches Feuer-Drachenei', descZh: '温热的赤金龙蛋散发星火光芒', descDe: 'Das warme Drachenei leuchtet golden!', mult: 1.0, chest: 15 },
    { stage: 2, zh: '破壳翡翠龙宝宝', de: 'Smaragd-Drachenbaby', descZh: '咔嚓！水汪汪的大眼睛正看着你！', descDe: 'Knack! Ein neugieriges Drachenbaby!', mult: 1.0, chest: 25 },
    { stage: 3, zh: '碧空小飞龙', de: 'Himmels-Jungdrache', descZh: '长出灵巧翅膀，开启 1.1x 龙珠光环', descDe: 'Flinke Flügel & 1,1x DB-Aura!', mult: 1.1, chest: 35 },
    { stage: 4, zh: '冰霜水晶亚龙', de: 'Eiskristall-Drache', descZh: '呼吸间凝结出闪耀的极光冰晶', descDe: 'Erschafft funkelnde Polarlicht-Kristalle', mult: 1.1, chest: 45 },
    { stage: 5, zh: '烈焰守护巨龙', de: 'Flammen-Wächterdrache', descZh: '展开炽热双翼，开启 1.2x 龙珠光环', descDe: 'Mächtige Schwingen & 1,2x DB-Aura!', mult: 1.2, chest: 60 },
    { stage: 6, zh: '雷霆紫电龙王', de: 'Donnerblitz-Drache', descZh: '驾驭云端雷电，速度如流星般迅捷', descDe: 'Beherrscht Blitz und Donner am Himmel', mult: 1.2, chest: 75 },
    { stage: 7, zh: '星辰圣光神龙', de: 'Sternenlicht-Drache', descZh: '沐浴银河星辉，开启 1.35x 龙珠光环', descDe: 'Strahlt im Sternenlicht · 1,35x DB!', mult: 1.35, chest: 90 },
    { stage: 8, zh: '混沌虚空古龙', de: 'Kosmischer Urdrache', descZh: '掌控时空星云，距离终极仅一步之遥', descDe: 'Hüter von Raum und Zeit', mult: 1.35, chest: 110 },
    { stage: 9, zh: '宇宙创世黄金龙皇', de: 'Goldener Schöpfer-Drache', descZh: '至高无上的传说完全体 · 1.5x 满级光环！', descDe: 'Legendäre Vollendung · 1,5x DB-Aura!', mult: 1.5, chest: 150 },
  ],
});

registerTheme({
  id: 'hogwarts',
  bodyClass: 'theme-hogwarts',
  emblem: '⚡',
  appTitle: { zh: '霍格沃茨魔法成长', de: 'Hogwarts Magie-Quest' },
  greeting: { zh: '9¾ 站台已开启，收集金加隆研习魔法！', de: 'Gleis 9¾ offen! Sammle Galleonen!' },
  currencyIcon: '🪙',
  currencyUnit: { zh: '金加隆', de: 'Galleonen' },
  currencyBalanceLabel: { zh: '金加隆金库', de: 'Galleonen' },
  tapEmojis: ['⚡', '✨', '🪙', '🪄'],
  renderStageSvg: renderHogwartsSvg,
  stages: [
    { stage: 1, zh: '9¾ 站台入学通知书', de: 'Hogwarts-Brief (Gleis 9¾)', descZh: '火漆封印的羊皮纸信封正等待开启', descDe: 'Ein versiegelter Brief aus Hogwarts!', mult: 1.0, chest: 15 },
    { stage: 2, zh: '雪白信使海德薇', de: 'Schneeeule Hedwig', descZh: '聪明忠诚的雪鸮为你衔来魔法信件', descDe: 'Deine treue Schneeeule begleitet dich!', mult: 1.0, chest: 25 },
    { stage: 3, zh: '霍格沃茨分院帽', de: 'Der Sprechende Hut', descZh: '智慧分院帽觉醒，开启 1.1x 金加隆光环', descDe: 'Weiser Hut & 1,1x Galleonen-Bonus!', mult: 1.1, chest: 35 },
    { stage: 4, zh: '闪耀金色飞贼', de: 'Goldener Schnatz', descZh: '振翅飞舞的魁地奇灵魂，灵动非凡', descDe: 'Flink wie der Blitz beim Quidditch!', mult: 1.1, chest: 45 },
    { stage: 5, zh: '光轮 2000 飞天扫帚', de: 'Nimbus 2000 Besen', descZh: '御风翱翔天际，开启 1.2x 金加隆光环', descDe: 'Fliege hoch hinaus · 1,2x Galleonen!', mult: 1.2, chest: 60 },
    { stage: 6, zh: '格兰芬多宝剑', de: 'Schwert von Gryffindor', descZh: '镶嵌红宝石的勇气之剑，无坚不摧', descDe: 'Klinge voller Mut und Ehre', mult: 1.2, chest: 75 },
    { stage: 7, zh: '呼神护卫 · 银色牡鹿', de: 'Hirsch-Patronus', descZh: '驱散一切阴霾的银光守护神 · 1.35x 加成', descDe: 'Strahlender Schutz · 1,35x Galleonen!', mult: 1.35, chest: 90 },
    { stage: 8, zh: '涅槃重生凤凰福克斯', de: 'Phönix Fawkes', descZh: '浴火重生的神圣凤凰，歌声充满魔力', descDe: 'Heiliges Feuer und magischer Gesang', mult: 1.35, chest: 110 },
    { stage: 9, zh: '霍格沃茨首席大魔法师', de: 'Großmeister von Hogwarts', descZh: '魔法城堡最高荣誉 · 1.5x 满级光环！', descDe: 'Höchste Magie-Meisterschaft · 1,5x!', mult: 1.5, chest: 150 },
  ],
});

registerTheme({
  id: 'space',
  bodyClass: '',
  emblem: '🚀',
  appTitle: { zh: '星际探索小舰长', de: 'Galaxie-Kapitän' },
  greeting: { zh: 'Apollo 引擎点火，收集星能结晶冲向深空！', de: 'Startklar! Sammle Sternenkristalle!' },
  currencyIcon: '💎',
  currencyUnit: { zh: '星晶', de: 'Kristalle' },
  currencyBalanceLabel: { zh: '星能晶体库', de: 'Kristalle' },
  tapEmojis: ['🚀', '💎', '✨', '🌟'],
  renderStageSvg: renderSpaceSvg,
  stages: [
    { stage: 1, zh: 'Apollo 13 火箭发射台', de: 'Apollo 13 Startrampe', descZh: '倒计时准备就绪，即将冲破大气层', descDe: 'Countdown läuft für den Start!', mult: 1.0, chest: 15 },
    { stage: 2, zh: '近地轨道卫星', de: 'Erdorbit-Satellit', descZh: '成功进入太空轨道，俯瞰蔚蓝地球', descDe: 'Erfolgreich im Orbit angekommen!', mult: 1.0, chest: 25 },
    { stage: 3, zh: '月球基地探索车', de: 'Mondbasis-Rover', descZh: '登陆静海基地 · 开启 1.1x 星晶光环', descDe: 'Mondlandung & 1,1x Kristall-Bonus!', mult: 1.1, chest: 35 },
    { stage: 4, zh: '火星改造先锋号', de: 'Mars-Pionier', descZh: '穿越红色峡谷，寻找远古水源遗迹', descDe: 'Erforscht den roten Planeten!', mult: 1.1, chest: 45 },
    { stage: 5, zh: '木星大红斑探测器', de: 'Jupiter-Sonde', descZh: '驾驭气态巨行星风暴 · 1.2x 星晶光环', descDe: 'Meistert den Sturm · 1,2x Kristalle!', mult: 1.2, chest: 60 },
    { stage: 6, zh: '土星光环巡洋舰', de: 'Saturn-Kreuzer', descZh: '穿梭于璀璨冰晶光环之间的星际战舰', descDe: 'Gleitet durch die Saturnringe', mult: 1.2, chest: 75 },
    { stage: 7, zh: '半人马座星际方舟', de: 'Alpha-Centauri-Arche', descZh: '跨越 4.2 光年星海 · 1.35x 星晶加持', descDe: 'Interstellare Reise · 1,35x Kristalle!', mult: 1.35, chest: 90 },
    { stage: 8, zh: '黑洞视界观测站', de: 'Ereignishorizont-Station', descZh: '掌控时空引力的奥秘，距离巅峰仅一步', descDe: 'Hüter von Raum und Zeit', mult: 1.35, chest: 110 },
    { stage: 9, zh: '宇宙创世星际总司令', de: 'Galaktischer Oberkommandant', descZh: '星辰大海最高荣誉 · 1.5x 满级光环！', descDe: 'Höchste Ehre im Universum · 1,5x!', mult: 1.5, chest: 150 },
  ],
});

registerTheme({
  id: 'football',
  bodyClass: 'theme-football',
  emblem: '⚽',
  appTitle: { zh: '绿茵 FIFA 冠军之路', de: 'FIFA Fußball-Champion' },
  greeting: { zh: '哨声吹响，冲刺绿茵场赢取金球奖杯！', de: 'Anpfiff! Hol dir den FIFA Goldball!' },
  currencyIcon: '🏆',
  currencyUnit: { zh: '金球', de: 'Goldbälle' },
  currencyBalanceLabel: { zh: '金球荣誉柜', de: 'Goldbälle' },
  tapEmojis: ['⚽', '🏆', '🔥', '👟'],
  renderStageSvg: renderFootballSvg,
  stages: [
    { stage: 1, zh: '绿茵训练场足球', de: 'Trainingsball auf dem Rasen', descZh: '每日坚持基本功盘带，梦想从这里起航', descDe: 'Jeder Weltstar fängt auf dem Trainingsplatz an!', mult: 1.0, chest: 15 },
    { stage: 2, zh: '青训营速度战靴', de: 'Nachwuchs-Turbo-Schuh', descZh: '穿上疾风战靴，在边路刮起青春旋风', descDe: 'Schnelle Dribblings in der Jugendakademie!', mult: 1.0, chest: 25 },
    { stage: 3, zh: '首发破门前锋', de: 'Stammspieler-Stürmer', descZh: '冷静推射破门 · 开启 1.1x 金球光环', descDe: 'Treffsicher im Strafraum · 1,1x Goldbälle!', mult: 1.1, chest: 35 },
    { stage: 4, zh: '圆月弯刀任意球大师', de: 'Freistoß-Zauberer', descZh: '划出完美弧线直挂死角，全场沸腾欢呼', descDe: 'Traumtor direkt in den Winkel!', mult: 1.1, chest: 45 },
    { stage: 5, zh: '俱乐部核心 10 号', de: 'Spielmacher Nr. 10', descZh: '身披传奇 10 号战袍 · 开启 1.2x 金球光环', descDe: 'Das Trikot mit der 10 · 1,2x Goldbälle!', mult: 1.2, chest: 60 },
    { stage: 6, zh: '国家队主力队长', de: 'Nationalmannschafts-Kapitän', descZh: '佩戴队长袖标率队出征世界大赛', descDe: 'Führt das Team mit Mut aufs Feld!', mult: 1.2, chest: 75 },
    { stage: 7, zh: '欧冠决赛终极 MVP', de: 'Champions-Finale MVP', descZh: '大场面先生绝杀制胜 · 1.35x 金球光环', descDe: 'Siegtor im großen Finale · 1,35x Goldbälle!', mult: 1.35, chest: 90 },
    { stage: 8, zh: 'FIFA 金球奖得主', de: 'FIFA Ballon d’Or Sieger', descZh: '闪耀全球足坛的超级巨星，距离球王仅一步', descDe: 'Superstar des Weltfußballs!', mult: 1.35, chest: 110 },
    { stage: 9, zh: '世界足坛传奇球王', de: 'Weltfußball-Legende', descZh: '绿茵场最高荣耀金杯 · 1.5x 满级光环！', descDe: 'Unsterbliche Fußball-Legende · 1,5x!', mult: 1.5, chest: 150 },
  ],
});

registerTheme({
  id: 'unicorn',
  bodyClass: 'theme-unicorn',
  emblem: '🦄',
  appTitle: { zh: '彩虹独角兽仙境', de: 'Regenbogen-Einhornwelt' },
  greeting: { zh: '星光洒满云端，收集彩虹糖唤醒独角兽！', de: 'Funkelnder Zauber! Sammle Sternenbonbons!' },
  currencyIcon: '🍬',
  currencyUnit: { zh: '星糖', de: 'Sternenbonbons' },
  currencyBalanceLabel: { zh: '彩虹星糖罐', de: 'Sternenbonbons' },
  tapEmojis: ['🦄', '🌈', '🍬', '💖'],
  renderStageSvg: renderUnicornSvg,
  stages: [
    { stage: 1, zh: '星光彩虹水晶蛋', de: 'Regenbogen-Kristallei', descZh: '七彩光晕轻轻跳动，小独角兽正在苏醒', descDe: 'Das Kristallei glitzert in allen Farben!', mult: 1.0, chest: 15 },
    { stage: 2, zh: '绒毛小独角兽宝宝', de: 'Fluffiges Einhorn-Baby', descZh: '顶着闪亮小金角，好奇地眨着星星眼', descDe: 'Dein süßes Einhorn-Baby ist geschlüpft!', mult: 1.0, chest: 25 },
    { stage: 3, zh: '云端棉花糖独角兽', de: 'Zuckerwatten-Einhorn', descZh: '在粉紫云朵上跳跃 · 开启 1.1x 星糖光环', descDe: 'Hüpft über Wolken · 1,1x Sternenbonbons!', mult: 1.1, chest: 35 },
    { stage: 4, zh: '月光宝石独角兽', de: 'Mondstein-Einhorn', descZh: '独角释放温柔月光魔法，点亮夜晚星河', descDe: 'Zaubert sanftes Mondlicht in die Nacht', mult: 1.1, chest: 45 },
    { stage: 5, zh: '彩虹飞翼独角兽', de: 'Regenbogen-Flügel-Einhorn', descZh: '展开纯白羽翼飞越彩虹 · 1.2x 星糖光环', descDe: 'Fliegt über den Regenbogen · 1,2x!', mult: 1.2, chest: 60 },
    { stage: 6, zh: '极光星辰独角兽', de: 'Polarlicht-Einhorn', descZh: '奔跑时身后拖出绚丽的北极光彩带', descDe: 'Hinterlässt funkelnde Polarlicht-Spuren', mult: 1.2, chest: 75 },
    { stage: 7, zh: '水晶皇冠独角兽公主', de: 'Kristallkronen-Einhorn', descZh: '头戴星钻皇冠 · 开启 1.35x 星糖光环', descDe: 'Trägt die Funkelkrone · 1,35x Bonus!', mult: 1.35, chest: 90 },
    { stage: 8, zh: '银河梦幻天马独角兽', de: 'Galaxie-Pegasus-Einhorn', descZh: '翱翔于璀璨星海之间，距终极仙境仅一步', descDe: 'Schwebt durch die Sternen-Galaxie', mult: 1.35, chest: 110 },
    { stage: 9, zh: '宇宙彩虹独角兽女皇', de: 'Kosmische Regenbogen-Königin', descZh: '至高无上的梦幻完全体 · 1.5x 满级光环！', descDe: 'Magische Vollendung · 1,5x Sternenbonbons!', mult: 1.5, chest: 150 },
  ],
});

export const GrowthThemes = {
  register: registerTheme,
  get: getTheme,
  getAll: getAllThemes,
  getNextTheme,
};

if (typeof window !== 'undefined') {
  (window as unknown as { GrowthThemes: typeof GrowthThemes }).GrowthThemes = GrowthThemes;
}
