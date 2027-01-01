// @ottili/foundation-capabilities — subpath "./dashboard"
//
// D0 stage: identity, runtime declaration and declared dependency edges only.
// Contract-bound behavior arrives in D1 (Prompt 07). Nothing here fakes a service.

import { FOUNDATION_PACKAGE_ID as FOUNDATION_CONTRACTS_ID } from '@ottili/foundation-contracts';
import { FOUNDATION_PACKAGE_ID as FOUNDATION_CORE_ID } from '@ottili/foundation-core';
import { FOUNDATION_PACKAGE_ID as FOUNDATION_CLIENT_ID } from '@ottili/foundation-client';
import { MODULE_ID as FOUNDATION_REACT_ID } from '@ottili/foundation-react/commands';
import { FOUNDATION_PACKAGE_ID as FOUNDATION_UI_ID } from '@ottili/foundation-ui';

export const MODULE_ID = 'ottili.foundation.capabilities/dashboard' as const;

export interface ModuleDescriptor {
  readonly module_id: string;
  readonly package: string;
  readonly version: string;
  readonly stage: 'D0';
  readonly declared_dependencies: readonly string[];
}

export function describeModule(): ModuleDescriptor {
  return Object.freeze({
    module_id: MODULE_ID,
    package: '@ottili/foundation-capabilities',
    version: '3.0.0-alpha.1',
    stage: 'D0' as const,
    declared_dependencies: Object.freeze([
      FOUNDATION_CONTRACTS_ID,
      FOUNDATION_CORE_ID,
      FOUNDATION_CLIENT_ID,
      FOUNDATION_REACT_ID,
      FOUNDATION_UI_ID,
    ]),
  });
}
