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
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type MembershipStatus,
  type ProjectMembership,
  addProjectMember,
  listProjectMembers,
  removeProjectMember,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';

const STATUS_COLORS: Record<MembershipStatus, 'success' | 'warning' | 'default'> = {
  ACTIVE: 'success',
  SUSPENDED: 'warning',
  REMOVED: 'default',
};

interface ProjectMembersSectionProps {
  projectId: string;
}

// Section « membres du projet » : liste, ajout (userId + rôle) et retrait.
// Les droits fins restent côté backend (SEC-02) — l'UI ne fait que refléter.
const ProjectMembersSection = ({ projectId }: ProjectMembersSectionProps) => {
  const { state, reload } = useApiResource<Page<ProjectMembership>>(
    () => listProjectMembers(projectId, { page: 0, size: 100 }),
    [projectId],
  );
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'error' | 'success'; text: string } | null>(
    null,
  );

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await addProjectMember(projectId, { userId: userId.trim(), role: role.trim() || 'MEMBER' });
      setUserId('');
      setMessage({ severity: 'success', text: 'Membre ajouté.' });
      reload();
    } catch (error) {
      setMessage({
        severity: 'error',
        text:
          error instanceof ApiError && error.isConflict
            ? 'Ce membre existe déjà dans le projet.'
            : error instanceof ApiError && error.isForbidden
              ? 'Vous n’avez pas les droits pour gérer les membres.'
              : 'L’ajout du membre a échoué.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (membership: ProjectMembership) => {
    setBusy(true);
    setMessage(null);
    try {
      await removeProjectMember(projectId, membership.id);
      setMessage({ severity: 'success', text: 'Membre retiré.' });
      reload();
    } catch {
      setMessage({ severity: 'error', text: 'Le retrait du membre a échoué.' });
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
        <TextField
          size="small"
          label="Rôle"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          sx={{ flex: 1 }}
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
                <TableCell>Rôle</TableCell>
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
                  <TableCell>{member.role}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={member.status}
                      color={STATUS_COLORS[member.status]}
                    />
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

export default ProjectMembersSection;
