import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Garde-fou KCF-008 / AUR-NFR-004 / SEC-18/SEC-28 : le code d'authentification
// et la couche HTTP ne doivent jamais écrire de tokens dans le stockage navigateur.
// (Les préférences UI non sensibles — thème, sidenav — relèvent d'autres modules
// et restent admises ; on ne scanne que src/auth et src/services.)

const SRC = join(__dirname, '..');
const SCANNED_DIRS = ['auth', join('services', 'http')];

const collectSources = (dir: string): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectSources(full));
    } else if (
      /\.(ts|tsx)$/.test(entry) &&
      !entry.endsWith('.test.ts') &&
      !entry.endsWith('.test.tsx')
    ) {
      files.push(full);
    }
  }
  return files;
};

const FORBIDDEN = [/localStorage/, /sessionStorage/, /indexedDB/];

describe('politique de stockage des tokens (KCF-008)', () => {
  it('aucun accès localStorage/sessionStorage/IndexedDB dans src/auth et src/services/http', () => {
    const offenders: string[] = [];
    for (const rel of SCANNED_DIRS) {
      for (const file of collectSources(join(SRC, rel))) {
        const content = readFileSync(file, 'utf8');
        for (const pattern of FORBIDDEN) {
          if (pattern.test(content)) {
            offenders.push(`${file} correspond à ${pattern}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
