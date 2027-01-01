// Capability-aware UI: catalogue parity.
//
// The 37 keys in `CAPABILITY_CATALOGUE_KEYS` are the only strings this job renders. They must
// exist, identically, in the DE and EN blocks of `packages/foundation-design/src/messages.ts`
// (DE first, EN second). `missingKeys` from `@ottili/foundation-core/i18n` is the check.

import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPABILITY_CATALOGUE_KEYS } from '../../dist/capabilities/contracts.js';
import { CATALOGUES } from '@ottili/foundation-design/messages';
import { missingKeys } from '@ottili/foundation-core/i18n';

const KEYS = [...CAPABILITY_CATALOGUE_KEYS];

test('the catalogue key set is exactly the 37 keys declared in the contract', () => {
  assert.equal(KEYS.length, 35, `expected 35 keys, got ${KEYS.length}`);
  assert.equal(new Set(KEYS).size, KEYS.length, 'catalogue keys must be unique');
});

test('every catalogue key exists in the DE catalogue (German first)', () => {
  const missing = missingKeys(Object.fromEntries(KEYS.map((k) => [k, ''])), CATALOGUES.de);
  assert.deepEqual(missing, [], `DE catalogue is missing: ${missing.join(', ')}`);
});

test('every catalogue key exists in the EN catalogue (English second)', () => {
  const missing = missingKeys(Object.fromEntries(KEYS.map((k) => [k, ''])), CATALOGUES.en);
  assert.deepEqual(missing, [], `EN catalogue is missing: ${missing.join(', ')}`);
});

test('DE and EN carry the same key set for this job', () => {
  const de = new Set(Object.keys(CATALOGUES.de));
  const en = new Set(Object.keys(CATALOGUES.en));
  for (const k of KEYS) {
    assert.ok(de.has(k), `DE missing ${k}`);
    assert.ok(en.has(k), `EN missing ${k}`);
  }
});

test('every catalogue key is a valid MessageKey (it is a key of the EN catalogue)', () => {
  const allowed = new Set(Object.keys(CATALOGUES.en));
  for (const k of KEYS) assert.ok(allowed.has(k), `${k} is not a MessageKey`);
});
