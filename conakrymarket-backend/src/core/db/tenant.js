// Accès aux données d'une boutique sous RLS (spec §7.1) : chaque appel ouvre une
// transaction, fixe app.boutique_id et bascule sur le rôle app_user, tous deux
// limités à la transaction (set_config(..., true) / SET LOCAL) : rien ne fuit
// sur la connexion rendue au pool.
//
// Règles pour le code exécuté dans `fn` (la sécurité RLS en dépend) :
//  (a) tout SQL brut doit être paramétré (tagged template $queryRaw / $executeRaw)
//      et ne doit JAMAIS toucher au rôle ni aux réglages de session : RESET ROLE,
//      SET ROLE, set_config('app.boutique_id', …) contournent la RLS.
//  (b) ne jamais utiliser prismaAdmin ni imbriquer un autre withBoutique dans `fn`
//      (autre connexion/transaction, hors contexte de la boutique).
// Options : { maxWait (défaut 5000 ms, attente d'une connexion), timeout (défaut 10000 ms) }.
const { prisma } = require('./client');
const { AppError } = require('../errors');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function withBoutique(boutiqueId, fn, options = {}) {
  if (typeof boutiqueId !== 'string' || !UUID_REGEX.test(boutiqueId)) {
    throw new AppError('Boutique invalide', 400, 'BOUTIQUE_INVALIDE');
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.boutique_id', ${boutiqueId}, true)`;
    await tx.$executeRawUnsafe('SET LOCAL ROLE app_user');
    return fn(tx);
  }, { maxWait: options.maxWait ?? 5000, timeout: options.timeout ?? 10000 });
}

module.exports = { withBoutique };
