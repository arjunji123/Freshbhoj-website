/**
 * KEEP IN SYNC: this file exists twice with identical content, the customer app
 * (`freshbhoj app/src/features/home/categoryArt.ts`) and the website (`Freshbhoj-website/lib/categoryArt.ts`).
 *
 * Hand-drawn SVG illustrations for the meal categories, with a light and a dark variant. Vector, so they are
 * sharp at any size, weigh a few KB and never need a network request.
 */

const svg = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>${defs}</defs>${body}</svg>`;

const linear = (id: string, from: string, to: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

const radial = (id: string, inner: string, outer: string) =>
  `<radialGradient id="${id}" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`;

const background = (from: string, to: string) => linear('bg', from, to);

const BG = '<rect width="200" height="200" fill="url(#bg)"/>';

const shadow = (cx: number, cy: number, rx: number, ry: number, dark: boolean) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000000" opacity="${dark ? 0.35 : 0.13}"/>`;

const steam = (x: number, y: number, color: string) =>
  `<path d="M${x} ${y} c-9 -10 9 -16 0 -28" stroke="${color}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.75"/>`;

/** Idli plate with chutney, a cup of chai and the morning sun. */
const breakfast = (dark: boolean) => {
  const idli = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y + 5}" rx="30" ry="15" fill="#BFA97C"/><ellipse cx="${x}" cy="${y}" rx="30" ry="16" fill="url(#idli)"/>`;
  return svg(
    background(dark ? '#4A3317' : '#FFE9B8', dark ? '#24190D' : '#FFD27D') +
      radial('sun', '#FFE27A', '#FFA928') +
      radial('idli', '#FFFFFF', '#EFE6D2') +
      linear('plate', '#2F9E6E', '#12664A') +
      linear('cup', '#F4F7F6', '#C9D6D1'),
    BG +
      `<circle cx="52" cy="50" r="42" fill="#FFC53D" opacity="${dark ? 0.16 : 0.35}"/>` +
      '<circle cx="52" cy="50" r="27" fill="url(#sun)"/>' +
      // chai
      steam(140, 54, dark ? '#F4E3C3' : '#FFFFFF') +
      steam(162, 56, dark ? '#F4E3C3' : '#FFFFFF') +
      '<path d="M178 76 c22 -2 22 34 -6 32" stroke="#DCE6E2" stroke-width="9" fill="none"/>' +
      '<path d="M122 66 h58 l-7 52 c-2 14 -42 14 -44 0 z" fill="url(#cup)"/>' +
      '<ellipse cx="151" cy="66" rx="29" ry="9" fill="#FFFFFF"/><ellipse cx="151" cy="67" rx="23" ry="6.5" fill="#B5702F"/>' +
      // plate
      shadow(100, 176, 86, 16, dark) +
      '<ellipse cx="98" cy="150" rx="86" ry="36" fill="url(#plate)"/>' +
      '<ellipse cx="98" cy="146" rx="72" ry="27" fill="#E8F3EE"/>' +
      idli(66, 138) +
      idli(112, 130) +
      idli(92, 154) +
      // chutney
      '<ellipse cx="148" cy="152" rx="22" ry="13" fill="#C9D6D1"/><ellipse cx="148" cy="149" rx="18" ry="9" fill="#7DB33A"/>' +
      '<circle cx="143" cy="148" r="2.6" fill="#D9412B"/><circle cx="153" cy="151" r="2" fill="#2F5E1C"/>',
  );
};

/** A steel thali seen from above: rice, dal, sabzi, roti and pickle. */
const lunch = (dark: boolean) => {
  const katori = (x: number, y: number, r: number, food: string) =>
    `<circle cx="${x}" cy="${y + 2}" r="${r}" fill="#8A9893"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#steel)"/><circle cx="${x}" cy="${y}" r="${r - 6}" fill="${food}"/>`;
  return svg(
    background(dark ? '#16392C' : '#CFF1DD', dark ? '#0B2119' : '#9FE0BE') +
      radial('steel', '#FFFFFF', '#B7C4BF') +
      radial('rice', '#FFFFFF', '#EDE7D6') +
      radial('roti', '#F6CE86', '#D79A47'),
    BG +
      shadow(102, 110, 90, 86, dark) +
      '<circle cx="100" cy="100" r="90" fill="url(#steel)"/>' +
      '<circle cx="100" cy="100" r="78" fill="#DDE5E2"/>' +
      // dal
      katori(66, 60, 28, '#F2B21B') +
      '<circle cx="60" cy="55" r="3" fill="#C4421F"/><circle cx="72" cy="63" r="2.5" fill="#2F7D32"/><circle cx="68" cy="52" r="2" fill="#2F7D32"/>' +
      // paneer sabzi
      katori(128, 58, 28, '#D9541E') +
      '<rect x="114" y="48" width="14" height="14" rx="3" fill="#FFF1CF" transform="rotate(-14 121 55)"/>' +
      '<rect x="130" y="59" width="13" height="13" rx="3" fill="#FFF1CF" transform="rotate(18 136 65)"/>' +
      '<circle cx="138" cy="47" r="4" fill="#3C8C3F"/>' +
      // roti stack
      '<circle cx="68" cy="132" r="38" fill="#C48737"/><circle cx="66" cy="128" r="38" fill="url(#roti)"/>' +
      '<ellipse cx="55" cy="116" rx="7" ry="5" fill="#A8662A" opacity="0.7"/><ellipse cx="78" cy="132" rx="9" ry="6" fill="#A8662A" opacity="0.65"/><ellipse cx="58" cy="144" rx="5" ry="4" fill="#A8662A" opacity="0.6"/>' +
      // rice
      '<path d="M108 138 c-4 -26 18 -44 38 -34 c20 4 28 28 14 44 c-14 18 -48 16 -52 -10 z" fill="url(#rice)"/>' +
      '<path d="M124 122 l8 -3 M140 116 l7 4 M132 138 l9 1 M150 132 l5 -6 M120 142 l6 5" stroke="#D8CFB8" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M136 110 c10 -10 22 -4 20 4 c-8 6 -16 4 -20 -4 z" fill="#3C8C3F"/>' +
      // pickle
      '<circle cx="104" cy="104" r="12" fill="#B3261E"/><circle cx="100" cy="101" r="4" fill="#E4573D"/><circle cx="108" cy="108" r="3" fill="#F29B2F"/>',
  );
};

/** A handi of curry with naan under a night sky. */
const dinner = (dark: boolean) => {
  const star = (x: number, y: number, s: number) =>
    `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z" fill="#FFE9A6"/>`;
  return svg(
    background(dark ? '#202352' : '#59619F', dark ? '#0E1028' : '#333A73') +
      radial('moon', '#FFF6CF', '#FFD768') +
      radial('naan', '#FBE0A8', '#D9A054') +
      linear('pot', '#C8683A', '#7E3517') +
      radial('curry', '#F08A24', '#C4501A'),
    BG +
      '<circle cx="156" cy="46" r="38" fill="#FFE9A6" opacity="0.14"/>' +
      '<path d="M160 18 a28 28 0 1 0 22 40 a24 24 0 0 1 -22 -40 z" fill="url(#moon)"/>' +
      star(40, 34, 9) +
      star(92, 22, 6) +
      star(26, 84, 5) +
      star(124, 66, 5) +
      steam(70, 82, '#FFFFFF') +
      steam(92, 74, '#FFFFFF') +
      steam(114, 82, '#FFFFFF') +
      shadow(100, 182, 86, 13, true) +
      // handi
      '<path d="M32 108 c-8 20 -2 70 66 72 c68 -2 74 -52 66 -72 z" fill="url(#pot)"/>' +
      '<path d="M46 146 q52 18 104 0" stroke="#F2B27A" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>' +
      '<ellipse cx="98" cy="108" rx="70" ry="24" fill="#9C4620"/><ellipse cx="98" cy="108" rx="60" ry="18" fill="url(#curry)"/>' +
      '<rect x="66" y="98" width="19" height="15" rx="4" fill="#FFF1CF" transform="rotate(-12 75 105)"/>' +
      '<rect x="103" y="103" width="19" height="14" rx="4" fill="#FFF1CF" transform="rotate(14 112 110)"/>' +
      '<path d="M86 106 c8 -14 22 -10 20 -1 c-7 7 -15 6 -20 1 z" fill="#4CA64F"/>' +
      '<path d="M74 118 q22 7 40 -2" stroke="#FFE3C2" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      // naan
      '<path d="M128 160 c4 -26 36 -34 56 -20 c14 12 4 36 -20 40 c-24 4 -40 -4 -36 -20 z" fill="url(#naan)"/>' +
      '<ellipse cx="150" cy="154" rx="6" ry="4" fill="#A8662A" opacity="0.7"/><ellipse cx="168" cy="166" rx="7" ry="5" fill="#A8662A" opacity="0.65"/><ellipse cx="148" cy="171" rx="4" ry="3" fill="#A8662A" opacity="0.6"/>',
  );
};

/** A fresh salad bowl seen from above: avocado, tomato, cucumber, corn and greens. */
const healthySnacks = (dark: boolean) => {
  const leaf = (x: number, y: number, angle: number, color: string) =>
    `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0 C14 -24 42 -20 52 0 C42 20 14 24 0 0 Z" fill="${color}"/><path d="M4 0 H42" stroke="#FFFFFF" stroke-width="2.4" opacity="0.45" stroke-linecap="round"/></g>`;
  const tomato = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="17" fill="#E5412F"/><circle cx="${x}" cy="${y}" r="11" fill="#F7765F"/><circle cx="${x - 4}" cy="${y - 2}" r="2.4" fill="#FFE2A8"/><circle cx="${x + 4}" cy="${y - 1}" r="2.4" fill="#FFE2A8"/><circle cx="${x}" cy="${y + 5}" r="2.4" fill="#FFE2A8"/>`;
  const cucumber = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="16" fill="#3F8F3A"/><circle cx="${x}" cy="${y}" r="12.5" fill="#D6F2B4"/><circle cx="${x}" cy="${y}" r="5" fill="#BFE691"/>`;
  return svg(
    background(dark ? '#2C3D14' : '#EDF8C4', dark ? '#16210A' : '#CBEA7E') +
      radial('bowl', '#FFFFFF', '#CFDDD6') +
      radial('avo', '#F2F7A8', '#A9C94A'),
    BG +
      leaf(14, 40, -28, '#7CB342') +
      leaf(186, 168, 152, '#7CB342') +
      shadow(103, 112, 84, 82, dark) +
      '<circle cx="100" cy="102" r="84" fill="url(#bowl)"/>' +
      `<circle cx="100" cy="102" r="70" fill="${dark ? '#27502C' : '#2F6B34'}"/>` +
      leaf(46, 84, -40, '#58A846') +
      leaf(92, 46, 24, '#76C152') +
      leaf(150, 108, 112, '#58A846') +
      leaf(84, 160, 196, '#76C152') +
      // avocado half
      '<g transform="rotate(-28 74 100)"><ellipse cx="74" cy="100" rx="25" ry="33" fill="#3E6B22"/><ellipse cx="74" cy="100" rx="21" ry="29" fill="url(#avo)"/><circle cx="74" cy="108" r="11" fill="#8A5528"/><circle cx="70" cy="104" r="3.4" fill="#C48A55"/></g>' +
      tomato(122, 80) +
      tomato(108, 138) +
      cucumber(132, 120) +
      cucumber(92, 72) +
      '<g fill="#FFC727"><circle cx="62" cy="140" r="6"/><circle cx="74" cy="147" r="6"/><circle cx="74" cy="134" r="6"/><circle cx="143" cy="97" r="5.5"/></g>' +
      '<g fill="#FFF3D6"><circle cx="102" cy="104" r="4"/><circle cx="112" cy="110" r="3"/><circle cx="96" cy="115" r="3"/></g>',
  );
};

/** Any other category an admin adds without a photo: a covered dish. */
const fallback = (dark: boolean) =>
  svg(
    background(dark ? '#17332A' : '#DDF3E7', dark ? '#0D1E19' : '#BDE8D2') + radial('dome', '#FFFFFF', '#AFC3BB'),
    BG +
      shadow(100, 156, 80, 12, dark) +
      '<path d="M36 136 a64 62 0 0 1 128 0 z" fill="url(#dome)"/><circle cx="100" cy="68" r="10" fill="#C9D6D1"/>' +
      '<rect x="22" y="136" width="156" height="14" rx="7" fill="#12865F"/>' +
      '<path d="M58 118 a46 44 0 0 1 26 -30" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round"/>',
  );

const ART: Record<string, (dark: boolean) => string> = {
  breakfast,
  lunch,
  dinner,
  'healthy-snacks': healthySnacks,
};

/** SVG markup for a category slug (square, 200x200). */
export const categoryArt = (slug: string, dark = false): string => (ART[slug] ?? fallback)(dark);
