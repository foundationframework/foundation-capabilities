// @ottili/foundation-capabilities — the files capability surface.
//
// What a product's UI calls to attach a file to one of its own subjects. `subject_type` is the
// product's own string and passes straight through; nothing here interprets it, which is the
// line that keeps HQ's idea of an invoice PDF out of `platform.files`.

import type { FilesFileRecord, FilesUploadSession } from '@ottili/contracts-core/files';
import { FILES_WIRE_TAG } from '@ottili/contracts-core/files';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/files' as const;

export interface FilesCapability {
  initiate(input: {
    readonly file_id: string;
    readonly media_type: string;
    readonly byte_size: number;
  }): Promise<CapabilityResult<FilesUploadSession>>;
  complete(input: {
    readonly session_id: string;
    readonly digest: string;
  }): Promise<CapabilityResult<{ readonly version: number }>>;
  read(fileId: string): Promise<CapabilityResult<FilesFileRecord>>;
  /**
   * Ask for a download. The result is a grant, not bytes: the caller redeems it, and a grant
   * that a UI holds without redeeming expires rather than becoming a permanent link.
   */
  download(input: {
    readonly file_id: string;
    readonly version?: number;
  }): Promise<CapabilityResult<{ readonly grant_id: string; readonly expires_at: string }>>;
  attach(input: {
    readonly file_id: string;
    readonly subject_type: string;
    readonly subject_id: string;
    readonly relation: string;
  }): Promise<CapabilityResult<void>>;
  forSubject(input: {
    readonly subject_type: string;
    readonly subject_id: string;
  }): Promise<CapabilityResult<readonly string[]>>;
}

const OPERATIONS = [
  'files.initiate',
  'files.complete',
  'files.read',
  'files.download',
  'files.attach',
  'files.for_subject',
];

export function filesCapability(port: CapabilityPort): FilesCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: FilesCapability = {
    initiate: (body) => invoke(port, { operation: 'files.initiate', body }),
    // The digest is the idempotency key: completing the same bytes twice is one version, and the
    // client does not have to invent a key that means the same thing.
    complete: (body) =>
      invoke(port, { operation: 'files.complete', body, idempotencyKey: body.digest }),
    read: (fileId) => invoke(port, { operation: 'files.read', body: { file_id: fileId } }),
    download: (body) => invoke(port, { operation: 'files.download', body }),
    attach: (body) => invoke(port, { operation: 'files.attach', body }),
    forSubject: (body) => invoke(port, { operation: 'files.for_subject', body }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.files',
    module_id: MODULE_ID,
    contract: 'contract://platform/files/v2',
    wire_tag: FILES_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.files',
  });
}
