jest.mock('../../src/jobs/expirationCommandes', () => ({ expirerCommandes: jest.fn() }));
const { expirerCommandes } = require('../../src/jobs/expirationCommandes');
const { demarrerTaches } = require('../../src/jobs/planificateur');

let arreter;
let erreur;
beforeEach(() => {
  jest.useFakeTimers();
  expirerCommandes.mockReset().mockResolvedValue({ expirees: 0, ignorees: 0 });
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
