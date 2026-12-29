/**
 * Offline, license-clean editorial photography-style SVG plates generated directly
 * as crisp vector data URLs so zero third-party network calls or copyright risks exist.
 */

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const PLATE_COAST_DUSK = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2c3948"/>
      <stop offset="48%" stop-color="#6d7c86"/>
      <stop offset="76%" stop-color="#cbb39d"/>
      <stop offset="100%" stop-color="#e8d6be"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3c4c58"/>
      <stop offset="55%" stop-color="#24303a"/>
      <stop offset="100%" stop-color="#172026"/>
    </linearGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.08 0"/></filter>
  </defs>
  <rect width="1200" height="440" fill="url(#sky)"/>
  <circle cx="840" cy="368" r="46" fill="#f6ead5" opacity="0.88"/>
  <path d="M0 398 Q260 364 490 392 T920 385 T1200 396 L1200 440 L0 440 Z" fill="#27323c" opacity="0.85"/>
  <rect y="440" width="1200" height="280" fill="url(#sea)"/>
  <g opacity="0.45" fill="#edd8be">
    <rect x="780" y="454" width="120" height="3"/><rect x="760" y="472" width="160" height="2.5"/>
    <rect x="795" y="492" width="90" height="2"/><rect x="770" y="514" width="140" height="2"/>
    <rect x="812" y="542" width="60" height="1.5"/>
  </g>
  <path d="M0 600 L1200 600" stroke="#e9e2d6" stroke-opacity="0.16" stroke-width="1"/>
  <rect x="148" y="446" width="8" height="72" fill="#171b1f"/>
  <rect x="172" y="470" width="210" height="4" fill="#171b1f" opacity="0.72"/>
  <rect width="1200" height="720" filter="url(#grain)"/>
</svg>
`.trim());

export const PLATE_TRAIN_WINDOW = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <defs>
    <linearGradient id="out" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#c9c6bd"/>
      <stop offset="56%" stop-color="#d8d4ca"/>
      <stop offset="100%" stop-color="#9e988c"/>
    </linearGradient>
    <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0"/></filter>
  </defs>
  <rect width="1200" height="720" fill="#23211e"/>
  <rect x="84" y="58" width="1032" height="538" rx="18" fill="url(#out)"/>
  <path d="M84 410 Q320 350 610 385 T1116 368 L1116 596 L84 596 Z" fill="#6f6e64" opacity="0.58"/>
  <path d="M84 468 L1116 422 L1116 596 L84 596 Z" fill="#46453f" opacity="0.75"/>
  <line x1="84" y1="265" x2="1116" y2="215" stroke="#2c2a26" stroke-width="2" opacity="0.45"/>
  <line x1="84" y1="286" x2="1116" y2="252" stroke="#2c2a26" stroke-width="1.2" opacity="0.35"/>
  <rect x="440" y="120" width="12" height="390" fill="#2b2926" opacity="0.72"/>
  <rect x="920" y="110" width="10" height="390" fill="#2b2926" opacity="0.52"/>
  <rect x="84" y="58" width="1032" height="538" rx="18" fill="none" stroke="#3c3934" stroke-width="14"/>
  <rect x="0" y="618" width="1200" height="102" fill="#171614"/>
  <rect x="260" y="592" width="140" height="34" fill="#3a3631"/>
  <rect width="1200" height="720" filter="url(#g)"/>
</svg>
`.trim());

export const PLATE_BOOKSHOP = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e9e2d4"/>
      <stop offset="100%" stop-color="#cfc5b2"/>
    </linearGradient>
    <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.76" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0"/></filter>
  </defs>
  <rect width="1200" height="720" fill="url(#wall)"/>
  <g fill="#2e2a25">
    <rect x="110" y="140" width="980" height="10" opacity="0.78"/>
    <rect x="110" y="340" width="980" height="10" opacity="0.78"/>
    <rect x="110" y="540" width="980" height="10" opacity="0.78"/>
  </g>
  <g opacity="0.82">
    <rect x="150" y="166" width="38" height="174" fill="#5e6e78"/>
    <rect x="192" y="182" width="28" height="158" fill="#8b5a46"/>
    <rect x="224" y="158" width="44" height="182" fill="#2f2e2b"/>
    <rect x="274" y="190" width="24" height="150" fill="#a89f8d"/>
    <rect x="304" y="172" width="36" height="168" fill="#3f524c"/>
    <rect x="440" y="210" width="160" height="130" fill="#dfd7c8" stroke="#2c2925" stroke-width="2"/>
    <rect x="650" y="178" width="32" height="162" fill="#70584a"/>
    <rect x="688" y="162" width="42" height="178" fill="#35404b"/>
    <rect x="738" y="196" width="28" height="144" fill="#b49a79"/>
    <rect x="860" y="180" width="170" height="160" fill="#292724"/>
    <rect x="886" y="206" width="118" height="108" fill="#ebe4d7" opacity="0.88"/>
    <rect x="190" y="368" width="40" height="172" fill="#3e4b52"/>
    <rect x="236" y="388" width="26" height="152" fill="#9a8870"/>
    <rect x="270" y="364" width="36" height="176" fill="#684a3e"/>
    <rect x="520" y="492" width="180" height="48" fill="#2e2a25"/>
    <rect x="536" y="468" width="148" height="24" fill="#8b7d6b"/>
    <rect x="780" y="378" width="32" height="162" fill="#495a54"/>
    <rect x="820" y="394" width="44" height="146" fill="#2f2e2b"/>
    <rect x="872" y="368" width="24" height="172" fill="#b7aa94"/>
  </g>
  <polygon points="0,0 560,0 280,720 0,720" fill="#f7f2e8" opacity="0.16"/>
  <rect width="1200" height="720" filter="url(#g)"/>
</svg>
`.trim());

export const PLATE_ARCH_SHADOW = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <defs>
    <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.05 0"/></filter>
  </defs>
  <rect width="1200" height="720" fill="#eceae4"/>
  <polygon points="0,0 640,0 640,720 0,720" fill="#d8d4cc"/>
  <polygon points="640,0 1200,0 1200,720 640,720" fill="#f4f2ec"/>
  <rect x="640" y="136" width="290" height="428" fill="#201f1c"/>
  <polygon points="640,564 930,564 1140,720 430,720" fill="#bab5ab" opacity="0.58"/>
  <line x1="0" y1="564" x2="1200" y2="564" stroke="#24221f" stroke-width="1.5" opacity="0.35"/>
  <polygon points="180,0 440,0 180,564 0,564" fill="#262421" opacity="0.14"/>
  <rect width="1200" height="720" filter="url(#g)"/>
</svg>
`.trim());

export const PLATE_VERTICAL_PAPER = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200">
  <rect width="900" height="1200" fill="#f3eee2"/>
  <rect x="74" y="74" width="752" height="1052" fill="none" stroke="#8a7f6c" stroke-width="1.5" opacity="0.55"/>
  <rect x="84" y="84" width="732" height="1032" fill="none" stroke="#8a7f6c" stroke-width="0.8" opacity="0.45"/>
  <circle cx="450" cy="480" r="196" fill="#2e2a25" opacity="0.06"/>
  <path d="M220 960 Q450 760 680 960" fill="none" stroke="#6f6353" stroke-width="1.5" opacity="0.45"/>
</svg>
`.trim());

export const PLATE_HARBOR_CRANE = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#c9ccd0"/>
      <stop offset="68%" stop-color="#e3e1dc"/>
      <stop offset="100%" stop-color="#c6c2ba"/>
    </linearGradient>
    <filter id="hg"><feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.08 0"/></filter>
  </defs>
  <rect width="1200" height="540" fill="url(#hsky)"/>
  <rect y="540" width="1200" height="260" fill="#2f353a"/>
  <g fill="#1c1f22" opacity="0.9">
    <rect x="190" y="180" width="14" height="360"/>
    <rect x="240" y="210" width="12" height="330"/>
    <polygon points="190,188 520,120 524,132 190,206"/>
    <line x1="204" y1="188" x2="252" y2="275" stroke="#1c1f22" stroke-width="4"/>
    <line x1="204" y1="270" x2="252" y2="355" stroke="#1c1f22" stroke-width="4"/>
    <line x1="204" y1="350" x2="252" y2="435" stroke="#1c1f22" stroke-width="4"/>
    <line x1="485" y1="130" x2="485" y2="375" stroke="#1c1f22" stroke-width="2.5"/>
    <rect x="462" y="375" width="46" height="14"/>
    <rect x="760" y="260" width="11" height="280" opacity="0.58"/>
    <polygon points="760,266 1010,214 1012,222 760,278" opacity="0.58"/>
    <rect x="820" y="458" width="210" height="82" fill="#272a2e"/>
    <rect x="850" y="430" width="120" height="28" fill="#464a4f"/>
  </g>
  <g stroke="#d8d5ce" stroke-opacity="0.24" stroke-width="1.5">
    <line x1="120" y1="590" x2="410" y2="590"/>
    <line x1="210" y1="622" x2="640" y2="622"/>
    <line x1="520" y1="668" x2="980" y2="668"/>
  </g>
  <rect width="1200" height="800" filter="url(#hg)"/>
</svg>
`.trim());

export const PLATE_SQUARE_COURTYARD = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
  <defs>
    <filter id="sq"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0"/></filter>
  </defs>
  <rect width="1000" height="1000" fill="#e6e2d9"/>
  <rect x="0" y="0" width="380" height="1000" fill="#262421"/>
  <rect x="380" y="0" width="620" height="620" fill="#dcd7cd"/>
  <polygon points="380,620 1000,620 1000,1000 380,1000" fill="#bab3a6"/>
  <polygon points="380,160 830,160 380,620" fill="#f7f4ed" opacity="0.72"/>
  <rect x="610" y="340" width="210" height="280" fill="#1e1d1a"/>
  <polygon points="610,620 820,620 1000,790 610,790" fill="#2d2b28" opacity="0.34"/>
  <line x1="0" y1="620" x2="1000" y2="620" stroke="#181715" stroke-width="2" opacity="0.4"/>
  <rect width="1000" height="1000" filter="url(#sq)"/>
</svg>
`.trim());

export const PLATE_PORTRAIT_LIGHT = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200">
  <defs>
    <linearGradient id="pl" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2c2b29"/>
      <stop offset="52%" stop-color="#1d1c1b"/>
      <stop offset="100%" stop-color="#121110"/>
    </linearGradient>
    <filter id="pf"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.05 0"/></filter>
  </defs>
  <rect width="900" height="1200" fill="url(#pl)"/>
  <polygon points="180,0 590,0 740,1200 280,1200" fill="#e9e3d6" opacity="0.16"/>
  <rect x="240" y="210" width="420" height="580" fill="none" stroke="#e9e3d6" stroke-width="1.5" opacity="0.45"/>
  <line x1="450" y1="210" x2="450" y2="790" stroke="#e9e3d6" stroke-width="1" opacity="0.35"/>
  <line x1="240" y1="500" x2="660" y2="500" stroke="#e9e3d6" stroke-width="1" opacity="0.35"/>
  <polygon points="240,790 660,790 830,1200 320,1200" fill="#ece6d8" opacity="0.12"/>
  <rect x="330" y="960" width="240" height="12" fill="#e9e3d6" opacity="0.42"/>
  <rect width="900" height="1200" filter="url(#pf)"/>
</svg>
`.trim());
