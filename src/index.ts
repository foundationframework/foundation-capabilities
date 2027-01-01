// @ottili/foundation-capabilities — the typed edge between a product's UI and a platform mechanism.
//
// Workstreams H, I and J. A capability surface offers the operations a mechanism has and turns
// every outcome into the state vocabulary Foundation's renderer already knows how to draw. It is
// not a component (workstream E owns those) and not a transport (`@ottili/foundation-client` owns
// that): it is the part in between, and it exists so that two products do not each decide for
// themselves whether a 403 is "forbidden" or "something went wrong".
//
// `./dashboard` is still the D0 scaffold (workstream K) -- no v2 backend route exists for it yet,
// see GAP_AUDIT.md. `./registry` was ported to a real implementation (foundation-2.1, ported from
// the v1 gap-closing pass) against the real, running services/gateway/src/domains/registry.mjs.

export const FOUNDATION_PACKAGE_ID = '@ottili/foundation-capabilities' as const;
export const FOUNDATION_PACKAGE_VERSION = '3.0.0-alpha.1' as const;
export const FOUNDATION_RUNTIME_SUPPORT = ['B', '-', 'S', '-'] as const;
export const MODULE_ID = 'ottili.foundation.capabilities/index' as const;

export { describeCapability, failed, invoke, ok, stateForProblem } from './capability.js';
export type {
  CapabilityCallOutcome,
  CapabilityDescriptor,
  CapabilityPort,
  CapabilityResult,
} from './capability.js';

export { actionsCapability, describe as describeActions } from './actions.js';
export type { ActionsCapability, ActionSummary } from './actions.js';

export { approvalsCapability, describe as describeApprovals } from './approvals.js';
export type { ApprovalsCapability } from './approvals.js';
export { describeLegal, describePrivacy, legalCapability, privacyCapability } from './legal.js';
export type {
  ConsentState,
  LegalCapability,
  LegalDocumentView,
  LegalFooter,
  PrivacyCapability,
} from './legal.js';

export { filesCapability, describe as describeFiles } from './files.js';
export type { FilesCapability } from './files.js';

export { flowsCapability, describe as describeFlows } from './flows.js';
export type { FlowsCapability } from './flows.js';

export { integrationsCapability, describe as describeIntegrations } from './integrations.js';
export type { IntegrationsCapability } from './integrations.js';

export { notificationsCapability, describe as describeNotifications } from './notifications.js';
export type { InboxEntry, NotificationsCapability } from './notifications.js';

export { registryCapability, describe as describeRegistry } from './registry.js';
export type {
  RegistryCapability,
  RegistryRecord,
  RegistryRevision,
  RegistrySubmitResult,
  RegistryAuditEntry,
  RegistryVerifyProblem,
} from './registry.js';

export { searchCapability, describe as describeSearch } from './search.js';
export type { SearchCapability } from './search.js';

export { settingsCapability, describe as describeSettings } from './settings.js';
export type { SettingsCapability } from './settings.js';

export {
  checkCapability,
  disabledReason,
  type CapabilityCheck,
  type CanResult,
} from './capabilities/can.js';

import { describe as actions } from './actions.js';
import { describe as approvals } from './approvals.js';
import { describeLegal as legal, describePrivacy as privacy } from './legal.js';
import { describe as files } from './files.js';
import { describe as flows } from './flows.js';
import { describe as integrations } from './integrations.js';
import { describe as notifications } from './notifications.js';
import { describe as registry } from './registry.js';
import { describe as search } from './search.js';
import { describe as settings } from './settings.js';
import type { CapabilityDescriptor } from './capability.js';

/**
 * Every capability this package offers.
 *
 * Derived from the modules rather than listed by hand, so a surface cannot be advertised without
 * existing and cannot exist without being advertised. The gate reads this.
 */
export function capabilities(): readonly CapabilityDescriptor[] {
  return Object.freeze(
    [
      actions(),
      approvals(),
      files(),
      flows(),
      integrations(),
      legal(),
      notifications(),
      privacy(),
      registry(),
      search(),
      settings(),
    ].sort((a, b) =>
      a.capability_id < b.capability_id ? -1 : a.capability_id > b.capability_id ? 1 : 0,
    ),
  );
}
