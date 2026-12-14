import React from 'react';

// Produits dessinés pour la scène d'emballage de l'accueil : créations originales, palette de la marque
// (bordeaux, noir, or discret, blanc cassé). Chaque dessin remplit un carré de 200 × 200.
// Identifiants de dégradés préfixés « pe- » pour ne pas entrer en collision avec le reste de la page.

const Svg = ({ children }) => (
  <svg viewBox="0 0 200 200" className="w-full h-auto block overflow-visible" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

export function Sweat() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-sweat" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#A3283B" />
          <stop offset="1" stopColor="#5E0C1B" />
        </linearGradient>
      </defs>
      {/* manches */}
      <path d="M52 58 L22 120 L30 168 L50 166 L52 122 L60 100 Z" fill="url(#pe-sweat)" />
      <path d="M148 58 L178 120 L170 168 L150 166 L148 122 L140 100 Z" fill="url(#pe-sweat)" />
      <rect x="28" y="160" width="24" height="12" rx="4" fill="#5E0C1B" />
      <rect x="148" y="160" width="24" height="12" rx="4" fill="#5E0C1B" />
      {/* corps */}
      <path d="M52 58 Q100 40 148 58 L148 176 Q100 184 52 176 Z" fill="url(#pe-sweat)" />
      <rect x="52" y="168" width="96" height="14" rx="4" fill="#5E0C1B" />
      {/* capuche */}
      <path d="M70 56 Q100 18 130 56 Q100 76 70 56 Z" fill="#7A1426" />
      <path d="M78 58 Q100 34 122 58 Q100 68 78 58 Z" fill="#3D0711" />
      {/* cordons */}
      <path d="M92 66 L90 104 M108 66 L110 104" stroke="#F2EBE3" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="90" cy="106" r="2.6" fill="#C9A45C" />
      <circle cx="110" cy="106" r="2.6" fill="#C9A45C" />
      {/* poche kangourou */}
      <path d="M72 130 L128 130 L136 162 L64 162 Z" fill="#000" opacity="0.14" />
      {/* reflet satiné */}
      <path d="M60 70 Q80 60 96 64 L74 170 Q64 168 60 166 Z" fill="#fff" opacity="0.08" />
    </Svg>
  );
}

export function TShirt() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-tshirt" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#FBF7F2" />
          <stop offset="1" stopColor="#DCD2C6" />
        </linearGradient>
      </defs>
      <path d="M62 40 L28 66 L44 98 L60 90 L60 172 Q100 180 140 172 L140 90 L156 98 L172 66 L138 40 Q120 54 100 54 Q80 54 62 40 Z" fill="url(#pe-tshirt)" stroke="#C9BBAA" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M80 44 Q100 60 120 44" fill="none" stroke="#C9BBAA" strokeWidth="3" strokeLinecap="round" />
      <path d="M100 98 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1 Z" fill="#C9A45C" />
      <path d="M66 96 L66 166" stroke="#000" strokeWidth="10" opacity="0.04" />
    </Svg>
  );
}

export function Baskets() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-basket" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E4DCD2" />
        </linearGradient>
      </defs>
      {/* tige */}
      <path d="M24 120 Q30 84 64 76 L92 70 Q104 92 128 98 L164 108 Q182 114 180 136 L24 136 Z" fill="url(#pe-basket)" stroke="#BFB2A3" strokeWidth="1.5" strokeLinejoin="round" />
      {/* empiècements bordeaux */}
      <path d="M58 78 L92 70 Q100 86 112 94 L70 112 Q60 100 58 78 Z" fill="#7A1426" />
      <path d="M118 100 L164 108 Q176 112 178 124 L128 122 Z" fill="#7A1426" />
      <path d="M40 104 Q60 96 86 104" fill="none" stroke="#7A1426" strokeWidth="4" strokeLinecap="round" />
      {/* lacets */}
      <path d="M96 80 l10 -4 M102 88 l10 -4 M108 95 l10 -4" stroke="#F2EBE3" strokeWidth="3" strokeLinecap="round" />
      {/* semelle */}
      <path d="M20 134 L182 134 Q186 150 172 154 L30 154 Q16 150 20 134 Z" fill="#F2EBE3" stroke="#BFB2A3" strokeWidth="1.5" />
      <path d="M28 150 L174 150" stroke="#1C1114" strokeWidth="5" strokeLinecap="round" />
      <circle cx="146" cy="142" r="3" fill="#C9A45C" />
    </Svg>
  );
}

export function Casquette() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-casquette" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3A2A2E" />
          <stop offset="1" stopColor="#120A0C" />
        </linearGradient>
      </defs>
      {/* visière */}
      <path d="M96 128 Q150 118 186 138 Q170 152 120 148 Q100 146 96 128 Z" fill="#1C1114" />
      {/* calotte */}
      <path d="M30 132 Q28 62 100 56 Q160 60 160 126 Q100 140 30 132 Z" fill="url(#pe-casquette)" />
      <path d="M96 58 Q86 92 92 134 M58 70 Q50 100 54 134" fill="none" stroke="#000" strokeWidth="1.6" opacity="0.5" />
      <circle cx="100" cy="57" r="5" fill="#1C1114" />
      <path d="M118 90 l3.5 7.5 8 0.8 -6 5 2 8 -7.5 -4.5 -7.5 4.5 2 -8 -6 -5 8 -0.8 Z" fill="#C9A45C" />
      <path d="M40 120 Q40 80 74 66" fill="none" stroke="#fff" strokeWidth="5" opacity="0.07" strokeLinecap="round" />
    </Svg>
  );
}

export function Smartphone() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-ecran" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#B32D44" />
          <stop offset="0.55" stopColor="#6E0F1F" />
          <stop offset="1" stopColor="#1C0408" />
        </linearGradient>
      </defs>
      <rect x="62" y="12" width="76" height="176" rx="16" fill="#2A2124" stroke="#4A3D41" strokeWidth="2" />
      <rect x="67" y="17" width="66" height="166" rx="12" fill="url(#pe-ecran)" />
      <rect x="88" y="22" width="24" height="7" rx="3.5" fill="#0B0607" />
      <text x="100" y="64" textAnchor="middle" fontSize="20" fontWeight="300" fill="#F2EBE3" fontFamily="Inter, Arial, sans-serif">09:41</text>
      <rect x="78" y="146" width="44" height="18" rx="9" fill="#F2EBE3" opacity="0.18" />
      <path d="M70 30 L96 30 L70 120 Z" fill="#fff" opacity="0.07" />
      <rect x="138" y="54" width="3" height="22" rx="1.5" fill="#4A3D41" />
    </Svg>
  );
}

export function Casque() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-ecouteur" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#A3283B" />
          <stop offset="1" stopColor="#4E0915" />
        </linearGradient>
      </defs>
      {/* arceau */}
      <path d="M38 118 Q36 30 100 28 Q164 30 162 118" fill="none" stroke="#1C1114" strokeWidth="14" strokeLinecap="round" />
      <path d="M44 104 Q44 40 100 38 Q156 40 156 104" fill="none" stroke="#7A1426" strokeWidth="5" strokeLinecap="round" />
      {/* oreillettes */}
      <rect x="20" y="100" width="46" height="72" rx="20" fill="url(#pe-ecouteur)" />
      <rect x="134" y="100" width="46" height="72" rx="20" fill="url(#pe-ecouteur)" />
      <rect x="56" y="108" width="14" height="56" rx="7" fill="#1C1114" />
      <rect x="130" y="108" width="14" height="56" rx="7" fill="#1C1114" />
      <circle cx="43" cy="136" r="9" fill="none" stroke="#C9A45C" strokeWidth="2.5" />
      <circle cx="157" cy="136" r="9" fill="none" stroke="#C9A45C" strokeWidth="2.5" />
    </Svg>
  );
}

export function Montre() {
  return (
    <Svg>
      {/* bracelet */}
      <rect x="74" y="8" width="52" height="66" rx="10" fill="#6E0F1F" />
      <rect x="74" y="126" width="52" height="66" rx="10" fill="#6E0F1F" />
      <path d="M80 20 H120 M80 34 H120 M80 166 H120 M80 180 H120" stroke="#4E0915" strokeWidth="3" />
      {/* boîtier */}
      <rect x="56" y="54" width="88" height="92" rx="24" fill="#1C1114" stroke="#C9A45C" strokeWidth="3" />
      <rect x="64" y="62" width="72" height="76" rx="17" fill="#050304" />
      <text x="100" y="106" textAnchor="middle" fontSize="22" fontWeight="600" fill="#F2EBE3" fontFamily="Inter, Arial, sans-serif">10:08</text>
      <circle cx="100" cy="124" r="3" fill="#C9A45C" />
      <rect x="144" y="80" width="6" height="16" rx="3" fill="#C9A45C" />
    </Svg>
  );
}

export function Ecouteurs() {
  return (
    <Svg>
      <defs>
        <linearGradient id="pe-boitier" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DCD2C6" />
        </linearGradient>
      </defs>
      {/* boîtier ouvert */}
      <path d="M46 78 Q46 48 76 48 L124 48 Q154 48 154 78 Z" fill="#EFE8E0" stroke="#BFB2A3" strokeWidth="1.5" />
      <rect x="46" y="80" width="108" height="76" rx="30" fill="url(#pe-boitier)" stroke="#BFB2A3" strokeWidth="1.5" />
      <path d="M46 92 H154" stroke="#BFB2A3" strokeWidth="1.2" />
      <circle cx="100" cy="126" r="3" fill="#7A1426" />
      {/* écouteurs */}
      <g fill="#F7F2EC" stroke="#BFB2A3" strokeWidth="1.5">
        <ellipse cx="82" cy="70" rx="13" ry="15" />
        <ellipse cx="118" cy="70" rx="13" ry="15" />
      </g>
      <ellipse cx="82" cy="70" rx="5" ry="6" fill="#1C1114" />
      <ellipse cx="118" cy="70" rx="5" ry="6" fill="#1C1114" />
    </Svg>
  );
}
