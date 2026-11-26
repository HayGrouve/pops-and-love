import type { BoxBuilderProps } from './BoxBuilder';

/**
 * Stands in for the builder in the hidden build (production before the prices are confirmed): next.config.ts aliases
 * `@/components/BoxBuilder` to this file there, so not a byte of the builder reaches production's scripts. A server component that
 * renders nothing; BoxSection never renders it anyway in that mode.
 */
export function BoxBuilder(props: BoxBuilderProps): null {
  void props;
  return null;
}
