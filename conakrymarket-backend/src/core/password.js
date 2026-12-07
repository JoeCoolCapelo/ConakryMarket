// Hachage des mots de passe (bcryptjs, coût 10).
const bcrypt = require('bcryptjs');

const COUT = 10;

const hacherMotDePasse = (motDePasse) => bcrypt.hash(motDePasse, COUT);
const verifierMotDePasse = (motDePasse, hash) => bcrypt.compare(motDePasse, hash);

module.exports = { hacherMotDePasse, verifierMotDePasse };
