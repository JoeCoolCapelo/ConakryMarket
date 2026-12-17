jest.mock('../../src/jobs/expirationCommandes', () => ({ expirerCommandes: jest.fn() }));
jest.mock('../../src/jobs/statutsAbonnements', () => ({ recalculerStatuts: jest.fn() }));
jest.mock('../../src/jobs/notifications/envoi', () => ({ envoyerNotifications: jest.fn(), purgerNotifications: jest.fn(), purgerEchecsConnexion: jest.fn() }));
jest.mock('../../src/jobs/verrou', () => ({ executerSousVerrou: jest.fn(async (nom, fn) => ({ execute: true, resultat: await fn() })) }));
const { expirerCommandes } = require('../../src/jobs/expirationCommandes');
const { recalculerStatuts } = require('../../src/jobs/statutsAbonnements');
const { executerSousVerrou } = require('../../src/jobs/verrou');
const { envoyerNotifications, purgerNotifications } = require('../../src/jobs/notifications/envoi');
const { demarrerTaches } = require('../../src/jobs/planificateur');

let arreter;
let erreur;
beforeEach(() => {
  jest.useFakeTimers();
  expirerCommandes.mockReset().mockResolvedValue({ expirees: 0, ignorees: 0 });
  recalculerStatuts.mockReset().mockResolvedValue({ transitions: [] });
  executerSousVerrou.mockClear();
  envoyerNotifications.mockReset().mockResolvedValue({ envoyees: 0, reessais: 0, echecs: 0 });
  purgerNotifications.mockReset().mockResolvedValue({ supprimees: 0 });
  erreur = jest.spyOn(console, 'error').mockImplementation(() => {});
  arreter = null;
});
afterEach(() => {
  if (arreter) arreter();
  erreur.mockRestore();
  jest.useRealTimers();
});

test('un appel immédiat, puis un à chaque intervalle', async () => {
  arreter = demarrerTaches({ intervalleMs: 1000 });
  await jest.advanceTimersByTimeAsync(0);
  expect(expirerCommandes).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1000);
  expect(expirerCommandes).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(1000);
  expect(expirerCommandes).toHaveBeenCalledTimes(3);
});

test("pas de second passage tant que le premier n'est pas fini", async () => {
  let fin;
  expirerCommandes.mockReturnValueOnce(new Promise((r) => { fin = r; }));
  arreter = demarrerTaches({ intervalleMs: 1000 });
  await jest.advanceTimersByTimeAsync(3000);
  expect(expirerCommandes).toHaveBeenCalledTimes(1);
  fin({ expirees: 0, ignorees: 0 });
  await jest.advanceTimersByTimeAsync(1000);
  expect(expirerCommandes).toHaveBeenCalledTimes(2);
});

test('un rejet est journalisé sans planter ni arrêter le planificateur', async () => {
  expirerCommandes.mockRejectedValueOnce(new Error('boum'));
  arreter = demarrerTaches({ intervalleMs: 1000 });
  await jest.advanceTimersByTimeAsync(1000);
  expect(erreur).toHaveBeenCalled();
  expect(expirerCommandes).toHaveBeenCalledTimes(2);
});

test("la fonction renvoyée arrête l'intervalle", async () => {
  arreter = demarrerTaches({ intervalleMs: 1000 });
  arreter();
  await jest.advanceTimersByTimeAsync(5000);
  expect(expirerCommandes).toHaveBeenCalledTimes(1);
});

test('les tâches horaires tournent à chaque passage, chacune sous son verrou', async () => {
  arreter = demarrerTaches({ intervalleMs: 1000 });
  await jest.advanceTimersByTimeAsync(0);
  expect(recalculerStatuts).toHaveBeenCalledTimes(1);
  expect(expirerCommandes).toHaveBeenCalledTimes(1);
  expect(purgerNotifications).toHaveBeenCalledTimes(1);
  expect(executerSousVerrou.mock.calls.map((c) => c[0])).toEqual(['statuts_abonnements', 'expiration_commandes', 'purge_notifications', 'purge_echecs_connexion']);
});

test("le rejet de la première tâche n'empêche pas la seconde", async () => {
  recalculerStatuts.mockRejectedValueOnce(new Error('boum'));
  arreter = demarrerTaches({ intervalleMs: 1000 });
  await jest.advanceTimersByTimeAsync(0);
  expect(erreur).toHaveBeenCalled();
  expect(expirerCommandes).toHaveBeenCalledTimes(1);
});

describe('envoi des notifications', () => {
  test('un passage immédiat puis toutes les 60 s, sans verrou global', async () => {
    arreter = demarrerTaches();
    await jest.advanceTimersByTimeAsync(0);
    expect(envoyerNotifications).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(3);
    expect(executerSousVerrou.mock.calls.map((c) => c[0])).not.toContain('envoi_notifications');
  });

  test("pas de second envoi tant que le premier n'est pas fini ; un rejet est journalisé", async () => {
    let fin;
    envoyerNotifications.mockReturnValueOnce(new Promise((r) => { fin = r; }));
    arreter = demarrerTaches();
    await jest.advanceTimersByTimeAsync(180_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(1);
    fin({ envoyees: 0, reessais: 0, echecs: 0 });
    envoyerNotifications.mockRejectedValueOnce(new Error('boum'));
    await jest.advanceTimersByTimeAsync(60_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(2);
    expect(erreur).toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(3);
  });

  test("l'arrêt coupe les deux minuteurs", async () => {
    arreter = demarrerTaches({ intervalleMs: 1000 });
    await jest.advanceTimersByTimeAsync(0);
    arreter();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(envoyerNotifications).toHaveBeenCalledTimes(1);
    expect(expirerCommandes).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('arrêt propre', () => {
  test("arreter() stoppe les minuteries et n'est résolu qu'après la fin de la tâche en cours", async () => {
    jest.useRealTimers();
    let finie = false;
    expirerCommandes.mockImplementation(() => new Promise((r) => setTimeout(() => { finie = true; r({ expirees: 0, ignorees: 0 }); }, 300)));
    const stop = demarrerTaches({ intervalleMs: 60_000, intervalleEnvoiMs: 60_000 });
    await new Promise((r) => setTimeout(r, 20));
    expect(finie).toBe(false);
    await stop();
    expect(finie).toBe(true);
  });

  test('arreter() sans tâche en cours se résout aussitôt', async () => {
    jest.useRealTimers();
    const stop = demarrerTaches({ intervalleMs: 60_000, intervalleEnvoiMs: 60_000 });
    await new Promise((r) => setTimeout(r, 20));
    await expect(stop()).resolves.toBeUndefined();
  });
});
