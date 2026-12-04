/**
 * Vlastní jednoduché SVG obrázky pro ukázkový předmět (nakreslené pro tuto aplikaci, nepřevzaté).
 */

export const SAMPLE_CELL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
  <rect width="640" height="420" fill="#ffffff"/>
  <ellipse cx="300" cy="210" rx="250" ry="170" fill="#fdf3dc" stroke="#b7791f" stroke-width="6"/>
  <circle cx="300" cy="205" r="72" fill="#d6dcf5" stroke="#3f51b5" stroke-width="5"/>
  <circle cx="318" cy="190" r="22" fill="#7986cb"/>
  <g fill="#ffd2c2" stroke="#c0392b" stroke-width="4">
    <ellipse cx="150" cy="150" rx="42" ry="20" transform="rotate(-20 150 150)"/>
    <ellipse cx="430" cy="300" rx="42" ry="20" transform="rotate(15 430 300)"/>
  </g>
  <g fill="none" stroke="#c0392b" stroke-width="3">
    <path d="M118 158 q8 -18 16 0 t16 0 t16 0 t16 0"/>
    <path d="M398 296 q8 -18 16 0 t16 0 t16 0 t16 0"/>
  </g>
  <g fill="#2e7d32">
    <circle cx="190" cy="290" r="5"/><circle cx="205" cy="300" r="5"/><circle cx="222" cy="292" r="5"/>
    <circle cx="420" cy="140" r="5"/><circle cx="436" cy="152" r="5"/><circle cx="450" cy="138" r="5"/>
  </g>
  <g font-family="sans-serif" font-size="20" fill="#1d1f24">
    <text x="300" y="300" text-anchor="middle">jádro</text>
    <text x="150" y="110" text-anchor="middle">mitochondrie</text>
    <text x="430" y="355" text-anchor="middle">mitochondrie</text>
    <text x="205" y="335" text-anchor="middle">ribozomy</text>
    <text x="560" y="60" text-anchor="end">membrána</text>
  </g>
  <path d="M520 70 L500 95" stroke="#1d1f24" stroke-width="2"/>
</svg>`;

/** Buňka v metafázi – bez popisků, aby obrázek neprozradil odpověď. */
export const SAMPLE_METAPHASE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="380" viewBox="0 0 560 380">
  <rect width="560" height="380" fill="#ffffff"/>
  <ellipse cx="280" cy="190" rx="240" ry="160" fill="#eef6ec" stroke="#2e7d32" stroke-width="6"/>
  <g stroke="#7a8a99" stroke-width="2" fill="none">
    <path d="M70 190 Q175 90 280 110"/><path d="M70 190 Q175 140 280 150"/><path d="M70 190 L280 190"/>
    <path d="M70 190 Q175 240 280 230"/><path d="M70 190 Q175 290 280 270"/>
    <path d="M490 190 Q385 90 280 110"/><path d="M490 190 Q385 140 280 150"/><path d="M490 190 L280 190"/>
    <path d="M490 190 Q385 240 280 230"/><path d="M490 190 Q385 290 280 270"/>
  </g>
  <circle cx="70" cy="190" r="10" fill="#455a64"/>
  <circle cx="490" cy="190" r="10" fill="#455a64"/>
  <g stroke="#6a1b9a" stroke-width="9" stroke-linecap="round">
    <path d="M266 98 L294 122 M294 98 L266 122"/>
    <path d="M266 138 L294 162 M294 138 L266 162"/>
    <path d="M266 178 L294 202 M294 178 L266 202"/>
    <path d="M266 218 L294 242 M294 218 L266 242"/>
    <path d="M266 258 L294 282 M294 258 L266 282"/>
  </g>
</svg>`;

export const SAMPLE_MITOCHONDRION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320">
  <rect width="640" height="320" fill="#ffffff"/>
  <ellipse cx="320" cy="160" rx="290" ry="130" fill="#ffd2c2" stroke="#c0392b" stroke-width="6"/>
  <ellipse cx="320" cy="160" rx="262" ry="104" fill="#fff3ee" stroke="#c0392b" stroke-width="3"/>
  <path d="M80 160 L120 160 L120 80 L150 80 L150 240 L180 240 L180 72 L210 72 L210 248 L240 248 L240 66 L270 66 L270 254 L300 254 L300 64 L330 64 L330 256 L360 256 L360 66 L390 66 L390 254 L420 254 L420 72 L450 72 L450 248 L480 248 L480 80 L510 80 L510 240 L540 240 L540 160 L560 160" fill="none" stroke="#c0392b" stroke-width="5" stroke-linejoin="round"/>
  <g font-family="sans-serif" font-size="18" fill="#7b241c">
    <text x="30" y="30">vnější membrána</text>
    <text x="620" y="306" text-anchor="end">kristy (vnitřní membrána)</text>
  </g>
</svg>`;
