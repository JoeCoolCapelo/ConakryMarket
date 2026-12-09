// Statut d'abonnement calculé, en SQL : reproduit exactement calculerStatut (modules/boutiques/statut.js).
// À utiliser sur l'alias `b` de `boutiques`, avec Prisma.sql / $queryRaw (jamais $queryRawUnsafe).
const { Prisma } = require('@prisma/client');

// date_fin_abonnement > maintenant : jours restants <= seuil  <=>  fin <= maintenant + seuil jours (comparaison large).
// date_fin_essai > maintenant (strict) : essai ; sinon suspendue.
function expressionStatut(maintenant, seuilJours) {
  return Prisma.sql`(CASE
    WHEN b.date_fin_abonnement IS NOT NULL AND b.date_fin_abonnement > ${maintenant}::timestamptz THEN
      CASE WHEN b.date_fin_abonnement <= ${maintenant}::timestamptz + (${seuilJours}::double precision * 86400) * interval '1 second'
        THEN 'alerte' ELSE 'active' END
    WHEN b.date_fin_essai IS NOT NULL AND b.date_fin_essai > ${maintenant}::timestamptz THEN 'essai'
    ELSE 'suspendue'
  END)`;
}

module.exports = { expressionStatut };
