import { type HttpClient, createHttpClient } from 'services/http';

const baseUrl = import.meta.env.VITE_PROJECT_API_BASE_URL as string | undefined;

export const projectManagementConfigured = Boolean(baseUrl);

// Contrat à confirmer avec l'OpenAPI Project Management Service (Q-04).
export const projectManagementClient: HttpClient | null = baseUrl
  ? createHttpClient(baseUrl)
  : null;
