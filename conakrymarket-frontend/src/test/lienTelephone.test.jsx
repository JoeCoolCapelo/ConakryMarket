import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LienTelephone, { cibleTelephone } from '../components/LienTelephone';

describe('LienTelephone', () => {
  it('cibleTelephone : 9 chiffres → +224, international conservé, vide → ""', () => {
    expect(cibleTelephone('622 11 22 33')).toBe('+224622112233');
    expect(cibleTelephone('+224 622 11 22 33')).toBe('+224622112233');
    expect(cibleTelephone('00224622112233')).toBe('+224622112233');
    expect(cibleTelephone('')).toBe('');
    expect(cibleTelephone(null)).toBe('');
  });

  it('un appui ouvre le clavier d’appel avec le numéro composé', () => {
    render(<LienTelephone numero="622 11 22 33" />);
    const lien = screen.getByRole('link', { name: 'Appeler le 622 11 22 33' });
    expect(lien).toHaveAttribute('href', 'tel:+224622112233');
    expect(lien).toHaveTextContent('622 11 22 33');
  });

  it('sans numéro : rien de cliquable', () => {
    const { container } = render(<LienTelephone numero="" />);
    expect(container.querySelector('a')).toBeNull();
  });
});
