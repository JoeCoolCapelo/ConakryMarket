const { z } = require('zod');
const { pagination } = require('../../core/validation');

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  statut: z.enum(['essai', 'active', 'alerte', 'suspendue', 'bloquee']).optional(),
  q: z.string().trim().max(100).transform((v) => (v === '' ? undefined : v)).optional(),
  ...pagination(20, 100),
});

const bloquerBody = z.object({ motif: z.string().trim().min(3).max(500) }).strict();
const debloquerBody = z.object({}).strict();

module.exports = { idParams, listeQuery, bloquerBody, debloquerBody };
