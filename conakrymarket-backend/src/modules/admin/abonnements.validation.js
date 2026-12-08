const { z } = require('zod');
const { pagination } = require('../../core/validation');

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  statut: z.enum(['en_attente', 'valide', 'refuse']).optional().default('en_attente'),
  ...pagination(20, 100),
});

// Note vide ou blanche = absente : la note existante n'est pas écrasée.
const validerBody = z
  .object({ note: z.string().trim().max(500).transform((v) => (v === '' ? undefined : v)).optional() })
  .strict();
const refuserBody = z.object({ note: z.string().trim().min(3).max(500) }).strict();

module.exports = { idParams, listeQuery, validerBody, refuserBody };
