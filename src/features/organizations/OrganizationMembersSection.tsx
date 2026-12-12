import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  IconButton,
  MenuItem,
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
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type MembershipStatus,
  type OrganizationMembership,
  addOrganizationMember,
  listOrganizationMembers,
  removeOrganizationMember,
  updateOrganizationMember,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';

const MEMBERSHIP_STATUSES: readonly MembershipStatus[] = ['ACTIVE', 'SUSPENDED', 'REMOVED'];

interface OrganizationMembersSectionProps {
  organizationId: string;
}

// Membres d'organisation : liste, ajout, changement de statut, retrait.
const OrganizationMembersSection = ({ organizationId }: OrganizationMembersSectionProps) => {
  const { state, reload } = useApiResource<Page<OrganizationMembership>>(
    () => listOrganizationMembers(organizationId, { page: 0, size: 100 }),
    [organizationId],
  );
  const [userId, setUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'error' | 'success'; text: string } | null>(
    null,
  );

  const reportError = (error: unknown, fallback: string) => {
    setMessage({
      severity: 'error',
      text:
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour gérer les membres.'
          : error instanceof ApiError && error.isConflict
            ? 'Ce membre existe déjà.'
            : fallback,
    });
  };

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await addOrganizationMember(organizationId, { userId: userId.trim() });
      setUserId('');
      setMessage({ severity: 'success', text: 'Membre ajouté.' });
      reload();
    } catch (error) {
      reportError(error, 'L’ajout du membre a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (member: OrganizationMembership, status: MembershipStatus) => {
    setBusy(true);
    setMessage(null);
    try {
      await updateOrganizationMember(organizationId, member.id, { status });
      setMessage({ severity: 'success', text: 'Statut mis à jour.' });
      reload();
    } catch (error) {
      reportError(error, 'La mise à jour du statut a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (member: OrganizationMembership) => {
    setBusy(true);
    setMessage(null);
    try {
      await removeOrganizationMember(organizationId, member.id);
      setMessage({ severity: 'success', text: 'Membre retiré.' });
      reload();
    } catch (error) {
      reportError(error, 'Le retrait du membre a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const members = state.status === 'ready' ? state.data.items : [];

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Membres</Typography>
      {message ? <Alert severity={message.severity}>{message.text}</Alert> : null}
      <Stack
        component="form"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        onSubmit={handleAdd}
      >
        <TextField
          size="small"
          label="Identifiant utilisateur"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          sx={{ flex: 2 }}
        />
        <Button type="submit" variant="contained" disabled={busy || !userId.trim()}>
          Ajouter
        </Button>
      </Stack>
      {state.status === 'loading' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Chargement des membres…
        </Typography>
      ) : state.status === 'error' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          La liste des membres n’a pas pu être chargée.
        </Typography>
      ) : members.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Aucun membre.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Utilisateur</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.id}>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                    {member.userId}
                  </TableCell>
                  <TableCell>
                    <TextField
                      select
                      size="small"
                      value={member.status}
                      disabled={busy}
                      onChange={(event) =>
                        void handleStatusChange(member, event.target.value as MembershipStatus)
                      }
                      sx={{ minWidth: 140 }}
                    >
                      {MEMBERSHIP_STATUSES.map((value) => (
                        <MenuItem key={value} value={value}>
                          {value}
                        </MenuItem>
                      ))}
                    </TextField>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Retirer le membre">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={busy}
                          onClick={() => void handleRemove(member)}
                        >
                          <IconifyIcon icon="material-symbols:person-remove" />
                        </IconButton>
                      </span>
                    </Tooltip>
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

export default OrganizationMembersSection;
