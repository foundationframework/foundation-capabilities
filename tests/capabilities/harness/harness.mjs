// @ottili/foundation-capabilities — the measurement harness of the capability surface.
//
// This file is a test fixture, not a product surface. It renders the capability-aware control
// in every state the contract knows, mounts and unmounts it in cycles, and renders the
// largest supported list, so that the accessibility, the memory and the render-cost suites
// have something real to measure.
//
// The harness imports the published module of this package and the real Foundation catalogue.
// It never re-implements a decision: a measurement of a copy proves nothing about the
// surface that ships.

import { CATALOGUES } from '@ottili/foundation-design/messages';
import { CAPABILITY_STATES } from '../../../dist/capabilities/contracts.js';
import { capabilityLifecycleLiveCount } from '../../../dist/capabilities/lifecycle.js';
import { mountCapabilityView } from '../../../dist/capabilities/view.js';

const STYLE = `
.cap { display: block; margin: 0 0 8px; }
.cap__control { min-height: 24px; min-width: 24px; padding: 4px 8px; }
.cap__reason { margin: 2px 0 0; }
.cap__action, .cap__upgrade-cta, .cap__upgrade-later { min-height: 24px; min-width: 24px; }
.cap__meter { display: block; margin: 2px 0; }
.cap__upgrade { border: 1px solid; padding: 8px; }
@media (forced-colors: active) {
  .cap__control, .cap__action, .cap__upgrade-cta, .cap__upgrade-later, .cap__meter, .cap__upgrade { border: 1px solid CanvasText; }
}
@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
`;

let locale = 'de';

function translate(key, values) {
  const catalogue = CATALOGUES[locale] ?? CATALOGUES.en;
  const template = catalogue[key];
  if (template === undefined) return key;
  if (!values) return template;
  return template.replace(/\{([a-z0-9_]+)\}/gi, (whole, name) =>
    name in values ? String(values[name]) : whole,
  );
}

const METER_USAGE = {
  ready: 30,
  near_limit: 95,
  at_limit: 100,
  over_limit: 120,
};

const FLAG_VARIANTS = [
  { id: 'invalid', state: 'ready', flags: { invalid: true } },
  { id: 'selected', state: 'ready', flags: { selected: true } },
  { id: 'busy', state: 'ready', flags: { busy: true } },
];

const MATRIX = [
  ...CAPABILITY_STATES.map((entry) => ({ id: entry.state, state: entry.state, flags: {} })),
  ...FLAG_VARIANTS,
];

// The mix a long list of capabilities actually consists of. A list of ten thousand open
// upgrade dialogs is not a scenario a person meets, and measuring it would measure the
// focus handling of the dialog rather than the cost of the list.
const ROW_STATES = [
  { id: 'ready', state: 'ready', flags: {} },
  { id: 'entitlement_locked', state: 'entitlement_locked', flags: {} },
  { id: 'near_limit', state: 'near_limit', flags: {} },
  { id: 'failed', state: 'failed', flags: {} },
];

// The states a cycle rotates through. The plain control, a control that offers an action, a
// control with a meter and a control with an open upgrade dialog. The dialog is the one that
// registers a document-level keydown handler for its focus trap, so a cycle that only ever
// mounted the cheapest state would never see the leak that matters.
const CYCLE_STATES = ['ready', 'entitlement_locked', 'near_limit', 'upgrade_available'];

function meterFor(state) {
  if (!['ready', 'near_limit', 'at_limit', 'over_limit'].includes(state)) return undefined;
  return {
    capability_id: `capability.${state}`,
    dimensions: [
      {
        key: 'quota',
        display_key: 'foundation.capability.meter.remaining',
        used: METER_USAGE[state] ?? 30,
        limit: 100,
        unit: 'milli',
      },
    ],
    policy_version: 'policy.v1',
    evaluated_at: '2026-10-21T00:00:00.000Z',
  };
}

function upgradeFor(state) {
  if (!['upgrade_available', 'upgrade_unavailable'].includes(state)) return undefined;
  return {
    capability_id: `capability.${state}`,
    available: state === 'upgrade_available',
    reason_key:
      state === 'upgrade_available'
        ? 'foundation.capability.upgrade.body'
        : 'foundation.capability.upgrade.not_available',
    cta_key: 'foundation.capability.upgrade.cta',
    later_key: 'foundation.capability.upgrade.later',
    plans: [{ plan_id: 'plan.pro', display_key: 'foundation.capability.upgrade.title' }],
  };
}

function inputFor(entry, index) {
  return {
    capability_id: `capability.${entry.id}.${index}`,
    state: entry.state,
    label: `Capability ${entry.id}`,
    meter: meterFor(entry.state),
    upgrade: upgradeFor(entry.state),
    selected: entry.flags?.selected === true,
    invalid: entry.flags?.invalid === true,
    busy: entry.flags?.busy === true,
  };
}

function sandbox() {
  const node = globalThis.document.getElementById('sandbox');
  if (!node) throw new Error('the harness page has no sandbox');
  return node;
}

function installStyle() {
  const style = globalThis.document.createElement('style');
  style.textContent = STYLE;
  globalThis.document.head.appendChild(style);
}

let current = null;

function clear() {
  if (current) {
    current.destroy();
    current = null;
  }
  sandbox().replaceChildren();
}

function renderState(id) {
  const index = MATRIX.findIndex((entry) => entry.id === id);
  if (index < 0) throw new Error(`unknown harness state: ${id}`);
  clear();
  const entry = MATRIX[index];
  current = mountCapabilityView(sandbox(), inputFor(entry, index), {
    document: globalThis.document,
    translate,
  });
  return { id, state: entry.state, html: sandbox().innerHTML };
}

function cycle(count) {
  const host = globalThis.document.createElement('div');
  globalThis.document.body.appendChild(host);
  const entries = CYCLE_STATES.map((id) => {
    const entry = MATRIX.find((candidate) => candidate.id === id);
    if (!entry) throw new Error(`unknown cycle state: ${id}`);
    return entry;
  });
  let peakLive = capabilityLifecycleLiveCount();
  const mount = (entry, index) => {
    const handle = mountCapabilityView(host, inputFor(entry, index), {
      document: globalThis.document,
      translate,
    });
    const live = capabilityLifecycleLiveCount();
    if (live > peakLive) peakLive = live;
    handle.destroy();
  };
  for (let index = 0; index < 20; index += 1) mount(entries[index % entries.length], index);
  if (typeof globalThis.gc === 'function') globalThis.gc();
  const heapBefore = globalThis.performance.memory?.usedJSHeapSize ?? 0;
  const liveBefore = capabilityLifecycleLiveCount();
  performance.mark('capability-cycle-start');
  const started = performance.now();
  for (let index = 0; index < count; index += 1) mount(entries[index % entries.length], index);
  const durationMs = performance.now() - started;
  performance.mark('capability-cycle-end');
  performance.measure('capability-cycle', 'capability-cycle-start', 'capability-cycle-end');
  if (typeof globalThis.gc === 'function') globalThis.gc();
  const heapAfter = globalThis.performance.memory?.usedJSHeapSize ?? 0;
  const liveAfter = capabilityLifecycleLiveCount();
  host.remove();
  return {
    count,
    durationMs,
    liveBefore,
    liveAfter,
    peakLive,
    heapBefore,
    heapAfter,
    heapGrowthBytes: heapAfter - heapBefore,
    measureMs: performance.getEntriesByName('capability-cycle').at(-1)?.duration ?? durationMs,
  };
}

function renderRows(count) {
  const host = globalThis.document.createElement('div');
  globalThis.document.body.appendChild(host);
  const handles = [];
  performance.mark('capability-rows-start');
  const started = performance.now();
  for (let index = 0; index < count; index += 1) {
    const entry = ROW_STATES[index % ROW_STATES.length];
    handles.push(
      mountCapabilityView(host, inputFor(entry, index), {
        document: globalThis.document,
        translate,
      }),
    );
  }
  const mounted = performance.now();
  const layout = globalThis.document.body.offsetHeight;
  const durationMs = performance.now() - started;
  performance.mark('capability-rows-end');
  performance.measure('capability-rows', 'capability-rows-start', 'capability-rows-end');
  const nodes = host.querySelectorAll('*').length;
  for (const handle of handles) handle.destroy();
  host.remove();
  return {
    count,
    durationMs,
    mountMs: mounted - started,
    layoutMs: performance.now() - mounted,
    nodes,
    layoutFlush: layout >= 0,
    measureMs: performance.getEntriesByName('capability-rows').at(-1)?.duration ?? durationMs,
  };
}

globalThis.__capabilityHarness = {
  states: MATRIX.map((entry) => entry.id),
  renderState,
  cycle,
  renderRows,
  setLocale(next) {
    locale = next;
  },
  locale() {
    return locale;
  },
  liveRegistrations() {
    return capabilityLifecycleLiveCount();
  },
};

if (globalThis.document) installStyle();
