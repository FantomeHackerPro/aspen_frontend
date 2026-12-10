import { describe, expect, it } from 'vitest';
import { resolveConfig } from './env';

const source = (overrides: Partial<Record<string, string>> = {}) =>
  ({
    VITE_IDENTITY_API_BASE_URL: undefined,
    VITE_SECURITY_API_BASE_URL: undefined,
    VITE_PROJECT_API_BASE_URL: undefined,
    ...overrides,
  }) as unknown as ImportMetaEnv;

describe('resolveConfig', () => {
  it('résout chaque URL de service vers son origine', () => {
    const { endpoints, issues } = resolveConfig(
      source({
        VITE_IDENTITY_API_BASE_URL: 'http://localhost:8080',
        VITE_SECURITY_API_BASE_URL: 'http://localhost:8081',
        VITE_PROJECT_API_BASE_URL: 'https://api.example.com',
      }),
    );

    expect(endpoints).toEqual({
      identity: 'http://localhost:8080',
      security: 'http://localhost:8081',
      projectManagement: 'https://api.example.com',
    });
    expect(issues).toHaveLength(0);
  });

  it('conserve l’origine seule et signale un chemin superflu', () => {
    const { endpoints, issues } = resolveConfig(
      source({ VITE_IDENTITY_API_BASE_URL: 'http://localhost:8080/api/v1' }),
    );

    expect(endpoints.identity).toBe('http://localhost:8080');
    expect(issues).toEqual([
      { variable: 'VITE_IDENTITY_API_BASE_URL', message: expect.stringContaining('chemin') },
    ]);
  });

  it('ignore les variables absentes ou vides', () => {
    const { endpoints, issues } = resolveConfig(source({ VITE_SECURITY_API_BASE_URL: '   ' }));
    expect(endpoints.identity).toBeUndefined();
    expect(endpoints.security).toBeUndefined();
    expect(issues).toHaveLength(0);
  });

  it('signale une URL invalide', () => {
    const { endpoints, issues } = resolveConfig(
      source({ VITE_PROJECT_API_BASE_URL: 'pas-une-url' }),
    );
    expect(endpoints.projectManagement).toBeUndefined();
    expect(issues[0]?.variable).toBe('VITE_PROJECT_API_BASE_URL');
  });

  it('refuse un protocole non http(s)', () => {
    const { endpoints, issues } = resolveConfig(
      source({ VITE_IDENTITY_API_BASE_URL: 'ftp://localhost:8080' }),
    );
    expect(endpoints.identity).toBeUndefined();
    expect(issues[0]?.message).toContain('protocole');
  });
});
