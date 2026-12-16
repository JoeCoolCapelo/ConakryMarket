// Lecture des snapshots de promo d'une commande (suivi client et détail vendeur).

// Prix normal d'un article, seulement s'il a réellement été réduit (sinon null).
function prixNormal(article) {
  return article.prix_normal != null && article.prix_normal !== article.prix_unitaire
    ? article.prix_normal : null;
}

function promotionDe(commande) {
  if (commande.promotion_titre == null) return null;
  return { titre: commande.promotion_titre, pourcentage: commande.promotion_pourcentage };
}

module.exports = { prixNormal, promotionDe };
