// @ottili/foundation-capabilities — the settings and rollout capability surface.
//
// Two mechanisms, one owner, one module. A write carries the revision it believes is current;
// there is no overload that omits it, because a writer that did not read may not overwrite and
// making that optional in the client is how it becomes optional in practice.

import type {
  SettingsResolvedSetting,
  SettingsWriteVerdict,
} from '@ottili/contracts-core/settings';
import { SETTINGS_WIRE_TAG } from '@ottili/contracts-core/settings';
import type { RolloutEvaluation } from '@ottili/contracts-core/rollout';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/settings' as const;

export interface SettingsCapability {
  resolve(key: string): Promise<CapabilityResult<SettingsResolvedSetting>>;
  resolveAll(): Promise<CapabilityResult<readonly SettingsResolvedSetting[]>>;
  write(input: {
    readonly key: string;
    readonly scope: {
      readonly kind: 'device' | 'user' | 'product' | 'company' | 'platform';
      readonly device_id?: string;
      readonly product_id?: string;
    };
    readonly value: boolean | number | string | null;
    /** Required, and `null` asserts the value is currently unset. Absent is not a third option. */
    readonly if_match: string | null;
  }): Promise<CapabilityResult<SettingsWriteVerdict>>;
  /** One flag. The evaluation carries the store revision it used, so a stale cache is visible. */
  flag(key: string): Promise<CapabilityResult<RolloutEvaluation>>;
}

const OPERATIONS = [
  'settings.resolve',
  'settings.resolve_all',
  'settings.write',
  'rollout.evaluate',
];

export function settingsCapability(port: CapabilityPort): SettingsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: SettingsCapability = {
    resolve: (key) => invoke(port, { operation: 'settings.resolve', body: { key } }),
    resolveAll: () => invoke(port, { operation: 'settings.resolve_all' }),
    write: (body) => invoke(port, { operation: 'settings.write', body }),
    flag: (key) => invoke(port, { operation: 'rollout.evaluate', body: { key } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.settings',
    module_id: MODULE_ID,
    contract: 'contract://platform/settings/v2',
    wire_tag: SETTINGS_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.settings',
  });
}
