// @ottili/foundation-capabilities — the packaging of the surface.
//
// A package that cannot be packed, whose types do not resolve or whose peer range excludes
// the React a consumer installs is broken in a way no unit test of the source would catch.
//
// The checks here are the ones a consumer performs: install the tarball, import a subpath,
// compile against its types.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..');
const MANIFEST = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8'));
const TSC = join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc');

function packListing() {
  const output = execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const parsed = JSON.parse(output);
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  return first.files.map((file) => file.path).sort();
}

function satisfies(version, range) {
  const given = version.split('.').map((part) => Number.parseInt(part, 10));
  return range.split('||').some((alternative) =>
    alternative.trim().split(/\s+/).every((comparator) => satisfiesOne(given, comparator)),
  );
}

function satisfiesOne(given, comparator) {
  const match = /^(\^|~|>=|>|=)?(\d+)\.(\d+)\.(\d+)$/.exec(comparator.trim());
  if (!match) return false;
  const operator = match[1] ?? '=';
  const wanted = [Number(match[2]), Number(match[3]), Number(match[4])];
  const compare = given[0] - wanted[0] || given[1] - wanted[1] || given[2] - wanted[2];
  if (operator === '^') {
    if (given[0] !== wanted[0]) return false;
    return compare >= 0;
  }
  if (operator === '~') {
    if (given[0] !== wanted[0] || given[1] !== wanted[1]) return false;
    return compare >= 0;
  }
  if (operator === '>=') return compare >= 0;
  if (operator === '>') return compare > 0;
  return compare === 0;
}

test('the package packs only the files it means to publish', () => {
  const files = packListing();
  const unexpected = files.filter(
    (file) => !file.startsWith('dist/') && file !== 'package.json' && file !== 'README.md',
  );
  assert.deepEqual(unexpected, [], `the tarball carries files it must not: ${unexpected.join(', ')}`);
  assert.ok(files.includes('package.json'), 'the tarball has no manifest');
  assert.ok(files.includes('README.md'), 'the tarball has no readme');
  assert.ok(
    !files.some((file) => file.startsWith('src/') || file.startsWith('tests/')),
    'the tarball carries sources or tests',
  );
});

test('every published subpath has its types and its implementation in the tarball', () => {
  const files = packListing();
  for (const [subpath, entry] of Object.entries(MANIFEST.exports)) {
    for (const file of [entry.types, entry.import]) {
      assert.ok(files.includes(file.replace(/^\.\//, '')), `the tarball has no ${file} for ${subpath}`);
    }
  }
});

test('the exports map of the package resolves to files that exist', () => {
  for (const [subpath, entry] of Object.entries(MANIFEST.exports)) {
    for (const file of [entry.types, entry.import]) {
      const path = join(PACKAGE_ROOT, file.replace(/^\.\//, ''));
      assert.ok(existsSync(path), `${subpath} names ${file}, which does not exist. Build the package first.`);
    }
  }
});

test('a consumer can import the package and compile against its types', () => {
  const workdir = mkdtempSync(join(tmpdir(), 'ottili-capability-consumer-'));
  try {
    const scope = join(workdir, 'node_modules', '@ottili');
    mkdirSync(scope, { recursive: true });
    symlinkSync(PACKAGE_ROOT, join(scope, 'foundation-capabilities'), 'dir');
    writeFileSync(
      join(workdir, 'package.json'),
      `${JSON.stringify({ name: 'capability-consumer', private: true, type: 'module' }, null, 2)}\n`,
      'utf8',
    );

    writeFileSync(
      join(workdir, 'consumer.mjs'),
      [
        "import { checkCapability, disabledReason } from '@ottili/foundation-capabilities/capabilities/can';",
        "import { CAPABILITY_CATALOGUE_KEYS } from '@ottili/foundation-capabilities/capabilities';",
        "if (typeof checkCapability !== 'function') throw new Error('checkCapability is missing');",
        "if (typeof disabledReason !== 'function') throw new Error('disabledReason is missing');",
        'if (CAPABILITY_CATALOGUE_KEYS.length < 30) throw new Error("the catalogue is empty");',
        "process.stdout.write('esm consumer ok\\n');",
        '',
      ].join('\n'),
      'utf8',
    );

    const consumer = execFileSync(process.execPath, [join(workdir, 'consumer.mjs')], {
      cwd: workdir,
      encoding: 'utf8',
    });
    assert.match(consumer, /esm consumer ok/);

    writeFileSync(
      join(workdir, 'consumer.ts'),
      [
        "import { checkCapability, disabledReason } from '@ottili/foundation-capabilities/capabilities/can';",
        "import { CAPABILITY_CATALOGUE_KEYS } from '@ottili/foundation-capabilities/capabilities';",
        "import type { CapabilityCatalogueKey } from '@ottili/foundation-capabilities/capabilities';",
        'const key: CapabilityCatalogueKey = CAPABILITY_CATALOGUE_KEYS[0];',
        'export const reason: string | null = disabledReason({ state: "entitlement_locked", capability_id: "files.read" });',
        'export const check = checkCapability;',
        'export const catalogue: readonly CapabilityCatalogueKey[] = CAPABILITY_CATALOGUE_KEYS;',
        'export const first = key;',
        '',
      ].join('\n'),
      'utf8',
    );
    writeFileSync(
      join(workdir, 'tsconfig.json'),
      `${JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            module: 'NodeNext',
            moduleResolution: 'NodeNext',
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            types: [],
          },
          files: ['consumer.ts'],
        },
        null,
        2,
      )}\n`,
      'utf8',
    );

    execFileSync(process.execPath, [TSC, '-p', join(workdir, 'tsconfig.json')], {
      cwd: workdir,
      encoding: 'utf8',
    });
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test('the peer dependency range accepts the React the workspace installs', () => {
  const range = MANIFEST.peerDependencies?.react;
  assert.ok(range, 'the package declares no React peer range');
  const installed = JSON.parse(
    readFileSync(join(REPO_ROOT, 'node_modules', 'react', 'package.json'), 'utf8'),
  ).version;
  assert.ok(
    satisfies(installed, range),
    `the installed React ${installed} does not satisfy the declared peer range ${range}`,
  );
  assert.ok(satisfies('18.3.1', range), `the peer range ${range} excludes React 18`);
  assert.ok(satisfies('19.0.0', range), `the peer range ${range} excludes React 19`);
  assert.ok(!satisfies('17.0.2', range), `the peer range ${range} accepts React 17`);
});

test('the change is described in the changelog of the surface', () => {
  const changelog = join(PACKAGE_ROOT, 'docs/capabilities/CHANGELOG.md');
  assert.ok(existsSync(changelog), 'the surface has no changelog');
  const text = readFileSync(changelog, 'utf8');
  assert.match(text, /## Unreleased/);
  assert.match(text, /bundle budget/i, 'the changelog does not mention the bundle budget');
});

test('every module of the surface is published or named in the gaps file', () => {
  const gaps = join(REPO_ROOT, 'docs', 'gaps', 'PLT-W1-63.md');
  assert.ok(existsSync(gaps), 'the job has no gaps file');
  const gapText = readFileSync(gaps, 'utf8');
  const modules = readdirSync(join(PACKAGE_ROOT, 'src', 'capabilities'))
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.replace(/\.ts$/, ''));
  assert.ok(modules.length >= 5, 'the surface has fewer modules than expected');
  for (const module of modules) {
    const published = Object.values(MANIFEST.exports).some((entry) =>
      String(entry.types).endsWith(`capabilities/${module}.d.ts`),
    );
    if (published) continue;
    assert.ok(
      gapText.includes(module),
      `the module ${module} is not published and the gaps file does not name it`,
    );
  }
});
