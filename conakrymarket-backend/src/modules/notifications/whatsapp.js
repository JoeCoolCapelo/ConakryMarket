// Alertes WhatsApp de l'admin : actives seulement si CallMeBot est configuré (sinon, emails seuls).
const config = require('../../core/config');

let force = null;

const estActif = () => (force ?? Boolean(config.callmebot.telephone && config.callmebot.apiKey));

// Tests : force l'état ; null revient à la configuration.
function definirActif(valeur) {
  force = valeur;
}

module.exports = { estActif, definirActif };
