const { z } = require('zod');
const { pagination } = require('../../core/validation');

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  produit_id: z.string().uuid().optional(),
  masque: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  ...pagination(20, 100),
});

const masqueBody = z.object({ masque: z.boolean() }).strict();

module.exports = { idParams, listeQuery, masqueBody };
