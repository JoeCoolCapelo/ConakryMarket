// Données plateforme par défaut (formules et réglages). Idempotent : upserts sans écrasement.
const { CONDITIONS, CONFIDENTIALITE } = require('./textesLegaux');

const FORMULES = [
  { nom: 'Starter', prix_mensuel: 50000n, prix_annuel: 500000n, max_produits: 30, ordre: 1 },
  { nom: 'Pro', prix_mensuel: 150000n, prix_annuel: 1500000n, max_produits: null, retirer_mention: true, ordre: 2 },
];

const REGLAGES = {
  duree_essai_jours: 14,
  seuil_alerte_jours: 7,
  numero_orange_money_plateforme: '',
  boutiques_vitrines: [],
  // Contact affiché dans le pied de page de la plateforme ('' = ligne masquée).
  contact_adresse: '',
  contact_telephone: '',
  contact_email: '',
  // Pages légales (pied de page) : un modèle de départ, à adapter par l'admin.
  texte_conditions: CONDITIONS,
  texte_confidentialite: CONFIDENTIALITE,
};

async function appliquerDefauts(prisma) {
  for (const f of FORMULES) {
    await prisma.formule.upsert({ where: { nom: f.nom }, create: f, update: {} });
  }
  for (const [cle, valeur] of Object.entries(REGLAGES)) {
    await prisma.reglagePlateforme.upsert({ where: { cle }, create: { cle, valeur }, update: {} });
  }
}

module.exports = { appliquerDefauts, FORMULES, REGLAGES };
