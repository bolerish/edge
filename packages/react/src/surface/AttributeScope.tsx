import { useRef, type ReactNode } from 'react';
import { getSurfaceProps, type SurfaceOptions } from '@bolerish/edge-styles';
import { registerLightSurface, type Light } from '../light/useLight.js';
import { useBrowserLayoutEffect } from './useBrowserLayoutEffect.js';
import { bindSurfaceAppearance } from './appearance.js';
import { isExplicitSurface, observeSurfaceOwnership, trackAutomaticSurface } from './ownership.js';

export const surface = Object.freeze({ 'data-edge-surface': '' });
const boundary = 'data-edge-scope';

export function AttributeScope({
  light,
  options,
  children,
}: {
  light: Light;
  options: SurfaceOptions;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useBrowserLayoutEffect(() => {
    const root = ref.current!;
    let active = true;
    const appearanceProps = getSurfaceProps(options);
    const bindings = new Map<HTMLElement, () => void>();
    function release(element: HTMLElement) {
      bindings.get(element)?.();
      bindings.delete(element);
    }
    function reconcile() {
      if (!active) return;
      const wanted = new Set(
        [...root.querySelectorAll<HTMLElement>('[data-edge-surface]')].filter(
          (element) => element.closest(`[${boundary}]`) === root && !isExplicitSurface(element),
        ),
      );
      for (const element of bindings.keys()) if (!wanted.has(element)) release(element);
      for (const element of wanted) {
        if (bindings.has(element)) continue;
        const registration = registerLightSurface(
          light,
          element,
          options.edgeStyle ?? 'raised',
          true,
        );
        const appearance = bindSurfaceAppearance(element, appearanceProps);
        const untrack = trackAutomaticSurface(element, () => release(element));
        bindings.set(element, () => {
          untrack();
          appearance.destroy();
          registration.destroy();
        });
      }
    }
    // Ownership can move between scopes in one mutation batch; release before acquiring.
    const observer = new root.ownerDocument.defaultView!.MutationObserver(() => {
      for (const element of bindings.keys()) {
        if (
          !root.contains(element) ||
          element.closest(`[${boundary}]`) !== root ||
          !element.hasAttribute('data-edge-surface')
        )
          release(element);
      }
      queueMicrotask(reconcile);
    });
    observer.observe(root.ownerDocument.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-edge-surface', boundary],
    });
    const unsubscribe = observeSurfaceOwnership(() => queueMicrotask(reconcile));
    reconcile();
    return () => {
      active = false;
      observer.disconnect();
      unsubscribe();
      for (const element of bindings.keys()) release(element);
    };
  }, [light, options]);
  return (
    <div ref={ref} data-edge-scope="">
      {children}
    </div>
  );
}
