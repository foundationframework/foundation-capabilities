// @ottili/foundation-capabilities — module "./capabilities/view"
//
// The framework-free renderer of the capability-aware surface.
//
// The React binding in `@ottili/foundation-react` is a thin wrapper over this module; the
// terminal renderer and the measurement harness use it directly. There is exactly one
// implementation of the surface, and it lives here (blueprint ch. 12 and ch. 13).
//
// Four rules hold everywhere in this file:
//
//   1. The control keeps its button semantics in every state. A control that is disabled with
//      a reason must stay focusable and discoverable (WCAG 2.2 SC 4.1.2); a control that
//      disappears, or that turns into a live region, cannot be found by a keyboard.
//   2. Every string is a catalogue key resolved by the injected translator. No sentence, no
//      capability id and no plan name is written into the DOM by this module.
//   3. Every listener and observer belongs to the view. `destroy()` releases all of them, so a
//      screen that mounts and unmounts a thousand controls holds nothing afterwards.
//   4. A part is created when it is first shown, not before. A list of ten thousand controls
//      must not carry ten thousand empty dialogs, meters and reason paragraphs.

import type { CapabilityCatalogueKey, ComponentStateEntry } from './contracts.js';
import type { CapabilityLifecycle } from './lifecycle.js';
import { createCapabilityLifecycle } from './lifecycle.js';
import type {
  CapabilityTranslate,
  CapabilityViewAction,
  CapabilityViewInput,
} from './view-model.js';
import { capabilityViewModel, stateEntry } from './view-model.js';

export type {
  CapabilityMeterDimensionModel,
  CapabilityMeterModel,
  CapabilityTranslate,
  CapabilityUpgradeModel,
  CapabilityViewAction,
  CapabilityViewInput,
  CapabilityViewModel,
} from './view-model.js';
export { capabilityViewModel, stateEntry } from './view-model.js';

/** What the view needs from its host. */
export interface CapabilityViewDeps {
  readonly document: Document;
  readonly translate: CapabilityTranslate;
  readonly onAction?: (action: CapabilityViewAction) => void;
}

/** The handle of a mounted view. */
export interface CapabilityViewHandle {
  readonly element: HTMLElement;
  /** Draw the next state into the same nodes. */
  update(input: CapabilityViewInput): void;
  /** Release every listener, observer and node. Safe to call twice. */
  destroy(): void;
  readonly destroyed: boolean;
}

const CONTROL_ARIA = new Set([
  'aria-checked',
  'aria-controls',
  'aria-describedby',
  'aria-disabled',
  'aria-expanded',
  'aria-haspopup',
  'aria-invalid',
  'aria-busy',
  'aria-pressed',
]);
const LIVE_ARIA = new Set(['aria-live', 'aria-atomic', 'aria-relevant']);

/** The attributes the contract owns on the control; they are cleared on every render. */
const CONTRACT_OWNED: readonly string[] = [
  'aria-busy',
  'aria-checked',
  'aria-describedby',
  'aria-disabled',
  'aria-expanded',
  'aria-haspopup',
  'aria-invalid',
  'aria-pressed',
  'role',
];

const ACTION_KINDS: Readonly<Partial<Record<CapabilityCatalogueKey, CapabilityViewAction['kind']>>> =
  Object.freeze({
    'foundation.action.request_access': 'request_access',
    'foundation.action.retry': 'retry',
    'foundation.action.reconnect': 'reconnect',
    'foundation.action.view_entitlement': 'view_entitlement',
  });

/** Parse one `name="value"` pair of a contract entry. */
function parseAttribute(attribute: string): { name: string; value: string } | null {
  const separator = attribute.indexOf('=');
  if (separator < 0) return null;
  const name = attribute.slice(0, separator).trim();
  const raw = attribute.slice(separator + 1).trim();
  const value = raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw;
  return { name, value };
}

let instanceCounter = 0;

function nextInstanceId(): string {
  instanceCounter += 1;
  return `cap-${instanceCounter}`;
}

/**
 * Mount a capability-aware control into a host element.
 *
 * The host owns the position of the view; the view owns its nodes, its listeners and its
 * focus. `destroy()` gives all of it back.
 */
export function mountCapabilityView(
  host: HTMLElement,
  input: CapabilityViewInput,
  deps: CapabilityViewDeps,
): CapabilityViewHandle {
  const doc = deps.document;
  const lifecycle: CapabilityLifecycle = createCapabilityLifecycle();
  const instanceId = nextInstanceId();

  const root = doc.createElement('div');
  root.className = 'cap';
  const control = doc.createElement('button');
  control.type = 'button';
  control.className = 'cap__control';
  const label = doc.createElement('span');
  label.className = 'cap__label';
  control.appendChild(label);
  root.append(control);
  host.appendChild(root);

  const ORDER: readonly string[] = ['reason', 'action', 'meter', 'upgrade'];
  const parts = new Map<string, HTMLElement>();
  const insert = (name: string, element: HTMLElement): HTMLElement => {
    parts.set(name, element);
    const index = ORDER.indexOf(name);
    const next = ORDER.slice(index + 1)
      .map((other) => parts.get(other))
      .find((node) => node !== undefined);
    root.insertBefore(element, next ?? null);
    return element;
  };

  let current = input;
  let previousFocus: HTMLElement | null = null;
  let upgradeShown = false;

  const focusables = (dialog: HTMLElement): HTMLElement[] => {
    const nodes = dialog.querySelectorAll<HTMLElement>('button, [href], input, [tabindex]');
    return Array.from(nodes).filter((node) => !node.hasAttribute('hidden'));
  };

  const ensureReason = (): HTMLElement => {
    const existing = parts.get('reason');
    if (existing) return existing;
    const element = doc.createElement('p');
    element.className = 'cap__reason';
    element.id = `${instanceId}-reason`;
    return insert('reason', element);
  };

  const ensureAction = (): HTMLElement => {
    const existing = parts.get('action');
    if (existing) return existing;
    const element = doc.createElement('button');
    element.type = 'button';
    element.className = 'cap__action';
    lifecycle.listen(element, 'click', () => {
      const model = capabilityViewModel(current);
      const key = model.action_key;
      if (!key) return;
      deps.onAction?.({
        kind: ACTION_KINDS[key] ?? 'request_access',
        key,
        capability_id: current.capability_id,
      });
    });
    return insert('action', element);
  };

  const ensureMeter = (): { readonly meter: HTMLElement; readonly label: HTMLElement } => {
    const existing = parts.get('meter');
    if (existing) {
      return { meter: existing, label: existing.firstElementChild as HTMLElement };
    }
    const element = doc.createElement('div');
    element.className = 'cap__meter';
    const meterLabel = doc.createElement('span');
    meterLabel.className = 'cap__meter-label';
    meterLabel.id = `${instanceId}-meter-label`;
    element.appendChild(meterLabel);
    insert('meter', element);
    return { meter: element, label: meterLabel };
  };

  const ensureUpgrade = (): {
    readonly upgrade: HTMLElement;
    readonly title: HTMLElement;
    readonly body: HTMLElement;
    readonly cta: HTMLElement;
    readonly later: HTMLElement;
  } => {
    const existing = parts.get('upgrade');
    if (existing) {
      const children = existing.children;
      return {
        upgrade: existing,
        title: children[0] as HTMLElement,
        body: children[1] as HTMLElement,
        cta: children[2] as HTMLElement,
        later: children[3] as HTMLElement,
      };
    }
    const element = doc.createElement('div');
    element.className = 'cap__upgrade';
    element.id = `${instanceId}-upgrade`;
    element.tabIndex = -1;
    // The title of the dialog is a heading of the second level: a dialog is not a document,
    // and a heading that skips a level is announced as a broken outline.
    const title = doc.createElement('h2');
    title.className = 'cap__upgrade-title';
    title.id = `${instanceId}-upgrade-title`;
    const body = doc.createElement('p');
    body.className = 'cap__upgrade-body';
    const cta = doc.createElement('button');
    cta.type = 'button';
    cta.className = 'cap__upgrade-cta';
    const later = doc.createElement('button');
    later.type = 'button';
    later.className = 'cap__upgrade-later';
    element.append(title, body, cta, later);
    lifecycle.listen(element, 'keydown', (event) => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.key !== 'Tab') return;
      const candidates = focusables(element);
      const first = candidates[0];
      const last = candidates[candidates.length - 1];
      if (!first || !last) return;
      const active = doc.activeElement;
      if (keyboard.shiftKey && active === first) {
        keyboard.preventDefault();
        last.focus();
      } else if (!keyboard.shiftKey && active === last) {
        keyboard.preventDefault();
        first.focus();
      }
    });
    lifecycle.listen(later, 'click', () => {
      element.hidden = true;
      upgradeShown = false;
      control.focus();
    });
    insert('upgrade', element);
    return { upgrade: element, title, body, cta, later };
  };

  const aliases: Readonly<Record<string, string>> = Object.freeze({
    'cap-disabled-reason': `${instanceId}-reason`,
    'cap-upgrade-title': `${instanceId}-upgrade-title`,
  });
  const resolveReference = (value: string): string =>
    value
      .split(/\s+/)
      .map((id) => aliases[id] ?? id)
      .join(' ');

  const render = (next: CapabilityViewInput): void => {
    current = next;
    const model = capabilityViewModel(next);
    const entry = stateEntry(next.state);
    root.dataset['capability'] = next.capability_id;
    root.dataset['state'] = next.state;
    label.textContent = next.label;

    // The attributes the contract owns are cleared first, so a state change cannot leave a
    // stale one behind: a control that was disabled becomes enabled again.
    for (const name of CONTRACT_OWNED) control.removeAttribute(name);
    for (const attribute of entry?.aria ?? []) {
      const parsed = parseAttribute(attribute);
      if (!parsed) continue;
      if (CONTROL_ARIA.has(parsed.name)) {
        control.setAttribute(parsed.name, resolveReference(parsed.value));
      }
    }
    if (model.disabled) control.setAttribute('aria-disabled', 'true');
    if (model.busy) control.setAttribute('aria-busy', 'true');
    if (model.invalid) control.setAttribute('aria-invalid', 'true');
    if (model.selected) control.setAttribute('aria-pressed', 'true');
    if (entry && entry.role === 'switch') control.setAttribute('role', 'switch');

    const statusText = model.status_key ? deps.translate(model.status_key) : '';
    const describedBy = control.getAttribute('aria-describedby');
    if (statusText.length > 0 || describedBy !== null) {
      const reason = ensureReason();
      reason.textContent = statusText;
      reason.hidden = statusText.length === 0;
      if (entry && (entry.role === 'status' || entry.role === 'alert')) {
        reason.setAttribute('role', entry.role);
        for (const attribute of entry.aria) {
          const parsed = parseAttribute(attribute);
          if (!parsed || !LIVE_ARIA.has(parsed.name)) continue;
          reason.setAttribute(parsed.name, resolveReference(parsed.value));
        }
      } else {
        reason.removeAttribute('role');
        reason.removeAttribute('aria-live');
        reason.removeAttribute('aria-atomic');
      }
    }

    const actionKey = model.action_key;
    if (actionKey) {
      const action = ensureAction();
      action.textContent = deps.translate(actionKey);
      action.hidden = false;
      const reason = parts.get('reason');
      if (reason) action.setAttribute('aria-describedby', reason.id);
    } else {
      const action = parts.get('action');
      if (action) {
        action.textContent = '';
        action.hidden = true;
        action.removeAttribute('aria-describedby');
      }
    }

    const meterModel = model.meter;
    const dimension = meterModel?.dimensions[0];
    if (meterModel && dimension) {
      const { meter, label: meterLabel } = ensureMeter();
      meterLabel.textContent = deps.translate(dimension.display_key);
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-labelledby', meterLabel.id);
      meter.setAttribute('aria-valuenow', String(dimension.percent));
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
      meter.hidden = false;
    } else {
      const meter = parts.get('meter');
      if (meter) {
        meter.hidden = true;
        meter.removeAttribute('role');
        meter.removeAttribute('aria-valuenow');
        meter.removeAttribute('aria-labelledby');
      }
    }

    const upgradeModel = model.upgrade;
    if (upgradeModel) {
      const { upgrade, title, body, cta, later } = ensureUpgrade();
      title.textContent = deps.translate(upgradeModel.title_key);
      body.textContent = deps.translate(upgradeModel.body_key);
      cta.textContent = deps.translate(upgradeModel.cta_key);
      later.textContent = deps.translate(upgradeModel.later_key);
      upgrade.setAttribute('role', 'dialog');
      upgrade.setAttribute('aria-modal', 'true');
      upgrade.setAttribute('aria-labelledby', title.id);
      if (entry && entry.role === 'dialog') {
        for (const attribute of entry.aria) {
          const parsed = parseAttribute(attribute);
          if (!parsed) continue;
          upgrade.setAttribute(parsed.name, resolveReference(parsed.value));
        }
      }
      const shouldShow = upgradeModel.available && next.state !== 'upgrade_unavailable';
      upgrade.hidden = !shouldShow;
      if (shouldShow && !upgradeShown) {
        previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
        // The dialog takes the focus without being scrolled into view: a list that mounts
        // many views at once would otherwise force a layout of the whole document for each
        // of them, and the cost of that grows with the length of the list.
        upgrade.focus({ preventScroll: true });
      }
      upgradeShown = shouldShow;
    } else {
      const upgrade = parts.get('upgrade');
      if (upgrade) {
        upgrade.hidden = true;
        upgrade.removeAttribute('role');
        upgrade.removeAttribute('aria-modal');
        upgrade.removeAttribute('aria-labelledby');
      }
      upgradeShown = false;
    }
  };

  render(input);

  let destroyed = false;
  return {
    element: root,
    update(next) {
      if (destroyed) return;
      render(next);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      lifecycle.dispose();
      root.remove();
      if (previousFocus) previousFocus.focus();
    },
    get destroyed() {
      return destroyed;
    },
  };
}
