# Changelog — `@ottili/foundation-capabilities` (capability surfaces)

This file records the changes of the `./capabilities` subpath only. The rest of the package
(`./capability`, `./actions`, `./files`, …) is owned by other jobs and is not described here.

The package follows Semantic Versioning. While the Ottili vNext programme runs, the package
carries the `2.0.0-alpha.1` pre-release line; every entry below is therefore an
`Unreleased` change until the alpha line is cut.

## Unreleased

### Added

- **State tables** (`src/capabilities/states.ts`): one table for the reason a control is
  disabled and one for the action a blocked state offers, both keyed by state and both
  carrying catalogue keys instead of sentences. The decision module and the renderer read
  the same tables, so a renderer cannot become a second authority.
- **View model** (`src/capabilities/view-model.ts`): the pure half of the surface. It derives
  the disabled flag, the busy, invalid and selected flags, the reason, the action, the meter
  and the upgrade prompt from the state alone, without a DOM. A decision that can only be
  made by a browser cannot be tested without a browser.
- **DOM surface** (`src/capabilities/view.ts`): the framework-free renderer of the
  capability-aware control. It draws the disabled-with-reason text, the action, the usage
  meter and the upgrade prompt, keeps the control focusable in every state, and owns its
  listeners: `destroy()` releases all of them.
- **Lifecycle primitive** (`src/capabilities/lifecycle.ts`): the registry of the listeners,
  observers and handles a mounted view registers, with a live counter that has to return to
  zero when the last view is unmounted.
- **Measurement harness** (`tests/capabilities/harness/harness.mjs`): the page the browser
  suites drive. It renders every state of the contract, mounts and unmounts a view in
  cycles, and renders the largest supported list.
- **Performance budgets** (`tests/capabilities/budgets.json`): the recorded bundle budget of
  every entry point of the subpath, the render-cost budget for the largest supported list
  and the memory budget for 200 mount/unmount cycles. The bundle budget test fails when a
  measurement exceeds the recorded budget, and `node tests/capabilities/measure.mjs
  --update` records a new one.

### Changed

- `src/capabilities/contracts.ts`: the five blocking states that did not carry
  `aria-disabled` — `at_limit`, `over_limit`, `flag_disabled`, `request_access_error` and
  `upgrade_unavailable` — now carry it, and the four that describe a reason now point at it
  with `aria-describedby`. A control that the blocking list blocks but that the state table
  did not mark as disabled told a person that it worked.
- `src/capabilities/can.ts`: the upgrade eligibility no longer carries a `product_id` key
  with an `undefined` value when the capability is not bound to a product; the key is
  omitted instead, because the contract types the field as required-when-present
  (`exactOptionalPropertyTypes`).
- `src/capabilities/can.ts`: the missing `CapabilityResult` import was added, so the module
  type-checks on its own, and the reason and the action of a state are read from the shared
  tables instead of from a second switch statement.
- The DOM surface creates a part when it is first shown and not before. A list of ten
  thousand controls no longer carries ten thousand empty dialogs, meters and reason
  paragraphs, and the render cost of that list fell from 3,541 ms to about 550 ms.

### Fixed

- The recorded bundle sizes were measured before the last change of `contracts.ts`,
  `tokens.ts` and `view.ts`, so they no longer described the surface they guarded. They
  were re-measured: `./capabilities` fell from 9,412 B to 7,141 B and
  `./capabilities/view` from 18,369 B to 14,780 B.
- The bundle budget test now checks the record against the live measurement, so a bundle
  that grew and a record that was never refreshed can no longer pass side by side. The
  record is re-written on purpose with `node tests/capabilities/measure.mjs --update`.
- The mount/unmount cycle rotates over the states that register the most — the plain
  control, a control with an action, a control with a meter and a control with an open
  upgrade dialog — instead of repeating the cheapest state two hundred times. The dialog
  registers a keydown handler for its focus trap, and a cycle that never opened a dialog
  could not have seen that handler leak. The suite also asserts that the cycle really
  registered something, so a leak check cannot pass by never registering anything.

### Notes for consumers

- The `./capabilities` entry points stay framework-free. The React binding lives in
  `@ottili/foundation-react` and should wrap the DOM surface published here rather than
  draw a second version of the same control.
- The new modules are not published yet: the manifest of the package names only
  `./capabilities` and `./capabilities/can`. The exact change is requested in
  `docs/gaps/PLT-W1-63.md` (X-4) and guarded by the packaging suite.
