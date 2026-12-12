# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: oidc.spec.ts >> login classique (grant password) : /login → /app
- Location: e2e\oidc.spec.ts:44:1

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: locator.fill: Test timeout of 60000ms exceeded.
Call log:
  - waiting for getByLabel(/email/i)

```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e3]:
    - generic [ref=e5]:
      - link [ref=e7] [cursor=pointer]:
        - /url: /
        - paragraph [ref=e12]: aspen
      - img "auth" [ref=e15]
    - generic [ref=e18]:
      - generic [ref=e20]:
        - heading "Connexion" [level=4] [ref=e21]
        - paragraph [ref=e22]: Accédez à la plateforme via votre compte ASPEN.
      - generic [ref=e24]:
        - button "Se connecter avec Keycloak" [ref=e25] [cursor=pointer]
        - paragraph [ref=e26]:
          - text: Vous n'avez pas de compte ?
          - link "Demander l'accès" [ref=e27] [cursor=pointer]:
            - /url: /access-request
  - button "Customize" [ref=e28] [cursor=pointer]
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | 
  3  | // E2E OIDC contre le realm Keycloak local (docker compose up -d keycloak).
  4  | // Auto-skippé si le realm ne répond pas — la CI n'héberge pas de Keycloak.
  5  | // Identifiants : keycloak/aspen-realm.json (demo / Demo1234!, surchargeables
  6  | // via E2E_KC_USER / E2E_KC_PASS).
  7  | 
  8  | const KC_USER = process.env.E2E_KC_USER ?? 'demo';
  9  | const KC_PASS = process.env.E2E_KC_PASS ?? 'Demo1234!';
  10 | const ISSUER_DISCOVERY = 'http://localhost:8080/realms/aspen/.well-known/openid-configuration';
  11 | 
  12 | let keycloakUp = false;
  13 | 
  14 | test.beforeAll(async ({ request }) => {
  15 |   try {
  16 |     const res = await request.get(ISSUER_DISCOVERY);
  17 |     keycloakUp = res.ok();
  18 |   } catch {
  19 |     keycloakUp = false;
  20 |   }
  21 | });
  22 | 
  23 | test.beforeEach(() => {
  24 |   test.skip(!keycloakUp, 'Realm Keycloak local non démarré (docker compose up -d keycloak)');
  25 |   test.setTimeout(60_000);
  26 | });
  27 | 
  28 | test('login OIDC complet : /app → Keycloak → callback → /app', async ({ page }) => {
  29 |   await page.goto('/app');
  30 |   await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  31 | 
  32 |   await page.getByRole('button', { name: 'Se connecter avec Keycloak', exact: true }).click();
  33 |   await page.waitForURL('**/realms/aspen/protocol/openid-connect/auth**');
  34 | 
  35 |   await page.locator('input[name="username"]').fill(KC_USER);
  36 |   await page.locator('input[name="password"]').fill(KC_PASS);
  37 |   await page.locator('#kc-login, button[type="submit"]').first().click();
  38 | 
  39 |   // Callback OIDC → retour sur l'app authentifiée.
  40 |   await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });
  41 |   await expect(page).not.toHaveURL(/\/login/);
  42 | });
  43 | 
  44 | test('login classique (grant password) : /login → /app', async ({ page }) => {
  45 |   await page.goto('/login');
> 46 |   await page.getByLabel(/email/i).fill(KC_USER);
     |                                   ^ Error: locator.fill: Test timeout of 60000ms exceeded.
  47 |   await page.getByLabel(/mot de passe/i).fill(KC_PASS);
  48 |   await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  49 | 
  50 |   // Direct Access Grants → session en mémoire → espace authentifié.
  51 |   await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });
  52 |   await expect(page).not.toHaveURL(/\/login/);
  53 | });
  54 | 
  55 | test('logout OIDC : session terminée côté Keycloak puis retour /login', async ({ page }) => {
  56 |   // Login programmatique via le parcours UI.
  57 |   await page.goto('/login');
  58 |   await page.getByRole('button', { name: 'Se connecter avec Keycloak', exact: true }).click();
  59 |   await page.waitForURL('**/realms/aspen/protocol/openid-connect/auth**');
  60 |   await page.locator('input[name="username"]').fill(KC_USER);
  61 |   await page.locator('input[name="password"]').fill(KC_PASS);
  62 |   await page.locator('#kc-login, button[type="submit"]').first().click();
  63 |   await page.waitForURL(/localhost:\d+\/app/, { timeout: 30_000 });
  64 | 
  65 |   // Ouverture du menu profil (avatar MUI, sans <img>) puis déconnexion.
  66 |   await page.locator('.action-items button:has(.MuiAvatar-root)').click();
  67 |   await page.getByRole('menuitem', { name: /déconnexion/i }).click();
  68 | 
  69 |   // End-session Keycloak → post_logout_redirect_uri = /login.
  70 |   await page.waitForURL(/localhost:\d+\/login/, { timeout: 30_000 });
  71 | });
  72 | 
```