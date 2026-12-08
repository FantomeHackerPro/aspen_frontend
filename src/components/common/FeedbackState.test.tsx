import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FeedbackState from './FeedbackState';

describe('FeedbackState', () => {
  it('affiche titre, description et action', () => {
    render(
      <FeedbackState
        kind="error"
        title="Erreur de chargement"
        description="Réessayez plus tard."
        actionLabel="Réessayer"
        onAction={() => {}}
      />,
    );

    expect(screen.getByText('Erreur de chargement')).toBeInTheDocument();
    expect(screen.getByText('Réessayez plus tard.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('fonctionne sans description ni action', () => {
    render(<FeedbackState kind="empty" title="Aucun projet" />);
    expect(screen.getByText('Aucun projet')).toBeInTheDocument();
  });
});
