import { MemoryRouter, Route, Routes } from 'react-router';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError } from 'services/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AccessRequest from './AccessRequest';

const submitMock = vi.hoisted(() => vi.fn());

vi.mock('services/identity/client', () => ({
  submitAccessRequest: submitMock,
}));

const renderPage = (entry = '/access-request') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/access-request" element={<AccessRequest />} />
      </Routes>
    </MemoryRouter>,
  );

describe('AccessRequest', () => {
  beforeEach(() => {
    submitMock.mockReset();
  });

  it("affiche le formulaire de demande d'accès", () => {
    renderPage();
    expect(screen.getByText("Demande d'accès")).toBeInTheDocument();
    expect(screen.getByLabelText(/adresse e-mail/i)).toBeInTheDocument();
  });

  it("rejette une adresse e-mail invalide sans appeler l'API", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/adresse e-mail/i), {
      target: { value: 'pas-un-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: /demander l'accès/i }));

    expect(await screen.findByText('Adresse e-mail invalide.')).toBeInTheDocument();
    expect(submitMock).not.toHaveBeenCalled();
  });

  it('soumet la demande et affiche la confirmation', async () => {
    submitMock.mockResolvedValue({ id: 'req-1' });
    renderPage();

    fireEvent.change(screen.getByLabelText(/adresse e-mail/i), {
      target: { value: 'demo@aspen.dev' },
    });
    fireEvent.click(screen.getByRole('button', { name: /demander l'accès/i }));

    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith({ email: 'demo@aspen.dev', message: undefined }),
    );
    expect(await screen.findByText(/votre demande a été envoyée/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /demander l'accès/i })).not.toBeInTheDocument();
  });

  it('affiche une erreur générique avec référence si l\u2019API échoue', async () => {
    submitMock.mockRejectedValue(new ApiError('boom', 500, { correlationId: 'corr-123' }));
    renderPage();

    fireEvent.change(screen.getByLabelText(/adresse e-mail/i), {
      target: { value: 'demo@aspen.dev' },
    });
    fireEvent.click(screen.getByRole('button', { name: /demander l'accès/i }));

    expect(await screen.findByText(/impossible d'envoyer la demande/i)).toBeInTheDocument();
    expect(screen.getByText(/corr-123/)).toBeInTheDocument();
  });

  it('affiche le motif de blocage via ?reason=', () => {
    renderPage('/access-request?reason=SUSPENDED');
    expect(screen.getByText(/votre compte est suspendu/i)).toBeInTheDocument();
  });
});
