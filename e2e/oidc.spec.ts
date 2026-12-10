import { expect, test } from '@playwright/test';

// E2E OIDC contre le realm Keycloak local (docker compose up -d keycloak).
// Auto-skippé si le realm ne répond pas — la CI n'héberge pas de Keycloak.
// Identifiants : keycloak/aspen-realm.json (demo / Demo1234!, surchargeables
// via E2E_KC_USER / E2E_KC_PASS).

const KC_USER = process.env.E2E_KC_USER ?? 'demo';
const KC_PASS = process.env.E2E_KC_PASS ?? 'Demo1234!';
const ISSUER_DISCOVERY = 'http://localhost:8080/realms/aspen/.well-known/openid-configuration';

let keycloakUp = false;

test.beforeAll(async ({ request }) => {
  try {
    const res = await request.get(ISSUER_DISCOVERY);
    keycloakUp = res.ok();
  } catch {
    keycloakUp = false;
  }
});

test.beforeEach(() => {
  test.skip(!keycloakUp, 'Realm Keycloak local non démarré (docker compose up -d keycloak)');
  test.setTimeout(60_000);
});

test('login OIDC complet : /app → Keycloak → callback → /app', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

  await page.getByRole('button', { name: 'Se connecter avec Keycloak', exact: true }).click();
  await page.waitForURL('**/realms/aspen/protocol/openid-connect/auth**');

  await page.locator('input[name="username"]').fill(KC_USER);
  await page.locator('input[name="password"]').fill(KC_PASS);
  await page.locator('#kc-login, button[type="submit"]').first().click();

  // Callback OIDC → retour sur l'app authentifiée.
  await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });
  await expect(page).not.toHaveURL(/\/login/);
});

test('login classique (grant password) : /login → /app', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(KC_USER);
  await page.getByLabel(/mot de passe/i).fill(KC_PASS);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();

  // Direct Access Grants → session en mémoire → espace authentifié.
  await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });
  await expect(page).not.toHaveURL(/\/login/);
});

test('logout OIDC : session terminée côté Keycloak puis retour /login', async ({ page }) => {
  // Login programmatique via le parcours UI.
  await page.goto('/login');
  await page.getByRole('button', { name: 'Se connecter avec Keycloak', exact: true }).click();
  await page.waitForURL('**/realms/aspen/protocol/openid-connect/auth**');
  await page.locator('input[name="username"]').fill(KC_USER);
  await page.locator('input[name="password"]').fill(KC_PASS);
  await page.locator('#kc-login, button[type="submit"]').first().click();
  await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });

  // Ouverture du menu profil (avatar MUI, sans <img>) puis déconnexion.
  await page.locator('.action-items button:has(.MuiAvatar-root)').click();
  await page.getByRole('menuitem', { name: /déconnexion/i }).click();

  // End-session Keycloak → post_logout_redirect_uri = /login.
  await page.waitForURL(/localhost:\d+\/login/, { timeout: 30_000 });
});
