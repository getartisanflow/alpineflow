/// <reference types="vite/client" />
/**
 * Moving an edge's SOURCE end (grab the line near its source end) must show
 * where it can land, the way moving a target end rings the target handles.
 * Source handles are the drop targets for that gesture, so they get the rings:
 * the container gets `.flow-reconnecting-source` (not `.flow-connecting`, so
 * target handles stay unringed) and each source handle `.flow-handle-valid` /
 * `.flow-handle-invalid` against the edge's fixed target.
 *
 * Needs the real cascade (outline colours) and hit-testing, so browser-only.
 */
import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import structuralCss from '../../css/structural.css?raw';
import themeCss from '../../css/theme-default.css?raw';
import { mountCanvas, unmountAll, nextFrame } from './helpers/mount';

beforeAll(() => {
    const style = document.createElement('style');
    style.textContent = `${structuralCss}\n${themeCss}`;
    document.head.appendChild(style);
});

afterEach(() => unmountAll());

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

/** Edge e1: a.user_id → b.id. c is a third table the source end could move to. */
async function mount(config: Record<string, unknown> = {}) {
    const { canvas, flow } = await mountCanvas(
        {
            nodes: [
                { id: 'a', position: { x: 20, y: 20 }, data: { label: 'posts', fields: [{ name: 'user_id', type: 'uuid' }] } },
                { id: 'b', position: { x: 180, y: 160 }, data: { label: 'users', fields: [{ name: 'id', type: 'uuid' }] } },
                { id: 'c', position: { x: 20, y: 300 }, data: { label: 'comments', fields: [{ name: 'id', type: 'uuid' }, { name: 'user_id', type: 'uuid' }] } },
            ],
            edges: [{ id: 'e1', source: 'a', sourceHandle: 'user_id', target: 'b', targetHandle: 'id' }],
            ...config,
        },
        schemaTemplate(),
    );
    await nextFrame(3);

    const ev = (type: string, p: { x: number; y: number }) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, pointerId: 1, isPrimary: true });

    /** Press e1's line just off its SOURCE end and drag away. */
    const grabSourceEnd = async () => {
        const path = [...canvas.querySelectorAll('[data-flow-edge-id="e1"] path')].pop() as SVGPathElement;
        const pt = path.getPointAtLength(8);
        const p = new DOMPoint(pt.x, pt.y).matrixTransform(path.getScreenCTM()!);
        document.elementFromPoint(p.x, p.y)!.dispatchEvent(ev('pointerdown', p));
        document.dispatchEvent(ev('pointermove', { x: p.x + 30, y: p.y + 60 }));
        await nextFrame(2);
    };
    const release = async () => {
        document.dispatchEvent(ev('pointerup', { x: 2, y: 2 }));
        await nextFrame(2);
    };

    const handles = (nodeId: string, type: 'source' | 'target') =>
        [...canvas.querySelectorAll(`[data-flow-node-id="${nodeId}"] [data-flow-handle-type="${type}"]`)] as HTMLElement[];
    const marks = (els: HTMLElement[]) =>
        els.map(el => (el.classList.contains('flow-handle-valid') ? 'valid' : el.classList.contains('flow-handle-invalid') ? 'invalid' : ''));

    return { canvas, flow, grabSourceEnd, release, handles, marks };
}

describe('reconnect: moving a SOURCE end rings the source handles', () => {
    it('marks the source handles valid / invalid against the fixed target', async () => {
        const t = await mount({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
        await t.grabSourceEnd();

        // Guard: the gesture really is a source-end reconnect of e1.
        expect(t.canvas.querySelector('[data-flow-edge-id="e1"]')!.classList.contains('flow-edge-reconnecting')).toBe(true);

        expect(t.canvas.classList.contains('flow-reconnecting-source')).toBe(true);
        expect(t.canvas.classList.contains('flow-connecting')).toBe(false);
        // c's sources can take the end; b's would connect b to itself.
        expect(new Set(t.marks(t.handles('c', 'source')))).toEqual(new Set(['valid']));
        expect(new Set(t.marks(t.handles('b', 'source')))).toEqual(new Set(['invalid']));
        // Targets are not drop spots for this gesture.
        expect(t.canvas.querySelectorAll('.flow-handle-target.flow-handle-valid')).toHaveLength(0);
        await t.release();
    });

    it('shows the rings: valid and invalid sources get outlines in different colours', async () => {
        const t = await mount({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
        await t.grabSourceEnd();
        const valid = getComputedStyle(t.handles('c', 'source')[0]);
        const invalid = getComputedStyle(t.handles('b', 'source')[0]);
        expect(valid.outlineStyle).toBe('solid');
        expect(invalid.outlineStyle).toBe('solid');
        expect(valid.outlineColor).not.toBe(invalid.outlineColor);
        await t.release();
    });

    it('clears everything on release', async () => {
        const t = await mount({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
        await t.grabSourceEnd();
        await t.release();
        expect(t.canvas.classList.contains('flow-reconnecting-source')).toBe(false);
        expect(t.canvas.querySelectorAll('.flow-handle-valid, .flow-handle-invalid, .flow-handle-limit-reached')).toHaveLength(0);
        expect(t.flow.edges[0]).toMatchObject({ source: 'a', sourceHandle: 'user_id', target: 'b' });
    });

    it("with sources on the left only, the switched-off right sources are invalid and the left ones valid", async () => {
        const t = await mount({ schemaSourceHandles: 'left', schemaTargetHandles: 'right' });
        await t.grabSourceEnd();
        expect(t.canvas.classList.contains('flow-reconnecting-source')).toBe(true);
        const byPos = (pos: string) =>
            t.marks(t.handles('c', 'source').filter(el => el.dataset.flowHandlePosition === pos));
        expect(new Set(byPos('left'))).toEqual(new Set(['valid']));
        expect(new Set(byPos('right'))).toEqual(new Set(['invalid']));
        await t.release();
    });
});
