import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ChampTelephone, { chiffresLocaux, numeroComplet, telephoneValide } from '../components/formulaires/ChampTelephone';

const Exemple = ({ initial = '' }) => {
  const [v, setV] = useState(initial);
  return (<><ChampTelephone aria-label="Téléphone" value={v} onChange={setV} /><output>{v}</output></>);
};

describe('ChampTelephone', () => {
  it('affiche +224 en fixe et envoie le numéro complet', () => {
    render(<Exemple />);
    expect(screen.getByText('+224')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Téléphone'), { target: { value: '620000000' } });
    expect(screen.getByLabelText('Téléphone')).toHaveValue('620 00 00 00');
    expect(screen.getByRole('status')).toHaveTextContent('+224620000000');
  });

  it('retire l\'indicatif d\'un numéro collé et limite à 9 chiffres', () => {
    expect(chiffresLocaux('+224 620 00 00 00')).toBe('620000000');
    expect(chiffresLocaux('00224620000000')).toBe('620000000');
    expect(chiffresLocaux('224620000000')).toBe('620000000');
    expect(chiffresLocaux('62000000099')).toBe('620000000');
    expect(numeroComplet('')).toBe('');
  });

  it('montre un numéro déjà enregistré sans l\'indicatif', () => {
    render(<Exemple initial="+224621111111" />);
    expect(screen.getByLabelText('Téléphone')).toHaveValue('621 11 11 11');
  });

  it('valide 9 chiffres commençant par 6', () => {
    expect(telephoneValide('+224620000000')).toBe(true);
    expect(telephoneValide('+22462000000')).toBe(false);
    expect(telephoneValide('+224720000000')).toBe(false);
  });
});
