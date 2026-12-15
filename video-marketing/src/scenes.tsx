import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { FaWhatsapp, FaFacebookF, FaInstagram } from 'react-icons/fa';
import { FiLink, FiCheck, FiSmartphone, FiClock, FiUserX, FiTruck } from 'react-icons/fi';
import { C, E, lerp, prog } from './motion';
import {
  BARRE, ANTON, INTER, CarteFlottante, ECRAN_H, ECRAN_W, EnteteEtape, Fond, Logo, Mots, Pastille, Socle, Telephone,
} from './ui';

const PHONE_X = 540 - (ECRAN_W + 36) / 2; // bord gauche du téléphone centré
const ECHELLE = ECRAN_W / 390; // px vidéo par px de page
const titreAnton = (taille: number): React.CSSProperties => ({
  font: `400 ${taille}px ${ANTON}`, color: C.encre, lineHeight: 1.02, textTransform: 'uppercase', textAlign: 'center', padding: '0 50px',
});
const sousTitre: React.CSSProperties = { font: `500 46px ${INTER}`, color: C.encreDouce, textAlign: 'center', padding: '0 80px' };

/** Le téléphone arrive par le bas (ressort) et repart vers le bas en fin de plan. */
const entreeTel = (f: number, debut: number, sortie: number) =>
  lerp(prog(f, debut, debut + 34, (v) => E.outBack(v, 1.2)), 1300, 0) + prog(f, sortie, sortie + 14, E.inCubic) * 1400;

// ---------------------------------------------------------------------------
// 1. Accroche : les messages WhatsApp s'empilent
// ---------------------------------------------------------------------------
const BULLES = [
  { t: 'C’est combien ?', x: 90, y: 300, a: 'gauche' as const },
  { t: 'Tu as la taille M ?', x: 990, y: 440, a: 'droite' as const },
  { t: 'Envoie les photos stp', x: 110, y: 1480, a: 'gauche' as const },
  { t: 'Tu livres à Ratoma ?', x: 970, y: 1620, a: 'droite' as const },
];
export const Accroche: React.FC = () => (
  <AbsoluteFill>
    <Fond cy={960} force={0.6} />
    {BULLES.map((b, i) => (
      <Pastille key={i} debut={40 + i * 12} x={b.x} y={b.y} ancre={b.a} phase={i * 1.3} sortie={134}
        style={{ borderRadius: b.a === 'gauche' ? '8px 40px 40px 40px' : '40px 8px 40px 40px', font: `500 38px ${INTER}` }}>
        <FaWhatsapp color={C.whatsapp} size={40} /> {b.t}
      </Pastille>
    ))}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 700 }}>
      <Mots texte="TU VENDS" debut={6} sortie={134} style={titreAnton(190)} />
      <Mots texte="SUR WHATSAPP ?" debut={14} sortie={134} couleurs={{ 0: C.orange, 1: C.orange, 2: C.orange }} style={titreAnton(150)} />
      <div style={{ height: 34 }} />
      <Mots texte="Tes clients veulent voir tes produits." debut={70} pas={3} sortie={134} dy={30} style={sousTitre} />
    </div>
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------
// 2. Révélation : la boutique sur le téléphone, socle blanc, produits qui flottent
// ---------------------------------------------------------------------------
export const Revelation: React.FC = () => {
  const f = useCurrentFrame();
  const y = 540 + entreeTel(f, 0, 400);
  return (
    <AbsoluteFill>
      <Fond cy={1150} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <Mots texte="TA BOUTIQUE EN LIGNE" debut={14} sortie={286} style={titreAnton(116)} />
        <div style={{ height: 14 }} />
        <Mots texte="prête en 5 minutes" debut={36} sortie={286} dy={30} style={{ ...sousTitre, color: C.orange, font: `700 52px ${INTER}` }} />
      </div>
      <Socle y={y + ECRAN_H - 70} w={820} opacity={prog(f, 10, 30)} />
      <Telephone capture="vitrine-fanta" defil={prog(f, 60, 300) * 1500} onglets style={{ left: PHONE_X, top: y }} />
      <CarteFlottante src="captures/vitrine-tech-carte-0.png" debut={80} x={150} y={820} rot={-8} phase={0} sortie={282} versX={-700} />
      <CarteFlottante src="captures/vitrine-tech-carte-1.png" debut={96} x={935} y={960} rot={7} phase={1.2} sortie={282} versX={700} />
      <CarteFlottante src="captures/vitrine-fanta-carte-5.png" debut={112} x={160} y={1420} rot={6} phase={2.4} sortie={282} versX={-700} />
      <Pastille debut={128} x={1030} y={1520} ancre="droite" phase={3.6} sortie={282}><FaWhatsapp color={C.whatsapp} size={40} /> Commandes sur WhatsApp</Pastille>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 3. Étape 1 : créer la boutique (le nom se tape dans le vrai formulaire)
// ---------------------------------------------------------------------------
const NOM_TAPE = 'Fanta Camara';
export const Etape1: React.FC = () => {
  const f = useCurrentFrame();
  const y = 600 + entreeTel(f, 0, 226);
  const n = Math.floor(prog(f, 40, 84) * NOM_TAPE.length);
  const curseur = Math.floor(f / 8) % 2 === 0 || (f > 40 && f < 84);
  return (
    <AbsoluteFill>
      <Fond cy={1200} />
      <EnteteEtape numero={1} titre="Crée ta boutique" debut={4} sortie={226} y={110} />
      <Telephone capture="inscription" style={{ left: PHONE_X, top: y }}>
        {/* champ « Nom complet » de la vraie page : on tape un nom par-dessus l'exemple */}
        <div style={{ position: 'absolute', left: 38 * ECHELLE, top: 529 * ECHELLE, width: 316 * ECHELLE, height: 42 * ECHELLE, background: '#fff', borderRadius: 14 * ECHELLE, border: `${2.4}px solid ${f > 36 ? C.orange : '#e7e5e4'}`, display: 'flex', alignItems: 'center', paddingLeft: 16 * ECHELLE, font: `400 ${15.5 * ECHELLE}px ${INTER}`, color: C.encre }}>
          {NOM_TAPE.slice(0, n)}
          {f > 36 && curseur ? <span style={{ width: 3, height: 22 * ECHELLE * 0.9, background: C.orange, marginLeft: 2 }} /> : null}
        </div>
      </Telephone>
      <Pastille debut={70} x={60} y={830} ancre="gauche" phase={0.4} sortie={222}><FiCheck color={C.orange} size={40} /> Un seul formulaire</Pastille>
      <Pastille debut={96} x={1020} y={1590} ancre="droite" phase={2} sortie={222}><FiClock color={C.orange} size={40} /> Prête en 5 minutes</Pastille>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 4. Étape 2 : la fiche produit se construit champ par champ (product-card-progressive-assemble)
// ---------------------------------------------------------------------------
const champ = (f: number, f0: number, mode: 'monte' | 'pop' = 'monte'): React.CSSProperties => {
  const k = prog(f, f0, f0 + 14, E.outCubic);
  return {
    opacity: Math.min(1, k * 2),
    transform: mode === 'pop' ? `scale(${lerp(E.outBack(k, 2), 0.4, 1)})` : `translateY(${lerp(k, 26, 0)}px)`,
  };
};
export const Etape2: React.FC = () => {
  const f = useCurrentFrame();
  const out = prog(f, 226, 240, E.inCubic);
  const pousse = prog(f, 0, 200, E.outCubic);
  const appui = f >= 150 && f < 156;
  const publie = f >= 156;
  const kPrix = prog(f, 96, 112);
  return (
    <AbsoluteFill>
      <Fond cy={1150} force={0.7} />
      <EnteteEtape numero={2} titre="Ajoute tes produits" debut={4} sortie={226} y={110} />
      <div
        style={{
          position: 'absolute', left: 110, top: 520, width: 860, background: '#fff', borderRadius: 48, padding: 28,
          boxShadow: '0 50px 80px rgba(124,45,18,.20)',
          transform: `scale(${lerp(pousse, 0.97, 1.02) * (1 - out * 0.2)}) translateY(${out * 300}px)`, opacity: 1 - out,
        }}
      >
        <div style={{ height: 600, borderRadius: 30, overflow: 'hidden', background: '#e7e5e4', ...champ(f, 14) }}>
          <Img src={staticFile('captures/vitrine-tech-carte-1.png')} style={{ width: 804, marginTop: -20 }} />
        </div>
        <div style={{ padding: '30px 12px 6px' }}>
          <div style={{ font: `800 54px ${INTER}`, color: C.encre, letterSpacing: -1, ...champ(f, 40) }}>Smartphone Android 128 Go</div>
          <div style={{ display: 'flex', gap: 14, margin: '18px 0 22px' }}>
            {['Téléphones', 'En stock'].map((p, i) => (
              <div key={p} style={{ font: `600 30px ${INTER}`, color: i ? '#047857' : C.orangeFonce, background: i ? '#D1FAE5' : '#FFEDD5', padding: '10px 24px', borderRadius: 99, ...champ(f, 60 + i * 8, 'pop') }}>{p}</div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', ...champ(f, 90) }}>
            <span style={{ font: `800 58px ${INTER}`, color: C.orange, opacity: Math.min(1, kPrix * 3), transform: `scale(${lerp(E.spring(kPrix, 0.35), 1.25, 1)})`, transformOrigin: 'left center', display: 'inline-block' }}>2 200 000 GNF</span>
            <div
              style={{
                font: `700 38px ${INTER}`, color: '#fff', background: publie ? '#047857' : C.orange, padding: '22px 40px', borderRadius: 99,
                display: 'flex', alignItems: 'center', gap: 12, transform: `scale(${appui ? 0.92 : 1})`, ...champ(f, 120, 'pop'),
              }}
            >
              {publie ? <><FiCheck size={40} /> En ligne</> : 'Publier'}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 5. Étape 3 : le lien de la boutique part sur les réseaux
// ---------------------------------------------------------------------------
const LIEN = 'conakrymarket-mhku.onrender.com/b/tech-kaloum';
const RESEAUX = [
  { Icone: FaWhatsapp, fond: C.whatsapp, x: 250 },
  { Icone: FaFacebookF, fond: '#1877F2', x: 540 },
  { Icone: FaInstagram, fond: 'linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)', x: 830 },
];
export const Etape3: React.FC = () => {
  const f = useCurrentFrame();
  const n = Math.floor(prog(f, 34, 84) * LIEN.length);
  const p = prog(f, 20, 36, (v) => E.outBack(v, 1.6));
  const copie = f >= 100;
  const out = prog(f, 226, 238, E.inCubic);
  return (
    <AbsoluteFill>
      <Fond cy={1100} />
      <EnteteEtape numero={3} titre="Partage ton lien" debut={4} sortie={226} y={110} />
      <div style={{ position: 'absolute', left: 50, right: 50, top: 760, opacity: Math.min(1, p) * (1 - out), transform: `scale(${lerp(p, 0.7, 1)})` }}>
        <div style={{ background: '#fff', borderRadius: 40, padding: '34px 34px', boxShadow: '0 30px 60px rgba(124,45,18,.18)', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, font: `600 33px ${INTER}`, color: C.encre, whiteSpace: 'nowrap' }}>
            <FiLink color={C.orange} size={40} style={{ flexShrink: 0 }} />
            <span>{LIEN.slice(0, n)}</span>
            {f < 90 && Math.floor(f / 8) % 2 === 0 ? <span style={{ width: 3, height: 40, background: C.orange }} /> : null}
          </div>
          <div style={{ alignSelf: 'flex-end', font: `700 34px ${INTER}`, color: '#fff', background: copie ? '#047857' : C.orange, padding: '16px 36px', borderRadius: 99, display: 'flex', alignItems: 'center', gap: 10, transform: `scale(${f >= 96 && f < 102 ? 0.92 : 1})` }}>
            {copie ? <><FiCheck size={36} /> Copié</> : 'Copier'}
          </div>
        </div>
      </div>
      {RESEAUX.map(({ Icone, fond, x }, i) => {
        const k = prog(f, 112 + i * 8, 134 + i * 8, (v) => E.outBack(v, 2));
        return (
          <div key={i} style={{ position: 'absolute', left: x - 90, top: lerp(k, 900, 1250), width: 180, height: 180, borderRadius: '50%', background: fond, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${k * (1 - out)})`, boxShadow: '0 24px 40px rgba(0,0,0,.18)' }}>
            <Icone color="#fff" size={96} />
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1540 }}>
        <Mots texte="Envoie-le à tes clients, ils commandent en ligne." debut={150} pas={3} sortie={226} dy={30} style={sousTitre} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 6. Deux boutiques, deux styles (Mode Fanta / Tech Kaloum)
// ---------------------------------------------------------------------------
export const Vitrines: React.FC = () => {
  const f = useCurrentFrame();
  const g = prog(f, 0, 30, E.outQuart);
  const out = prog(f, 286, 300, E.inCubic);
  const tel = (cote: -1 | 1): React.CSSProperties => ({
    left: 540 - (ECRAN_W + 36) / 2 + cote * 250 + cote * (1 - g) * 700 + cote * out * 700,
    top: 560,
    transform: `perspective(2600px) rotateY(${-cote * 16}deg) scale(0.7)`,
    transformOrigin: 'center top',
  });
  return (
    <AbsoluteFill>
      <Fond cy={1150} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150 }}>
        <Mots texte="À TES COULEURS" debut={10} sortie={286} style={titreAnton(130)} />
        <div style={{ height: 16 }} />
        <Mots texte="Ton nom, tes photos, ton catalogue." debut={30} pas={3} sortie={286} dy={30} style={sousTitre} />
      </div>
      <Socle x={290} y={1330} w={480} opacity={g * (1 - out)} />
      <Socle x={790} y={1330} w={480} opacity={g * (1 - out)} />
      <Telephone capture="vitrine-fanta" defil={prog(f, 20, 300) * 2300} style={tel(-1)} />
      <Telephone capture="vitrine-tech" defil={prog(f, 20, 300) * 2000} style={tel(1)} />
      <Pastille debut={70} x={290} y={1620} phase={0} sortie={282}><span style={{ width: 26, height: 26, borderRadius: 99, background: '#D9480F' }} /> Mode Fanta</Pastille>
      <Pastille debut={84} x={790} y={1620} phase={1.6} sortie={282}><span style={{ width: 26, height: 26, borderRadius: 99, background: '#1971C2' }} /> Tech Kaloum</Pastille>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 7. Le client commande, le vendeur est prévenu sur WhatsApp
// ---------------------------------------------------------------------------
export const Commande: React.FC = () => {
  const f = useCurrentFrame();
  const y = 560 + entreeTel(f, 0, 286);
  const fondu = prog(f, 108, 124);
  const notif = prog(f, 216, 234, (v) => E.outBack(v, 1.4));
  // bouton « Commander » de la vraie page panier (centre relevé dans layout.json)
  const bx = PHONE_X + 18 + 195 * ECHELLE;
  const by = y + 18 + BARRE + 624 * ECHELLE;
  const tap = prog(f, 92, 112);
  // bouton « Confirmer la commande » (centre y 1237 px de page), une fois le formulaire défilé
  const DEFIL_FIN = 560;
  const cy = y + 18 + BARRE + (1237 - DEFIL_FIN) * ECHELLE;
  const tap2 = prog(f, 204, 222);
  return (
    <AbsoluteFill>
      <Fond cy={1200} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130, opacity: 1 - prog(f, 160, 172) }}>
        <Mots texte="TES CLIENTS COMMANDENT" debut={6} style={titreAnton(116)} />
      </div>
      <Telephone capture="panier" capture2="commande" fondu={fondu} defil2={prog(f, 128, 196, E.inOutCubic) * DEFIL_FIN} style={{ left: PHONE_X, top: y }} />
      {tap > 0 && tap < 1 ? (
        <div style={{ position: 'absolute', left: bx - 60, top: by - 60, width: 120, height: 120, borderRadius: '50%', border: `6px solid ${C.orange}`, transform: `scale(${lerp(tap, 0.4, 1.6)})`, opacity: 1 - tap }} />
      ) : null}
      {tap2 > 0 && tap2 < 1 ? (
        <div style={{ position: 'absolute', left: 540 - 60, top: cy - 60, width: 120, height: 120, borderRadius: '50%', border: `6px solid ${C.orange}`, transform: `scale(${lerp(tap2, 0.4, 1.6)})`, opacity: 1 - tap2 }} />
      ) : null}
      <Pastille debut={130} x={1040} y={480} ancre="droite" phase={0.5} sortie={210}><FiUserX color={C.orange} size={40} /> Sans créer de compte</Pastille>
      <Pastille debut={150} x={40} y={1790} ancre="gauche" phase={1.5} sortie={282}><span style={{ width: 30, height: 30, borderRadius: 8, background: C.orange }} /> Orange Money</Pastille>
      <Pastille debut={166} x={1040} y={1790} ancre="droite" phase={2.7} sortie={282}><FiTruck color={C.orange} size={40} /> À la livraison</Pastille>
      {/* notification WhatsApp du vendeur */}
      <div
        style={{
          position: 'absolute', left: 60, right: 60, top: lerp(notif, -320, 150), opacity: Math.min(1, notif * 2) * (1 - prog(f, 284, 296)),
          background: 'rgba(255,255,255,.97)', borderRadius: 44, padding: '30px 36px', boxShadow: '0 30px 60px rgba(28,25,23,.22)',
          display: 'flex', gap: 26, alignItems: 'center',
        }}
      >
        <div style={{ width: 104, height: 104, borderRadius: 26, background: C.whatsapp, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <FaWhatsapp color="#fff" size={68} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ font: `600 28px ${INTER}`, color: C.encreDouce }}>WhatsApp · maintenant</div>
          <div style={{ font: `800 40px ${INTER}`, color: C.encre }}>Nouvelle commande !</div>
          <div style={{ font: `500 34px ${INTER}`, color: C.encre }}>1 × Smartphone Android · 2 200 000 GNF</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 8. Le tableau de bord du vendeur + 0 commission
// ---------------------------------------------------------------------------
export const TableauDeBord: React.FC = () => {
  const f = useCurrentFrame();
  const y = 560 + entreeTel(f, 0, 226);
  const k = prog(f, 140, 158, (v) => E.outBack(v, 2.2));
  const out = prog(f, 226, 238, E.inCubic);
  return (
    <AbsoluteFill>
      <Fond cy={1200} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130 }}>
        <Mots texte="SUIS TES VENTES" debut={6} sortie={226} style={titreAnton(130)} />
        <div style={{ height: 14 }} />
        <Mots texte="Commandes, clients et chiffre d'affaires." debut={26} pas={3} sortie={226} dy={30} style={sousTitre} />
      </div>
      <Telephone capture="dashboard" defil={prog(f, 40, 130, E.inOutCubic) * 330} style={{ left: PHONE_X, top: y, filter: `brightness(${1 - k * 0.25})` }} />
      <div
        style={{
          position: 'absolute', left: 90, right: 90, top: 1120, padding: '44px 40px', borderRadius: 52, background: C.orange,
          boxShadow: '0 40px 80px rgba(194,65,12,.45)', textAlign: 'center', color: '#fff',
          transform: `scale(${lerp(k, 1.6, 1) * (1 - out * 0.3)})`, opacity: Math.min(1, k * 3) * (1 - out),
        }}
      >
        <div style={{ font: `400 210px ${ANTON}`, lineHeight: 1 }}>0 GNF</div>
        <div style={{ font: `700 46px ${INTER}`, marginTop: 10 }}>de commission sur tes ventes</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 9. Fin : marque + appel à l'action
// ---------------------------------------------------------------------------
export const Fin: React.FC = () => {
  const f = useCurrentFrame();
  const kLogo = prog(f, 6, 30, (v) => E.outBack(v, 1.5));
  const kBouton = prog(f, 64, 82, (v) => E.outBack(v, 2));
  return (
    <AbsoluteFill>
      <Fond cy={1000} force={1.3} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', transform: `scale(${lerp(kLogo, 0.5, 1)})`, opacity: Math.min(1, kLogo * 2) }}>
        <Logo taille={88} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 790 }}>
        <Mots texte="CRÉE TA BOUTIQUE AUJOURD'HUI" debut={28} style={titreAnton(128)} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1170, display: 'flex', justifyContent: 'center' }}>
        <div style={{ font: `700 54px ${INTER}`, color: '#fff', background: C.orange, padding: '34px 70px', borderRadius: 99, boxShadow: '0 30px 60px rgba(234,88,12,.40)', display: 'flex', alignItems: 'center', gap: 18, transform: `scale(${kBouton})` }}>
          <FiSmartphone size={54} /> Créer ma boutique
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1380 }}>
        <Mots texte="Essai gratuit" debut={86} dy={30} style={{ ...sousTitre, color: C.orange, font: `700 50px ${INTER}` }} />
        <div style={{ height: 18 }} />
        <Mots texte="conakrymarket-mhku.onrender.com" debut={98} dy={24} style={{ ...sousTitre, font: `600 40px ${INTER}`, color: C.encre }} />
      </div>
    </AbsoluteFill>
  );
};
