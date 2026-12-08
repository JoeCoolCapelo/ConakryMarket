// Contrôleur mince : exécute fn(req), répond en JSON, transmet toute erreur à next.
const handler = (fn, statut = 200) => async (req, res, next) => {
  try {
    res.status(statut).json(await fn(req));
  } catch (err) {
    next(err);
  }
};

module.exports = { handler };
