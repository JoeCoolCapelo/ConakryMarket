// Adaptateurs d'envoi d'email. Interface : envoyer({ a, sujet, texte, html, type? }) → Promise<void>,
// qui lève ErreurEnvoi { permanente } en cas d'échec (permanente : inutile de réessayer).
const config = require('../../core/config');

class ErreurEnvoi extends Error {
  constructor(message, { permanente }) {
    super(message);
    this.name = 'ErreurEnvoi';
    this.permanente = permanente;
  }
}

const URL_BREVO = 'https://api.brevo.com/v3/smtp/email';
const DELAI_BREVO_MS = 10_000;

function creerAdaptateurBrevo({ apiKey, expediteurEmail, expediteurNom, delaiMs = DELAI_BREVO_MS }) {
  return {
    async envoyer({ a, sujet, texte, html }) {
      const corps = {
        sender: { email: expediteurEmail, name: expediteurNom },
        to: [{ email: a }],
        subject: sujet,
        // Brevo refuse un htmlContent vide : on ne l'envoie que s'il existe.
        ...(html ? { htmlContent: html } : {}),
        textContent: texte,
      };
      const controleur = new AbortController();
      const minuterie = setTimeout(() => controleur.abort(), delaiMs);
      let reponse;
      let detail;
      try {
        reponse = await fetch(URL_BREVO, {
          method: 'POST',
          headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(corps),
          signal: controleur.signal,
        });
        // Corps lu sous le même délai ; le lire aussi en cas de succès libère la connexion.
        detail = await reponse.text().catch(() => '');
      } catch (err) {
        const cause = err.name === 'AbortError' ? `délai de ${delaiMs} ms dépassé` : err.message;
        throw new ErreurEnvoi(`Brevo injoignable : ${cause}`, { permanente: false });
      } finally {
        clearTimeout(minuterie);
      }
      if (reponse.ok) return;
      // 4xx (hors 401, 403 et 429) : la requête ne passera jamais (adresse invalide…). 401/403 (clé ou
      // autorisation, corrigeable sans perdre les emails), 429 et 5xx : réessayer.
      const permanente = reponse.status >= 400 && reponse.status < 500 && ![401, 403, 429].includes(reponse.status);
      throw new ErreurEnvoi(`Brevo a répondu ${reponse.status} : ${detail}`.trim(), { permanente });
    },
  };
}

// Sans Brevo : l'email est écrit dans les logs (rien en test). Le contenu (liens de réinitialisation, jetons de
// suivi) n'est journalisé qu'en développement ; ailleurs, seulement le type, le destinataire et le sujet.
const adaptateurJournal = {
  async envoyer({ a, sujet, texte, type }) {
    if (config.env === 'test') return;
    const entete = `[email]${type ? ` ${type}` : ''} à ${a} : ${sujet}`;
    console.info(config.env === 'development' ? `${entete}\n${texte}` : `${entete} (contenu non journalisé)`);
  },
};

let avertissementEmis = false;

function adaptateurParDefaut() {
  if (config.brevo.apiKey) return creerAdaptateurBrevo(config.brevo);
  if (!avertissementEmis && config.env !== 'development' && config.env !== 'test') {
    avertissementEmis = true;
    console.warn("[email] BREVO_API_KEY est absente : les emails ne sont pas envoyés (seul un journal sans contenu est écrit).");
  }
  return adaptateurJournal;
}

let courant = null;

// Remplace l'adaptateur (tests) ; null remet l'adaptateur par défaut.
function definirAdaptateur(adaptateur) {
  courant = adaptateur;
}

function adaptateurCourant() {
  if (!courant) courant = adaptateurParDefaut();
  return courant;
}

module.exports = { ErreurEnvoi, creerAdaptateurBrevo, adaptateurParDefaut, definirAdaptateur, adaptateurCourant };
