// @ottili/foundation-capabilities — the search capability surface.
//
// The surface returns provenance with every hit and reports what was dropped. A UI that shows
// nine results where the index matched twelve should be able to say why, and "three you no longer
// have access to" is a better answer than a shorter list.

import type { SearchSearchResult } from '@ottili/contracts-core/search';
import { SEARCH_WIRE_TAG } from '@ottili/contracts-core/search';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/search' as const;

export interface SearchCapability {
  /**
   * The ACL terms are *not* a parameter. They are resolved server-side from the caller's own
   * identity; a surface that let a client send its own grants would be a surface in which a
   * client can search as somebody else.
   */
  query(input: {
    readonly text: string;
    readonly product_ids?: readonly string[];
    readonly projections?: readonly string[];
    readonly limit?: number;
    readonly cursor?: string;
  }): Promise<CapabilityResult<SearchSearchResult>>;
}

const OPERATIONS = ['search.query'];

export function searchCapability(port: CapabilityPort): SearchCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: SearchCapability = {
    query: (body) => invoke(port, { operation: 'search.query', body: { limit: 20, ...body } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.search',
    module_id: MODULE_ID,
    contract: 'contract://platform/search/v2',
    wire_tag: SEARCH_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.search',
  });
}
