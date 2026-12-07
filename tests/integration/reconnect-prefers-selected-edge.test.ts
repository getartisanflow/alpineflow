/// <reference types="vite/client" />
/**
 * Pressing an edge's line near one of its ends picks that end up (reconnect).
 * When several edges end at the same handle their ends overlap, and the browser
 * gives the press to whichever edge is on top in the DOM. If one of the edges
 * ending there is SELECTED, the user means that one — so it takes the press.
 *
 * Needs real hit-testing (elementFromPoint over SVG paths), so browser-only.
 */
import { describe, it, expect, afterEach, beforeAll } from 'vitest';
import structuralCss from '../../css/structural.css?raw';
import themeCss from '../../css/theme-default.css?raw';
import { mountCanvas, unmountAll, nextFrame } from './helpers/mount';

beforeAll(() => {
    const style = document.createElement('style');
    style.textContent = `${themeCss}\n${structuralCss}`;
    document.head.appendChild(style);
});

afterEach(() => unmountAll());

type EdgeSeed = { id: string; source: string; selected?: boolean };

/**
 * Sources a, b, c above, target t below them, d off to the side as a drop
 * spot. Every edge ends at t's single target handle. Edges render in array
 * order, so the LAST one is on top where their ends overlap.
 */
async function mount(seeds: EdgeSeed[]) {
    const clicked: string[] = [];
    const { canvas, flow, scope } = await mountCanvas({
        nodes: [
            { id: 'a', position: { x: 20, y: 20 }, data: { label: 'A' } },
            { id: 'b', position: { x: 140, y: 20 }, data: { label: 'B' } },
            { id: 'c', position: { x: 260, y: 20 }, data: { label: 'C' } },
            { id: 't', position: { x: 140, y: 220 }, data: { label: 'T' } },
            { id: 'd', position: { x: 20, y: 380 }, data: { label: 'D' } },
        ],
        edges: seeds.map(s => ({ id: s.id, source: s.source, target: 't', selected: s.selected })),
        onEdgeClick: ({ edge }: any) => clicked.push(edge.id),
    });
    // Selected the way a click leaves it: the flag on the edge AND the canvas's
    // selection set (which deselectAll clears).
    for (const s of seeds) if (s.selected) scope.selectedEdges.add(s.id);
    await nextFrame(3);

    const edgeEl = (id: string) => canvas.querySelector(`[data-flow-edge-id="${id}"]`) as SVGGElement;
    const edgeIdAt = (x: number, y: number) =>
        (document.elementFromPoint(x, y)?.closest('[data-flow-edge-id]') as SVGGElement | null)
            ?.getAttribute('data-flow-edge-id') ?? null;

    /** Screen point on edge `id`'s drawn path, `back` px before its target end. */
    const nearTargetEnd = (id: string, back = 6) => {
        const path = [...edgeEl(id).querySelectorAll('path')].pop() as SVGPathElement;
        const len = path.getTotalLength();
        const pt = path.getPointAtLength(len - back);
        const s = new DOMPoint(pt.x, pt.y).matrixTransform(path.getScreenCTM()!);
        return { x: s.x, y: s.y };
    };
    /** Screen point in the middle of edge `id`'s path, far from both ends. */
    const midpoint = (id: string) => {
        const path = [...edgeEl(id).querySelectorAll('path')].pop() as SVGPathElement;
        const pt = path.getPointAtLength(path.getTotalLength() / 2);
        const s = new DOMPoint(pt.x, pt.y).matrixTransform(path.getScreenCTM()!);
        return { x: s.x, y: s.y };
    };
    const targetHandleOf = (nodeId: string) => {
        const r = (canvas.querySelector(`[data-flow-node-id="${nodeId}"] [data-flow-handle-type="target"]`) as HTMLElement)
            .getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    const ev = (type: string, p: { x: number; y: number }, shiftKey = false) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, pointerId: 1, isPrimary: true, shiftKey });
    const press = async (p: { x: number; y: number }, shiftKey = false) => {
        document.elementFromPoint(p.x, p.y)!.dispatchEvent(ev('pointerdown', p, shiftKey));
    };
    const move = async (p: { x: number; y: number }) => {
        document.dispatchEvent(ev('pointermove', p));
        await nextFrame(2);
    };
    const release = async (p: { x: number; y: number }, shiftKey = false) => {
        document.dispatchEvent(ev('pointerup', p, shiftKey));
        await nextFrame(3);
    };
    const reconnecting = () =>
        [...canvas.querySelectorAll('[data-flow-edge-id].flow-edge-reconnecting')].map(e => e.getAttribute('data-flow-edge-id'));
    const targets = () => Object.fromEntries(flow.edges.map((e: any) => [e.id, e.target]));
    const selectedIds = () => flow.edges.filter((e: any) => e.selected).map((e: any) => e.id).sort();

    return { canvas, flow, clicked, selectedIds, edgeIdAt, nearTargetEnd, midpoint, targetHandleOf, press, move, release, reconnecting, targets };
}

const offCanvas = { x: 2, y: 2 };

describe('reconnect: a press near a shared end prefers the selected edge', () => {
    it('picks up the SELECTED edge, not the one on top', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        // Guard: the press really lands on an unselected edge.
        expect(t.edgeIdAt(p.x, p.y)).not.toBe('e-a');

        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual(['e-a']);
        await t.release(offCanvas);
    });

    it('moves the selected edge on drop and leaves the one on top alone', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        const drop = t.targetHandleOf('d');
        await t.press(p);
        await t.move({ x: p.x + 20, y: p.y + 20 });
        await t.move(drop);
        await t.release(drop);
        expect(t.targets()).toEqual({ 'e-a': 'd', 'e-b': 't', 'e-c': 't' });
    });

    it('with nothing selected, the edge on top takes the press, as before', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a' },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        const top = t.edgeIdAt(p.x, p.y);
        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual([top]);
        await t.release(offCanvas);
    });

    it('a press on the selected edge itself picks it up', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a' },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c', selected: true },
        ]);
        const p = t.nearTargetEnd('e-c');
        expect(t.edgeIdAt(p.x, p.y)).toBe('e-c');
        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual(['e-c']);
        await t.release(offCanvas);
    });

    it('with several selected edges ending there, the topmost selected one wins', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b', selected: true },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual(['e-b']);
        await t.release(offCanvas);
    });

    it('a selected edge that does not end near the press is ignored', async () => {
        // e-a is selected but ends at d, nowhere near t.
        const { canvas, flow } = await mountCanvas({
            nodes: [
                { id: 'a', position: { x: 20, y: 20 }, data: { label: 'A' } },
                { id: 'c', position: { x: 260, y: 20 }, data: { label: 'C' } },
                { id: 't', position: { x: 140, y: 220 }, data: { label: 'T' } },
                { id: 'd', position: { x: 20, y: 380 }, data: { label: 'D' } },
            ],
            edges: [
                { id: 'e-a', source: 'a', target: 'd', selected: true },
                { id: 'e-c', source: 'c', target: 't' },
            ],
        });
        await nextFrame(3);
        const path = [...canvas.querySelectorAll('[data-flow-edge-id="e-c"] path')].pop() as SVGPathElement;
        const pt = path.getPointAtLength(path.getTotalLength() - 6);
        const p = new DOMPoint(pt.x, pt.y).matrixTransform(path.getScreenCTM()!);
        const ev = (type: string, q: { x: number; y: number }) =>
            new PointerEvent(type, { bubbles: true, cancelable: true, clientX: q.x, clientY: q.y, button: 0, pointerId: 1, isPrimary: true });
        document.elementFromPoint(p.x, p.y)!.dispatchEvent(ev('pointerdown', p));
        document.dispatchEvent(ev('pointermove', { x: p.x + 40, y: p.y + 40 }));
        await nextFrame(2);
        expect([...canvas.querySelectorAll('.flow-edge-reconnecting')].map(e => e.getAttribute('data-flow-edge-id')))
            .toEqual(['e-c']);
        document.dispatchEvent(ev('pointerup', offCanvas));
        await nextFrame(2);
        expect(flow.edges.find((e: any) => e.id === 'e-a').target).toBe('d');
    });

    it('a plain click away from the ends still selects the edge clicked', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.midpoint('e-c');
        expect(t.edgeIdAt(p.x, p.y)).toBe('e-c');
        await t.press(p);
        await t.release(p);
        const selected = t.flow.edges.filter((e: any) => e.selected).map((e: any) => e.id);
        expect(selected).toEqual(['e-c']);
    });
    it('a plain click near the shared end selects the edge clicked, not the selected one', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        const top = t.edgeIdAt(p.x, p.y);
        expect(top).not.toBe('e-a');
        await t.press(p);
        await t.release(p);
        expect(t.clicked).toEqual([top]);
        expect(t.selectedIds()).toEqual([top]);
        expect(t.reconnecting()).toEqual([]);
    });

    it('a shift-click near the shared end adds the edge clicked to the selection', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        const top = t.edgeIdAt(p.x, p.y)!;
        await t.press(p, true);
        await t.release(p, true);
        expect(t.clicked).toEqual([top]);
        expect(t.selectedIds()).toEqual(['e-a', top].sort());
    });

    it('a selected edge that is hidden does not take the press', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        t.flow.edges.find((e: any) => e.id === 'e-a').hidden = true;
        await nextFrame(3);
        const top = t.edgeIdAt(p.x, p.y);
        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual([top]);
        await t.release(offCanvas);
        expect(t.targets()['e-a']).toBe('t');
    });

    it('a selected edge whose source node is hidden does not take the press', async () => {
        const t = await mount([
            { id: 'e-a', source: 'a', selected: true },
            { id: 'e-b', source: 'b' },
            { id: 'e-c', source: 'c' },
        ]);
        const p = t.nearTargetEnd('e-c');
        t.flow.nodes.find((n: any) => n.id === 'a').hidden = true;
        await nextFrame(3);
        const top = t.edgeIdAt(p.x, p.y);
        await t.press(p);
        await t.move({ x: p.x + 40, y: p.y + 40 });
        expect(t.reconnecting()).toEqual([top]);
        await t.release(offCanvas);
    });
});
