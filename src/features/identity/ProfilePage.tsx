import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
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
import paths from 'routes/paths';
import { ApiError, type Page } from 'services/http';
import {
  type AccountLifecycleStatus,
  type ProfessionalProfile,
  type ProfessionalProfileUpdateRequest,
  type UserContact,
  type UserIdentity,
  type UserSession,
  addMyContact,
  deleteMyContact,
  getMyCurrentSession,
  getMyIdentity,
  getMyProfessionalProfile,
  getMySessionHistory,
  identityConfigured,
  initiateMyEmailChange,
  listMyContacts,
  listMySessions,
  patchMyProfessionalProfile,
  revokeMyOtherSessions,
  revokeMySession,
  updateMyIdentity,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';

const STATUS_LABELS: Record<AccountLifecycleStatus, string> = {
  PENDING_VERIFICATION: 'Vérification en attente',
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  DISABLED: 'Désactivé',
  DELETED: 'Supprimé',
  ANONYMIZED: 'Anonymisé',
};

const CONTACT_TYPE_LABELS: Record<string, string> = {
  PHONE: 'Téléphone',
  ALTERNATE_EMAIL: 'E-mail secondaire',
};

const SESSION_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  EXPIRED: 'Expirée',
  REVOKED: 'Révoquée',
  UNKNOWN: 'Inconnue',
};

const formatDateTime = (value?: string | null) =>
  value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';

const describeError = (error: unknown, forbidden: string, fallback: string) =>
  error instanceof ApiError && error.isForbidden ? forbidden : fallback;

const ProfilePage = () => {
  const navigate = useNavigate();
  const { state: identityState, reload: reloadIdentity } = useApiResource<UserIdentity | null>(
    async () => (identityConfigured ? getMyIdentity() : null),
    [],
  );
  const { state: contactsState, reload: reloadContacts } = useApiResource<UserContact[] | null>(
    async () => (identityConfigured ? listMyContacts() : null),
    [],
  );
  const { state: sessionsState, reload: reloadSessions } = useApiResource<Page<UserSession> | null>(
    async () => (identityConfigured ? listMySessions({ size: 50 }) : null),
    [],
  );
  const { state: proState, reload: reloadPro } = useApiResource<ProfessionalProfile | null>(
    async () => (identityConfigured ? getMyProfessionalProfile() : null),
    [],
  );
  const { state: currentSessionState } = useApiResource(
    async () => (identityConfigured ? getMyCurrentSession() : null),
    [],
  );
  const { state: historyState } = useApiResource(
    async () => (identityConfigured ? getMySessionHistory({ size: 10 }) : null),
    [],
  );

  const identity = identityState.status === 'ready' ? identityState.data : null;
  const currentSession = currentSessionState.status === 'ready' ? currentSessionState.data : null;
  const history =
    historyState.status === 'ready' && historyState.data ? historyState.data.items : [];

  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [editOpen, setEditOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [identityForm, setIdentityForm] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
  });
  const [newEmail, setNewEmail] = useState('');
  const [proForm, setProForm] = useState({
    headline: '',
    summary: '',
    yearsOfExperience: '',
    city: '',
    country: '',
  });
  const [contactForm, setContactForm] = useState({
    contactType: 'PHONE',
    contactValue: '',
    primary: false,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const openIdentityEdit = () => {
    setIdentityForm({
      firstName: identity?.firstName ?? '',
      lastName: identity?.lastName ?? '',
      phoneNumber: identity?.phoneNumber ?? '',
    });
    setFormError(null);
    setEditOpen(true);
  };

  const handleIdentitySubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await updateMyIdentity({
        firstName: identityForm.firstName,
        lastName: identityForm.lastName,
        phoneNumber: identityForm.phoneNumber,
      });
      setEditOpen(false);
      setFeedback({ severity: 'success', text: 'Profil mis à jour.' });
      reloadIdentity();
    } catch (error) {
      setFormError(
        describeError(
          error,
          'Vous n’avez pas les droits pour modifier le profil.',
          'La mise à jour a échoué. Réessayez.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!newEmail.includes('@')) {
      setFormError('Adresse e-mail invalide.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await initiateMyEmailChange({ newEmail });
      setEmailOpen(false);
      setNewEmail('');
      setFeedback({
        severity: 'success',
        text: 'Demande de changement d’e-mail envoyée. Vérifiez votre nouvelle adresse.',
      });
      reloadIdentity();
    } catch (error) {
      setFormError(
        describeError(
          error,
          'Vous n’avez pas les droits pour changer d’e-mail.',
          'La demande a échoué. Réessayez.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openProEdit = () => {
    const pro = proState.status === 'ready' ? proState.data : null;
    setProForm({
      headline: pro?.headline ?? '',
      summary: pro?.summary ?? '',
      yearsOfExperience: pro?.yearsOfExperience != null ? String(pro.yearsOfExperience) : '',
      city: pro?.city ?? '',
      country: pro?.country ?? '',
    });
    setFormError(null);
    setProOpen(true);
  };

  const handleProSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const body: ProfessionalProfileUpdateRequest = {
        headline: proForm.headline,
        summary: proForm.summary,
        city: proForm.city,
        country: proForm.country,
        ...(proForm.yearsOfExperience !== ''
          ? { yearsOfExperience: Number(proForm.yearsOfExperience) }
          : {}),
      };
      await patchMyProfessionalProfile(body);
      setProOpen(false);
      setFeedback({ severity: 'success', text: 'Profil professionnel mis à jour.' });
      reloadPro();
    } catch (error) {
      setFormError(
        describeError(
          error,
          'Vous n’avez pas les droits pour modifier ce profil.',
          'La mise à jour a échoué. Réessayez.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddContact = async (event: FormEvent) => {
    event.preventDefault();
    if (!contactForm.contactValue.trim()) {
      setFormError('La valeur du contact est requise.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await addMyContact({
        contactType: contactForm.contactType as 'PHONE' | 'ALTERNATE_EMAIL',
        contactValue: contactForm.contactValue.trim(),
        primary: contactForm.primary,
      });
      setContactOpen(false);
      setContactForm({ contactType: 'PHONE', contactValue: '', primary: false });
      setFeedback({ severity: 'success', text: 'Contact ajouté.' });
      reloadContacts();
    } catch (error) {
      setFormError(
        describeError(
          error,
          'Vous n’avez pas les droits pour ajouter un contact.',
          'L’ajout a échoué. Réessayez.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteContact = async (contact: UserContact) => {
    try {
      await deleteMyContact(contact.id);
      setFeedback({ severity: 'success', text: 'Contact supprimé.' });
      reloadContacts();
    } catch (error) {
      setFeedback({
        severity: 'error',
        text: describeError(
          error,
          'Vous n’avez pas les droits pour supprimer ce contact.',
          'La suppression a échoué.',
        ),
      });
    }
  };

  const handleRevokeSession = async (session: UserSession) => {
    try {
      await revokeMySession(session.id);
      setFeedback({ severity: 'success', text: 'Session révoquée.' });
      reloadSessions();
    } catch (error) {
      setFeedback({
        severity: 'error',
        text: describeError(
          error,
          'Vous n’avez pas les droits pour révoquer cette session.',
          'La révocation a échoué.',
        ),
      });
    }
  };

  const handleRevokeOthers = async () => {
    try {
      const result = await revokeMyOtherSessions();
      setFeedback({
        severity: 'success',
        text: `${result.revokedCount} session(s) révoquée(s).`,
      });
      reloadSessions();
    } catch (error) {
      setFeedback({
        severity: 'error',
        text: describeError(error, 'Action non autorisée.', 'La révocation a échoué.'),
      });
    }
  };

  if (!identityConfigured) {
    return (
      <Stack spacing={2}>
        <PageHeader
          title="Profil"
          breadcrumb={[
            { label: 'Accueil', url: paths.app },
            { label: 'Profil', active: true },
          ]}
        />
        <FeedbackState
          kind="info"
          title="Identity Service non configuré"
          description="L’API Identity n’est pas configurée pour cet environnement."
        />
      </Stack>
    );
  }

  return (
    <Stack direction="column" spacing={2} sx={{ overflow: 'auto' }}>
      <PageHeader
        title="Profil"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Profil', active: true },
        ]}
      />
      {feedback ? <Alert severity={feedback.severity}>{feedback.text}</Alert> : null}

      {/* Compte */}
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Compte</Typography>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="soft" onClick={openIdentityEdit}>
              Modifier
            </Button>
            <Button
              size="small"
              variant="soft"
              color="primary"
              onClick={() => {
                setFormError(null);
                setEmailOpen(true);
              }}
            >
              Changer d’e-mail
            </Button>
          </Stack>
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        {identityState.status === 'loading' ? (
          <Typography variant="body2" color="text.secondary">
            Chargement…
          </Typography>
        ) : identityState.status === 'error' ? (
          <Alert severity="error">Le profil n’a pas pu être chargé.</Alert>
        ) : identity ? (
          <Stack spacing={0.5}>
            <Typography variant="body1">
              {identity.firstName ?? ''} {identity.lastName ?? ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {identity.email}
              {identity.pendingEmail
                ? ` — changement vers ${identity.pendingEmail} en attente`
                : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {identity.phoneNumber ?? '—'}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Chip
                size="small"
                label={STATUS_LABELS[identity.status]}
                color={identity.status === 'ACTIVE' ? 'success' : 'default'}
              />
              <Chip size="small" variant="outlined" label={identity.accountType} />
            </Stack>
          </Stack>
        ) : null}
      </Paper>

      {/* Profil professionnel */}
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Profil professionnel</Typography>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="soft" onClick={() => navigate(paths.professionalProfile)}>
              Profil complet
            </Button>
            <Button size="small" variant="soft" onClick={openProEdit}>
              Modifier
            </Button>
          </Stack>
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <AsyncSection
          state={proState}
          emptyText="Aucun profil professionnel."
          forbiddenText="Vous n’avez pas les droits pour consulter ce profil."
          errorText="Le profil professionnel n’a pas pu être chargé."
          onRetry={reloadPro}
          isEmpty={(pro) => pro === null}
        >
          {(pro) =>
            pro ? (
              <Stack spacing={0.5}>
                <Typography variant="body1">{pro.headline || '—'}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {[pro.city, pro.country].filter(Boolean).join(', ') || '—'}
                  {pro.yearsOfExperience != null
                    ? ` · ${pro.yearsOfExperience} an(s) d’expérience`
                    : ''}
                </Typography>
                {pro.summary ? (
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {pro.summary}
                  </Typography>
                ) : null}
              </Stack>
            ) : null
          }
        </AsyncSection>
      </Paper>

      {/* Contacts */}
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Contacts</Typography>
          <Button
            size="small"
            variant="contained"
            onClick={() => {
              setFormError(null);
              setContactOpen(true);
            }}
          >
            Ajouter
          </Button>
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <AsyncSection
          state={contactsState}
          emptyText="Aucun contact secondaire."
          forbiddenText="Vous n’avez pas les droits pour consulter les contacts."
          errorText="Les contacts n’ont pas pu être chargés."
          onRetry={reloadContacts}
          isEmpty={(contacts) => contacts === null || contacts.length === 0}
        >
          {(contacts) =>
            contacts ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Type</TableCell>
                      <TableCell>Valeur</TableCell>
                      <TableCell>Vérifié</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {contacts.map((contact) => (
                      <TableRow key={contact.id}>
                        <TableCell>
                          {CONTACT_TYPE_LABELS[contact.contactType] ?? contact.contactType}
                        </TableCell>
                        <TableCell>{contact.contactValue}</TableCell>
                        <TableCell>{contact.verifiedAt ? 'Oui' : 'Non'}</TableCell>
                        <TableCell align="right">
                          <Tooltip title="Supprimer">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => void handleDeleteContact(contact)}
                            >
                              <IconifyIcon icon="material-symbols:delete-outline" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : null
          }
        </AsyncSection>
      </Paper>

      {/* Sessions */}
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Sessions actives</Typography>
          <Button
            size="small"
            variant="soft"
            color="error"
            onClick={() => void handleRevokeOthers()}
          >
            Révoquer les autres sessions
          </Button>
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <AsyncSection
          state={sessionsState}
          emptyText="Aucune session."
          forbiddenText="Vous n’avez pas les droits pour consulter les sessions."
          errorText="Les sessions n’ont pas pu être chargées."
          onRetry={reloadSessions}
          isEmpty={(page) => page === null || page.items.length === 0}
        >
          {(page) =>
            page ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Session</TableCell>
                      <TableCell>Appareil</TableCell>
                      <TableCell>IP</TableCell>
                      <TableCell>Dernière activité</TableCell>
                      <TableCell>Statut</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {page.items.map((session) => (
                      <TableRow key={session.id}>
                        <TableCell>
                          {session.id.slice(0, 8)}…
                          {session.current || currentSession?.id === session.id ? (
                            <Chip label="Actuelle" size="small" color="primary" sx={{ ml: 1 }} />
                          ) : null}
                        </TableCell>
                        <TableCell>{session.userAgent ?? '—'}</TableCell>
                        <TableCell>{session.ipAddress ?? '—'}</TableCell>
                        <TableCell>{formatDateTime(session.lastSeenAt)}</TableCell>
                        <TableCell>
                          {SESSION_STATUS_LABELS[session.status] ?? session.status}
                        </TableCell>
                        <TableCell align="right">
                          {session.status === 'ACTIVE' &&
                          !session.current &&
                          currentSession?.id !== session.id ? (
                            <Tooltip title="Révoquer">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => void handleRevokeSession(session)}
                              >
                                <IconifyIcon icon="material-symbols:logout" />
                              </IconButton>
                            </Tooltip>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : null
          }
        </AsyncSection>
        {history.length > 0 ? (
          <Stack sx={{ mt: 2 }}>
            <Typography variant="subtitle2">Historique récent</Typography>
            {history.map((event) => (
              <Typography key={event.id} variant="caption" color="text.secondary">
                {formatDateTime(event.occurredAt)} — {event.eventType ?? '—'} ({event.source ?? '—'}
                )
              </Typography>
            ))}
          </Stack>
        ) : null}
      </Paper>

      {/* Dialogue édition identité */}
      <Dialog
        open={editOpen}
        onClose={submitting ? undefined : () => setEditOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">Modifier le profil</DialogTitle>
        <form onSubmit={handleIdentitySubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                required
                label="Prénom"
                value={identityForm.firstName}
                onChange={(e) => setIdentityForm({ ...identityForm, firstName: e.target.value })}
              />
              <TextField
                required
                label="Nom"
                value={identityForm.lastName}
                onChange={(e) => setIdentityForm({ ...identityForm, lastName: e.target.value })}
              />
              <TextField
                label="Téléphone"
                value={identityForm.phoneNumber}
                onChange={(e) => setIdentityForm({ ...identityForm, phoneNumber: e.target.value })}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="soft"
              color="neutral"
              onClick={() => setEditOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialogue changement d'e-mail */}
      <Dialog
        open={emailOpen}
        onClose={submitting ? undefined : () => setEmailOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">Changer d’adresse e-mail</DialogTitle>
        <form onSubmit={handleEmailSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <Typography variant="body2" color="text.secondary">
                Un e-mail de confirmation sera envoyé à la nouvelle adresse.
              </Typography>
              <TextField
                required
                label="Nouvelle adresse e-mail"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="soft"
              color="neutral"
              onClick={() => setEmailOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Envoi…' : 'Envoyer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialogue profil professionnel */}
      <Dialog
        open={proOpen}
        onClose={submitting ? undefined : () => setProOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">Modifier le profil professionnel</DialogTitle>
        <form onSubmit={handleProSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                label="Titre / accroche"
                value={proForm.headline}
                onChange={(e) => setProForm({ ...proForm, headline: e.target.value })}
              />
              <TextField
                label="Résumé"
                multiline
                minRows={3}
                value={proForm.summary}
                onChange={(e) => setProForm({ ...proForm, summary: e.target.value })}
              />
              <TextField
                label="Années d’expérience"
                type="number"
                value={proForm.yearsOfExperience}
                onChange={(e) => setProForm({ ...proForm, yearsOfExperience: e.target.value })}
              />
              <TextField
                label="Ville"
                value={proForm.city}
                onChange={(e) => setProForm({ ...proForm, city: e.target.value })}
              />
              <TextField
                label="Pays"
                value={proForm.country}
                onChange={(e) => setProForm({ ...proForm, country: e.target.value })}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="soft"
              color="neutral"
              onClick={() => setProOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialogue contact */}
      <Dialog
        open={contactOpen}
        onClose={submitting ? undefined : () => setContactOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">Ajouter un contact</DialogTitle>
        <form onSubmit={handleAddContact}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                select
                required
                label="Type"
                value={contactForm.contactType}
                onChange={(e) => setContactForm({ ...contactForm, contactType: e.target.value })}
              >
                <MenuItem value="PHONE">Téléphone</MenuItem>
                <MenuItem value="ALTERNATE_EMAIL">E-mail secondaire</MenuItem>
              </TextField>
              <TextField
                required
                label="Valeur"
                value={contactForm.contactValue}
                onChange={(e) => setContactForm({ ...contactForm, contactValue: e.target.value })}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="soft"
              color="neutral"
              onClick={() => setContactOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Ajout…' : 'Ajouter'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
};

export default ProfilePage;
