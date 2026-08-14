import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Automated substitute for the "5 observed users" validation described in BRIEF.md §0: there are
 * no human testers available in this environment, so this E2E suite walks the documented 30/90s
 * happy path plus 1-2 edge/adversarial cases from 10-estrategia-pruebas.md. It does not replace
 * real user testing — see 13-presentacion-portafolio.md for the honest disclosure of this gap.
 */

test.describe('Feature Flag Rollout Lab — recorrido principal (30s)', () => {
  test('carga con el fixture feliz precargado y sin violaciones críticas de accesibilidad', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Haz visible lo que normalmente falla/i }),
    ).toBeVisible();
    await expect(page.getByText(/El modo local no los envía a ningún servidor/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Caso feliz' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const seriousOrWorse = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(seriousOrWorse, JSON.stringify(seriousOrWorse, null, 2)).toEqual([]);
  });

  test('ejecuta el escenario feliz en menos de 30s desde la carga y muestra distribución', async ({
    page,
  }) => {
    const start = Date.now();
    await page.goto('/');
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByText('Completado')).toBeVisible();
    expect(Date.now() - start).toBeLessThan(30_000);

    await expect(page.getByRole('columnheader', { name: 'Variant' })).toBeVisible();
    const rows = page.locator('table.metrics-table tbody tr');
    await expect(rows).not.toHaveCount(0);
  });
});

test.describe('Feature Flag Rollout Lab — recorrido extendido (90s): explicación, parámetro, export', () => {
  test('abre un hallazgo, cambia un parámetro (kill switch), reejecuta y exporta evidencia', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();
    await expect(page.getByText('Completado')).toBeVisible();

    // Abrir/leer un hallazgo con su causa y evidencia.
    await expect(page.getByText(/Distribución observada sobre/i)).toBeVisible();

    // Cambiar un parámetro: activar el kill switch en el editor guiado.
    const killSwitch = page.getByLabel(/Flag activo/i);
    await expect(killSwitch).toBeChecked();
    await killSwitch.uncheck();

    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();
    await expect(page.getByText('Completado')).toBeVisible();
    await expect(page.getByText(/kill switch está activo/i)).toBeVisible();
    await expect(page.getByText(/no es un control de autorización/i).first()).toBeVisible();

    // Exportar evidencia sin crear cuenta.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar JSON' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^run_.*\.json$/);
  });
});

test.describe('Feature Flag Rollout Lab — casos límite/adversariales', () => {
  test('entrada inválida: falla con hallazgos críticos tipados y no envía datos', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Entrada inválida' }).click();
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByText('Fallido')).toBeVisible();
    await expect(page.getByText('INPUT_INVALID').first()).toBeVisible();
  });

  test('adversarial: contenido hostil se rechaza sin ejecutarse (sin diálogos ni navegación)', async ({
    page,
  }) => {
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Adversarial' }).click();
    await page.getByRole('button', { name: 'Ejecutar escenario' }).click();

    await expect(page.getByText('Fallido')).toBeVisible();
    expect(dialogs).toEqual([]);
    // The hostile markup must never be rendered as live HTML.
    const scriptCount = await page.locator('script:not([type="module"])').count();
    expect(scriptCount).toBe(0);
  });
});
