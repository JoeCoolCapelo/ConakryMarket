const { z } = require('zod');
const { pagination } = require('../../core/validation');

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  statut: z.enum(['en_attente', 'envoye', 'echec']).optional(),
  type: z.string().trim().max(100).transform((v) => (v === '' ? undefined : v)).optional(),
  ...pagination(20, 100),
});

const renvoyerBody = z.object({}).strict();

module.exports = { idParams, listeQuery, renvoyerBody };
