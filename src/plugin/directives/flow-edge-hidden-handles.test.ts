// @vitest-environment jsdom
import { describe, it, expect, beforeAll } from 'vitest';
import { resolveHandlePosition } from './flow-edge';

// ============================================================================
// Same-(id, type) handle pairs that are all hidden (display:none)
//
// Schema rows stamp a real handle plus an opposite-side mirror sharing one
// (id, type); `pickClosestHandle` takes whichever is closer to the opposing
// endpoint. When the rows are display:none (a consumer collapsing the node
// body), every candidate measures 0×0 at the origin, so the distance test
// ties and DOM order decided: targets always went LEFT, sources always RIGHT,
// wherever the other node was. With no handle geometry to go on, the side is
// now chosen from the node's own rect: the handle whose declared position
// faces the opposing endpoint wins.
//
// jsdom has no layout, so every un-stubbed rect is already 0×0 — exactly what
// a display:none handle measures in a browser. Only the node rect is stubbed.
// ============================================================================

// jsdom doesn't implement CSS.escape; these ids need no escaping, so a passthrough will do.
beforeAll(() => {
  if (typeof globalThis.CSS === 'undefined') {
    (globalThis as any).CSS = {};
  }
  if (typeof CSS.escape !== 'function') {
    CSS.escape = (value: string): string => String(value);
  }
});

const NODE_RECT = { left: 100, top: 100, right: 300, bottom: 200 };

function rect(r: { left: number; top: number; right: number; bottom: number }): DOMRect {
  return {
    ...r,
    x: r.left,
    y: r.top,
    width: r.right - r.left,
    height: r.bottom - r.top,
    toJSON: () => ({}),
  } as DOMRect;
}

function handle(id: string, type: 'source' | 'target', position: string): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('data-flow-handle-id', id);
  el.setAttribute('data-flow-handle-type', type);
  el.setAttribute('data-flow-handle-position', position);
  return el;
}

/** A schema-style row, DOM order as `renderRow` builds it: real target, real source, mirrors. */
function schemaNode(): { container: HTMLElement; nodeEl: HTMLElement } {
  const container = document.createElement('div');
  const nodeEl = document.createElement('div');
  nodeEl.setAttribute('data-flow-node-id', 'n1');
  nodeEl.getBoundingClientRect = () => rect(NODE_RECT);
  nodeEl.append(
    handle('id', 'target', 'left'),
    handle('id', 'source', 'right'),
    handle('id', 'target', 'right'), // mirror
    handle('id', 'source', 'left'), // mirror
  );
  container.appendChild(nodeEl);
  return { container, nodeEl };
}

const RIGHT_OF_NODE = { x: 600, y: 150 };
const LEFT_OF_NODE = { x: -200, y: 150 };

describe('resolveHandlePosition — all candidate handles hidden (0×0)', () => {
  it('sends a target to the RIGHT when the opposing node is to the right', () => {
    const { container, nodeEl } = schemaNode();
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, RIGHT_OF_NODE, nodeEl)).toBe('right');
  });

  it('sends a source to the LEFT when the opposing node is to the left', () => {
    const { container, nodeEl } = schemaNode();
    expect(resolveHandlePosition(container, 'n1', 'id', 'source', undefined, LEFT_OF_NODE, nodeEl)).toBe('left');
  });

  it('keeps the natural sides when they already face the opposing node', () => {
    const { container, nodeEl } = schemaNode();
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, LEFT_OF_NODE, nodeEl)).toBe('left');
    expect(resolveHandlePosition(container, 'n1', 'id', 'source', undefined, RIGHT_OF_NODE, nodeEl)).toBe('right');
  });

  it('keeps DOM order on an exact tie — the opposing centre straight above or below', () => {
    // Same asymmetric tie-break the measured path has: first in DOM wins.
    const { container, nodeEl } = schemaNode();
    const above = { x: 200, y: -300 };
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, above, nodeEl)).toBe('left');
    expect(resolveHandlePosition(container, 'n1', 'id', 'source', undefined, above, nodeEl)).toBe('right');
  });

  it('works for top/bottom pairs too', () => {
    const container = document.createElement('div');
    const nodeEl = document.createElement('div');
    nodeEl.setAttribute('data-flow-node-id', 'n1');
    nodeEl.getBoundingClientRect = () => rect(NODE_RECT);
    nodeEl.append(handle('h', 'target', 'top'), handle('h', 'target', 'bottom'));
    container.appendChild(nodeEl);
    expect(resolveHandlePosition(container, 'n1', 'h', 'target', undefined, { x: 200, y: 900 }, nodeEl)).toBe('bottom');
  });

  it('keeps DOM order when the node itself has no layout (viewport-culled / hidden tab)', () => {
    // A culled node is `display:none` as a whole: its own rect is 0×0 at the
    // screen origin too, so "which side faces the other node" would be measured
    // from (0,0) and every pair would pick right/bottom. With no geometry on
    // either the handles or the node, keep the DOM-order degradation the schema
    // fast path also relies on (canvas-dom.ts `schemaFieldIndexForEndpoint`).
    const { container, nodeEl } = schemaNode();
    nodeEl.getBoundingClientRect = () => rect({ left: 0, top: 0, right: 0, bottom: 0 });
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, RIGHT_OF_NODE, nodeEl)).toBe('left');
    expect(resolveHandlePosition(container, 'n1', 'id', 'source', undefined, LEFT_OF_NODE, nodeEl)).toBe('right');
  });

  it('understands corner positions', () => {
    const container = document.createElement('div');
    const nodeEl = document.createElement('div');
    nodeEl.setAttribute('data-flow-node-id', 'n1');
    nodeEl.getBoundingClientRect = () => rect(NODE_RECT);
    nodeEl.append(handle('h', 'target', 'top-left'), handle('h', 'target', 'bottom-right'));
    container.appendChild(nodeEl);
    expect(resolveHandlePosition(container, 'n1', 'h', 'target', undefined, { x: 900, y: 900 }, nodeEl)).toBe('bottom-right');
    expect(resolveHandlePosition(container, 'n1', 'h', 'target', undefined, { x: -900, y: -900 }, nodeEl)).toBe('top-left');
  });

  it('accounts for node rotation', () => {
    // Rotated 180°, the handle DECLARED on the left sits on the right on screen.
    // The caller rotates the returned side to world space afterwards
    // (rotateHandlePos), so the declared side that faces the other node is 'left'.
    const { container, nodeEl } = schemaNode();
    const rotated = { id: 'n1', position: { x: 0, y: 0 }, data: {}, rotation: 180 } as any;
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', rotated, RIGHT_OF_NODE, nodeEl)).toBe('left');
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', rotated, LEFT_OF_NODE, nodeEl)).toBe('right');
  });

  it('still prefers a measurable handle by distance when rects exist', () => {
    // Guard: the visible-row behaviour is unchanged.
    const { container, nodeEl } = schemaNode();
    const [realTarget, , mirrorTarget] = Array.from(nodeEl.children) as HTMLElement[];
    realTarget.getBoundingClientRect = () => rect({ left: 96, top: 146, right: 104, bottom: 154 });
    mirrorTarget.getBoundingClientRect = () => rect({ left: 296, top: 146, right: 304, bottom: 154 });
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, RIGHT_OF_NODE, nodeEl)).toBe('right');
    expect(resolveHandlePosition(container, 'n1', 'id', 'target', undefined, LEFT_OF_NODE, nodeEl)).toBe('left');
  });
});
