// Installation de l'application ConakryMarket sur le téléphone (une seule appli pour toutes les boutiques).
// Android/Chrome : l'événement beforeinstallprompt est gardé pour ouvrir la vraie fenêtre d'installation.
// iPhone/iPad : pas d'installation par script, on montre le geste (Partager → Sur l'écran d'accueil).
let invitation = null;
const abonnes = new Set();
const prevenir = () => abonnes.forEach((f) => f());

export function brancherInstallation() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // pas de bandeau automatique : le bouton du site décide du moment
    invitation = e;
    prevenir();
  });
  window.addEventListener('appinstalled', () => {
    invitation = null;
    prevenir();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* sans service worker, le site marche pareil */ });
    });
  }
}

export const sAbonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };

export const dejaInstallee = () =>
  typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export const estIOS = () =>
  typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// 'invite' : fenêtre d'installation disponible ; 'ios' : geste à expliquer ; null : rien à proposer.
export function modeInstallation() {
  if (dejaInstallee()) return null;
  if (invitation) return 'invite';
  if (estIOS()) return 'ios';
  return null;
}

export async function lancerInstallation() {
  if (!invitation) return false;
  const e = invitation;
  invitation = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  prevenir();
  return outcome === 'accepted';
}
