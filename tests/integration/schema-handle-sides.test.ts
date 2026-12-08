/// <reference types="vite/client" />
/**
 * Real-browser checks for schemaSourceHandles / schemaTargetHandles: 'both'.
 *
 * Under 'both' each pip is two handles stacked on one spot — on the left the
 * real target and the live source mirror, on the right the real source and the
 * live target mirror. The stacking is CSS only: at rest the source is on top,
 * so a press on either pip starts a connection; while a connection is in
 * progress the target is on top, so the drop lands on it.
 *
 * jsdom has no CSS cascade, so none of this can be checked in the unit suite.
 */
import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import structuralCss from '../../css/structural.css?raw';
import themeCss from '../../css/theme-default.css?raw';
import { mountCanvas, unmountAll, nextFrame } from './helpers/mount';

beforeAll(() => {
    if (document.getElementById('alpineflow-real-css')) return;
    const style = document.createElement('style');
    style.id = 'alpineflow-real-css';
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

const BOTH = { schemaSourceHandles: 'both', schemaTargetHandles: 'both' };

async function mount(config: Record<string, unknown>) {
    const { canvas } = await mountCanvas(
        {
            nodes: [
                { id: 'a', position: { x: 40, y: 40 }, data: { label: 'users', fields: [{ name: 'id', type: 'uuid' }] } },
                { id: 'b', position: { x: 40, y: 200 }, data: { label: 'posts', fields: [{ name: 'user_id', type: 'uuid' }] } },
            ],
            edges: [],
            ...config,
        },
        schemaTemplate(),
    );
    await nextFrame(2);
    /** Screen point just inside a node row's left or right edge — on the pip. */
    const pip = (nodeId: string, side: 'left' | 'right') => {
        const r = (canvas.querySelector(`[data-flow-node-id="${nodeId}"] .flow-schema-row`) as HTMLElement)
            .getBoundingClientRect();
        return { x: side === 'left' ? r.left + 1 : r.right - 1, y: r.top + r.height / 2 };
    };
    const topType = (p: { x: number; y: number }) =>
        (document.elementFromPoint(p.x, p.y) as HTMLElement | null)?.dataset.flowHandleType;
    const connecting = () =>
        canvas.classList.contains('flow-connecting') || !!canvas.querySelector('.flow-connecting');
    const press = async (p: { x: number; y: number }) => {
        const el = document.elementFromPoint(p.x, p.y)!;
        el.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, pointerId: 1, isPrimary: true,
        }));
        await move({ x: p.x + 60, y: p.y + 30 });
    };
    const move = async (p: { x: number; y: number }) => {
        document.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, clientX: p.x, clientY: p.y, pointerId: 1, isPrimary: true,
        }));
        await nextFrame(2);
    };
    const release = async (p: { x: number; y: number }) => {
        document.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, clientX: p.x, clientY: p.y, pointerId: 1, isPrimary: true,
        }));
        await nextFrame(2);
    };
    return { canvas, pip, topType, connecting, press, move, release };
}

describe("schema handle sides: 'both'", () => {
    it('a press on the RIGHT pip starts a connection', async () => {
        const t = await mount(BOTH);
        expect(t.topType(t.pip('a', 'right'))).toBe('source');
        await t.press(t.pip('a', 'right'));
        expect(t.connecting()).toBe(true);
        await t.release({ x: 5, y: 5 });
    });

    it('a press on the LEFT pip starts a connection', async () => {
        const t = await mount(BOTH);
        expect(t.topType(t.pip('a', 'left'))).toBe('source');
        await t.press(t.pip('a', 'left'));
        expect(t.connecting()).toBe(true);
        await t.release({ x: 5, y: 5 });
    });

    it('while connecting, the target is on top at both pips', async () => {
        const t = await mount(BOTH);
        await t.press(t.pip('a', 'right'));
        expect(t.connecting()).toBe(true);
        expect(t.topType(t.pip('b', 'left'))).toBe('target');
        expect(t.topType(t.pip('b', 'right'))).toBe('target');
        await t.release({ x: 5, y: 5 });
    });

    it('back at rest after the drag, the source is on top again', async () => {
        const t = await mount(BOTH);
        await t.press(t.pip('a', 'right'));
        await t.release({ x: 5, y: 5 });
        expect(t.connecting()).toBe(false);
        expect(t.topType(t.pip('b', 'left'))).toBe('source');
        expect(t.topType(t.pip('b', 'right'))).toBe('source');
    });

    it('a drop on either pip of the other row creates the edge', async () => {
        for (const side of ['left', 'right'] as const) {
            const t = await mount(BOTH);
            await t.press(t.pip('a', 'right'));
            await t.move(t.pip('b', side));
            await t.release(t.pip('b', side));
            const edges = (window as any).Alpine.$data(t.canvas).edges;
            expect(edges.map((e: any) => `${e.source}.${e.sourceHandle}->${e.target}.${e.targetHandle}`), side)
                .toEqual(['a.id->b.user_id']);
            unmountAll();
        }
    });
});

describe('schema handle sides: default', () => {
    it("is today's row: target on the left, source on the right", async () => {
        const t = await mount({});
        expect(t.topType(t.pip('a', 'left'))).toBe('target');
        expect(t.topType(t.pip('a', 'right'))).toBe('source');
        await t.press(t.pip('a', 'right'));
        expect(t.connecting()).toBe(true);
        await t.release({ x: 5, y: 5 });
    });
});
