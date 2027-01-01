// @ottili/foundation-capabilities — the browser suite of the capability surface.
//
// Three things are proved here, in a real browser and against the published module:
//
//   1. axe-core finds no serious and no critical violation in any state of the surface, in
//      forced colours and with reduced motion.
//   2. Two hundred mount/unmount cycles leave no listener and no observer behind, and the
//      heap does not grow.
//   3. The largest supported list renders within the recorded budget.
//
// The suite drives a real Chromium through a real page. A harness that only exists in a
// string is not what a person uses.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleHarness } from './support/bundle.mjs';
import { loadPlaywright, resolveAxeSource, resolveChromiumExecutable } from './support/toolchain.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUDGETS = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'tests/capabilities/budgets.json'), 'utf8'));

const PAGE = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <title>Capability surface — measurement harness</title>
  </head>
  <body>
    <main>
      <h1>Capability surface</h1>
      <div id="sandbox"></div>
    </main>
    <script src="./harness.js"></script>
  </body>
</html>
`;

let browser;
let page;
let workdir;
let states;

before(async () => {
  const { chromium } = loadPlaywright();
  workdir = mkdtempSync(join(tmpdir(), 'ottili-capability-'));
  await bundleHarness(PACKAGE_ROOT, join(workdir, 'harness.js'));
  writeFileSync(join(workdir, 'harness.html'), PAGE, 'utf8');
  browser = await chromium.launch({
    executablePath: resolveChromiumExecutable(),
    args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'],
  });
  page = await browser.newPage();
  await page.goto(`file://${join(workdir, 'harness.html')}`);
  await page.addScriptTag({ content: readFileSync(resolveAxeSource(), 'utf8') });
  states = await page.evaluate(() => globalThis.__capabilityHarness.states);
});

after(async () => {
  if (browser) await browser.close();
  if (workdir) rmSync(workdir, { recursive: true, force: true });
});

async function runAxe() {
  return page.evaluate(async () => {
    const result = await globalThis.axe.run(globalThis.document, {
      resultTypes: ['violations'],
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.length,
      targets: violation.nodes.map((node) => node.target.join(' ')),
    }));
  });
}

function serious(violations) {
  return violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
}

test('the harness renders every state the contract knows', async () => {
  assert.ok(states.length >= 23, `expected the whole state table, got ${states.length} states`);
  for (const state of states) {
    const rendered = await page.evaluate((id) => globalThis.__capabilityHarness.renderState(id), state);
    assert.equal(rendered.id, state);
    assert.ok(rendered.html.length > 0, `state ${state} rendered nothing`);
  }
});

test('axe finds no serious or critical violation in any state', async () => {
  const findings = [];
  for (const state of states) {
    await page.evaluate((id) => globalThis.__capabilityHarness.renderState(id), state);
    const violations = serious(await runAxe());
    for (const violation of violations) {
      findings.push(`${state}: ${violation.id} (${violation.impact}) ${violation.targets.join(' | ')}`);
    }
  }
  assert.deepEqual(findings, [], `accessibility findings:\n${findings.join('\n')}`);
});

test('axe finds no serious or critical violation in forced colours', async () => {
  await page.emulateMedia({ forcedColors: 'active' });
  const findings = [];
  for (const state of states) {
    await page.evaluate((id) => globalThis.__capabilityHarness.renderState(id), state);
    const violations = serious(await runAxe());
    for (const violation of violations) {
      findings.push(`${state}: ${violation.id} (${violation.impact}) ${violation.targets.join(' | ')}`);
    }
  }
  await page.emulateMedia({ forcedColors: null });
  assert.deepEqual(findings, [], `forced-colours findings:\n${findings.join('\n')}`);
});

test('axe finds no serious or critical violation with reduced motion', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const findings = [];
  for (const state of states) {
    await page.evaluate((id) => globalThis.__capabilityHarness.renderState(id), state);
    const violations = serious(await runAxe());
    for (const violation of violations) {
      findings.push(`${state}: ${violation.id} (${violation.impact}) ${violation.targets.join(' | ')}`);
    }
  }
  await page.emulateMedia({ reducedMotion: null });
  assert.deepEqual(findings, [], `reduced-motion findings:\n${findings.join('\n')}`);
});

test('two hundred mount/unmount cycles leave no registration and no memory behind', async () => {
  const result = await page.evaluate(
    (count) => globalThis.__capabilityHarness.cycle(count),
    BUDGETS.memory.cycles,
  );
  assert.equal(result.liveAfter, 0, `a view kept ${result.liveAfter} listener(s) or observer(s) alive`);
  assert.equal(result.liveBefore, 0, 'the harness started with a registration it does not own');
  assert.ok(
    result.peakLive > 0,
    'the cycle registered nothing at all, so the check above would pass without proving anything',
  );
  assert.ok(
    result.heapGrowthBytes <= BUDGETS.memory.budgetHeapGrowthBytes,
    `the heap grew by ${result.heapGrowthBytes} bytes over ${result.count} cycles ` +
      `(budget ${BUDGETS.memory.budgetHeapGrowthBytes})`,
  );
});

test('the largest supported list renders within the render budget', async () => {
  const result = await page.evaluate(
    (count) => globalThis.__capabilityHarness.renderRows(count),
    BUDGETS.render.rows,
  );
  assert.equal(result.count, BUDGETS.render.rows);
  assert.ok(result.nodes > 0, 'the list rendered no nodes');
  assert.ok(
    result.durationMs <= BUDGETS.render.budgetMs,
    `rendering ${result.count} rows took ${result.durationMs.toFixed(1)} ms ` +
      `(budget ${BUDGETS.render.budgetMs} ms)`,
  );
});
