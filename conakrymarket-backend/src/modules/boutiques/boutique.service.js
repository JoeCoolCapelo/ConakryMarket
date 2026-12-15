// Réglages de la boutique du marchand connecté. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const images = require('../../core/images');
const { validerSlug } = require('./slug');

const CHAMPS = [
  'slug', 'nom', 'logo_url', 'banniere_url', 'couleur_principale',
  'description', 'telephone', 'whatsapp', 'adresse', 'ville',
  'email_contact', 'facebook_url', 'instagram_url', 'tiktok_url',
  'titre_accueil', 'sous_titre_accueil', 'texte_bouton_accueil',
  'photos_accueil', 'cadrage_accueil', 'assombrissement_accueil', 'horaires', 'infos_livraison',
  'statut', 'date_fin_essai', 'date_fin_abonnement',
];

const lienDe = (slug) => `/b/${slug}`;
const parType = (a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0);

async function lireDansTx(tx, boutiqueId) {
  const boutique = await tx.boutique.findUnique({ where: { id: boutiqueId }, include: { formule: true } });
  const [moyens, commandesNouvelles, produits] = await Promise.all([
    tx.moyenPaiement.findMany({ where: { boutique_id: boutiqueId }, select: { type: true, numero: true, actif: true } }),
    tx.commande.count({ where: { boutique_id: boutiqueId, statut: 'nouvelle' } }),
    tx.produit.count({ where: { boutique_id: boutiqueId } }),
  ]);
  return {
    boutique: Object.fromEntries(CHAMPS.map((k) => [k, boutique[k]])),
    lien: lienDe(boutique.slug),
    formule: boutique.formule ? { nom: boutique.formule.nom, max_produits: boutique.formule.max_produits } : null,
    moyens_paiement: moyens.sort(parType),
    compteurs: { commandes_nouvelles: commandesNouvelles, produits },
  };
}

const lireBoutique = (boutique) => withBoutique(boutique.id, (tx) => lireDansTx(tx, boutique.id));

// banniere_url et photos_accueil restent cohérentes : la bannière est la première photo de l'accueil.
function accorderBanniere(donnees) {
  if (donnees.photos_accueil !== undefined) return { ...donnees, banniere_url: donnees.photos_accueil[0] ?? null };
  if (donnees.banniere_url !== undefined) return { ...donnees, photos_accueil: donnees.banniere_url ? [donnees.banniere_url] : [] };
  return donnees;
}

async function modifierBoutique(boutique, donneesRecues) {
  const donnees = accorderBanniere(donneesRecues);
  const urls = [donnees.logo_url, donnees.banniere_url, ...(donnees.photos_accueil || [])];
  for (const url of urls) {
    if (url && !images.estImageDeLaBoutique(url, boutique.id)) {
      throw new AppError('Image invalide : utilisez une image téléversée pour cette boutique.', 400, 'IMAGE_INVALIDE');
    }
  }
  return withBoutique(boutique.id, async (tx) => {
    await tx.boutique.update({ where: { id: boutique.id }, data: donnees });
    return lireDansTx(tx, boutique.id);
  });
}

async function changerSlug(boutique, slug) {
  const verdict = validerSlug(slug);
  if (!verdict.ok) {
    throw new AppError(
      verdict.code === 'SLUG_RESERVE' ? 'Ce nom d\'adresse est réservé.' : 'Adresse invalide : 3 à 40 caractères, lettres minuscules, chiffres et tirets.',
      400,
      verdict.code
    );
  }
  if (slug === boutique.slug) return { slug, lien: lienDe(slug) };
  try {
    await withBoutique(boutique.id, (tx) => tx.boutique.update({ where: { id: boutique.id }, data: { slug } }));
  } catch (err) {
    if (err && err.code === 'P2002') throw new AppError('Cette adresse est déjà utilisée.', 409, 'SLUG_PRIS');
    throw err;
  }
  return { slug, lien: lienDe(slug) };
}

async function remplacerMoyensPaiement(boutique, moyens) {
  return withBoutique(boutique.id, async (tx) => {
    await tx.moyenPaiement.deleteMany({ where: { boutique_id: boutique.id } });
    await tx.moyenPaiement.createMany({ data: moyens.map((m) => ({ ...m, boutique_id: boutique.id })) });
    const liste = await tx.moyenPaiement.findMany({
      where: { boutique_id: boutique.id },
      select: { type: true, numero: true, actif: true },
    });
    return { moyens_paiement: liste.sort(parType) };
  });
}

module.exports = { lireBoutique, modifierBoutique, changerSlug, remplacerMoyensPaiement };
