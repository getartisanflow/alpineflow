// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { selfConnectionAllowed, connectionOptions } from './drag-validation';

function canvasWith(config: Record<string, unknown>, schemaNode = true) {
  const el = document.createElement('div');
  if (schemaNode) {
    const host = document.createElement('div');
    host.className = 'flow-schema-node';
    el.appendChild(host);
  }
  return { _config: config, _nodeElements: new Map([['employees', el]]) };
}

const self = { source: 'employees', sourceHandle: 'manager_id', target: 'employees', targetHandle: 'id' };

describe('selfConnectionAllowed', () => {
  it('is off unless schemaSelfHandles is true', () => {
    expect(selfConnectionAllowed(canvasWith({}), self)).toBe(false);
    expect(selfConnectionAllowed(canvasWith({ schemaSelfHandles: false }), self)).toBe(false);
    expect(selfConnectionAllowed(canvasWith({ schemaSelfHandles: true }), self)).toBe(true);
  });

  it('never lets a row connect to itself', () => {
    expect(selfConnectionAllowed(canvasWith({ schemaSelfHandles: true }), { ...self, targetHandle: 'manager_id' })).toBe(false);
  });

  it('only applies to schema nodes', () => {
    expect(selfConnectionAllowed(canvasWith({ schemaSelfHandles: true }, false), self)).toBe(false);
  });

  it('accepts the schema host being the node element itself', () => {
    const el = document.createElement('div');
    el.className = 'flow-schema-node';
    const canvas = { _config: { schemaSelfHandles: true }, _nodeElements: new Map([['employees', el]]) };
    expect(selfConnectionAllowed(canvas, self)).toBe(true);
  });
});

describe('connectionOptions', () => {
  it('carries preventCycles and an allowSelf bound to the canvas', () => {
    const opts = connectionOptions(canvasWith({ schemaSelfHandles: true, preventCycles: true }));
    expect(opts.preventCycles).toBe(true);
    expect(opts.allowSelf(self)).toBe(true);
  });
});
