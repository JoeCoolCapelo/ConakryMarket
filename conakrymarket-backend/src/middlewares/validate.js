// validate({ body?, params?, query? }) : schémas zod (utiliser .strict() pour refuser les champs inconnus).
function validate(schemas) {
  return (req, res, next) => {
    const erreurs = [];
    const parsed = {};
    for (const cle of ['body', 'params', 'query']) {
      if (!schemas[cle]) continue;
      const r = schemas[cle].safeParse(req[cle] === undefined ? {} : req[cle]);
      if (r.success) {
        parsed[cle] = r.data;
      } else {
        for (const issue of r.error.issues) {
          const chemin = issue.path.join('.');
          erreurs.push({
            champ: chemin ? `${cle}.${chemin}` : cle,
            message: issue.message,
          });
        }
      }
    }
    if (erreurs.length) {
      return res.status(400).json({ status: 'fail', code: 'VALIDATION', message: 'Données invalides', erreurs });
    }
    for (const cle of Object.keys(parsed)) {
      // req.query est un accesseur en Express 5 ; on définit la propriété pour rester robuste.
      Object.defineProperty(req, cle, { value: parsed[cle], writable: true, configurable: true, enumerable: true });
    }
    return next();
  };
}

module.exports = { validate };
