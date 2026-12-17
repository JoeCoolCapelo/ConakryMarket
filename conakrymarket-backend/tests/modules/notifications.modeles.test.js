const { echapperHtml, ligneSujet, formaterGnf } = require('../../src/modules/notifications/format');
const modeles = require('../../src/modules/notifications/modeles');

describe('format', () => {
  test('formaterGnf sépare les milliers par une espace insécable étroite', () => {
    expect(formaterGnf(150000n)).toBe('150\u202f000 GNF');
    expect(formaterGnf(150000)).toBe('150\u202f000 GNF');
    expect(formaterGnf(0n)).toBe('0 GNF');
    expect(formaterGnf(1234567n)).toBe('1\u202f234\u202f567 GNF');
  });

  test('echapperHtml échappe & < > " et \'', () => {
    expect(echapperHtml('<script>"x"&\'')).toBe('&lt;script&gt;&quot;x&quot;&amp;&#39;');
    expect(echapperHtml(null)).toBe('');
  });

  test('ligneSujet réduit à une ligne et à 200 caractères', () => {
    expect(ligneSujet('a\r\nb')).toBe('a b');
    expect(ligneSujet('x'.repeat(300))).toHaveLength(200);
  });
});

const commande = {
  boutique_nom: 'Chez Fanta', boutique_slug: 'chez-fanta', numero: 42, total: 150000n,
  client_nom: '<script>alert(1)</script>', jeton_suivi: 'jeton123',
  articles: [{ nom: 'Robe <b>', quantite: 2, prix_unitaire: 75000n }],
};

describe('modèles', () => {
  test('toute donnée variable est échappée en HTML', () => {
    for (const m of [modeles.commandeCreeeMarchand(commande), modeles.commandeCreeeClient(commande)]) {
      expect(m.html).toContain('&lt;script&gt;');
      expect(m.html).not.toContain('<script>');
      expect(m.html).not.toContain('<b>');
    }
  });

  test('le lien de suivi est exact et présent pour le client', () => {
    const m = modeles.commandeCreeeClient(commande);
    const lien = 'http://localhost:5173/b/chez-fanta/suivi/jeton123';
    expect(m.texte).toContain(lien);
    expect(m.html).toContain(lien);
    expect(m.sujet).toContain('42');
    expect(m.texte).toContain('150\u202f000 GNF');
  });

  test('le sujet est sur une seule ligne', () => {
    const m = modeles.commandeCreeeMarchand({ ...commande, boutique_nom: 'A\r\nBcc: x@y.z' });
    expect(m.sujet).not.toMatch(/[\r\n]/);
  });

  test('commandeStatut affiche le statut en français, dans le sujet, le texte et le HTML', () => {
    const libelles = { nouvelle: 'nouvelle', confirmee: 'confirmée', payee: 'payée', livree: 'livrée', annulee: 'annulée' };
    for (const [code, libelle] of Object.entries(libelles)) {
      const x = modeles.commandeStatut({ ...commande, statut: code });
      for (const champ of [x.sujet, x.texte, x.html]) expect(champ).toContain(libelle);
    }
  });

  test('liens marchand et admin exacts', () => {
    const b = { boutique_nom: 'B', echeance: new Date('2027-01-31T00:00:00Z') };
    expect(modeles.commandeCreeeMarchand(commande).texte).toContain('http://localhost:5173/dashboard/commandes');
    expect(modeles.abonnementAlerte(b).texte).toContain('http://localhost:5173/dashboard/abonnement');
    expect(modeles.abonnementSuspendu(b).html).toContain('http://localhost:5173/dashboard/abonnement');
    expect(modeles.abonnementSoumis({ ...b, formule_nom: 'Pro' }).texte).toContain('http://localhost:5173/admin/abonnements');
  });

  test('refus et blocage : motifs échappés', () => {
    const mal = '<img src=x onerror=1>';
    for (const m of [modeles.abonnementRefuse({ boutique_nom: 'B', note_admin: mal }),
      modeles.boutiqueBloquee({ boutique_nom: 'B', motif: mal })]) {
      expect(m.html).toContain('&lt;img');
      expect(m.html).not.toContain('<img src=x');
      expect(m.html.match(/<img/g)).toHaveLength(1); // le logo seulement
    }
  });

  test('commandeStatut lien de suivi', () => {
    const m = modeles.commandeStatut({ ...commande, statut: 'livree' });
    expect(m.texte).toContain('/b/chez-fanta/suivi/jeton123');
  });

  test("refus d'abonnement : note_admin comme motif, échappée", () => {
    const m = modeles.abonnementRefuse({ boutique_nom: 'Chez Fanta', note_admin: 'Reçu <illisible>' });
    expect(m.texte).toContain('Reçu <illisible>');
    expect(m.html).toContain('Reçu &lt;illisible&gt;');
  });

  test('validation après réactivation : rappel du délai de 72 h', () => {
    const base = { boutique_nom: 'Chez Fanta', date_fin: new Date('2027-01-31T00:00:00Z') };
    expect(modeles.abonnementValide({ ...base, reactivation: true }).texte).toContain('72 h');
    expect(modeles.abonnementValide({ ...base, reactivation: false }).texte).not.toContain('72 h');
  });

  test('mot de passe oublié : lien et validité d’une heure', () => {
    const m = modeles.motDePasseOublie({ nom: 'Fanta', jeton: 'tok_-abc' });
    expect(m.texte).toContain('http://localhost:5173/reinitialiser-mot-de-passe#tok_-abc');
    expect(m.texte).toContain('1 heure');
  });

  test('mot de passe modifié : alerte avec un lien pour sécuriser le compte', () => {
    const m = modeles.motDePasseModifie({ nom: 'Fanta' });
    expect(m.sujet).toBe('Votre mot de passe a été modifié');
    expect(m.texte).toContain('Si ce n\'est pas vous');
    expect(m.texte).toContain('http://localhost:5173/mot-de-passe-oublie');
  });

  test('bienvenue : adresse de la boutique, fin de l’essai, étapes numérotées et bouton de confirmation de l’adresse', () => {
    const m = modeles.bienvenue({ nom: 'Fanta', boutique_nom: 'Mode <Fanta>', boutique_slug: 'mode-fanta',
      date_fin_essai: new Date('2027-01-31T00:00:00Z'), duree_essai_jours: 14, jeton: 'abc_DEF-123' });
    expect(m.sujet).toBe('Bienvenue sur ConakryMarket - Mode <Fanta>');
    expect(m.texte).toContain('http://localhost:5173/b/mode-fanta');
    expect(m.texte).toContain('14 jours, jusqu\'au 31 janvier 2027');
    expect(m.texte).toContain('1. Ajoutez votre logo');
    expect(m.texte).toContain('Confirmer mon adresse : http://localhost:5173/confirmer-email#abc_DEF-123');
    expect(m.texte).toContain('ne sera visible par vos clients qu\'après cette confirmation');
    expect(m.html).toContain('<ol');
    expect(m.html).toContain('Mode &lt;Fanta&gt;');
    expect(m.html).not.toContain('Mode <Fanta>');
  });

  test('habillage : logo de la plateforme (URL absolue) en tête de chaque email', () => {
    const m = modeles.motDePasseModifie({ nom: 'Fanta' });
    expect(m.html).toContain('<img src="http://localhost:5173/logo.jpg"');
    expect(m.html).toContain('alt="ConakryMarket"');
  });

  test('tous les types renvoient { sujet, texte, html } non vides', () => {
    const b = { boutique_nom: 'Chez Fanta', boutique_slug: 'chez-fanta', note_admin: 'n', motif: 'm',
      date_fin: new Date('2027-01-31T00:00:00Z'), echeance: new Date('2027-01-31T00:00:00Z') };
    const sorties = [
      modeles.commandeCreeeMarchand(commande), modeles.commandeCreeeClient(commande),
      modeles.commandeStatut({ ...commande, statut: 'confirmee' }),
      modeles.abonnementSoumis({ ...b, formule_nom: 'Pro' }), modeles.abonnementValide(b),
      modeles.abonnementRefuse(b), modeles.abonnementAlerte(b), modeles.abonnementSuspendu(b),
      modeles.boutiqueBloquee(b), modeles.boutiqueDebloquee(b),
      modeles.motDePasseOublie({ nom: 'F', jeton: 't' }), modeles.motDePasseModifie({ nom: 'F' }),
      modeles.bienvenue({ nom: 'F', boutique_nom: 'B', boutique_slug: 'b', date_fin_essai: new Date('2027-01-31T00:00:00Z'), duree_essai_jours: 14 }),
    ];
    expect(sorties).toHaveLength(13);
    for (const s of sorties) {
      expect(s.sujet).toBeTruthy(); expect(s.texte).toBeTruthy(); expect(s.html).toBeTruthy();
    }
  });
});
