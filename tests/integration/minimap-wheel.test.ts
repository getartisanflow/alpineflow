import { afterEach, describe, expect, it } from 'vitest';
import { mountCanvas, nextFrame, unmountAll } from './helpers/mount';

describe('minimap wheel zoom', () => {
    afterEach(() => unmountAll());

    it('keeps a panned canvas centred and applies each wheel step only once', async () => {
        const { canvas, flow, scope } = await mountCanvas({
            nodes: [{ id: 'a', position: { x: 0, y: 0 }, data: { label: 'A' } }],
            edges: [],
            minimap: true,
            minimapZoomable: true,
            zoomable: true,
        });

        flow.setViewport({ x: -135, y: 90, zoom: 1.2 });
        await nextFrame(2);
        expect(scope.viewport).toMatchObject({ x: -135, y: 90, zoom: 1.2 });

        const centreX = canvas.clientWidth / 2;
        const centreY = canvas.clientHeight / 2;
        const flowX = (centreX - scope.viewport.x) / scope.viewport.zoom;
        const flowY = (centreY - scope.viewport.y) / scope.viewport.zoom;
        const minimap = canvas.querySelector('.flow-minimap svg')!;
        const { left, top } = minimap.getBoundingClientRect();

        // Two events in one frame must use the latest transform, without a second zoom
        // from the canvas's own wheel handler.
        for (let i = 0; i < 2; i++) {
            minimap.dispatchEvent(new WheelEvent('wheel', {
                bubbles: true, cancelable: true, deltaY: -100, clientX: left + 10, clientY: top + 10,
            }));
        }

        await nextFrame(2);
        expect(scope.viewport.zoom).toBeCloseTo(1.452);
        expect((centreX - scope.viewport.x) / scope.viewport.zoom).toBeCloseTo(flowX);
        expect((centreY - scope.viewport.y) / scope.viewport.zoom).toBeCloseTo(flowY);

        canvas.dispatchEvent(new WheelEvent('wheel', {
            bubbles: true, cancelable: true, deltaY: 100, clientX: centreX, clientY: centreY,
        }));
        await nextFrame(2);
        expect(scope.viewport.zoom).toBeLessThan(1.452);
    });
});
