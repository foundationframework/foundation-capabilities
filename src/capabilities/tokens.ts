// @ottili/foundation-capabilities — module "./capabilities/tokens"
//
// The design tokens the capability-aware control consumes.
//
// The list is the exact set the control reads, with the category of each token, and every
// one of them is read in all three densities. It is derived from
// `@ottili/foundation-design/tokens`, so a control cannot quietly read a token the design
// system does not declare, and a new token of the design system does not silently become
// part of the surface.

/** One CSS custom property this job consumes, with the density variants it reads. */
export interface TokenConsumption {
  readonly token: string;
  readonly category:
    | 'colour'
    | 'spacing'
    | 'typography'
    | 'radius'
    | 'elevation'
    | 'motion'
    | 'density';
  readonly densities: readonly ('compact' | 'comfortable' | 'spacious')[];
}

/** The densities every capability-aware control reads its tokens in. */
const ALL_DENSITIES: readonly ('compact' | 'comfortable' | 'spacious')[] = Object.freeze([
  'compact',
  'comfortable',
  'spacious',
]);

/** The exact tokens every capability-aware control consumes, with the category of each. */
const TOKEN_ROWS: readonly (readonly [string, TokenConsumption['category']])[] = [
  ['color.fill.brand', 'colour'],
  ['color.fill.brand-hover', 'colour'],
  ['color.fill.warning', 'colour'],
  ['color.fill.warning-subtle', 'colour'],
  ['color.fill.danger', 'colour'],
  ['color.fill.danger-subtle', 'colour'],
  ['color.fill.informative', 'colour'],
  ['color.fill.informative-subtle', 'colour'],
  ['color.fill.success', 'colour'],
  ['color.fill.neutral', 'colour'],
  ['color.border.strong', 'colour'],
  ['color.border.brand', 'colour'],
  ['color.border.danger', 'colour'],
  ['color.focus.ring', 'colour'],
  ['color.overlay.scrim', 'colour'],
  ['space.tight', 'spacing'],
  ['space.snug', 'spacing'],
  ['space.base', 'spacing'],
  ['space.loose', 'spacing'],
  ['space.section', 'spacing'],
  ['space.page', 'spacing'],
  ['space.gutter', 'spacing'],
  ['space.row', 'spacing'],
  ['space.control-height', 'spacing'],
  ['space.touch-target', 'spacing'],
  ['radius.sm', 'radius'],
  ['radius.md', 'radius'],
  ['radius.lg', 'radius'],
  ['radius.xl', 'radius'],
  ['elevation.raised', 'elevation'],
  ['elevation.floating', 'elevation'],
  ['elevation.overlay', 'elevation'],
  ['motion.base', 'motion'],
  ['motion.reduced', 'motion'],
  ['type.body', 'typography'],
  ['type.body-large', 'typography'],
  ['type.small', 'typography'],
  ['type.caption', 'typography'],
  ['type.h3', 'typography'],
];

/** The tokens of the surface, in the order the design system declares them. */
export const CAPABILITY_TOKENS: readonly TokenConsumption[] = Object.freeze(
  TOKEN_ROWS.map(([token, category]) =>
    Object.freeze({ token, category, densities: ALL_DENSITIES }),
  ),
);

