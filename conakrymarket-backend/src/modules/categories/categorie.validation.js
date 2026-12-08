const { z } = require('zod');
const { nullable } = require('../../core/validation');

const ordre = z.number().int().min(0).max(10000);
// Forme seulement : l'appartenance à la boutique (estImageDeLaBoutique) est vérifiée par le service.
const urlImage = nullable(z.string().max(2048));

const creerCategorieBody = z
  .object({ nom: z.string().trim().min(1).max(80), ordre: ordre.optional(), image_url: urlImage })
  .strict();

const majCategorieBody = z
  .object({ nom: z.string().trim().min(1).max(80).optional(), ordre: ordre.optional(), image_url: urlImage })
  .strict();

const idParams = z.object({ id: z.string().uuid() });

module.exports = { creerCategorieBody, majCategorieBody, idParams };
