const { z } = require('zod');
const { pagination } = require('../../core/validation');

const idParams = z.object({ id: z.string().uuid() });

const listeQuery = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  ...pagination(20, 100),
});

module.exports = { idParams, listeQuery };
