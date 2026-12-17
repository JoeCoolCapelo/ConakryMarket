// Informations publiques d'une boutique (vitrine). Lecture seule, sous RLS.
const { withBoutique } = require('../../core/db/tenant');
const { lirePromoActive } = require('../promotions/promoActive');

const CHAMPS_PUBLICS = [
  'slug', 'nom', 'logo_url', 'banniere_url', 'couleur_principale',
  'description', 'telephone', 'whatsapp', 'adresse', 'ville',
  'email_contact', 'facebook_url', 'instagram_url', 'tiktok_url',
  'titre_accueil', 'sous_titre_accueil', 'texte_bouton_accueil',
  'photos_accueil', 'cadrage_accueil', 'assombrissement_accueil', 'horaires', 'infos_livraison',
];

async function lireInfosPubliques(boutique, disponible, enPreparation = false) {
  return withBoutique(boutique.id, async (tx) => {
    const formule = boutique.formule_id
      ? await tx.formule.findUnique({ where: { id: boutique.formule_id } })
      : null;
    const promo = await lirePromoActive(tx, boutique.id);
    let moyens = [];
    if (disponible) {
      const actifs = await tx.moyenPaiement.findMany({
        where: { boutique_id: boutique.id, actif: true },
        select: { type: true, numero: true },
      });
      moyens = actifs.sort((a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0));
      if (moyens.length === 0) moyens = [{ type: 'especes_livraison', numero: null }];
    }
    return {
      boutique: Object.fromEntries(CHAMPS_PUBLICS.map((k) => [k, boutique[k]])),
      disponible,
      en_preparation: enPreparation,
      afficher_mention: !(formule && formule.retirer_mention),
      moyens_paiement: moyens,
      promotion: promo
        ? {
          titre: promo.titre, pourcentage: promo.pourcentage, portee: promo.portee,
          categorie: promo.categorie, fin: promo.fin,
        }
        : null,
    };
  });
}

module.exports = { lireInfosPubliques };
