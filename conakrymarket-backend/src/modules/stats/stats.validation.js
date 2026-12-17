const { z } = require('zod');
const { entier } = require('../../core/validation');

const statsQuery = z.object({ mois: entier(1, 24).optional().prefault('12') });

module.exports = { statsQuery };
