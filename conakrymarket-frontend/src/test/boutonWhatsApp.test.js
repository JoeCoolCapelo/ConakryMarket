import { describe, it, expect } from 'vitest';
import { lienWhatsApp, messageWhatsApp } from '../components/vitrine/BoutonWhatsApp';

describe('lien WhatsApp de la vitrine', () => {
  it('salue la boutique et laisse le client écrire sa question', () => {
    expect(messageWhatsApp("CAPELO'S SHOP")).toBe(
      "Bonjour CAPELO'S SHOP 👋\nJe visite votre boutique en ligne et j'aimerais avoir un renseignement.\nMa question : ",
    );
    expect(messageWhatsApp('')).toMatch(/^Bonjour 👋\n/);
  });

  it('ouvre la conversation avec le numéro international et le message encodé', () => {
    const lien = new URL(lienWhatsApp('+224625997903', 'Mode Fanta'));
    expect(lien.origin + lien.pathname).toBe('https://wa.me/224625997903');
    expect(lien.searchParams.get('text')).toBe(messageWhatsApp('Mode Fanta'));
    expect(lienWhatsApp('', 'Mode Fanta')).toBe('');
  });
});
