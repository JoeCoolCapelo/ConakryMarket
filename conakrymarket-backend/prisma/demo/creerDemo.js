// Démonstration : trois boutiques actives (catalogue, clients, commandes à tous les statuts, avis) et une
// boutique en essai. Le client Prisma est reçu en paramètre (connexion propriétaire, hors RLS).
// Idempotent : la clé naturelle est le slug ; une boutique déjà présente est laissée telle quelle.
// Une boutique active est créée « suspendue » (invisible de la vitrine) et ne passe « active » qu'une fois tout
// créé ; en cas d'erreur, la boutique partielle est supprimée (cascade) avant de relancer l'erreur : un nouvel
// appel la reconstruit.
// Les commandes et les avis passent par les services métier (stock, numéros, jetons, fiches client, notes) ;
// seules les dates sont ensuite étalées sur les 30 derniers jours.
const { hacherMotDePasse } = require('../../src/core/password');
const { slugifier } = require('../../src/modules/boutiques/slug');
const { creerCommande } = require('../../src/modules/vitrine/commande.service');
const { deposerAvis } = require('../../src/modules/vitrine/suivi.service');
const { changerStatut } = require('../../src/modules/commandes/commande.service');
const { modifierMasque } = require('../../src/modules/avis/avis.service');
const {
  BOUTIQUES, ESSAI, DOMAINE_EMAIL, DELAIS_HEURES, JOURS_ABONNEMENT, JOURS_ESSAI,
} = require('./donnees');

const HEURE_MS = 60 * 60 * 1000;
const JOUR_MS = 24 * HEURE_MS;
const MIN_MOT_DE_PASSE = 8;
const ETAPES = ['confirmee', 'payee', 'livree'];

// Propriétaire (réutilisé s'il existe déjà) puis boutique. Retourne { boutique, creee }.
async function creerBoutiqueDeBase(prisma, def, hash, donnees) {
  const existante = await prisma.boutique.findUnique({ where: { slug: def.slug } });
  if (existante) return { boutique: existante, creee: false };
  const email = `${def.slug}@${DOMAINE_EMAIL}`;
  const proprietaire = (await prisma.utilisateur.findUnique({ where: { email } })) ?? await prisma.utilisateur.create({
    data: { nom: `Marchand ${def.nom}`, email, telephone: def.telephone, mot_de_passe_hash: hash, role: 'marchand', email_verifie_le: new Date() },
  });
  const boutique = await prisma.boutique.create({
    data: {
      slug: def.slug, nom: def.nom, ville: def.ville, adresse: def.adresse ?? null, description: def.description,
      telephone: def.telephone, whatsapp: def.whatsapp, proprietaire_id: proprietaire.id, ...donnees,
    },
  });
  return { boutique, creee: true };
}

async function creerCatalogue(prisma, boutique, def) {
  const categories = [];
  for (const [ordre, nom] of def.categories.entries()) {
    categories.push(await prisma.categorie.create({
      data: { boutique_id: boutique.id, nom, slug: slugifier(nom), ordre, image_url: def.images[ordre % def.images.length] },
    }));
  }
  const produits = [];
  for (const [i, p] of def.produits.entries()) {
    produits.push(await prisma.produit.create({
      data: {
        boutique_id: boutique.id, categorie_id: categories[p.categorie].id, nom: p.nom, slug: slugifier(p.nom),
        prix: BigInt(p.prix), prix_barre: p.prix_barre ? BigInt(p.prix_barre) : null, stock: p.stock,
        images: [def.images[i % def.images.length]], description: p.description,
        caracteristiques: p.caracteristiques, mis_en_avant: Boolean(p.mis_en_avant),
      },
    }));
  }
  await prisma.moyenPaiement.createMany({
    data: [
      { boutique_id: boutique.id, type: 'especes_livraison', numero: null, actif: true },
      { boutique_id: boutique.id, type: 'orange_money', numero: def.orange_money, actif: true },
    ],
  });
  return produits;
}

// Date de chaque étape : création il y a `jours` jours, puis les délais de DELAIS_HEURES (jamais dans le futur).
function calculerDates(cmd, maintenant) {
  const dates = { nouvelle: new Date(maintenant - cmd.jours * JOUR_MS) };
  const suite = cmd.statut === 'annulee' ? ['annulee'] : ETAPES.slice(0, ETAPES.indexOf(cmd.statut) + 1);
  let precedente = dates.nouvelle.getTime();
  for (const statut of suite) {
    precedente = Math.min(precedente + DELAIS_HEURES[statut] * HEURE_MS, maintenant);
    dates[statut] = new Date(precedente);
  }
  return dates;
}

// Crée la commande par le service vitrine, la fait avancer par le service marchand, puis recale les dates.
async function creerCommandeDemo(prisma, boutique, def, produits, clients, cmd, maintenant) {
  const client = def.clients[cmd.client];
  const { commande } = await creerCommande(boutique, {
    mode_paiement: cmd.mode_paiement,
    client: { nom: client.nom, telephone: client.telephone, ville: client.ville, quartier: client.quartier },
    articles: cmd.articles.map(([produit, quantite]) => ({ produit_id: produits[produit].id, quantite })),
    // Pas de promo dans les données de démo : le total attendu est celui du catalogue.
    total_attendu: Number(cmd.articles.reduce((s, [produit, quantite]) => s + produits[produit].prix * BigInt(quantite), 0n)),
  });
  const ligne = await prisma.commande.findFirstOrThrow({ where: { boutique_id: boutique.id, jeton_suivi: commande.jeton_suivi } });
  const etapes = cmd.statut === 'annulee' ? ['annulee'] : ETAPES.slice(0, ETAPES.indexOf(cmd.statut) + 1);
  for (const statut of etapes) {
    await changerStatut(boutique.id, ligne.id, statut, { par: boutique.proprietaire_id });
  }
  const dates = calculerDates(cmd, maintenant);
  const derniere = dates[cmd.statut];
  await prisma.commande.update({ where: { id: ligne.id }, data: { cree_le: dates.nouvelle, modifie_le: derniere } });
  for (const [statut, date] of Object.entries(dates)) {
    await prisma.commandeHistorique.updateMany({ where: { commande_id: ligne.id, statut }, data: { date } });
  }
  return { ...ligne, jeton_suivi: commande.jeton_suivi, dates };
}

async function creerAvisDemo(prisma, boutique, produits, commandes, avis, maintenant) {
  const commande = commandes[avis.commande];
  const produit = produits[avis.produit_index];
  await deposerAvis(boutique, commande.jeton_suivi, { produit_id: produit.id, note: avis.note, commentaire: avis.commentaire });
  const ligne = await prisma.avis.findUniqueOrThrow({
    where: { commande_id_produit_id: { commande_id: commande.id, produit_id: produit.id } },
  });
  const cree_le = new Date(Math.min(commande.dates.livree.getTime() + JOUR_MS, maintenant));
  await prisma.avis.update({ where: { id: ligne.id }, data: { cree_le } });
  if (avis.masque) await modifierMasque(boutique, ligne.id, true);
}

async function peuplerBoutique(prisma, boutique, def) {
  const maintenant = Date.now();
  const produits = await creerCatalogue(prisma, boutique, def);
  const commandes = [];
  for (const cmd of def.commandes) {
    commandes.push(await creerCommandeDemo(prisma, boutique, def, produits, def.clients, cmd, maintenant));
  }
  for (const avis of def.avis) {
    await creerAvisDemo(prisma, boutique, produits, commandes, { ...avis, produit_index: avis.produit }, maintenant);
  }
  // Les services enfilent des emails pour le marchand : adresses fictives, on ne les envoie jamais.
  await prisma.notification.deleteMany({ where: { destinataire_utilisateur_id: boutique.proprietaire_id } });
  return prisma.boutique.update({ where: { id: boutique.id }, data: { statut: 'active' } });
}

async function creerBoutiqueActive(prisma, def, hash, formule) {
  const { boutique, creee } = await creerBoutiqueDeBase(prisma, def, hash, {
    couleur_principale: def.couleur, banniere_url: def.banniere ?? null, statut: 'suspendue', formule_id: formule.id,
    date_fin_abonnement: new Date(Date.now() + JOURS_ABONNEMENT * JOUR_MS),
  });
  if (!creee) return boutique;
  try {
    return await peuplerBoutique(prisma, boutique, def);
  } catch (err) {
    // Le nettoyage ne doit jamais masquer l'erreur d'origine.
    await prisma.boutique.delete({ where: { id: boutique.id } }).catch(() => {});
    throw err;
  }
}

async function creerBoutiqueEssai(prisma, hash, formule) {
  await creerBoutiqueDeBase(prisma, ESSAI, hash, {
    statut: 'essai', formule_id: formule.id, date_fin_essai: new Date(Date.now() + JOURS_ESSAI * JOUR_MS),
  });
}

// Met la page d'accueil sur les trois boutiques de démo, sauf si un réglage a déjà été saisi.
async function definirVitrines(prisma, ids) {
  const reglage = await prisma.reglagePlateforme.findUnique({ where: { cle: 'boutiques_vitrines' } });
  const vide = !reglage || !Array.isArray(reglage.valeur) || reglage.valeur.length === 0;
  if (!vide) return;
  await prisma.reglagePlateforme.upsert({
    where: { cle: 'boutiques_vitrines' }, create: { cle: 'boutiques_vitrines', valeur: ids }, update: { valeur: ids },
  });
}

async function creerDemo(prisma, { motDePasse }) {
  if (typeof motDePasse !== 'string' || motDePasse.length < MIN_MOT_DE_PASSE) {
    throw new Error(`Le mot de passe de démonstration doit contenir au moins ${MIN_MOT_DE_PASSE} caractères.`);
  }
  const hash = await hacherMotDePasse(motDePasse);
  const formules = new Map((await prisma.formule.findMany()).map((f) => [f.nom, f]));
  const boutiques = [];
  for (const def of BOUTIQUES) {
    const formule = formules.get(def.formule);
    if (!formule) throw new Error(`Formule introuvable : ${def.formule}. Appliquer d'abord les formules par défaut.`);
    boutiques.push(await creerBoutiqueActive(prisma, def, hash, formule));
  }
  await creerBoutiqueEssai(prisma, hash, formules.get('Starter'));
  const ids = boutiques.map((b) => b.id);
  await definirVitrines(prisma, ids);

  const dans = { boutique_id: { in: ids } };
  const [produits, commandes, avis] = await Promise.all([
    prisma.produit.count({ where: dans }), prisma.commande.count({ where: dans }), prisma.avis.count({ where: dans }),
  ]);
  return { boutiques: boutiques.length, produits, commandes, avis };
}

module.exports = { creerDemo };
