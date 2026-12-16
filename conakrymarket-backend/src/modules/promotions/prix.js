// Règles de calcul des promotions (fonctions pures, aucun accès base).
// Montants en BigInt (GNF). Réduction : pourcentage entier de 5 à 90.

// Prix réduit arrondi au multiple inférieur (500 GNF dès 10 000 GNF, 50 GNF sinon).
// Renvoie null si la promo ne s'applique pas : résultat < 50 GNF ou >= prix normal.
function prixReduit(prix, pourcentage) {
  const brut = (prix * BigInt(100 - pourcentage)) / 100n;
  const pas = prix >= 10000n ? 500n : 50n;
  const arrondi = brut - (brut % pas);
  if (arrondi < 50n || arrondi >= prix) return null;
  return arrondi;
}

// Promo active : drapeau actif et maintenant dans [debut, fin[.
function estActive(promo, maintenant) {
  return promo.actif === true && promo.debut <= maintenant && maintenant < promo.fin;
}

// La promo couvre-t-elle ce produit ? Portée : boutique, categorie ou produits.
function couvre(promo, produit) {
  if (promo.portee === 'boutique') return true;
  if (promo.portee === 'categorie') {
    return promo.categorie_id != null && promo.categorie_id === produit.categorie_id;
  }
  if (promo.portee === 'produits') return (promo.produit_ids || []).includes(produit.id);
  return false;
}

// Prix effectif d'un produit sous une promo (les dates ne sont pas vérifiées ici).
function prixEffectif(produit, promo) {
  if (!promo || !couvre(promo, produit)) return { prix_effectif: produit.prix, reduction: null };
  const reduit = prixReduit(produit.prix, promo.pourcentage);
  if (reduit === null) return { prix_effectif: produit.prix, reduction: null };
  return { prix_effectif: reduit, reduction: promo.pourcentage };
}

module.exports = { prixReduit, estActive, couvre, prixEffectif };
