// @ottili/foundation-capabilities — the notifications capability surface.
//
// A product publishes an *intent* — a template key and typed parameters — and never a rendered
// sentence. There is no operation here that takes a subject or a body string, which is what
// keeps one product's copy out of another product's locale.

import type { NotificationsPublishVerdict } from '@ottili/contracts-core/notifications';
import { NOTIFICATIONS_WIRE_TAG } from '@ottili/contracts-core/notifications';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/notifications' as const;

export interface InboxEntry {
  readonly delivery_id: string;
  readonly template_key: string;
  readonly parameters: readonly { readonly name: string; readonly value: unknown }[];
  readonly created_at: string;
  readonly read_at: string | null;
}

export interface NotificationsCapability {
  publish(input: {
    readonly template_key: string;
    readonly parameters: readonly {
      readonly name: string;
      readonly value: boolean | number | string | null;
    }[];
    readonly recipients: readonly string[];
    readonly dedupe_key: string;
    readonly dedupe_window_seconds?: number;
    readonly priority?: 'low' | 'normal' | 'high' | 'security';
  }): Promise<CapabilityResult<NotificationsPublishVerdict>>;
  inbox(options?: {
    readonly unread_only?: boolean;
    readonly limit?: number;
  }): Promise<CapabilityResult<readonly InboxEntry[]>>;
  markRead(deliveryId: string): Promise<CapabilityResult<void>>;
  setPreference(input: {
    readonly channel: string;
    readonly category: string;
    readonly enabled: boolean;
  }): Promise<CapabilityResult<void>>;
}

const OPERATIONS = [
  'notifications.publish',
  'notifications.inbox',
  'notifications.mark_read',
  'notifications.set_preference',
];

export function notificationsCapability(port: CapabilityPort): NotificationsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: NotificationsCapability = {
    // The dedupe key is the idempotency key. A retried publish is one notification, and the
    // caller does not have to invent a second key that means the same thing.
    publish: (body) =>
      invoke(port, {
        operation: 'notifications.publish',
        body: { dedupe_window_seconds: 3600, priority: 'normal', ...body },
        idempotencyKey: body.dedupe_key,
      }),
    inbox: (options) => invoke(port, { operation: 'notifications.inbox', body: options ?? {} }),
    markRead: (deliveryId) =>
      invoke(port, {
        operation: 'notifications.mark_read',
        body: { delivery_id: deliveryId },
        idempotencyKey: deliveryId,
      }),
    setPreference: (body) => invoke(port, { operation: 'notifications.set_preference', body }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.notifications',
    module_id: MODULE_ID,
    contract: 'contract://platform/notifications/v2',
    wire_tag: NOTIFICATIONS_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.notifications',
  });
}
