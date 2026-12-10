import { describe, it, expect } from 'vitest';
import { erreursParChamp } from '../utils/erreursChamps';
import { imageOptimisee } from '../utils/imageCloudinary';
import { formatPrice } from '../utils/formatPrice';
import { texteSurCouleur, couleurTexteSurClair, contraste } from '../utils/contraste';

describe('erreursParChamp', () => {
  it('transforme erreurs[] en objet par champ', () => {
    const err = { response: { data: { erreurs: [{ champ: 'telephone', message: 'Téléphone invalide' }] } } };
    expect(erreursParChamp(err)).toEqual({ telephone: 'Téléphone invalide' });
  });
  it('retire le préfixe body./query./params. et garde les clés pointées', () => {
    const err = {
      response: { data: { erreurs: [
        { champ: 'body.boutique.nom', message: 'Requis' },
        { champ: 'body.email', message: 'Email invalide' },
      ] } },
    };
    expect(erreursParChamp(err)).toEqual({ 'boutique.nom': 'Requis', email: 'Email invalide' });
  });
  it('renvoie {} sans erreurs', () => {
    expect(erreursParChamp({ response: { data: {} } })).toEqual({});
    expect(erreursParChamp(new Error('x'))).toEqual({});
  });
});

describe('imageOptimisee', () => {
  it('insère la transformation après /upload/', () => {
    expect(imageOptimisee('https://res.cloudinary.com/x/image/upload/v1/a.jpg'))
      .toBe('https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_600/v1/a.jpg');
  });
  it('accepte une largeur', () => {
    expect(imageOptimisee('https://res.cloudinary.com/x/image/upload/v1/a.jpg', 200))
      .toBe('https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_200/v1/a.jpg');
  });
  it('laisse les autres URL telles quelles', () => {
    expect(imageOptimisee('https://exemple.com/a.jpg')).toBe('https://exemple.com/a.jpg');
    expect(imageOptimisee(null)).toBe(null);
  });
  it('est idempotente', () => {
    const u = 'https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_600/v1/a.jpg';
    expect(imageOptimisee(u)).toBe(u);
  });
});

describe('formatPrice', () => {
  it('formate un nombre', () => {
    expect(formatPrice(150000)).toBe('150 000 GNF');
    expect(formatPrice(0)).toBe('0 GNF');
    expect(formatPrice(1234567)).toBe('1 234 567 GNF');
  });
  it('accepte une chaîne de chiffres', () => {
    expect(formatPrice('150000')).toBe('150 000 GNF');
  });
  it('renvoie une chaîne vide si absent', () => {
    expect(formatPrice(null)).toBe('');
    expect(formatPrice(undefined)).toBe('');
  });
});

describe('texteSurCouleur', () => {
  it('choisit le texte au meilleur contraste', () => {
    expect(texteSurCouleur('#FFD43B')).toBe('#1C1917');
    expect(texteSurCouleur('#fff')).toBe('#1C1917');
    expect(texteSurCouleur('#EA580C')).toBe('#1C1917');
    expect(texteSurCouleur('#D9480F')).toBe('#FFFFFF');
    expect(texteSurCouleur('#1971C2')).toBe('#FFFFFF');
  });
  it('blanc si la couleur est invalide', () => {
    expect(texteSurCouleur('rouge')).toBe('#FFFFFF');
    expect(texteSurCouleur(undefined)).toBe('#FFFFFF');
  });
});

describe('couleurTexteSurClair', () => {
  it('fonce une couleur claire jusqu à 4,5:1 sur le fond crème', () => {
    const c = couleurTexteSurClair('#FFD43B');
    expect(c).not.toBe('#FFD43B');
    expect(contraste(c, '#FFFBEB')).toBeGreaterThanOrEqual(4.5);
  });
  it('fonce aussi la couleur par défaut', () => {
    expect(contraste(couleurTexteSurClair('#EA580C'), '#FFFBEB')).toBeGreaterThanOrEqual(4.5);
  });
  it('laisse une couleur foncée inchangée', () => {
    expect(couleurTexteSurClair('#1971C2').toLowerCase()).toBe('#1971c2');
  });
  it('couleur invalide : texte sombre', () => {
    expect(couleurTexteSurClair('rouge')).toBe('#1C1917');
  });
});
