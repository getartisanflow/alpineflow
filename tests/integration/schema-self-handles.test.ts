/// <reference types="vite/client" />
/**
 * schemaSelfHandles: whether a schema row can connect to ANOTHER row of the same
 * table (a self-reference such as employees.manager_id → employees.id).
 *
 * Off (the default) keeps today's rule: every handle on the dragged-from table is
 * invalid. On, the other rows' handles are valid drop spots — but the row the
 * drag started from stays invalid, so a field can't reference itself.
 *
 * Browser-only: the drop is hit-tested with elementFromPoint.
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

/** employees has a self-reference candidate (manager_id → id); teams is another table. */
async function mount(config: Record<string, unknown> = {}) {
    const { canvas, flow } = await mountCanvas(
        {
            nodes: [
                {
                    id: 'employees', position: { x: 40, y: 40 },
                    data: { label: 'employees', fields: [
                        { name: 'id', type: 'uuid' },
                        { name: 'manager_id', type: 'uuid' },
                    ] },
                },
                { id: 'teams', position: { x: 40, y: 220 }, data: { label: 'teams', fields: [{ name: 'id', type: 'uuid' }] } },
            ],
            edges: [],
            ...config,
        },
        schemaTemplate(),
    );
    await nextFrame(2);

    const rowEl = (nodeId: string, field: string) =>
        [...canvas.querySelectorAll(`[data-flow-node-id="${nodeId}"] .flow-schema-row`)]
            .find(r => r.querySelector(`[data-flow-handle-id="${field}"]`)) as HTMLElement;
    const pip = (nodeId: string, field: string, side: 'left' | 'right') => {
        const r = rowEl(nodeId, field).getBoundingClientRect();
        return { x: side === 'left' ? r.left + 1 : r.right - 1, y: r.top + r.height / 2 };
    };
    const ev = (type: string, p: { x: number; y: number }) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, pointerId: 1, isPrimary: true });
    const press = async (p: { x: number; y: number }) => {
        document.elementFromPoint(p.x, p.y)!.dispatchEvent(ev('pointerdown', p));
        await move({ x: p.x + 60, y: p.y + 120 });
    };
    const move = async (p: { x: number; y: number }) => {
        document.dispatchEvent(ev('pointermove', p));
        await nextFrame(2);
    };
    const release = async (p: { x: number; y: number }) => {
        document.dispatchEvent(ev('pointerup', p));
        await nextFrame(2);
    };
    /** valid / invalid mark on each target handle of a row. */
    const targetMarks = (nodeId: string, field: string) =>
        [...rowEl(nodeId, field).querySelectorAll<HTMLElement>('[data-flow-handle-type="target"]')]
            .filter(el => !el.classList.contains('flow-schema-handle--off')
                && (el.classList.contains('flow-schema-handle--live') || !el.classList.contains('flow-schema-handle--mirror')))
            .map(el => (el.classList.contains('flow-handle-valid') ? 'valid' : el.classList.contains('flow-handle-invalid') ? 'invalid' : ''));
    const edgeKeys = () => flow.edges.map((e: any) => `${e.source}.${e.sourceHandle}->${e.target}.${e.targetHandle}`);

    return { canvas, flow, pip, press, move, release, targetMarks, edgeKeys };
}

describe('schemaSelfHandles', () => {
    it("off by default: the same table's rows are invalid and a drop on them creates nothing", async () => {
        const t = await mount();
        await t.press(t.pip('employees', 'manager_id', 'right'));
        expect(t.canvas.classList.contains('flow-connecting')).toBe(true);
        expect(t.targetMarks('employees', 'id')).toEqual(['invalid']);
        expect(t.targetMarks('teams', 'id')).toEqual(['valid']);
        await t.move(t.pip('employees', 'id', 'left'));
        await t.release(t.pip('employees', 'id', 'left'));
        expect(t.edgeKeys()).toEqual([]);
    });

    it('on: the other rows of the same table are valid, the dragged-from row stays invalid', async () => {
        const t = await mount({ schemaSelfHandles: true });
        await t.press(t.pip('employees', 'manager_id', 'right'));
        expect(t.targetMarks('employees', 'id')).toEqual(['valid']);
        expect(t.targetMarks('employees', 'manager_id')).toEqual(['invalid']);
        expect(t.targetMarks('teams', 'id')).toEqual(['valid']);
        await t.release({ x: 2, y: 2 });
    });

    it('on: a drop on another row of the same table creates the self-reference', async () => {
        const t = await mount({ schemaSelfHandles: true });
        await t.press(t.pip('employees', 'manager_id', 'right'));
        await t.move(t.pip('employees', 'id', 'left'));
        await t.release(t.pip('employees', 'id', 'left'));
        expect(t.edgeKeys()).toEqual(['employees.manager_id->employees.id']);
    });

    it('on, with both sides live: the same row is invalid on both pips', async () => {
        const t = await mount({ schemaSelfHandles: true, schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
        await t.press(t.pip('employees', 'manager_id', 'right'));
        expect(t.targetMarks('employees', 'manager_id')).toEqual(['invalid', 'invalid']);
        expect(t.targetMarks('employees', 'id')).toEqual(['valid', 'valid']);
        await t.release({ x: 2, y: 2 });
    });

    it('on, with both sides live: a drop on either pip of another row creates the self-reference', async () => {
        for (const side of ['left', 'right'] as const) {
            const t = await mount({ schemaSelfHandles: true, schemaSourceHandles: 'both', schemaTargetHandles: 'both' });
            await t.press(t.pip('employees', 'manager_id', 'right'));
            await t.move(t.pip('employees', 'id', side));
            await t.release(t.pip('employees', 'id', side));
            expect(t.edgeKeys(), side).toEqual(['employees.manager_id->employees.id']);
            unmountAll();
        }
    });

    it('on: the drag snaps to another row of the same table', async () => {
        const t = await mount({ schemaSelfHandles: true });
        await t.press(t.pip('employees', 'manager_id', 'right'));
        // Release a few px off the pip — inside the snap radius, not on the handle.
        const p = t.pip('employees', 'id', 'left');
        const near = { x: p.x - 8, y: p.y + 4 };
        await t.move(near);
        expect(t.canvas.querySelector('[data-flow-node-id="employees"] .flow-handle-active')?.getAttribute('data-flow-handle-id')).toBe('id');
        await t.release(near);
        expect(t.edgeKeys()).toEqual(['employees.manager_id->employees.id']);
    });

    it('with both sides live and snapping off, a drop right on a pip still lands on its target', async () => {
        for (const side of ['left', 'right'] as const) {
            const t = await mount({ schemaSourceHandles: 'both', schemaTargetHandles: 'both', connectionSnapRadius: 0 });
            await t.press(t.pip('employees', 'id', 'right'));
            await t.move(t.pip('teams', 'id', side));
            await t.release(t.pip('teams', 'id', side));
            expect(t.edgeKeys(), side).toEqual(['employees.id->teams.id']);
            unmountAll();
        }
    });

    for (const selfHandles of [false, true]) {
        it(`${selfHandles ? 'on' : 'off'}: moving an edge's target end onto another row of the same table is ${selfHandles ? 'allowed' : 'refused'}`, async () => {
            const t = await mount({
                schemaSelfHandles: selfHandles,
                edges: [{ id: 'e1', source: 'employees', sourceHandle: 'manager_id', target: 'teams', targetHandle: 'id' }],
            });
            await nextFrame(2);
            // Press e1's line just short of its TARGET end.
            const path = [...t.canvas.querySelectorAll('[data-flow-edge-id="e1"] path')].pop() as SVGPathElement;
            const pt = path.getPointAtLength(path.getTotalLength() - 8);
            const p = new DOMPoint(pt.x, pt.y).matrixTransform(path.getScreenCTM()!);
            document.elementFromPoint(p.x, p.y)!.dispatchEvent(new PointerEvent('pointerdown', {
                bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, pointerId: 1, isPrimary: true,
            }));
            await t.move({ x: p.x + 40, y: p.y + 40 });
            expect(t.canvas.querySelector('[data-flow-edge-id="e1"]')!.classList.contains('flow-edge-reconnecting')).toBe(true);
            expect(t.targetMarks('employees', 'id')).toEqual([selfHandles ? 'valid' : 'invalid']);
            expect(t.targetMarks('employees', 'manager_id')).toEqual(['invalid']);
            await t.move(t.pip('employees', 'id', 'left'));
            await t.release(t.pip('employees', 'id', 'left'));
            expect(t.edgeKeys()).toEqual([selfHandles ? 'employees.manager_id->employees.id' : 'employees.manager_id->teams.id']);
        });
    }
});
