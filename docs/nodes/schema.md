---
title: Schema Nodes
description: Dedicated node type for database tables, GraphQL types, API schemas — any structured object with a list of labelled fields.
order: 8
---

# Schema Nodes

The `x-flow-schema` directive turns a node into a structured table display — header + one row per field + per-row labelled handles. It's the right primitive for ERD diagrams, GraphQL schema viewers, API payload designers, and anything where users drag connections between specific fields of one object and another.

::demo
```html
<div x-data="flowCanvas({
    nodes: [
        {
            id: 'user',
            position: { x: 0, y: 0 },
            data: {
                label: 'User',
                fields: [
                    { name: 'id',         type: 'uuid',      key: 'primary' },
                    { name: 'email',      type: 'text',      required: true },
                    { name: 'team_id',    type: 'uuid',      },
                    { name: 'created_at', type: 'timestamp' },
                ],
            },
        }
    ],
    edges: [
    ],
    background: 'dots',
    fitViewOnInit: true,
    controls: false,
    pannable: false,
    zoomable: false,
})" class="flow-container" style="height: 340px;">
    <div x-flow-viewport>
        <template x-for="node in nodes" :key="node.id">
            <div x-flow-node="node" x-flow-schema></div>
        </template>
    </div>
</div>
```
::enddemo



## Usage

Add a fields block in your data structure to provide the relevant content.

```html
<div x-data="flowCanvas({
  nodes: [
    {
      id: 'user',
      position: { x: 0, y: 0 },
      data: {
        label: 'User',
        fields: [
          { name: 'id',         type: 'uuid',      key: 'primary' },
          { name: 'email',      type: 'text',      required: true },
          { name: 'team_id',    type: 'uuid',      key: 'foreign' },
          { name: 'created_at', type: 'timestamp' },
        ],
      },
    },
  ],
  edges: [],
})">
  <div x-flow-viewport>
    <template x-for="node in nodes" :key="node.id">
      <div x-flow-node="node" x-flow-schema></div>
    </template>
  </div>
</div>
```

The directive reads `node.data.label` and `node.data.fields` at init and re-runs on any mutation to those properties. Each field becomes one row with:

- a **target handle on the left** (for incoming edges)
- the field name + optional icon prefix
- a **type pill on the right**
- a **source handle on the right** (for outgoing edges)

Both handles carry `data-flow-handle-id="<field.name>"` — edges between schema nodes set `sourceHandle` and `targetHandle` to field names, and AlpineFlow's handle infrastructure resolves the coordinates automatically.

## Field shape

```ts
interface FlowSchemaField {
  name: string;
  type: string;
  key?: 'primary' | 'foreign';
  required?: boolean;
  icon?: string;
}
```

Only `name` and `type` are load-bearing. The rest drive CSS decorations:

| Flag            | Class added                          | Default theme               |
| --------------- | ------------------------------------ | --------------------------- |
| `key: primary`  | `flow-schema-row--pk`                | PK badge (amber)            |
| `key: foreign`  | `flow-schema-row--fk`                | FK badge (violet)           |
| `required`      | `flow-schema-row--required`          | red asterisk suffix         |
| `icon`          | renders `.flow-schema-row-icon` span | inline prefix (emoji / text) |

## Connecting fields

An edge between two schema nodes specifies which field on each side it attaches to:

```js
{
  id: 'user-team',
  source: 'user',
  sourceHandle: 'team_id',
  target: 'team',
  targetHandle: 'id',
}
```

Users drag from a row's right-edge handle to another row's left-edge handle (by default — see [Which sides take connections](#which-sides-take-connections)) — AlpineFlow records `sourceHandle` / `targetHandle` from the handle ids automatically.

Each row also has an invisible mirror of both handles on its opposite side, so an edge attaches on whichever side faces the other table. A table placed to the right of the one it references connects from its left edge, without looping around. This also holds while the row is hidden (a collapsed body, the condensed view). See [The same name on more than one handle](../handles/positions.md#the-same-name-on-more-than-one-handle).

::demo
```html
<div x-data="flowCanvas({
    nodes: [
        {
            id: 'user',
            position: { x: 0, y: 0 },
            data: {
                label: 'User',
                fields: [
                    { name: 'id',         type: 'uuid',      key: 'primary' },
                    { name: 'email',      type: 'text',      required: true },
                    { name: 'team_id',    type: 'uuid',      key: 'foreign' },
                    { name: 'created_at', type: 'timestamp' },
                ],
            },
        },
        {
            id: 'team',
            position: { x: 360, y: 40 },
            data: {
                label: 'Team',
                fields: [
                    { name: 'id',   type: 'uuid', key: 'primary' },
                    { name: 'name', type: 'text', required: true },
                    { name: 'plan', type: 'enum' },
                ],
            },
        },
    ],
    edges: [
        { id: 'user-team', source: 'user', sourceHandle: 'team_id', target: 'team', targetHandle: 'id' },
    ],
    background: 'dots',
    fitViewOnInit: true,
    controls: false,
    pannable: false,
    zoomable: false,
})" class="flow-container" style="height: 340px;">
    <div x-flow-viewport>
        <template x-for="node in nodes" :key="node.id">
            <div x-flow-node="node" x-flow-schema></div>
        </template>
    </div>
</div>
```
::enddemo

## Which sides take connections

By default a row is dragged from its right side and dropped on its left side. Two canvas options change that:

```js
flowCanvas({
  schemaSourceHandles: 'both',   // where a connection can START: 'left' | 'right' | 'both'
  schemaTargetHandles: 'both',   // where a connection can be DROPPED: 'left' | 'right' | 'both'
})
```

| Option                | Type                            | Default   | Controls                                  |
| --------------------- | ------------------------------- | --------- | ----------------------------------------- |
| `schemaSourceHandles` | `'left' \| 'right' \| 'both'` | `'right'` | the sides a connection can be dragged from |
| `schemaTargetHandles` | `'left' \| 'right' \| 'both'` | `'left'`  | the sides a connection can be dropped on   |

These options decide which sides a user can **interact** with. They don't change where an edge **attaches**: an edge still draws to whichever side of the row faces the other table, as described above.

- **`'left'` / `'right'`** — only that side is live. Moving a handle type to its non-default side turns on the mirror there and switches off the handle on the default side: it's hidden and can't start or take a connection. For example, `schemaSourceHandles: 'left'` with `schemaTargetHandles: 'right'` flips the row, dragging from the left and dropping on the right.
- **`'both'`** — both sides are live. With both options set to `'both'`, each side of a row shows a single pip that does either job: pressing it starts a connection, and while a connection is being dragged it takes the drop.

Moving an existing edge's end follows the same rules: the handles on a switched-off side are marked invalid.

An unrecognised value falls back to the default. The options are read when a row is first built, so set them when the canvas is created. Changing them later only affects rows added afterwards.

::demo
```html
<div x-data="flowCanvas({
    nodes: [
        {
            id: 'user',
            position: { x: 0, y: 0 },
            data: {
                label: 'User',
                fields: [
                    { name: 'id',      type: 'uuid', key: 'primary' },
                    { name: 'team_id', type: 'uuid', key: 'foreign' },
                ],
            },
        },
        {
            id: 'team',
            position: { x: 360, y: 40 },
            data: {
                label: 'Team',
                fields: [
                    { name: 'id',   type: 'uuid', key: 'primary' },
                    { name: 'name', type: 'text' },
                ],
            },
        },
    ],
    edges: [],
    schemaSourceHandles: 'both',
    schemaTargetHandles: 'both',
    background: 'dots',
    fitViewOnInit: true,
    controls: false,
    pannable: false,
    zoomable: false,
})" class="flow-container" style="height: 260px;">
    <div x-flow-viewport>
        <template x-for="node in nodes" :key="node.id">
            <div x-flow-node="node" x-flow-schema></div>
        </template>
    </div>
</div>
```
::enddemo

The live and switched-off handles carry the classes `flow-schema-handle--live` and `flow-schema-handle--off`, for styling them yourself.

## Self-references

By default a row can't connect to its own table: while a connection is dragged, every handle on that table is marked invalid. Set `schemaSelfHandles` to allow a self-reference, such as an `employees.manager_id` that points at `employees.id`:

```js
flowCanvas({
  schemaSelfHandles: true,   // default false
})
```

With it on, the other rows of the same table are valid drop spots. The row the connection started from stays invalid, so a field can't reference itself. Moving an existing edge's end follows the same rule. It only applies to nodes rendered by `x-flow-schema`. `preventCycles` still wins, since a self-reference is a cycle.

## Customizing rendering

You rarely have to fork the directive to customize it — style fields with metadata + CSS, augment the rendered output per-render with **hooks** (class resolvers and decorators), or skip the directive and roll your own template. The full guide, with live examples, lives in the Schema addon docs:

**→ [Customizing rendering](../addons/schema.md#customizing-rendering)**

## See Also

- [Schema Addon](../addons/schema.md) — field CRUD with edge cascade, reference inference, JSON serialization, and inspector directives built on top of this primitive
