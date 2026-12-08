import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ModulePlaceholder from './ModulePlaceholder';

describe('ModulePlaceholder', () => {
  it('affiche le titre, la description et le badge de livraison', () => {
    render(
      <ModulePlaceholder
        icon="material-symbols:folder-outline"
        title="Projets"
        description="Description du module."
      />,
    );

    expect(screen.getByText('Projets')).toBeInTheDocument();
    expect(screen.getByText('Description du module.')).toBeInTheDocument();
    expect(screen.getByText('Module en cours de livraison')).toBeInTheDocument();
  });
});
