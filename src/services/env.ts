// Configuration publique du frontend, lue et validée au démarrage.
// Aucune de ces valeurs n'est secrète : les variables `VITE_*` sont embarquées
// dans le bundle (SEC-37, AUR-NFR-003, AGENTS 2).

export interface ServiceEndpoints {
  identity?: string;
  security?: string;
  projectManagement?: string;
}

export interface ConfigIssue {
  variable: string;
  message: string;
}

/**
 * Normalise une URL de service : n'accepte que http(s) et conserve l'origine
 * seule. Les chemins (`/api/v1/...`) sont portés par les clients de service, car
 * le client HTTP résout les chemins de façon absolue depuis la racine du domaine.
 */
function normalizeBaseUrl(
  variable: string,
  raw: string | undefined,
  issues: ConfigIssue[],
): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    issues.push({ variable, message: 'URL invalide' });
    return undefined;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    issues.push({ variable, message: 'protocole non supporté (http/https attendu)' });
    return undefined;
  }

  if (url.pathname !== '/' && url.pathname !== '') {
    issues.push({
      variable,
      message: 'un chemin a été fourni : seule l’origine est prise en compte',
    });
  }

  return url.origin;
}

/** Valide les variables d'environnement et renvoie les anomalies détectées. */
export function resolveConfig(source: ImportMetaEnv = import.meta.env): {
  endpoints: ServiceEndpoints;
  issues: ConfigIssue[];
} {
  const issues: ConfigIssue[] = [];
  const endpoints: ServiceEndpoints = {
    identity: normalizeBaseUrl(
      'VITE_IDENTITY_API_BASE_URL',
      source.VITE_IDENTITY_API_BASE_URL,
      issues,
    ),
    security: normalizeBaseUrl(
      'VITE_SECURITY_API_BASE_URL',
      source.VITE_SECURITY_API_BASE_URL,
      issues,
    ),
    projectManagement: normalizeBaseUrl(
      'VITE_PROJECT_API_BASE_URL',
      source.VITE_PROJECT_API_BASE_URL,
      issues,
    ),
  };
  return { endpoints, issues };
}

const resolved = resolveConfig();

/** Origines des API backend, sans chemin. `undefined` = service non configuré. */
export const serviceEndpoints: ServiceEndpoints = resolved.endpoints;

/**
 * Journalise l'état de la configuration au démarrage (console, jamais l'UI).
 * Signale les variables invalides et les services non configurés sans faire
 * échouer l'application (les écrans concernés afficheront un état d'indisponibilité).
 */
export function logConfigDiagnostics(): void {
  for (const issue of resolved.issues) {
    console.warn(`[config] ${issue.variable} : ${issue.message}.`);
  }
  if (import.meta.env.DEV) {
    const missing = Object.entries(serviceEndpoints)
      .filter(([, url]) => !url)
      .map(([key]) => key);
    if (missing.length > 0) {
      console.warn(
        `[config] API backend non configurées : ${missing.join(', ')}. ` +
          'Renseignez VITE_*_API_BASE_URL dans .env.',
      );
    }
  }
}
