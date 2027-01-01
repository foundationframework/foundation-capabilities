// Capability-aware UI: <Can>, useCapability, disabled-with-reason.
//
// These tests exercise the decision logic, not a transport. A fake port is enough: the point of
// this module is that every outcome of the capability call lands in one state the renderer can
// draw, and that a denied call never reaches a person as a raw permission or capability name.

import test from 'node:test';
import assert from 'node:assert/strict';
import { checkCapability, disabledReason } from '../../dist/capabilities/can.js';

const port = (outcome) => ({
  call: async () => outcome,
});

test('an entitled capability resolves to ok with no state', async () => {
  const result = await checkCapability(port({ kind: 'ok', value: { entitled: true } }), {
    capability_id: 'files.read',
  });
  assert.deepEqual(result, { ok: true, state: null });
});

test('a denied capability resolves to entitlement_locked carrying the capability id', async () => {
  const result = await checkCapability(port({ kind: 'ok', value: { entitled: false } }), {
    capability_id: 'files.read',
  });
  assert.equal(result.ok, false);
  assert.deepEqual(result.state, { state: 'entitlement_locked', capability_id: 'files.read' });
});

test('a problem outcome is mapped through the shared state table', async () => {
  // The port returns a raw CapabilityCallOutcome; invoke() + stateForProblem do the mapping,
  // so the test feeds the wire shape, not a pre-mapped state.
  const result = await checkCapability(
    port({ kind: 'problem', code: 'permission_denied', status: 403 }),
    { capability_id: 'files.read' },
  );
  assert.equal(result.ok, false);
  assert.equal(result.state.state, 'permission_denied');
});

test('offline is not mistaken for a denial', async () => {
  const result = await checkCapability(port({ kind: 'offline' }), { capability_id: 'files.read' });
  assert.equal(result.ok, false);
  assert.equal(result.state.state, 'offline');
});

test('disabledReason returns a safe catalogue key for blocked states', () => {
  assert.equal(
    disabledReason({ state: 'entitlement_locked', capability_id: 'files.read' }),
    'foundation.blocked.entitlement_locked',
  );
  assert.equal(
    disabledReason({ state: 'permission_denied', reason_key: 'x' }),
    'foundation.blocked.permission_denied',
  );
  assert.equal(
    disabledReason({ state: 'approval_pending', approval_id: 'a1' }),
    'foundation.blocked.approval_pending',
  );
  assert.equal(
    disabledReason({ state: 'read_only', reason_key: 'x' }),
    'foundation.blocked.read_only',
  );
});

test('disabledReason returns null for states that do not block a control', () => {
  assert.equal(disabledReason({ state: 'ready' }), null);
  assert.equal(disabledReason({ state: 'loading' }), null);
  assert.equal(disabledReason({ state: 'failed', request_id: 'r', retryable: false }), null);
});
