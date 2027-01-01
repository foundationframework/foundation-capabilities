// @ottili/foundation-capabilities — the legal and privacy capability surfaces.
//
// §19 of the legal appendix lists nine surfaces. What they have in common, and what shapes this
// module, is that none of them may present a legal fact the registry has not established.
//
// So the surface has no `publish`, no `approve` and no `setSourceVerified`. It reads what is in
// force and it records what a person did — an acceptance, a consent choice, a privacy request.
// Everything that decides whether something *may* be shown happens behind the port, because a UI
// that could decide would be a second place where "is this approved" is answered.
//
// The document viewer returns bytes *and* their digest, and the footer returns links *and* the
// locales it refused. A surface that returned only what it had would render a footer with four
// links where there should be six and look complete.

import type {
  LegalAcceptance,
  LegalDocument,
  LegalGateEvaluation,
} from '@ottili/contracts-core/legal';
import { LEGAL_WIRE_TAG } from '@ottili/contracts-core/legal';
import type {
  PrivacyCaseType,
  PrivacyConsentCategory,
  PrivacyConsentRecord,
  PrivacyPrivacyCase,
} from '@ottili/contracts-core/privacy';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/legal' as const;

/** A footer's links, and the locales that have none. */
export interface LegalFooter {
  readonly entity_line: string | null;
  readonly links: readonly {
    readonly document_id: string;
    readonly label_key: string;
    readonly path: string;
    readonly version: string;
  }[];
  /**
   * Documents with no approved version in this locale.
   *
   * Rendered as an absence a reader can see rather than dropped. §21(6) blocks a locale rather
   * than falling back, and a footer that silently showed five of seven links would hide that.
   */
  readonly blocked_documents: readonly string[];
}

/** A document as the viewer receives it: the exact bytes, and what identifies them. */
export interface LegalDocumentView {
  readonly document: LegalDocument;
  readonly text: string;
  readonly digest: string;
  readonly archive_path: string;
}

export interface LegalCapability {
  /** Registry-derived footer for one locale. Never a static list. */
  footer(input: {
    readonly locale: string;
    readonly product: string;
    readonly region: string;
  }): Promise<CapabilityResult<LegalFooter>>;
  /** The exact immutable bytes, with the digest that identifies them. */
  view(input: {
    readonly document_id: string;
    readonly locale: string;
    readonly version?: string;
  }): Promise<CapabilityResult<LegalDocumentView>>;
  /** Current, superseded and withdrawn versions, for the history view. */
  history(input: {
    readonly document_id: string;
    readonly locale: string;
  }): Promise<CapabilityResult<readonly LegalDocument[]>>;
  /** What this company still owes, recomputed. */
  coverage(input: { readonly company_id: string; readonly locale: string }): Promise<
    CapabilityResult<{
      readonly gaps: readonly { readonly document_id: string; readonly reason: string }[];
      readonly missing_locales: readonly string[];
    }>
  >;
  /**
   * Accept one exact version.
   *
   * The caller sends the digest it displayed. The mechanism compares it against what is in force
   * and refuses a mismatch — which is what stops an acceptance being recorded against bytes the
   * person never saw, after a tab has been open for a week.
   */
  accept(input: {
    readonly record_id: string;
    readonly digest: string;
    readonly locale: string;
    readonly channel: 'web_clickwrap' | 'console_admin' | 'api' | 'cli';
    readonly authority_basis: 'self' | 'company_admin_representation';
  }): Promise<CapabilityResult<LegalAcceptance>>;
  /** Everything this company accepted, with the bytes, as an export. */
  exportAcceptances(): Promise<CapabilityResult<readonly LegalAcceptance[]>>;
  /** The DPA for this company and product, with the annex that applies. */
  dpa(input: {
    readonly company_id: string;
    readonly product: string;
    readonly locale: string;
  }): Promise<CapabilityResult<LegalDocumentView>>;
  /** An App's disclosure bundle, pinned to the listing version it was shown for. */
  appDisclosure(input: {
    readonly app_id: string;
    readonly listing_version: string;
    readonly locale: string;
  }): Promise<
    CapabilityResult<{
      readonly permissions: readonly string[];
      readonly data_use: readonly string[];
      readonly egress: readonly string[];
      readonly privacy_url: string | null;
      readonly retention: string | null;
      readonly subprocessors: readonly string[];
      readonly listing_version: string;
    }>
  >;
  /** The release gate evaluations, for the Console legal area. Read-only, always. */
  releaseGates(input: {
    readonly release_profile: string;
  }): Promise<CapabilityResult<readonly LegalGateEvaluation[]>>;
}

const LEGAL_OPERATIONS = [
  'legal.footer',
  'legal.document.view',
  'legal.document.history',
  'legal.acceptance.coverage',
  'legal.acceptance.record',
  'legal.acceptance.export',
  'legal.dpa.read',
  'legal.app.disclosure',
  'legal.release.gates',
];

export function legalCapability(port: CapabilityPort): LegalCapability {
  const capability: LegalCapability = {
    accept: (body) =>
      invoke(port, {
        body,
        // The digest is the idempotency key. Accepting the same version twice is one act, and a
        // double submit must not produce two records to reconcile later.
        idempotencyKey: `${body.record_id}:${body.digest}`,
        operation: 'legal.acceptance.record',
      }),
    appDisclosure: (body) => invoke(port, { body, operation: 'legal.app.disclosure' }),
    coverage: (body) => invoke(port, { body, operation: 'legal.acceptance.coverage' }),
    dpa: (body) => invoke(port, { body, operation: 'legal.dpa.read' }),
    exportAcceptances: () => invoke(port, { operation: 'legal.acceptance.export' }),
    footer: (body) => invoke(port, { body, operation: 'legal.footer' }),
    history: (body) => invoke(port, { body, operation: 'legal.document.history' }),
    releaseGates: (body) => invoke(port, { body, operation: 'legal.release.gates' }),
    view: (body) => invoke(port, { body, operation: 'legal.document.view' }),
  };
  return Object.freeze(capability);
}

export function describeLegal(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.legal',
    contract: 'contract://platform/legal-surface/v2',
    module_id: MODULE_ID,
    operations: LEGAL_OPERATIONS,
    owner: 'platform.legal',
    wire_tag: LEGAL_WIRE_TAG,
  });
}

/* ------------------------------------------------------------------- privacy */

export interface ConsentState {
  readonly policy_version: string;
  readonly categories: readonly {
    readonly category: PrivacyConsentCategory;
    readonly granted: boolean;
    readonly vendors: readonly { readonly vendor_id: string; readonly display_name: string }[];
  }[];
  /** The record the current state comes from, so a person can see when they chose. */
  readonly recorded_at: string | null;
}

export interface PrivacyCapability {
  /** Open a request. The type decides the deadline; the caller does not send one. */
  requestCase(input: {
    readonly type: PrivacyCaseType;
    readonly scope: {
      readonly products: readonly string[];
      readonly data_classes: readonly string[];
    };
  }): Promise<CapabilityResult<PrivacyPrivacyCase>>;
  /** Status only. The result itself is delivered through a secure channel, never in a status poll. */
  caseStatus(caseId: string): Promise<CapabilityResult<PrivacyPrivacyCase>>;
  /** A one-time, expiring reference to the answer. */
  caseResult(
    caseId: string,
  ): Promise<CapabilityResult<{ readonly url: string; readonly expires_at: string }>>;
  /** The current consent state, per category, with the vendors each one gates. */
  consent(): Promise<CapabilityResult<ConsentState>>;
  /**
   * Record a choice.
   *
   * Granular by category. A single "accept all" that the UI expands into categories would make
   * the record say something the person was never shown.
   */
  setConsent(input: {
    readonly policy_version: string;
    readonly decisions: readonly {
      readonly category: PrivacyConsentCategory;
      readonly granted: boolean;
    }[];
  }): Promise<CapabilityResult<PrivacyConsentRecord>>;
  /** Every choice this subject has made, which is the proof withdrawal took effect. */
  consentHistory(): Promise<CapabilityResult<readonly PrivacyConsentRecord[]>>;
}

const PRIVACY_OPERATIONS = [
  'privacy.case.request',
  'privacy.case.status',
  'privacy.case.result',
  'privacy.consent.read',
  'privacy.consent.set',
  'privacy.consent.history',
];

export function privacyCapability(port: CapabilityPort): PrivacyCapability {
  const capability: PrivacyCapability = {
    caseResult: (caseId) =>
      invoke(port, { body: { case_id: caseId }, operation: 'privacy.case.result' }),
    caseStatus: (caseId) =>
      invoke(port, { body: { case_id: caseId }, operation: 'privacy.case.status' }),
    consent: () => invoke(port, { operation: 'privacy.consent.read' }),
    consentHistory: () => invoke(port, { operation: 'privacy.consent.history' }),
    requestCase: (body) => invoke(port, { body, operation: 'privacy.case.request' }),
    setConsent: (body) =>
      invoke(port, {
        body,
        idempotencyKey: `${body.policy_version}:${body.decisions
          .map((decision) => `${decision.category}=${String(decision.granted)}`)
          .sort()
          .join(',')}`,
        operation: 'privacy.consent.set',
      }),
  };
  return Object.freeze(capability);
}

export function describePrivacy(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.privacy',
    contract: 'contract://platform/legal-surface/v2',
    module_id: MODULE_ID,
    operations: PRIVACY_OPERATIONS,
    owner: 'platform.legal',
    // The contract's tag, not the privacy record set's own `PRIVACY_WIRE_TAG`. Both descriptors
    // front `contract://platform/legal-surface/v2` — the frozen vocabulary gives platform.legal
    // one app-surface contract — and a descriptor that advertised a different tag than the
    // contract it names would make "which tag does this surface speak" a question with two
    // answers.
    wire_tag: LEGAL_WIRE_TAG,
  });
}
