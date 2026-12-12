import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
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
  type OrganizationPermission,
  type OrganizationPermissionCode,
  grantOrganizationPermission,
  listOrganizationPermissions,
  revokeOrganizationPermission,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';

const PERMISSION_CODES: readonly OrganizationPermissionCode[] = [
  'MANAGE_MEMBERS',
  'MANAGE_ORGANIZATION',
];

const PERMISSION_LABELS: Record<OrganizationPermissionCode, string> = {
  MANAGE_MEMBERS: 'Gérer les membres',
  MANAGE_ORGANIZATION: 'Gérer l’organisation',
};

interface OrganizationPermissionsSectionProps {
  organizationId: string;
}

// Permissions déléguées : octroi (adminUserId + code) et révocation.
// Affichage indicatif — le backend reste l'autorité (SEC-02).
const OrganizationPermissionsSection = ({
  organizationId,
}: OrganizationPermissionsSectionProps) => {
  const { state, reload } = useApiResource<Page<OrganizationPermission>>(
    () => listOrganizationPermissions(organizationId, { page: 0, size: 100 }),
    [organizationId],
  );
  const [adminUserId, setAdminUserId] = useState('');
  const [permissionCode, setPermissionCode] =
    useState<OrganizationPermissionCode>('MANAGE_MEMBERS');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'error' | 'success'; text: string } | null>(
    null,
  );

  const handleGrant = async (event: FormEvent) => {
    event.preventDefault();
    if (!adminUserId.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await grantOrganizationPermission(organizationId, {
        adminUserId: adminUserId.trim(),
        permissionCode,
      });
      setAdminUserId('');
      setMessage({ severity: 'success', text: 'Permission accordée.' });
      reload();
    } catch (error) {
      setMessage({
        severity: 'error',
        text:
          error instanceof ApiError && error.isForbidden
            ? 'Vous n’avez pas les droits pour gérer les permissions.'
            : 'L’octroi de la permission a échoué.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (grant: OrganizationPermission) => {
    setBusy(true);
    setMessage(null);
    try {
      await revokeOrganizationPermission(organizationId, grant.id);
      setMessage({ severity: 'success', text: 'Permission révoquée.' });
      reload();
    } catch {
      setMessage({ severity: 'error', text: 'La révocation a échoué.' });
    } finally {
      setBusy(false);
    }
  };

  const permissions = state.status === 'ready' ? state.data.items : [];

  return (
    <Stack spacing={2}>
      <Typography variant="h6">Permissions</Typography>
      {message ? <Alert severity={message.severity}>{message.text}</Alert> : null}
      <Stack
        component="form"
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        onSubmit={handleGrant}
      >
        <TextField
          size="small"
          label="Administrateur (userId)"
          value={adminUserId}
          onChange={(event) => setAdminUserId(event.target.value)}
          sx={{ flex: 2 }}
        />
        <TextField
          select
          size="small"
          label="Permission"
          value={permissionCode}
          onChange={(event) => setPermissionCode(event.target.value as OrganizationPermissionCode)}
          sx={{ flex: 2 }}
        >
          {PERMISSION_CODES.map((code) => (
            <MenuItem key={code} value={code}>
              {PERMISSION_LABELS[code]}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="contained" disabled={busy || !adminUserId.trim()}>
          Accorder
        </Button>
      </Stack>
      {state.status === 'loading' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Chargement des permissions…
        </Typography>
      ) : state.status === 'error' ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          La liste des permissions n’a pas pu être chargée.
        </Typography>
      ) : permissions.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Aucune permission déléguée.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Administrateur</TableCell>
                <TableCell>Permission</TableCell>
                <TableCell>Accordée par</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {permissions.map((grant) => (
                <TableRow key={grant.id}>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                    {grant.adminUserId}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={
                        PERMISSION_LABELS[grant.permissionCode as OrganizationPermissionCode] ??
                        grant.permissionCode
                      }
                    />
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                    {grant.grantedByUserId}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Révoquer">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={busy}
                          onClick={() => void handleRevoke(grant)}
                        >
                          <IconifyIcon icon="material-symbols:remove-moderator" />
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

export default OrganizationPermissionsSection;
