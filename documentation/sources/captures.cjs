// Captures d'écran réelles de l'application locale (http://localhost:5000, données de démonstration fictives).
// Usage : node captures.cjs   (serveur local démarré, base de développement avec la démo).
// Les sessions marchand et admin sont ouvertes avec des jetons signés localement par le module du serveur
// (src/core/jwt.js, JWT_SECRET du .env local) : aucun mot de passe n'est saisi ni écrit ici.
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const RACINE = path.resolve(__dirname, '..', '..');
const BACKEND = path.join(RACINE, 'conakrymarket-backend');
require(path.join(BACKEND, 'node_modules', 'dotenv')).config({ path: path.join(BACKEND, '.env') });
const { signerJeton } = require(path.join(BACKEND, 'src', 'core', 'jwt'));
const { prismaAdmin } = require(path.join(BACKEND, 'src', 'core', 'db', 'admin'));

const BASE = process.env.CAPTURES_BASE || 'http://localhost:5000';
const SORTIE = path.join(__dirname, '..', 'images', 'captures');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VUES = {
  bureau: { width: 1366, height: 800, deviceScaleFactor: 1.5 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const SLUG = 'mode-fanta';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function preparer(page, vue, session) {
  await page.setViewport(VUES[vue]);
  await page.goto(`${BASE}/manifest.webmanifest`);
  await page.evaluate((s) => {
    localStorage.clear();
    // Bandeaux d'aide déjà vus : la capture montre l'écran tel qu'on l'utilise au quotidien.
    localStorage.setItem(`lien-partage:${'mode-fanta'}`, '1');
    if (s) {
      localStorage.setItem('token', s.token);
      localStorage.setItem('utilisateur', JSON.stringify(s.utilisateur));
    }
  }, session);
}

async function capturer(page, nom, { attendre = 1200, pleinePage = false } = {}) {
  await pause(attendre);
  await page.evaluate(() => document.fonts && document.fonts.ready);
  const fichier = path.join(SORTIE, `${nom}.jpg`);
  await page.screenshot({ path: fichier, type: 'jpeg', quality: 86, fullPage: pleinePage, captureBeyondViewport: pleinePage });
  console.log('capture', nom);
}

async function aller(page, url, options = {}) {
  await page.goto(`${BASE}${url}`, { waitUntil: 'networkidle0', timeout: 60000 });
  await capturer(page, options.nom, options);
}

async function cliquerTexte(page, selecteur, texte) {
  const ok = await page.evaluate((sel, t) => {
    const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(t));
    if (el) el.click();
    return Boolean(el);
  }, selecteur, texte);
  if (!ok) throw new Error(`Élément introuvable : ${selecteur} « ${texte} »`);
}

async function session(email) {
  const u = await prismaAdmin.utilisateur.findUniqueOrThrow({ where: { email }, select: { id: true, role: true } });
  const token = signerJeton({ sub: u.id, role: u.role });
  const r = await fetch(`${BASE}/api/auth/moi`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Session refusée pour ${email} (${r.status})`);
  return { token, utilisateur: (await r.json()).user };
}

(async () => {
  fs.mkdirSync(SORTIE, { recursive: true });
  const navigateur = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=fr-FR', '--hide-scrollbars'] });
  const page = await navigateur.newPage();
  await page.emulateTimezone('Africa/Conakry');

  const boutique = await prismaAdmin.boutique.findUniqueOrThrow({ where: { slug: SLUG } });
  const produits = await prismaAdmin.produit.findMany({ where: { boutique_id: boutique.id, actif: true }, orderBy: { cree_le: 'asc' } });
  const livree = await prismaAdmin.commande.findFirst({ where: { boutique_id: boutique.id, statut: 'livree' }, orderBy: { numero: 'asc' } });
  const payee = await prismaAdmin.commande.findFirst({ where: { boutique_id: boutique.id, statut: { in: ['payee', 'livree'] } }, orderBy: { numero: 'desc' } });

  // ----- Plateforme publique (bureau)
  await preparer(page, 'bureau', null);
  await aller(page, '/', { nom: '01-accueil', attendre: 3000 });
  await aller(page, '/inscription', { nom: '02-inscription' });
  await aller(page, '/connexion', { nom: '03-connexion' });
  await aller(page, '/conditions-generales', { nom: '04-conditions' });
  await aller(page, `/b/${SLUG}`, { nom: '05-vitrine-bureau', attendre: 2500 });

  // ----- Parcours client (mobile)
  await preparer(page, 'mobile', null);
  await aller(page, `/b/${SLUG}`, { nom: '10-vitrine-accueil', attendre: 2500 });
  await aller(page, `/b/${SLUG}/produits`, { nom: '11-vitrine-catalogue', attendre: 2000 });
  const produit = produits.find((p) => p.stock > 2) || produits[0];
  await aller(page, `/b/${SLUG}/produits/${produit.slug}`, { nom: '12-fiche-produit', attendre: 2000 });
  await cliquerTexte(page, 'button', 'Ajouter au panier');
  await pause(500);
  await aller(page, `/b/${SLUG}/panier`, { nom: '13-panier' });
  await page.goto(`${BASE}/b/${SLUG}/commande`, { waitUntil: 'networkidle0' });
  const saisir = async (id, valeur) => { await page.click(`#${id}`, { clickCount: 3 }); await page.type(`#${id}`, valeur); };
  await saisir('nom', 'Aïssatou Diallo');
  await saisir('telephone', '620 00 00 00');
  await saisir('ville', 'Conakry');
  await saisir('quartier', 'Kaloum');
  await saisir('details', 'Près du marché, portail bleu');
  await capturer(page, '14-commande-formulaire', { attendre: 600 });
  await capturer(page, '14b-commande-formulaire-paiement', { attendre: 100, pleinePage: true });
  await cliquerTexte(page, 'button[type=submit]', '');
  await page.waitForFunction(() => location.pathname.endsWith('/commande/confirmation'), { timeout: 20000 });
  await capturer(page, '15-confirmation', { attendre: 1500 });
  const jeton = await page.evaluate((s) => JSON.parse(localStorage.getItem(`commandes:${s}`))[0].jeton, SLUG);
  await aller(page, `/b/${SLUG}/suivi/${jeton}`, { nom: '16-suivi' });
  await aller(page, `/b/${SLUG}/commandes`, { nom: '17-mes-commandes' });
  if (livree) await aller(page, `/b/${SLUG}/suivi/${livree.jeton_suivi}`, { nom: '18-suivi-livree' });
  await aller(page, '/app', { nom: '19-mon-espace' });

  // ----- Espace marchand (bureau)
  await preparer(page, 'bureau', await session('mode-fanta@demo.conakrymarket.test'));
  await aller(page, '/dashboard', { nom: '20-tableau-de-bord', attendre: 2500 });
  await aller(page, '/dashboard', { nom: '20b-tableau-de-bord-complet', attendre: 1500, pleinePage: true });
  await aller(page, '/dashboard/produits', { nom: '21-produits' });
  await aller(page, `/dashboard/produits/${produit.id}`, { nom: '22-produit-formulaire', pleinePage: true });
  await aller(page, '/dashboard/categories', { nom: '23-categories' });
  await aller(page, '/dashboard/promotions', { nom: '24-promotions' });
  await aller(page, '/dashboard/commandes', { nom: '25-commandes' });
  if (payee) await aller(page, `/dashboard/commandes/${payee.id}`, { nom: '26-commande-detail', pleinePage: true });
  await aller(page, '/dashboard/clients', { nom: '27-clients' });
  await aller(page, '/dashboard/avis', { nom: '28-avis' });
  await aller(page, '/dashboard/reglages', { nom: '29-reglages' });
  await aller(page, '/dashboard/abonnement', { nom: '30-abonnement', pleinePage: true });
  await aller(page, '/dashboard/profil', { nom: '31-profil' });
  await page.setViewport(VUES.mobile);
  await aller(page, '/dashboard', { nom: '32-tableau-de-bord-mobile', attendre: 2000 });

  // ----- Administration (bureau)
  await preparer(page, 'bureau', await session('admin-2fa@demo.conakrymarket.test'));
  await aller(page, '/admin', { nom: '40-admin-statistiques', attendre: 2500, pleinePage: true });
  await aller(page, '/admin/boutiques', { nom: '41-admin-boutiques' });
  await aller(page, `/admin/boutiques/${boutique.id}`, { nom: '42-admin-boutique-fiche', pleinePage: true });
  await aller(page, '/admin/abonnements', { nom: '43-admin-paiements' });
  await aller(page, '/admin/formules', { nom: '44-admin-formules', pleinePage: true });
  await aller(page, '/admin/reglages', { nom: '45-admin-reglages', pleinePage: true });
  await aller(page, '/admin/emails', { nom: '46-admin-emails' });
  await aller(page, '/admin/profil', { nom: '47-admin-profil' });

  await navigateur.close();
  await prismaAdmin.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await prismaAdmin.$disconnect();
  process.exit(1);
});
