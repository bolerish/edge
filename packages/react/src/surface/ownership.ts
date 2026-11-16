const listeners = new Set<() => void>();

export function observeSurfaceOwnership(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const explicit = new WeakSet<HTMLElement>();
const automatic = new WeakMap<HTMLElement, () => void>();

export function claimExplicitSurface(element: HTMLElement) {
  if (explicit.has(element)) return () => {};
  automatic.get(element)?.();
  explicit.add(element);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    explicit.delete(element);
    for (const listener of listeners) listener();
  };
}
export function isExplicitSurface(element: HTMLElement) {
  return explicit.has(element);
}
export function trackAutomaticSurface(element: HTMLElement, release: () => void) {
  automatic.set(element, release);
  return () => automatic.delete(element);
}
