import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuestionFaq from '../components/accueil/QuestionFaq';

const avecSurvol = (survol) => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: q === '(hover: hover)' ? survol : false, media: q, addEventListener() {}, removeEventListener() {} }));
};
const monter = () => render(<QuestionFaq question="Combien ça coûte ?" reponse="Essai gratuit." />);
const bloc = () => screen.getByText('Combien ça coûte ?').closest('details');
const question = () => screen.getByText('Combien ça coûte ?').closest('summary');

describe('QuestionFaq', () => {
  const origine = window.matchMedia;
  afterEach(() => { window.matchMedia = origine; });

  it('avec une souris : s’ouvre au survol et se referme quand le curseur part', () => {
    avecSurvol(true);
    monter();
    expect(bloc()).not.toHaveAttribute('open');
    fireEvent.mouseEnter(bloc());
    expect(bloc()).toHaveAttribute('open');
    fireEvent.mouseLeave(bloc());
    expect(bloc()).not.toHaveAttribute('open');
  });

  it('un clic pendant le survol la garde ouverte ; un second clic la ferme', () => {
    avecSurvol(true);
    monter();
    fireEvent.mouseEnter(bloc());
    fireEvent.click(question());
    fireEvent.mouseLeave(bloc());
    expect(bloc()).toHaveAttribute('open');
    fireEvent.click(question());
    expect(bloc()).not.toHaveAttribute('open');
  });

  it('écran tactile : le survol ne fait rien, le toucher ouvre et ferme', () => {
    avecSurvol(false);
    monter();
    fireEvent.mouseEnter(bloc());
    expect(bloc()).not.toHaveAttribute('open');
    fireEvent.click(question());
    expect(bloc()).toHaveAttribute('open');
    fireEvent.mouseLeave(bloc());
    expect(bloc()).toHaveAttribute('open');
    fireEvent.click(question());
    expect(bloc()).not.toHaveAttribute('open');
  });
});
