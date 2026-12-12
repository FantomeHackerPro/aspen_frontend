import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type InvitationStatus,
  type OrganizationInvitation,
  acceptOrganizationInvitation,
  createOrganizationInvitation,
  declineOrganizationInvitation,
  listOrganizationInvitations,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';

const STATUS_COLORS: Record<InvitationStatus, 'warning' | 'success' | 'error' | 'default'> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  DECLINED: 'error',
  EXPIRED: 'default',
};

interface OrganizationInvitationsSectionProps {
  organizationId: string;
}

// Invitations : création (userId ou email), acceptation/déclinaison des PENDING.
const OrganizationInvitationsSection = ({
  organizationId,
}: OrganizationInvitationsSectionProps) => {
  const { state, reload } = useApiResource<Page<OrganizationInvitation>>(
    () => listOrganizationInvitations(organizationId, { page: 0, size: 100 }),
    [organizationId],
  );
  const [inviteeUserId, setInviteeUserId] = useState('');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'error' | 'success'; text: string } | null>(
    null,
  );

  const reportError = (error: unknown, fallback: string) => {
    setMessage({
      severity: 'error',
      text:
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour gérer les invitations.'
          : fallback,
    });
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!inviteeUserId.trim() && !inviteeEmail.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      // `inviteeUserId` est requis par le contrat ; chaîne vide si seule
      // l'adresse e-mail est fournie (le backend tranche, SEC-30).
      await createOrganizationInvitation(organizationId, {
        inviteeUserId: inviteeUserId.trim(),
        inviteeEmail: inviteeEmail.trim() || undefined,
      });
      setInviteeUserId('');
      setInviteeEmail('');
      setMessage({ severity: 'success', text: 'Invitation envoyée.' });
      reload();
    } catch (error) {
      reportError(error, 'L’invitation a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (
    invitation: OrganizationInvitation,
    action: 'accept' | 'decline',
  ) => {
    setBusy(true);
    setMessage(null);
    try {
      if (action === 'accept') {
        await acceptOrganizationInvitation(organizationId, invitation.id);
      } else {
        await declineOrganizationInvitation(organizationId, invitation.id);
      }
      setMessage({
        severity: 'success',
        text: action === 'accept' ? 'Invitation acceptée.' : 'Invitation déclinée.',
      });
      reload();
    } catch (error) {
      reportError(error, "Le traitement de l'invitation a échoué.");
    } finally {
      setBusy(false);
    }
  };

  const invitations = state.status === 'ready' ? state.data.items : [];

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Invitations</Typography>
      {message ? <Alert severity={message.severity}>{message.text}</Alert> : null}
      <Stack
        component="form"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        onSubmit={handleCreate}
      >
        <TextField
          size="small"
          label="Identifiant utilisateur"
          value={inviteeUserId}
          onChange={(event) => setInviteeUserId(event.target.value)}
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          label="Ou e-mail"
          type="email"
          value={inviteeEmail}
          onChange={(event) => setInviteeEmail(event.target.value)}
          sx={{ flex: 1 }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={busy || (!inviteeUserId.trim() && !inviteeEmail.trim())}
        >
          Inviter
        </Button>
      </Stack>
      {state.status === 'loading' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Chargement des invitations…
        </Typography>
      ) : state.status === 'error' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          La liste des invitations n’a pas pu être chargée.
        </Typography>
      ) : invitations.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Aucune invitation.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Invité</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell>Expire le</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {invitations.map((invitation) => (
                <TableRow key={invitation.id}>
                  <TableCell sx={{ fontSize: 12 }}>
                    {invitation.inviteeEmail || invitation.inviteeUserId || '—'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={invitation.status}
                      color={STATUS_COLORS[invitation.status]}
                    />
                  </TableCell>
                  <TableCell>{dayjs(invitation.expiresAt).format('DD/MM/YYYY HH:mm')}</TableCell>
                  <TableCell align="right">
                    {invitation.status === 'PENDING' ? (
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Accepter">
                          <span>
                            <IconButton
                              size="small"
                              color="success"
                              disabled={busy}
                              onClick={() => void handleRespond(invitation, 'accept')}
                            >
                              <IconifyIcon icon="material-symbols:check" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Décliner">
                          <span>
                            <IconButton
                              size="small"
                              color="error"
                              disabled={busy}
                              onClick={() => void handleRespond(invitation, 'decline')}
                            >
                              <IconifyIcon icon="material-symbols:close" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
};

export default OrganizationInvitationsSection;
