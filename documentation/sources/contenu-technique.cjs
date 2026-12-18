// Assemblage de la documentation technique.
module.exports = {
  titre: 'Documentation technique',
  sousTitre: 'Architecture, API, exploitation et audit de la branche refonte/multi-boutiques',
  version: '1.0',
  pied: 'ConakryMarket · Documentation technique · décembre 2026',
  image: 'images/diagrammes/architecture-globale.png',
  fiche: [
    ['Version', '1.0 du 18 décembre 2026'],
    ['Branche auditée', 'refonte/multi-boutiques (commit 6d3837c)'],
    ['Public', 'Développeurs, exploitation, audit'],
    ['Statut', 'Document de référence, à mettre à jour à chaque évolution majeure'],
  ],
  blocs: [
    ...require('./contenu/technique-1.cjs'),
    ...require('./contenu/technique-2.cjs'),
    ...require('./contenu/technique-3.cjs'),
  ],
};
