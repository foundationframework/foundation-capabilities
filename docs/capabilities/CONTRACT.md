# Component Contract — Ottili Foundation Capabilities

**Job:** PLT-W1-63 · **Task:** TASK-0002 (component contract: API, accessibility, tokens)
**Owned paths:** `packages/foundation-capabilities/src/capabilities/**`, `packages/foundation-capabilities/tests/capabilities/**`, `packages/foundation-capabilities/docs/capabilities/**`, `tests/foundation/capabilities/**`, `docs/foundation/capabilities/**`
**Status:** draft v2 — contract document + TypeScript types, mutually consistent and verified against the build.

## 1. Purpose

This document is the normative interface contract for every component, hook and utility
owned by the capability-aware UI layer (`@ottili/foundation-capabilities`). It is the single
source reviewers use to derive the test list: every `KeyboardMapEntry`, every
`ComponentStateEntry`, every `TokenConsumption` entry and every `I18nContract.key` in this
document must have a corresponding test in `packages/foundation-capabilities/tests/capabilities/`.

The machine-readable twin lives in `packages/foundation-capabilities/src/capabilities/contracts.ts`.
Where the two disagree, the TypeScript types win for compilation and this document wins for
human review; a drift between them is a defect in this job, caught by the contract-consistency test.

## 2. Scope and non-goals

- **In scope:** the contract *shape* for the capability-aware UI primitives — public props,
  controlled/uncontrolled usage, events, slots, refs, polymorphism, design-token consumption,
  accessibility, internationalisation and versioning.
- **Out of scope (other jobs):** the React/DOM bindings themselves (they live in
  `packages/foundation-react` and are owned by that package's maintainers); the underlying
  `entitlements.decide` gateway route (owned by the platform entitlements domain); the axe
  engine, the Playwright visual-baseline pipeline and the bundle-budget calculator (later
  tasks of this same job). This task delivers the contract and nothing else.

## 3. How to read a contract entry

Each entry below follows the same field order as `ComponentContract` in `contracts.ts`:

| Field | Meaning |
| --- | --- |
| `name` / `version` | Public export name and semver of the component. |
| `summary` | One sentence a reviewer can read in 5 s. |
| `props` | Public props with type, required-ness, default and description. |
| `controlled` / `uncontrolled` | Whether the component supports both modes. |
| `events` | Named events with payload shape and description. |
| `slots` | Composition slots. |
| `refs` | Refs exposed to parents. |
| `polymorphism` | How the component can be re-skinned (e.g. `as` prop). |
| `states` | Every state, with the roles/aria rendered in it. |
| `tokens` | Exact design tokens consumed, grouped by category. |
| `a11y` | Roles, keyboard map, focus order, live regions, target sizes, forced-colour and reduced-motion behaviour, logical CSS. |
| `i18n` | Every string key the component renders, locale formatting, RTL safety. |
| `versioning` | Public vs internal API and the breaking-change channel. |

## 4. Grounding

Every entry below is derived from the real exports in `packages/foundation-capabilities/src/`
and the existing primitives in `packages/foundation-ui/src/`. The `tokens` lists are the CSS
custom properties each component consumes. The `states` lists are the `FeatureState` values
from `@ottili/foundation-contracts/renderer` that the component may render.

**Catalogue keys referenced** (all must exist in both `de.json` and `en.json` of
`packages/foundation-design/src/messages.ts`; `missingKeys` from
`@ottili/foundation-core/i18n` is the contract the pseudo-locale test relies on):

