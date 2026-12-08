const { z } = require('zod');
const { pagination } = require('../../core/validation');

const STATUTS = ['nouvelle', 'confirmee', 'payee', 'livree', 'annulee'];

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  statut: z.enum(STATUTS).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  ...pagination(20, 100),
});

const statutBody = z.object({ statut: z.enum(STATUTS) }).strict();

module.exports = { idParams, listeQuery, statutBody };
