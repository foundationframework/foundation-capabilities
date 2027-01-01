# Capability-aware UI

The typed edge between a product UI and a platform mechanism: one entitlement question in,
one state out, and a control that says why it cannot be used.

Everything here is framework-free. The React binding lives in `@ottili/foundation-react` and
wraps this surface; the terminal renderer and the measurement harness use it directly.

## When to use what

| Module | Use it for | Do not use it for |
| --- | --- | --- |
| `contracts.ts` | the catalogue keys, the state table, the design tokens, the keyboard map | deciding anything |
| `states.ts` | the reason a control is disabled, the action a blocked state offers | drawing anything |
| `can.ts` | asking the platform whether a company is entitled, requesting access, the upgrade plans | rendering |
| `meters.ts` | the state of a usage meter, its fill, its warning | formatting money or quantities |
| `view-model.ts` | deriving what a control shows from a state, without a DOM | touching the DOM |
| `view.ts` | drawing the control, the reason, the action, the meter, the upgrade prompt | deciding anything |
| `lifecycle.ts` | releasing the listeners and observers a mounted view registered | holding state |

## The API in brief

```ts
import { mountCapabilityView, capabilityViewModel } from '@ottili/foundation-capabilities/capabilities/view';
import { checkCapability, disabledReason } from '@ottili/foundation-capabilities/capabilities/can';
import { meterState } from '@ottili/foundation-capabilities/capabilities/meters';
```

- `checkCapability(port, { capability_id, product_id? })` asks the platform and returns
  `{ ok: true, state: null }` or `{ ok: false, state }`.
- `capabilityViewModel(input)` returns the disabled, busy, invalid and selected flags, the
  reason key, the action key, the meter and the upgrade prompt of a state.
- `mountCapabilityView(host, input, deps)` draws that model and returns
  `{ element, update(input), destroy() }`.
- `meterState(dimension)` returns `unlimited`, `ok`, `near_limit`, `at_limit` or `over_limit`.

`deps` carries the `document`, the `translate(key, values)` function and an optional
`onAction` callback. Every string the surface draws is a catalogue key that `translate`
resolves; the surface itself never writes a sentence into the DOM.

## Accessibility

- The control keeps its button semantics in **every** state. A control that is disabled with a
  reason stays focusable and discoverable (WCAG 2.2 SC 4.1.2).
- A blocked control carries `aria-disabled="true"` and points at its reason with
  `aria-describedby`; the reason is a live region in the states that announce themselves.
- The upgrade prompt is a `role="dialog"` with `aria-modal="true"`, takes the focus when it
  opens, keeps the focus inside it and gives the focus back when it closes.
- The usage meter is a `role="meter"` with `aria-valuenow`, `aria-valuemin` and
  `aria-valuemax`; it is labelled by the dimension it measures.
- The interactive target is at least 24 px, the state is announced politely, and the styles
  adapt to forced colours and to reduced motion.
- axe-core reports **no serious and no critical** finding in any of the 23 states, in
  forced colours and with reduced motion. The suite that proves it is
  `tests/capabilities/browser.test.mjs`.

## Copy-paste example

```ts
import { mountCapabilityView } from '@ottili/foundation-capabilities/capabilities/view';
import { createTranslator } from '@ottili/foundation-core/i18n';
import { CATALOGUES } from '@ottili/foundation-design/messages';

const translate = createTranslator(CATALOGUES.de);
const host = document.querySelector('#export') as HTMLElement;

const view = mountCapabilityView(
  host,
  { capability_id: 'files.export', state: 'entitlement_locked', label: 'Export' },
  {
    document,
    translate: (key, values) => translate(key, values ? { values } : undefined),
    onAction: (action) => console.log(action.kind, action.capability_id),
  },
);

view.update({ capability_id: 'files.export', state: 'ready', label: 'Export' });
view.destroy(); // releases every listener the view registered
```

## Performance budget

The budget is the measurement plus fifteen per cent. It is recorded in
`tests/capabilities/budgets.json`, enforced by `tests/capabilities/bundle-budget.test.mjs`
and reproducible with `node tests/capabilities/measure.mjs`.

| What | Measured | Budget |
| --- | --- | --- |
| `./capabilities/can` | 5,007 B | 5,800 B |
| `./capabilities` | 7,141 B | 8,300 B |
| `./capabilities/meters` | 1,131 B | 1,400 B |
| `./capabilities/states` | 1,325 B | 1,600 B |
| `./capabilities/lifecycle` | 476 B | 600 B |
| `./capabilities/view` | 14,780 B | 17,000 B |
| 10,000 rows mounted and laid out | 557 ms | 700 ms |
| 200 mount/unmount cycles | no growth (heap −12 KB) | 512 KB |

The numbers are measurements of one machine (six cores, one Chromium, Node 25). They guard
against a regression; they are not a promise about a production host. The surface creates a
part when it is first shown, which is why a list of ten thousand controls costs about 550 ms
and not 3,541 ms — and why a list longer than that belongs in a windowed list of the consumer.

The record lives in `tests/capabilities/budgets.json` and is checked against the live
measurement, so it cannot quietly drift away from the surface. Re-record it on purpose with
`node tests/capabilities/measure.mjs --update` and commit the result with the change.
