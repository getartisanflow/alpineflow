/// <reference types="vite/client" />
/**
 * Issue #109 — an edge picks the wrong handle side when the other node is culled.
 *
 * A viewport-culled node is `display: none`, so its rect is all zeros and its
 * centre used to read as (0, 0). The visible node at the other end of the edge
 * then chose its handle as if the culled node were at the top-left of the screen.
 *
 * Here `b` sits far to the RIGHT of `a`, so `a`'s end of the edge belongs on
 * `a`'s right side. With `b` culled and the edge re-measured, it must stay there.
 */
import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import structuralCss from '../../css/structural.css?raw';
import themeCss from '../../css/theme-default.css?raw';
import { mountCanvas, unmountAll, nextFrame } from './helpers/mount';

const FIELDS = [{ name: 'id' }, { name: 'user_id' }, { name: 'email' }];

function schemaTemplate(): HTMLElement {
    const viewport = document.createElement('div');
    viewport.setAttribute('x-flow-viewport', '');
    const template = document.createElement('template');
    template.setAttribute('x-for', 'node in nodes');
    template.setAttribute(':key', 'node.id');
    const node = document.createElement('div');
    node.setAttribute('x-flow-node', 'node');
    node.setAttribute('x-flow-schema', '');
    template.content.appendChild(node);
    viewport.appendChild(template);
    return viewport;
}

interface Case {
    culling: boolean;
    viewport?: { x: number; y: number; zoom: number };
    edge?: Record<string, unknown>;
}

/** Flow-space x of the edge endpoint that lands on node `a` (the visible node). */
async function endpointOnA({ culling, viewport, edge }: Case): Promise<{ x: number; aLeft: number; aRight: number; bCulled: boolean }> {
    const nodes = [
        { id: 'a', position: { x: 40, y: 40 }, data: { label: 'a', fields: [...FIELDS] } },
        { id: 'b', position: { x: 3000, y: 40 }, data: { label: 'b', fields: [...FIELDS] } },
    ];
    const edges = [{ id: 'e', source: 'b', target: 'a', sourceHandle: 'id', targetHandle: 'id', type: 'straight', ...edge }];
    const { canvas, scope } = await mountCanvas(
        { nodes, edges, viewportCulling: culling, ...(viewport ? { viewport } : {}) },
        schemaTemplate(),
    );
    for (let i = 0; i < 60; i++) {
        if ((scope.nodes as any[]).every((n) => n.dimensions?.width)) break;
        await nextFrame();
    }
    await nextFrame(3);
    if (culling) {
        const vp = scope.viewport;
        scope._onViewportTransform({ x: vp.x - 1, y: vp.y, zoom: vp.zoom });
        await nextFrame(3);
        scope._onViewportTransform({ x: vp.x, y: vp.y, zoom: vp.zoom });
        await nextFrame(3);
    }
    // Re-measure the edge while b is culled, the way a drag of `a` would.
    const a0 = (scope.nodes as any[]).find((n) => n.id === 'a');
    a0.position = { x: a0.position.x + 1, y: a0.position.y };
    await nextFrame(3);
    a0.position = { x: a0.position.x - 1, y: a0.position.y };
    await nextFrame(4);

    const a = canvas.querySelector('[data-flow-node-id="a"]') as HTMLElement;
    const b = canvas.querySelector('[data-flow-node-id="b"]') as HTMLElement;
    const vpEl = canvas.querySelector('[x-flow-viewport]') as HTMLElement;
    const path = canvas.querySelector('g[data-flow-edge-id="e"] path')!;
    const d = path.getAttribute('d')!;
    // Straight edge: "M sx,sy L tx,ty" — the target end is on `a`.
    const m = d.match(/L\s*(-?[\d.]+),/);
    const vp = scope.viewport;
    const cr = canvas.getBoundingClientRect();
    const ar = a.getBoundingClientRect();
    return {
        x: Number(m![1]),
        aLeft: (ar.left - cr.left - vp.x) / vp.zoom,
        aRight: (ar.right - cr.left - vp.x) / vp.zoom,
        bCulled: b.style.display === 'none',
    };
}

describe('edge handle side when the opposing node is viewport-culled (#109)', () => {
    beforeAll(() => {
        const style = document.createElement('style');
        style.textContent = `${structuralCss}\n${themeCss}`;
        document.head.appendChild(style);
    });
    afterEach(() => unmountAll());

    it.each([
        { label: 'zoom 1', viewport: undefined },
        { label: 'zoom 1.5, panned', viewport: { x: -20, y: 15, zoom: 1.5 } },
    ])('keeps the visible node endpoint on the side facing the culled node — $label', async ({ viewport }) => {
        const off = await endpointOnA({ culling: false, viewport });
        unmountAll();
        const on = await endpointOnA({ culling: true, viewport });
        expect(off.bCulled).toBe(false);
        expect(on.bCulled).toBe(true);
        // Sanity: without culling the endpoint is on a's right side.
        expect(Math.abs(off.x - off.aRight)).toBeLessThan(3);
        expect(Math.abs(on.x - on.aRight)).toBeLessThan(3);
    });
});
