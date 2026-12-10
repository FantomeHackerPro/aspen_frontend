import { expect, test } from '@playwright/test';

// Smoke tests du shell applicatif. L'auth OIDC n'étant pas configurée en test,
// /app redirige vers /login (RequireAuth).

test('la page de login affiche le déclencheur OIDC', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Se connecter avec Keycloak', exact: true }),
  ).toBeVisible();
});

test('une route protégée redirige vers /login sans session', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
});

test('la page 404 est accessible', async ({ page }) => {
  await page.goto('/404');
  await expect(page.locator('body')).toBeVisible();
});
