// @ottili/foundation-capabilities — the toolchain of the measurement suites.
//
// The suites need three things the workspace does not declare as dependencies of this package:
// the bundler that measures the entry points, the browser driver that runs the accessibility
// and memory suites, and the browser itself.
//
// The resolution is deliberately explicit and fails loudly. A suite that silently skips itself
// proves nothing, and the truth kit treats a skipped test as a failed gate.

import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..');

/** The places the bundler is looked for, in order. */
const ESBUILD_CANDIDATES = [
  join(REPO_ROOT, 'node_modules', 'esbuild'),
  '/opt/ottili-truth/node_modules/esbuild',
  '/opt/germo/node_modules/esbuild',
];

/** The places the browser driver is looked for, in order. */
const PLAYWRIGHT_CANDIDATES = [
  join(REPO_ROOT, 'apps', 'ottili-foundation-web', 'node_modules', '@playwright', 'test'),
  join(REPO_ROOT, 'node_modules', '@playwright', 'test'),
];

/** Load esbuild, or explain what is missing. */
export function loadEsbuild() {
  for (const candidate of ESBUILD_CANDIDATES) {
    if (!existsSync(candidate)) continue;
    try {
      return require(candidate);
    } catch {
      // A broken installation is treated as a missing one; the next candidate is tried.
    }
  }
  throw new Error(
    'esbuild is not resolvable, so the bundle budget cannot be measured. Install it in the ' +
      `workspace (${ESBUILD_CANDIDATES.join(', ')}) or export OTTILI_ESBUILD_PATH.`,
  );
}

/** Load the browser driver, or explain what is missing. */
export function loadPlaywright() {
  for (const candidate of PLAYWRIGHT_CANDIDATES) {
    if (!existsSync(candidate)) continue;
    try {
      return require(candidate);
    } catch {
      // A broken installation is treated as a missing one; the next candidate is tried.
    }
  }
  throw new Error(
    'the Playwright driver is not resolvable, so the browser suites cannot run. Install it in ' +
      `the workspace (${PLAYWRIGHT_CANDIDATES.join(', ')}).`,
  );
}

/**
 * The newest Chromium the driver can be pointed at.
 *
 * The driver pins a browser revision; the host may carry a newer one. Pointing the driver at
 * the newer binary is what keeps the suite runnable without a download.
 */
export function resolveChromiumExecutable() {
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cache)) {
    throw new Error(`no Playwright browser cache at ${cache}; the browser suites cannot run.`);
  }
  const candidates = [];
  for (const entry of readdirSync(cache)) {
    if (!entry.startsWith('chromium-')) continue;
    for (const relative of [
      ['chrome-linux64', 'chrome'],
      ['chrome-linux', 'chrome'],
      ['chrome-linux64', 'headless_shell'],
    ]) {
      const executable = join(cache, entry, ...relative);
      if (existsSync(executable)) candidates.push(executable);
    }
  }
  if (candidates.length === 0) {
    throw new Error(`no Chromium binary under ${cache}; the browser suites cannot run.`);
  }
  candidates.sort();
  return candidates[candidates.length - 1];
}

/** The axe-core build of the workspace, used by the accessibility suite. */
export function resolveAxeSource() {
  const path = join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js');
  if (!existsSync(path)) {
    throw new Error(`axe-core is not installed at ${path}; the accessibility suite cannot run.`);
  }
  return path;
}

/** The entry points of the capability surface, with the subpath each one is published under. */
export const ENTRY_POINTS = [
  { file: 'src/capabilities/can.ts', subpath: './capabilities/can' },
  { file: 'src/capabilities/contracts.ts', subpath: './capabilities' },
  { file: 'src/capabilities/lifecycle.ts', subpath: './capabilities/lifecycle' },
  { file: 'src/capabilities/meters.ts', subpath: './capabilities/meters' },
  { file: 'src/capabilities/states.ts', subpath: './capabilities/states' },
  { file: 'src/capabilities/view.ts', subpath: './capabilities/view' },
];
