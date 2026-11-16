import { useMemo } from 'react';
import type { SurfaceOptions } from '@bolerish/edge-styles';
import { AttributeScope, surface } from './surface/AttributeScope.js';
import { forwardRef, useImperativeHandle, type ReactNode, type Ref } from 'react';
import type { LightOptions } from '@bolerish/edge-core';
import { useLight, type Light } from './light/useLight.js';
import { LightContext } from './light/light-context.js';
import { Surface } from './surface/Surface.js';
import { Styles } from './styles/Styles.js';

export type Motion = NonNullable<LightOptions['motion']>;
export interface EdgeProviderProps {
  children: ReactNode;
  /** Opt in to a div boundary that discovers descendant data-edge-surface hosts. */
  discover?: boolean;
  /** Appearance defaults for automatically connected surfaces only. */
  surfaceOptions?: SurfaceOptions;
  /** Defaults to system, respecting motion and device preferences. */
  motion?: Motion;
  staticDirection?: LightOptions['staticDirection'];
  direction?: LightOptions['direction'];
  range?: number;
  intensity?: number;
  /** Optional handle for explicit refresh after position-only layout changes. */
  ref?: Ref<Light>;
}
/** Shares one light; optional discovery adds a DOM boundary for marked hosts. */
const EdgeProvider = forwardRef<Light, Omit<EdgeProviderProps, 'ref'>>(function EdgeProvider(
  {
    children,
    discover = false,
    surfaceOptions,
    motion = 'system',
    staticDirection,
    direction,
    range,
    intensity,
  },
  ref,
) {
  const light = useLight({ motion, range, intensity, staticDirection, direction });
  useImperativeHandle(ref, () => light, [light]);
  const {
    edgeStyle,
    pseudoElement,
    color,
    shadowColor,
    borderWidth,
    intensity: surfaceIntensity,
  } = surfaceOptions ?? {};
  const options = useMemo(
    () => ({
      edgeStyle,
      pseudoElement,
      color,
      shadowColor,
      borderWidth,
      intensity: surfaceIntensity,
    }),
    [edgeStyle, pseudoElement, color, shadowColor, borderWidth, surfaceIntensity],
  );
  return (
    <LightContext.Provider value={light}>
      {discover ? (
        <AttributeScope light={light} options={options}>
          {children}
        </AttributeScope>
      ) : (
        children
      )}
    </LightContext.Provider>
  );
});

export const Edge = { Provider: EdgeProvider, Surface, Styles, surface };
