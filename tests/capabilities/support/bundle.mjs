// @ottili/foundation-capabilities — the bundle measurement of the entry points.
//
// One measurement per entry point: the entry point and everything it pulls in, bundled and
// minified, exactly as a consumer who imports that subpath would receive it.
//
// The metafile is the evidence. It names every input that contributed to the output, so a
// budget that is suddenly exceeded can be traced to the file that caused it instead of to
// "the bundle".

import { join, relative } from 'node:path';
import { loadEsbuild } from './toolchain.mjs';

/** Bundle one entry point and report what it weighs and what went into it. */
export async function measureEntryPoint(entry, { minify = true } = {}) {
  const esbuild = loadEsbuild();
  const result = await esbuild.build({
    entryPoints: [join(entry.root, entry.file)],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    minify,
    write: false,
    metafile: true,
    treeShaking: true,
    legalComments: 'none',
    logLevel: 'silent',
  });
  const output = Object.values(result.metafile.outputs)[0];
  const inputs = Object.entries(result.metafile.inputs)
    .map(([file, meta]) => ({
      file: relative(entry.root, file).split('\\').join('/'),
      bytes: meta.bytes,
    }))
    .sort((left, right) => right.bytes - left.bytes);
  return {
    bytes: output?.bytes ?? 0,
    inputs,
    inputCount: inputs.length,
  };
}

/** Bundle the measurement harness for the browser. */
export async function bundleHarness(root, outfile) {
  const esbuild = loadEsbuild();
  await esbuild.build({
    entryPoints: [join(root, 'tests/capabilities/harness/harness.mjs')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    outfile,
    metafile: true,
    legalComments: 'none',
    logLevel: 'silent',
  });
}
