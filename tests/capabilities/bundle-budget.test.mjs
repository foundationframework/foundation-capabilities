// @ottili/foundation-capabilities — the bundle budget of the capability surface.
//
// Every entry point of the surface is bundled on its own, exactly as a consumer who imports
// that subpath would receive it, and the result is weighed. The budget is the measurement
// plus fifteen per cent: the margin covers a legitimate change, it does not cover a
// regression, and it is not a target to grow into.
//
// The measurement is the esbuild metafile, so a budget that is suddenly exceeded can be
// traced to the file that caused it instead of to "the bundle".

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureEntryPoint } from './support/bundle.mjs';
import { ENTRY_POINTS } from './support/toolchain.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUDGETS = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'tests/capabilities/budgets.json'), 'utf8'));

/**
 * How far the live measurement may sit away from the recorded one.
 *
 * The bundler is deterministic, so the same source weighs the same on every machine. The
 * margin only absorbs a different bundler version, not a change of the surface: a bundle
 * that really grew must be re-recorded on purpose.
 */
const DRIFT_TOLERANCE = 0.02;

test('every entry point of the surface has a recorded budget', () => {
  for (const entry of ENTRY_POINTS) {
    const budget = BUDGETS.bundle[entry.file];
    assert.ok(budget, `${entry.file} has no recorded bundle budget`);
    assert.equal(budget.subpath, entry.subpath);
    assert.ok(budget.budgetBytes > 0);
  }
});

test('every recorded budget is the measurement plus fifteen per cent', () => {
  const factor = BUDGETS.budgetFactor;
  assert.equal(factor, 1.15, 'the budget factor of this surface is fifteen per cent');
  for (const [file, budget] of Object.entries(BUDGETS.bundle)) {
    const floor = budget.minifiedBytes * factor;
    assert.ok(
      budget.budgetBytes >= floor,
      `${file}: the budget ${budget.budgetBytes} is below the measured ${budget.minifiedBytes} plus ${(factor - 1) * 100} %`,
    );
    assert.ok(
      budget.budgetBytes - floor <= 100,
      `${file}: the budget ${budget.budgetBytes} is more than the rounding of ${floor} above the measured size`,
    );
  }
});

test('every entry point stays inside its bundle budget', async () => {
  for (const entry of ENTRY_POINTS) {
    const budget = BUDGETS.bundle[entry.file];
    const measurement = await measureEntryPoint({ ...entry, root: PACKAGE_ROOT });
    assert.ok(
      measurement.bytes <= budget.budgetBytes,
      `${entry.file} bundles to ${measurement.bytes} bytes, the budget is ${budget.budgetBytes} bytes ` +
        `(measured ${budget.minifiedBytes} bytes plus ${(BUDGETS.budgetFactor - 1) * 100} %). ` +
        `The largest inputs are: ${measurement.inputs.slice(0, 3).map((input) => input.file).join(', ')}.`,
    );
  }
});

test('the recorded measurement still describes the surface', async () => {
  for (const entry of ENTRY_POINTS) {
    const budget = BUDGETS.bundle[entry.file];
    const measurement = await measureEntryPoint({ ...entry, root: PACKAGE_ROOT });
    const drift = Math.abs(measurement.bytes - budget.minifiedBytes) / budget.minifiedBytes;
    assert.ok(
      drift <= DRIFT_TOLERANCE,
      `${entry.file} bundles to ${measurement.bytes} bytes while the record says ` +
        `${budget.minifiedBytes} bytes, ${Math.round(drift * 1000) / 10} % apart. ` +
        'Run "node tests/capabilities/measure.mjs --update" and commit the result.',
    );
  }
});

test('the capability surface drags no framework into a bundle', async () => {
  for (const entry of ENTRY_POINTS) {
    const measurement = await measureEntryPoint({ ...entry, root: PACKAGE_ROOT });
    const frameworks = measurement.inputs.filter((input) =>
      /node_modules[\\/](react|react-dom|vue|svelte|preact)[\\/]/.test(input.file),
    );
    assert.deepEqual(
      frameworks,
      [],
      `${entry.file} pulls a framework in: ${frameworks.map((input) => input.file).join(', ')}`,
    );
  }
});
