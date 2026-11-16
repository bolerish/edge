// @vitest-environment jsdom
import { StrictMode } from 'react';
import { render, act, cleanup } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Edge, useSurface } from '../index.js';

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('discovers dynamic hosts, isolates nested scopes, preserves classes and cleans removed markers', async () => {
  const scene = (extra: boolean) => (
    <StrictMode>
      <Edge.Provider discover surfaceOptions={{ edgeStyle: 'recessed' }}>
        <button {...Edge.surface} className="consumer" style={{ background: 'red' }}>
          outer
        </button>
        {extra ? <button {...Edge.surface}>dynamic</button> : null}
        <Edge.Provider discover>
          <button {...Edge.surface}>inner</button>
        </Edge.Provider>
        <Edge.Surface {...Edge.surface}>explicit</Edge.Surface>
        {createPortal(<button {...Edge.surface}>portal</button>, document.body)}
      </Edge.Provider>
    </StrictMode>
  );
  const view = render(scene(false));
  await act(async () => {});
  const outer = view.getByText('outer');
  expect(outer.classList.contains('consumer')).toBe(true);
  expect(outer.style.background).toBe('red');
  expect(outer.classList.contains('bolerish-edge-recessed')).toBe(true);
  expect(view.getByText('inner').classList.contains('bolerish-edge-recessed')).toBe(false);
  expect(view.getByText('portal').classList.contains('bolerish-edge')).toBe(false);
  expect(view.getByText('explicit').classList.contains('bolerish-edge-recessed')).toBe(false);
  view.rerender(scene(true));
  await act(async () => {});
  expect(view.getByText('dynamic').classList.contains('bolerish-edge')).toBe(true);
  await act(async () => {
    outer.removeAttribute('data-edge-surface');
  });
  expect(outer.className).toBe('consumer');
  view.rerender(scene(false));
  await act(async () => {});
  expect(view.queryByText('dynamic')).toBe(null);
});
it('keeps default providers DOM-free and emits discovery markers on the server', () => {
  expect(
    renderToString(
      <Edge.Provider>
        <button>plain</button>
      </Edge.Provider>,
    ),
  ).toBe('<button>plain</button>');
  const html = renderToString(
    <Edge.Provider discover>
      <button {...Edge.surface}>marked</button>
    </Edge.Provider>,
  );
  expect(html).toContain('data-edge-scope');
  expect(html).toContain('data-edge-surface');
});

it('hands a marked host between automatic and explicit ownership', async () => {
  const options = { edgeStyle: 'recessed' as const };
  function Button({ direct }: { direct: boolean }) {
    const ref = useSurface<HTMLButtonElement>();
    return (
      <button {...Edge.surface} ref={direct ? ref : undefined}>
        handoff
      </button>
    );
  }
  const scene = (direct: boolean) => (
    <Edge.Provider discover surfaceOptions={options}>
      <Button direct={direct} />
    </Edge.Provider>
  );
  const view = render(scene(false));
  await act(async () => {});
  const element = view.getByText('handoff');
  expect(element.classList.contains('bolerish-edge-recessed')).toBe(true);
  view.rerender(scene(true));
  await act(async () => {});
  expect(element.classList.contains('bolerish-edge-recessed')).toBe(false);
  view.rerender(scene(false));
  await act(async () => {});
  expect(element.classList.contains('bolerish-edge-recessed')).toBe(true);
});
