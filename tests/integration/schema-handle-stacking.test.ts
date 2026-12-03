/// <reference types="vite/client" />
/**
 * Real-browser checks for where schema row handles sit, and which one is on top.
 *
 * Each schema row stamps four handles, two per side: on the left the real target
 * and the source mirror, on the right the real source and the target mirror. With
 * `schemaSourceHandles` / `schemaTargetHandles: 'both'` the mirrors are visible, so
 * the two dots on a side must be ONE dot — the same centre — or the visible dot
 * jumps when the stacking order changes (it does, the moment a connection starts).
 * That centre is the row edge, which is where the state-derived edge geometry
 * (`computeSchemaHandlePoint`) ends every edge.
 *
 * Every check runs under both box models: AlpineFlow's own stylesheet leaves
 * `box-sizing` alone, but hosts commonly reset it to `border-box` (Tailwind's
 * preflight does), and a handle positioned by a fixed pixel offset lands in a
 * different place under each.
 *
 * jsdom has no CSS cascade, so none of this can be checked in the unit suite.
 */
import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import structuralCss from '../../css/structural.css?raw';
import themeCss from '../../css/theme-default.css?raw';
import { mountCanvas, unmountAll, nextFrame } from './helpers/mount';

function injectRealStylesheets(): void {
    if (document.getElementById('alpineflow-real-css')) return;
    const style = document.createElement('style');
    style.id = 'alpineflow-real-css';
    style.textContent = `${structuralCss}\n${themeCss}`;
    document.head.appendChild(style);
}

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

type BoxModel = 'content-box' | 'border-box';
const BOX_MODELS: BoxModel[] = ['content-box', 'border-box'];

/** Apply a host-style `* { box-sizing }` reset, as Tailwind's preflight does. */
function setBoxModel(model: BoxModel): void {
    document.getElementById('host-box-model')?.remove();
    if (model === 'content-box') return;
    const style = document.createElement('style');
    style.id = 'host-box-model';
    style.textContent = '*, ::before, ::after { box-sizing: border-box; }';
    document.head.appendChild(style);
}

async function mountRow(config: Record<string, unknown> = {}) {
    const { canvas } = await mountCanvas(
        {
            nodes: [{ id: 'a', position: { x: 40, y: 40 }, data: { label: 'users', fields: [{ name: 'id', type: 'uuid' }] } }],
            edges: [],
            ...config,
        },
        schemaTemplate(),
    );
    await nextFrame(2);
    const row = canvas.querySelector('.flow-schema-row') as HTMLElement;
    expect(row, 'schema row rendered').toBeTruthy();
    const handle = (type: 'source' | 'target', mirror: boolean) =>
        row.querySelector(
            `.flow-schema-handle--${type}${mirror ? '.flow-schema-handle--mirror' : ':not(.flow-schema-handle--mirror)'}`,
        ) as HTMLElement;
    return {
        canvas,
        row,
        left: { real: handle('target', false), mirror: handle('source', true) },
        right: { real: handle('source', false), mirror: handle('target', true) },
    };
}

const centre = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

describe('schema row handles — position and stacking', () => {
    beforeAll(() => injectRealStylesheets());
    afterEach(() => {
        unmountAll();
        setBoxModel('content-box');
    });

    it.each(BOX_MODELS)('centres the real handles on the row edge, where edges end (%s)', async (box) => {
        setBoxModel(box);
        const { row, left, right } = await mountRow();
        const r = row.getBoundingClientRect();

        expect(centre(left.real).x).toBeCloseTo(r.left, 1);
        expect(centre(right.real).x).toBeCloseTo(r.right, 1);
    });

    it.each(BOX_MODELS.flatMap((box) => (['left', 'right'] as const).map((side) => [side, box] as const)))(
        'stacks the two %s-side handles on exactly the same spot (%s)',
        async (side, box) => {
            setBoxModel(box);
            const m = await mountRow({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
            const real = centre(m[side].real);
            const mirror = centre(m[side].mirror);

            expect(mirror.x).toBeCloseTo(real.x, 1);
            expect(mirror.y).toBeCloseTo(real.y, 1);
        },
    );

    it.each(BOX_MODELS.flatMap((box) => (['left', 'right'] as const).map((side) => [side, box] as const)))(
        'puts the target on top of the %s pip while a connection is in progress (%s)',
        async (side, box) => {
            setBoxModel(box);
            const m = await mountRow({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
            m.canvas.classList.add('flow-connecting');
            const { x, y } = centre(m[side].real);
            // Probe the half of the dot inside the node: the default theme clips the
            // node (`overflow: hidden`), so the exact edge is not hit-testable on the right.
            const inside = side === 'left' ? x + 2 : x - 2;

            const top = document.elementFromPoint(inside, y) as HTMLElement;
            expect(top.dataset.flowHandleType).toBe('target');
        },
    );

    it.each(['left', 'right'] as const)(
        'shows the connect cursor on the %s pip, whichever handle is on top',
        async (side) => {
            const m = await mountRow({ schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
            const { x, y } = centre(m[side].real);
            const top = document.elementFromPoint(side === 'left' ? x + 2 : x - 2, y) as HTMLElement;

            expect(getComputedStyle(top).cursor).toBe('crosshair');
        },
    );

    it('keeps the plain cursor on a target-only pip (its source switched off)', async () => {
        // schemaSourceHandles: 'left' switches the right-side source off, so the
        // right pip is a pure target: a press there can only reconnect, never connect.
        const m = await mountRow({ schemaSourceHandles: 'left', schemaTargetHandles: 'both' });
        const { x, y } = centre(m.right.real);
        const top = document.elementFromPoint(x - 2, y) as HTMLElement;

        expect(top.dataset.flowHandleType).toBe('target');
        expect(getComputedStyle(top).cursor).not.toBe('crosshair');
    });

    it.each(BOX_MODELS)('keeps an active (snapped) handle centred while it grows (%s)', async (box) => {
        setBoxModel(box);
        const { right } = await mountRow();
        const before = centre(right.real);
        const width = right.real.getBoundingClientRect().width;

        right.real.classList.add('flow-handle-active');
        const after = centre(right.real);

        expect(right.real.getBoundingClientRect().width).toBeCloseTo(width * 1.5, 1);
        expect(after.x).toBeCloseTo(before.x, 1);
        expect(after.y).toBeCloseTo(before.y, 1);
    });
});
