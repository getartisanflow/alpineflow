// @vitest-environment jsdom
// ============================================================================
// Connecting from either side of a schema row.
//
// Each schema row stamps four handles: a real target (left), a real source
// (right) and an opposite-side mirror of each. With `schemaSourceHandles` /
// `schemaTargetHandles: 'both'` the mirrors become live, so a row can start a
// connection from — and accept one on — either side. These tests cover the
// CORE half: what a press on a stacked pip starts, the positions reported on
// the connection, and the `-l` / `-r` pin written onto the created edge for a
// handle the schema marked `data-flow-handle-pin` (a non-natural side). The
// schema half — which handles are live / pinned for each option — is covered
// in flow-schema.test.ts.
// ============================================================================

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import Alpine from 'alpinejs';
import { registerFlowHandleDirective } from './directives/flow-handle';
import { installHandleDelegation } from './handle-delegation';
import type { FlowEdge } from '../core/types';

beforeAll(() => {
  if (typeof globalThis.CSS === 'undefined') {
    (globalThis as any).CSS = {};
  }
  if (typeof CSS.escape !== 'function') {
    CSS.escape = (value: string) => String(value);
  }
  if (typeof document.elementFromPoint !== 'function') {
    document.elementFromPoint = () => null;
  }
  registerFlowHandleDirective(Alpine);
});

function stubRect(el: HTMLElement, left: number, top: number, size = 10): void {
  el.getBoundingClientRect = () =>
    ({
      left, top, width: size, height: size, right: left + size, bottom: top + size,
      x: left, y: top, toJSON: () => {},
    }) as DOMRect;
}

function pointer(target: Element | Document, type: string, x = 0, y = 0): PointerEvent {
  const ev = new PointerEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return ev;
}

type Live = 'both' | 'default';

/**
 * Two schema-style nodes, A at x 0..200 and B at x 400..600, one `id` row each.
 * DOM order matches `renderRow`: real target, real source, mirror target, mirror
 * source — so on each side the mirror is the element on top.
 */
function mount(opts: { live?: Live; edges?: FlowEdge[] } = {}) {
  const live = opts.live ?? 'both';
  const capturedEdges: FlowEdge[] = [...(opts.edges ?? [])];
  const emitted: Array<{ event: string; detail: any }> = [];

  const host = document.createElement('div');
  host.classList.add('flow-container');
  const canvas = {
    edges: capturedEdges,
    _edgeMap: new Map(),
    _nodeMap: new Map(),
    selectedNodes: new Set<string>(),
    pendingConnection: null as any,
    _pendingReconnection: null as any,
    _connectValidating: false,
    _animationLocked: false,
    _config: { autoPanOnConnect: false, connectionSnapRadius: 50 } as Record<string, unknown>,
    _container: host,
    _announcer: null,
    viewport: { x: 0, y: 0, zoom: 1 },
    getNode(id: string) {
      return { id, connectable: true, position: { x: 0, y: 0 } };
    },
    addEdges(edge: FlowEdge | FlowEdge[]) {
      for (const e of Array.isArray(edge) ? edge : [edge]) capturedEdges.push(e);
    },
    addNodes() {},
    _emit(event: string, detail: any) {
      emitted.push({ event, detail });
    },
    _captureHistory() {},
    screenToFlowPosition(x: number, y: number) {
      return { x, y };
    },
  };
  (window as any).eitherSideCanvas = () => canvas;
  host.setAttribute('x-data', 'eitherSideCanvas()');

  const viewport = document.createElement('div');
  viewport.className = 'flow-viewport';
  host.appendChild(viewport);

  const makeNode = (id: string, x: number) => {
    const nodeEl = document.createElement('div');
    nodeEl.setAttribute('x-flow-node', '');
    nodeEl.setAttribute('data-flow-node-id', id);
    const row = document.createElement('div');
    row.className = 'flow-schema-row';
    nodeEl.appendChild(row);

    const make = (directive: string, mirror: boolean) => {
      const el = document.createElement('div');
      el.setAttribute(directive, '"id"');
      if (mirror) {
        el.classList.add('flow-schema-handle--mirror');
        if (live === 'both') {
          el.classList.add('flow-schema-handle--live');
          el.setAttribute('data-flow-handle-pin', '');
        } else {
          el.style.pointerEvents = 'none'; // what the stylesheet does to an inert mirror
        }
      }
      row.appendChild(el);
      return el;
    };
    const target = make('x-flow-handle:target.left', false);
    const source = make('x-flow-handle:source.right', false);
    const mirrorTarget = make('x-flow-handle:target.right', true);
    const mirrorSource = make('x-flow-handle:source.left', true);
    stubRect(target, x - 5, 5);
    stubRect(mirrorSource, x - 5, 5);
    stubRect(source, x + 195, 5);
    stubRect(mirrorTarget, x + 195, 5);
    viewport.appendChild(nodeEl);
    return { target, source, mirrorTarget, mirrorSource };
  };

  const a = makeNode('a', 0);
  const b = makeNode('b', 400);
  document.body.appendChild(host);
  stubRect(host, 0, 0, 1000);
  Alpine.initTree(host);
  const uninstall = installHandleDelegation(viewport, canvas);
  teardown.push(() => {
    uninstall();
    Alpine.destroyTree(host);
    host.remove();
  });
  return { canvas, capturedEdges, emitted, a, b };
}

const teardown: Array<() => void> = [];
afterEach(() => {
  while (teardown.length > 0) teardown.pop()?.();
});

/** Press `from`, drag past the threshold, release at (x, y). */
function drag(from: HTMLElement, x: number, y: number): void {
  const r = from.getBoundingClientRect();
  pointer(from, 'pointerdown', r.left + 5, r.top + 5);
  pointer(document, 'pointermove', x, y);
  pointer(document, 'pointerup', x, y);
}

const A_LEFT = { x: 0, y: 10 };
const B_LEFT = { x: 400, y: 10 };
const B_RIGHT = { x: 600, y: 10 };

const connectEvent = (emitted: Array<{ event: string; detail: any }>) =>
  emitted.find((e) => e.event === 'connect')?.detail.connection;

describe('connect from either side — drag', () => {
  it('starts from the LEFT pip and pins the source end -l', () => {
    const { a, capturedEdges, emitted } = mount();
    drag(a.mirrorSource, B_LEFT.x, B_LEFT.y);

    expect(capturedEdges).toHaveLength(1);
    expect(capturedEdges[0]).toMatchObject({ source: 'a', sourceHandle: 'id-l', target: 'b', targetHandle: 'id' });
    // The event carries the plain handle ids plus the positions actually used.
    expect(connectEvent(emitted)).toEqual({
      source: 'a', sourceHandle: 'id', target: 'b', targetHandle: 'id',
      sourcePosition: 'left', targetPosition: 'left',
    });
  });

  it('pins a drop on the RIGHT pip -r', () => {
    const { a, capturedEdges, emitted } = mount();
    drag(a.source, B_RIGHT.x, B_RIGHT.y);

    expect(capturedEdges[0]).toMatchObject({ sourceHandle: 'id', targetHandle: 'id-r' });
    expect(connectEvent(emitted)).toMatchObject({ sourcePosition: 'right', targetPosition: 'right' });
  });

  it('leaves natural ends unpinned, so they still follow the geometry', () => {
    const { a, capturedEdges, emitted } = mount();
    drag(a.source, B_LEFT.x, B_LEFT.y);

    expect(capturedEdges[0]).toMatchObject({ sourceHandle: 'id', targetHandle: 'id' });
    expect(connectEvent(emitted)).toMatchObject({ sourcePosition: 'right', targetPosition: 'left' });
  });

  it('never copies the positions onto the edge — they are event-only', () => {
    const { a, capturedEdges } = mount();
    drag(a.mirrorSource, B_LEFT.x, B_LEFT.y);

    expect('sourcePosition' in capturedEdges[0]).toBe(false);
    expect('targetPosition' in capturedEdges[0]).toBe(false);
  });
});

describe('connect from either side — pressing a stacked pip', () => {
  it('starts a new connection from the left pip when its target has no edge', () => {
    const { a, emitted } = mount();
    pointer(a.mirrorSource, 'pointerdown', A_LEFT.x, A_LEFT.y);
    pointer(document, 'pointermove', 300, 10);

    expect(emitted.map((e) => e.event)).toContain('connect-start');
    expect(emitted.map((e) => e.event)).not.toContain('reconnect-start');
    pointer(document, 'pointerup', 300, 10);
  });

  it('reconnects the edge on the left pip instead — the target gets first refusal', () => {
    // Regression guard for the frontv prototype, where the left source pip sat on
    // top of the target and swallowed every press, so edges there could no longer
    // be reconnected.
    const edge = { id: 'e1', source: 'b', sourceHandle: 'id', target: 'a', targetHandle: 'id' } as FlowEdge;
    const { a, emitted } = mount({ edges: [edge] });
    pointer(a.mirrorSource, 'pointerdown', A_LEFT.x, A_LEFT.y);
    pointer(document, 'pointermove', 300, 10);

    expect(emitted.map((e) => e.event)).toContain('reconnect-start');
    expect(emitted.map((e) => e.event)).not.toContain('connect-start');
    pointer(document, 'pointerup', 300, 10);
  });

  it('reconnects an edge pinned to the right pip from the right pip', () => {
    const edge = { id: 'e1', source: 'b', sourceHandle: 'id', target: 'a', targetHandle: 'id-r' } as FlowEdge;
    const { a, emitted } = mount({ edges: [edge] });
    pointer(a.mirrorTarget, 'pointerdown', 200, 10);
    pointer(document, 'pointermove', 300, 10);

    expect(emitted.find((e) => e.event === 'reconnect-start')?.detail.edge.id).toBe('e1');
    pointer(document, 'pointerup', 300, 10);
  });

  it('with inert mirrors (the defaults) a press on the right pip never tries to reconnect', () => {
    const edge = { id: 'e1', source: 'b', sourceHandle: 'id', target: 'a', targetHandle: 'id' } as FlowEdge;
    const { a, emitted } = mount({ live: 'default', edges: [edge] });
    pointer(a.source, 'pointerdown', 200, 10);
    pointer(document, 'pointermove', 300, 10);

    expect(emitted.map((e) => e.event)).toContain('connect-start');
    expect(emitted.map((e) => e.event)).not.toContain('reconnect-start');
    pointer(document, 'pointerup', 300, 10);
  });
});

describe('connect from either side — click-to-connect', () => {
  it('pins both ends when clicked from the left pip to the right pip', () => {
    const { a, b, capturedEdges, emitted } = mount();
    pointer(a.mirrorSource, 'pointerdown', A_LEFT.x, A_LEFT.y);
    pointer(document, 'pointerup', A_LEFT.x, A_LEFT.y);
    b.mirrorTarget.click();

    expect(capturedEdges[0]).toMatchObject({ sourceHandle: 'id-l', targetHandle: 'id-r' });
    expect(connectEvent(emitted)).toMatchObject({ sourceHandle: 'id', targetHandle: 'id', sourcePosition: 'left', targetPosition: 'right' });
  });
});
