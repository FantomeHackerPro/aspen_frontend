import { useCallback, useRef, useState } from 'react';
import { useId } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { DataGrid, type GridColDef, type GridPaginationModel } from '@mui/x-data-grid';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type ProfileFile,
  type ProfileFileCategory,
  type ProfileFileStatus,
  completeFileUpload,
  deleteMyFile,
  getMyFileDownload,
  identityConfigured,
  initiateFileUpload,
  listMyFiles,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';
import DataGridPagination from 'components/pagination/DataGridPagination';

const FILE_CATEGORIES: readonly ProfileFileCategory[] = [
  'AVATAR',
  'CERTIFICATION_PROOF',
  'EDUCATION_PROOF',
  'RESUME',
  'OTHER',
];

const FILE_CATEGORY_LABELS: Record<ProfileFileCategory, string> = {
  AVATAR: 'Avatar',
  CERTIFICATION_PROOF: 'Justificatif de certification',
  EDUCATION_PROOF: 'Justificatif de formation',
  RESUME: 'CV',
  OTHER: 'Autre',
};

const FILE_STATUS_COLORS: Record<ProfileFileStatus, 'default' | 'info' | 'success' | 'error'> = {
  INITIATED: 'info',
  UPLOADED: 'info',
  VERIFIED: 'success',
  AVAILABLE: 'success',
  REJECTED: 'error',
  DELETED: 'default',
  FAILED: 'error',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const formatSize = (bytes?: number | null) =>
  bytes == null ? '—' : `${(bytes / 1024).toFixed(0)} Ko`;

// Section « Fichiers » : CV, justificatifs, avatar… Upload en 3 temps
// (initiation → PUT présigné → finalisation), téléchargement par URL présignée.
const FilesSection = () => {
  const [pagination, setPagination] = useState<GridPaginationModel>({ page: 0, pageSize: 10 });
  const [categoryFilter, setCategoryFilter] = useState('');
  const [uploadCategory, setUploadCategory] = useState<ProfileFileCategory>('RESUME');
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; text: string } | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputId = useId();

  const query = {
    page: pagination.page,
    size: pagination.pageSize,
    category: (categoryFilter || undefined) as ProfileFileCategory | undefined,
  };

  const files = useApiResource<Page<ProfileFile>>(
    () => (identityConfigured ? listMyFiles(query) : Promise.reject(new Error('unconfigured'))),
    [query.page, query.size, query.category],
  );

  const handlePaginationChange = useCallback((model: GridPaginationModel) => {
    setPagination({ page: model.page, pageSize: model.pageSize });
  }, []);

  const handleUpload = useCallback(
    async (file: File) => {
      if (file.size > MAX_UPLOAD_BYTES) {
        setFeedback({ severity: 'error', text: 'Fichier trop volumineux (max 10 Mo).' });
        return;
      }
      setUploading(true);
      setFeedback(null);
      try {
        const init = await initiateFileUpload({
          category: uploadCategory,
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        });
        const putResponse = await fetch(init.uploadUrl, {
          method: 'PUT',
          headers: init.requiredHeaders ?? {
            'Content-Type': file.type || 'application/octet-stream',
          },
          body: file,
        });
        if (!putResponse.ok) {
          throw new Error('upload_failed');
        }
        await completeFileUpload(init.file.id);
        setFeedback({ severity: 'success', text: `« ${file.name} » téléversé.` });
        files.reload();
      } catch (err) {
        setFeedback({
          severity: 'error',
          text:
            err instanceof ApiError && err.isForbidden
              ? 'Vous n’avez pas les droits pour téléverser ce fichier.'
              : 'Le téléversement a échoué. Réessayez.',
        });
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [uploadCategory, files],
  );

  const handleDownload = useCallback(async (fileId: string) => {
    try {
      const download = await getMyFileDownload(fileId);
      window.open(download.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch {
      setFeedback({ severity: 'error', text: 'Le téléchargement a échoué.' });
    }
  }, []);

  const handleDelete = useCallback(
    async (fileId: string) => {
      try {
        await deleteMyFile(fileId);
        files.reload();
      } catch {
        setFeedback({ severity: 'error', text: 'Le fichier n’a pas pu être supprimé.' });
      }
    },
    [files],
  );

  const columns: GridColDef<ProfileFile>[] = [
    {
      field: 'originalFileName',
      headerName: 'Fichier',
      minWidth: 200,
      flex: 1,
      valueGetter: (_value, row) => row.originalFileName ?? row.id,
    },
    {
      field: 'category',
      headerName: 'Catégorie',
      width: 200,
      valueGetter: (_value, row) => FILE_CATEGORY_LABELS[row.category] ?? row.category,
    },
    {
      field: 'status',
      headerName: 'Statut',
      width: 120,
      renderCell: (params) => (
        <Chip
          size="small"
          label={params.row.status}
          color={FILE_STATUS_COLORS[params.row.status] ?? 'default'}
          variant="outlined"
        />
      ),
    },
    {
      field: 'sizeBytes',
      headerName: 'Taille',
      width: 100,
      valueGetter: (_value, row) => formatSize(row.sizeBytes),
    },
    {
      field: 'createdAt',
      headerName: 'Ajouté le',
      width: 150,
      valueFormatter: (value: string) => dayjs(value).format('DD/MM/YYYY'),
    },
    {
      field: 'actions',
      headerName: '',
      width: 110,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <Stack direction="row">
          <IconButton
            size="small"
            aria-label="Télécharger"
            onClick={() => handleDownload(params.row.id)}
          >
            <IconifyIcon icon="material-symbols:download" />
          </IconButton>
          <IconButton
            size="small"
            aria-label="Supprimer"
            onClick={() => handleDelete(params.row.id)}
          >
            <IconifyIcon icon="material-symbols:delete-outline" />
          </IconButton>
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ sm: 'center' }}
        flexWrap="wrap"
      >
        <TextField
          select
          size="small"
          label="Catégorie du fichier"
          value={uploadCategory}
          onChange={(event) => setUploadCategory(event.target.value as ProfileFileCategory)}
          sx={{ minWidth: 240 }}
        >
          {FILE_CATEGORIES.map((value) => (
            <MenuItem key={value} value={value}>
              {FILE_CATEGORY_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <input
          id={inputId}
          ref={fileInputRef}
          type="file"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleUpload(file);
          }}
        />
        <Button
          variant="contained"
          size="small"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          startIcon={uploading ? <CircularProgress size={16} /> : undefined}
        >
          {uploading ? 'Téléversement…' : 'Téléverser'}
        </Button>
        <TextField
          select
          size="small"
          label="Filtrer par catégorie"
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setPagination((current) => ({ ...current, page: 0 }));
          }}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">Toutes</MenuItem>
          {FILE_CATEGORIES.map((value) => (
            <MenuItem key={value} value={value}>
              {FILE_CATEGORY_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {feedback ? (
        <Alert severity={feedback.severity} onClose={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      ) : null}
      <Box sx={{ minHeight: 280 }}>
        <AsyncSection
          state={files.state}
          emptyText="Aucun fichier."
          forbiddenText="Vous n’avez pas accès à vos fichiers."
          errorText="Les fichiers n’ont pas pu être chargés."
          onRetry={files.reload}
          isEmpty={(data: Page<ProfileFile>) => data.items.length === 0}
        >
          {(data) => (
            <DataGrid
              rows={data.items}
              columns={columns}
              getRowId={(row) => row.id}
              paginationMode="server"
              rowCount={data.totalElements}
              paginationModel={pagination}
              onPaginationModelChange={handlePaginationChange}
              pageSizeOptions={[5, 10, 20]}
              disableRowSelectionOnClick
              slots={{
                basePagination: (props) => <DataGridPagination showFullPagination {...props} />,
              }}
              sx={{ border: 'none' }}
            />
          )}
        </AsyncSection>
      </Box>
    </Stack>
  );
};

export default FilesSection;
