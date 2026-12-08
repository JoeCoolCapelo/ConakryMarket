const { z } = require('zod');
const { nullable } = require('../../core/validation');

const creerDemandeBody = z
  .object({
    formule_id: z.string().uuid(),
    duree: z.enum(['mensuel', 'annuel']),
    reference: z.string().trim().min(3).max(100),
    note: nullable(z.string().max(500)),
  })
  .strict();

module.exports = { creerDemandeBody };
