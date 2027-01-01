// @ottili/foundation-capabilities — the decisions of the capability surface.
//
// These tests exercise the decisions, not a transport and not a browser. The point of the
// surface is that every outcome of a capability call lands in one state the renderer can
// draw, that a denied call never reaches a person as a raw permission or capability name,
// and that the renderer is told the same thing by the same table every time.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCKING_STATES,
  CAPABILITY_CATALOGUE_KEYS,
  CAPABILITY_STATES,
  DISABLED_STATES,
} from '../../dist/capabilities/contracts.js';
import { actionKeyForState, disabledReason } from '../../dist/capabilities/can.js';
import { capabilityViewModel, stateEntry } from '../../dist/capabilities/view.js';
import { CAPABILITY_ACTION_KEYS, BLOCKED_REASON_KEYS } from '../../dist/capabilities/states.js';

const CATALOGUE_KEYS = CAPABILITY_CATALOGUE_KEYS;
const CATALOGUE = new Set(CATALOGUE_KEYS);

const METER = {
  capability_id: 'files.read',
  dimensions: [
    { key: 'quota', display_key: 'foundation.capability.meter.remaining', used: 95, limit: 100, unit: 'milli' },
  ],
  policy_version: 'policy.v1',
  evaluated_at: '2026-10-21T00:00:00.000Z',
};

const UPGRADE = {
  capability_id: 'files.read',
  available: true,
  reason_key: 'foundation.capability.upgrade.body',
  cta_key: 'foundation.capability.upgrade.cta',
  later_key: 'foundation.capability.upgrade.later',
  plans: [],
};

test('every state of the contract has an entry, and every entry has a state', () => {
  const states = CAPABILITY_STATES.map((entry) => entry.state);
  assert.equal(new Set(states).size, states.length, 'a state appears twice in the contract');
  for (const state of states) {
    assert.ok(stateEntry(state), `the state ${state} has no contract entry`);
  }
  for (const state of DISABLED_STATES) {
    assert.ok(stateEntry(state), `the blocking state ${state} has no contract entry`);
  }
});

test('every blocking state carries aria-disabled in its contract entry', () => {
  for (const state of DISABLED_STATES) {
    const entry = stateEntry(state);
    assert.ok(
      entry.aria.includes('aria-disabled="true"'),
      `the blocking state ${state} does not carry aria-disabled; a person is told it works`,
    );
  }
});

test('the blocking list and the contract table agree on which states block', () => {
  const fromTable = CAPABILITY_STATES.filter((entry) =>
    entry.aria.includes('aria-disabled="true"'),
  ).map((entry) => entry.state);
  assert.deepEqual([...fromTable].sort(), [...DISABLED_STATES].sort());
});

test('the reason of a blocked state is a catalogue key, never a sentence', () => {
  for (const state of DISABLED_STATES) {
    const reason = BLOCKED_REASON_KEYS[state];
    assert.ok(reason, `the blocking state ${state} has no reason`);
    assert.ok(CATALOGUE.has(reason), `the reason ${reason} is not in the catalogue`);
  }
});

test('the action of a blocked state is a catalogue key, never a sentence', () => {
  for (const [state, key] of Object.entries(CAPABILITY_ACTION_KEYS)) {
    assert.ok(CATALOGUE.has(key), `the action ${key} of ${state} is not in the catalogue`);
  }
});

test('disabledReason keeps its narrow contract and agrees with the table', () => {
  assert.equal(
    disabledReason({ state: 'entitlement_locked', capability_id: 'files.read' }),
    BLOCKED_REASON_KEYS.entitlement_locked,
  );
  assert.equal(
    disabledReason({ state: 'permission_denied', reason_key: 'x' }),
    BLOCKED_REASON_KEYS.permission_denied,
  );
  assert.equal(disabledReason({ state: 'ready' }), null);
  assert.equal(disabledReason({ state: 'loading' }), null);
  assert.equal(disabledReason({ state: 'failed', request_id: 'r', retryable: false }), null);
});

test('actionKeyForState keeps its contract and agrees with the table', () => {
  assert.equal(
    actionKeyForState({ state: 'entitlement_locked', capability_id: 'files.read' }),
    CAPABILITY_ACTION_KEYS.entitlement_locked,
  );
  assert.equal(
    actionKeyForState({ state: 'offline' }),
    CAPABILITY_ACTION_KEYS.offline,
  );
  assert.equal(actionKeyForState({ state: 'ready' }), null);
  assert.equal(actionKeyForState({ state: 'empty' }), null);
});

test('the model marks a blocking control as disabled and offers the action', () => {
  const model = capabilityViewModel({
    capability_id: 'files.read',
    state: 'entitlement_locked',
    label: 'Export',
  });
  assert.equal(model.disabled, true);
  assert.equal(model.reason_key, 'foundation.blocked.entitlement_locked');
  assert.equal(model.action_key, 'foundation.action.request_access');
  assert.equal(model.busy, false);
  assert.equal(model.invalid, false);
  assert.equal(model.selected, false);
});

test('the model marks a control that is not entitled as ready and offers no action', () => {
  const model = capabilityViewModel({
    capability_id: 'files.read',
    state: 'ready',
    label: 'Export',
  });
  assert.equal(model.disabled, false);
  assert.equal(model.reason_key, null);
  assert.equal(model.action_key, null);
  assert.equal(model.status_key, null);
});

test('the model carries the busy, invalid and selected flags of the input', () => {
  const model = capabilityViewModel({
    capability_id: 'files.read',
    state: 'ready',
    label: 'Export',
    busy: true,
    invalid: true,
    selected: true,
  });
  assert.equal(model.busy, true);
  assert.equal(model.invalid, true);
  assert.equal(model.selected, true);
  const loading = capabilityViewModel({
    capability_id: 'files.read',
    state: 'loading',
    label: 'Export',
  });
  assert.equal(loading.busy, true, 'a loading control is busy without being told');
});

test('the model turns a meter into a percentage and a warning', () => {
  const model = capabilityViewModel({
    capability_id: 'files.read',
    state: 'near_limit',
    label: 'Export',
    meter: METER,
  });
  assert.equal(model.meter?.state, 'near_limit');
  assert.equal(model.meter?.percent, 95);
  assert.equal(model.meter?.warning_key, 'foundation.capability.warning.near_limit');
  assert.equal(model.status_key, 'foundation.capability.warning.near_limit');
  assert.equal(model.disabled, false, 'a meter near its limit does not block the control');
});

test('the model turns an upgrade prompt into the keys the prompt is drawn from', () => {
  const model = capabilityViewModel({
    capability_id: 'files.read',
    state: 'upgrade_available',
    label: 'Export',
    upgrade: UPGRADE,
  });
  assert.equal(model.upgrade?.available, true);
  assert.equal(model.upgrade?.title_key, 'foundation.capability.upgrade.title');
  assert.equal(model.upgrade?.body_key, 'foundation.capability.upgrade.body');
  assert.equal(model.upgrade?.cta_key, 'foundation.capability.upgrade.cta');
  assert.equal(model.upgrade?.later_key, 'foundation.capability.upgrade.later');
});

test('every key the model can produce exists in the catalogue', () => {
  const keys = new Set();
  for (const entry of CAPABILITY_STATES) {
    const model = capabilityViewModel({
      capability_id: 'files.read',
      state: entry.state,
      label: 'Export',
      meter: METER,
      upgrade: UPGRADE,
    });
    for (const key of [model.reason_key, model.action_key, model.status_key]) {
      if (key) keys.add(key);
    }
    for (const key of Object.values(BLOCKED_REASON_KEYS)) keys.add(key);
    for (const key of Object.values(CAPABILITY_ACTION_KEYS)) keys.add(key);
    for (const dimension of model.meter?.dimensions ?? []) keys.add(dimension.display_key);
  }
  for (const key of keys) {
    assert.ok(CATALOGUE.has(key), `the model produces ${key}, which is not in the catalogue`);
  }
});

test('the blocking states are the states a control may not be used in', () => {
  assert.deepEqual([...DISABLED_STATES].sort(), [...BLOCKING_STATES].sort());
});
