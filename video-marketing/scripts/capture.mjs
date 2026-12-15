// Capture des vraies pages du site local (vue téléphone) pour la vidéo.
// Le mot de passe de la démo est lu dans conakrymarket-backend/.env, jamais affiché.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ICI, '../public/captures');
const BASE = 'http://localhost:5000';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VUE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const lireEnv = (cle) => {
  const txt = fs.readFileSync(path.join(ICI, '../../conakrymarket-backend/.env'), 'utf8');
  const l = txt.split(/\r?\n/).find((x) => x.startsWith(cle + '='));
  return l ? l.slice(cle.length + 1).replace(/^["']|["']$/g, '') : '';
};

const layout = {};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const CACHER_ONGLETS = 'nav.fixed.bottom-0{display:none!important}';

async function pret(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const imgs = [...document.images];
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  });
  await pause(900);
}

// Les numéros de démo pourraient appartenir à de vraies personnes : on les masque.
async function masquerNumeros(page) {
  await page.evaluate(() => {
    const re = /\+?224\s?6\d(?:\s?\d){7}/g;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (re.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(re, '+224 6XX XX XX XX');
  });
}

async function defiler(page) {
  // fait charger les images paresseuses
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 500) { await page.evaluate((v) => window.scrollTo(0, v), y); await pause(120); }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function capturer(page, nom, url, { pleine = true, cacherOnglets = true, cartes = null, avant = null } = {}) {
  await page.goto(BASE + url, { waitUntil: 'networkidle0' });
  if (avant) await avant(page);
  await masquerNumeros(page);
  await defiler(page);
  await pret(page);
  let style;
  if (cacherOnglets) style = await page.addStyleTag({ content: CACHER_ONGLETS });
  const pageH = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.screenshot({ path: path.join(OUT, `${nom}.png`), fullPage: pleine });
  layout[nom] = { pageW: 390, pageH: pleine ? pageH : 844, elements: {} };
  if (cartes) {
    const els = await page.$$(cartes);
    let i = 0;
    for (const el of els.slice(0, 6)) {
      const b = await el.boundingBox();
      if (!b) continue;
      await el.screenshot({ path: path.join(OUT, `${nom}-carte-${i}.png`) });
      layout[nom].elements[`carte-${i}`] = b;
      i += 1;
    }
  }
  if (style) await style.evaluate((s) => s.remove());
  console.log('ok', nom, pageH);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport(VUE);
fs.mkdirSync(OUT, { recursive: true });

// Vitrines (cartes produits découpées pour les faire flotter)
const CARTE = (slug) => `main a[href^="/b/${slug}/produits/"]:has(img)`;
await capturer(page, 'vitrine-fanta', '/b/mode-fanta', { cartes: CARTE('mode-fanta') });
await capturer(page, 'vitrine-tech', '/b/tech-kaloum', { cartes: CARTE('tech-kaloum') });
// barre d'onglets du bas, seule
await page.goto(BASE + '/b/mode-fanta', { waitUntil: 'networkidle0' });
await pret(page);
const nav = await page.$('nav.fixed.bottom-0');
if (nav) { await nav.screenshot({ path: path.join(OUT, 'onglets-fanta.png') }); console.log('ok onglets'); }

await capturer(page, 'produit-robe', '/b/mode-fanta/produits/robe-en-wax');
await capturer(page, 'inscription', '/inscription', { pleine: false });

// Panier : on clique « Ajouter au panier » sur la fiche, puis on ouvre le panier.
// (le smartphone de Tech Kaloum : sa photo correspond à son nom dans les données de démo)
await page.goto(BASE + '/b/tech-kaloum/produits/smartphone-android-128-go', { waitUntil: 'networkidle0' });
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /ajouter au panier/i.test(x.textContent));
  b?.click();
});
await pause(500);
await capturer(page, 'panier', '/b/tech-kaloum/panier', { pleine: false });
layout.panier.elements.commander = await page.evaluate(() => {
  const b = [...document.querySelectorAll('a,button')].find((x) => x.textContent.trim() === 'Commander');
  const r = b.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
await capturer(page, 'commande', '/b/tech-kaloum/commande', { pleine: true });
layout.commande.elements.confirmer = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /confirmer la commande/i.test(x.textContent));
  const r = b.getBoundingClientRect();
  return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height };
});
await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('panier:')).forEach((k) => localStorage.removeItem(k)));

// Espace vendeur de la démo Mode Fanta
const mdp = lireEnv('DEMO_PASSWORD');
if (mdp) {
  const rep = await fetch(BASE + '/api/auth/connexion', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mode-fanta@demo.conakrymarket.test', mot_de_passe: mdp }),
  });
  const j = await rep.json();
  const token = j.token || j.data?.token;
  const utilisateur = j.utilisateur || j.user || j.data?.utilisateur;
  if (token) {
    await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
    await page.evaluate((t, u) => { localStorage.setItem('token', t); localStorage.setItem('utilisateur', JSON.stringify(u)); }, token, utilisateur);
    await capturer(page, 'dashboard', '/dashboard', { cacherOnglets: false });
    await capturer(page, 'dashboard-commandes', '/dashboard/commandes', { cacherOnglets: false });
    await page.evaluate(() => { localStorage.removeItem('token'); localStorage.removeItem('utilisateur'); });
  } else console.log('connexion démo refusée', rep.status);
} else console.log('DEMO_PASSWORD absent : pas de captures du tableau de bord');

fs.writeFileSync(path.join(ICI, '../src/layout.json'), JSON.stringify(layout, null, 2));
await browser.close();
