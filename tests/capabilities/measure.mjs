// @ottili/foundation-capabilities — the repeatable performance measurement.
//
// One command measures everything the performance budgets are made of:
//
//   node tests/capabilities/measure.mjs            print the measurements
//   node tests/capabilities/measure.mjs --update   print them and rewrite budgets.json
//
// The budget of a measurement is the measurement plus fifteen per cent. The margin covers a
// legitimate change; it does not cover a regression, and it is not a target to grow into.
//
// The numbers are measurements of one machine. They are a guard against a silent regression,
// not a promise about the performance of a production host. The render cost in particular
// depends on the machine and on the browser; read the number next to the machine it came from.

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureEntryPoint, bundleHarness } from './support/bundle.mjs';
import { ENTRY_POINTS, loadPlaywright, resolveChromiumExecutable } from './support/toolchain.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUDGET_FILE = join(PACKAGE_ROOT, 'tests/capabilities/budgets.json');
const BUDGET_FACTOR = 1.15;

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

async function measureBundle() {
  const entries = {};
  for (const entry of ENTRY_POINTS) {
    const measurement = await measureEntryPoint({ ...entry, root: PACKAGE_ROOT });
    entries[entry.file] = {
      subpath: entry.subpath,
      minifiedBytes: measurement.bytes,
      inputCount: measurement.inputCount,
      largestInputs: measurement.inputs.slice(0, 3),
    };
  }
  return entries;
}

async function measureBrowser() {
  const { chromium } = loadPlaywright();
  const workdir = mkdtempSync(join(tmpdir(), 'ottili-capability-measure-'));
  try {
    await bundleHarness(PACKAGE_ROOT, join(workdir, 'harness.js'));
    writeFileSync(join(workdir, 'harness.html'), PAGE, 'utf8');
    const browser = await chromium.launch({
      executablePath: resolveChromiumExecutable(),
      args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'],
    });
    const page = await browser.newPage();
    await page.goto(`file://${join(workdir, 'harness.html')}`);
    const rows = 10000;
    const cycles = 200;
    const renderRuns = [];
    for (let run = 0; run < RENDER_RUNS; run += 1) {
      renderRuns.push(
        await page.evaluate((count) => globalThis.__capabilityHarness.renderRows(count), rows),
      );
    }
    const render = renderRuns.reduce((worst, run) =>
      run.durationMs > worst.durationMs ? run : worst,
    );
    const memory = await page.evaluate((count) => globalThis.__capabilityHarness.cycle(count), cycles);
    await browser.close();
    return {
      render: {
        rows,
        durationMs: render.durationMs,
        mountMs: render.mountMs,
        layoutMs: render.layoutMs,
        nodes: render.nodes,
        runs: renderRuns.map((run) => Number(run.durationMs.toFixed(1))),
      },
      memory: {
        cycles,
        heapGrowthBytes: memory.heapGrowthBytes,
        liveAfter: memory.liveAfter,
        peakLive: memory.peakLive,
        cycleDurationMs: memory.durationMs,
      },
    };
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}

const budget = (measured) => Math.ceil((measured * BUDGET_FACTOR) / 100) * 100;
/** The smallest growth a leak of one view per cycle would produce, rounded up. */
const MEMORY_FLOOR_BYTES = 512 * 1024;
/** How often the render measurement is repeated; the worst run sets the budget. */
const RENDER_RUNS = 5;

const bundle = await measureBundle();
const browser = await measureBrowser();
const budgets = {
  budgetFactor: BUDGET_FACTOR,
  bundle: Object.fromEntries(
    Object.entries(bundle).map(([file, entry]) => [
      file,
      { subpath: entry.subpath, minifiedBytes: entry.minifiedBytes, budgetBytes: budget(entry.minifiedBytes) },
    ]),
  ),
  render: {
    rows: browser.render.rows,
    measuredMs: browser.render.durationMs,
    budgetMs: budget(browser.render.durationMs),
  },
  memory: {
    cycles: browser.memory.cycles,
    measuredHeapGrowthBytes: browser.memory.heapGrowthBytes,
    budgetHeapGrowthBytes: Math.max(
      budget(Math.max(browser.memory.heapGrowthBytes, 0)),
      MEMORY_FLOOR_BYTES,
    ),
  },
};

const report = {
  measuredAt: new Date().toISOString(),
  machine: { platform: process.platform, release: process.release.name, cpus: (await import('node:os')).cpus().length },
  bundle,
  browser,
  budgets,
};

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

if (process.argv.includes('--update')) {
  const existing = existsSync(BUDGET_FILE) ? JSON.parse(readFileSync(BUDGET_FILE, 'utf8')) : {};
  const merged = {
    ...existing,
    ...budgets,
    measuredAt: report.measuredAt,
  };
  writeFileSync(BUDGET_FILE, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  process.stdout.write(`budgets written to ${BUDGET_FILE}\n`);
}
