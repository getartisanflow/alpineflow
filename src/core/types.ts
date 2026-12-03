// ============================================================================
// alpinejs-flow — Core Types
//
// These define the public data contracts for the plugin. Intentionally simpler
// than xyflow's heavily generic types — we use plain objects that play nicely
// with Alpine's reactive proxy model.
// ============================================================================

import type { FlowTranslations, TranslationKey, Translator } from './translations';
import type { EasingName } from '../animate/easing';
import type { PathFunction } from '../animate/paths';
import type { CollabConfig, CollabInstance } from '../collab/types';
import type { FlowGroup } from '../animate/flow-group';
import type { Transaction } from '../animate/transaction';
import type { MotionConfig } from '../animate/motion/types';
import type { Recording, RecordOptions, ReplayOptions, ReplayHandle } from '../animate/recording';
// Type-only import (erased at runtime, no dependency cycle): config event
// callbacks receive the canvas context as an optional second argument (WS4).
import type { CanvasContext } from '../plugin/data/canvas-context';

/** 2D coordinate */
export interface XYPosition {
  x: number;
  y: number;
}

/** Viewport state: pan offset + zoom level */
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

/** Bounding box for nodes/viewport calculations */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Dimensions of a measured DOM element */
export interface Dimensions {
  width: number;
  height: number;
}

/** Coordinate extent: [[minX, minY], [maxX, maxY]] */
export type CoordinateExtent = [[number, number], [number, number]];

// ─── Nodes ──────────────────────────────────────────────────────────────────

/** Row filter: preset name or custom predicate. */
export type RowFilter = 'all' | 'connected' | 'unconnected' | ((row: any) => boolean);

/** Execution state for workflow visualization.
 *  Auto-applies a CSS class `.flow-node-{state}` (except 'pending' = no class). */
export type FlowNodeRunState = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface FlowNode<T = Record<string, any>> {
  id: string;
  position: XYPosition;
  data: T;

  /** Node type — maps to a rendering template. Default: 'default' */
  type?: string;

  /** Width/height, populated after DOM measurement */
  dimensions?: Dimensions;

  /** Minimum width/height constraints. Applied during layout and resize. */
  minDimensions?: Partial<Dimensions>;

  /** Maximum width/height constraints. Applied during layout and resize. */
  maxDimensions?: Partial<Dimensions>;

  /** Anchor point on the node that `position` refers to.
   *  [0,0] = top-left (default), [0.5, 0.5] = center, [1,1] = bottom-right. */
  nodeOrigin?: [number, number];

  /** Can this node be dragged? Default: true */
  draggable?: boolean;

  /** Can edges connect to this node? Default: true */
  connectable?: boolean;

  /** Handle visibility mode. Default: 'visible'.
   *  'hidden' hides all handles, 'hover' shows on node hover,
   *  'select' shows when node is selected. */
  handles?: 'visible' | 'hidden' | 'hover' | 'select';

  /** Can this node be selected? Default: true */
  selectable?: boolean;

  /** Can this node be resized via x-flow-resizer? Default: true */
  resizable?: boolean;

  /** If true, inline style height is applied and the ResizeObserver ignores this node. */
  fixedDimensions?: boolean;

  /** If false, the ResizeObserver does not track this node (for annotations, decorative nodes). Default: true. */
  resizeObserver?: boolean;

  /** Can this node receive keyboard focus? Default: follows `nodesFocusable` config (true). */
  focusable?: boolean;

  /** Override the ARIA role for this node. Default: 'group' */
  ariaRole?: string;

  /** Override the auto-generated aria-label for this node. */
  ariaLabel?: string;

  /** Arbitrary DOM attributes to apply to this node's element (e.g. data-*, aria-describedby). */
  domAttributes?: Record<string, string>;

  /** Hide this node from rendering. Connected edges are also hidden. Default: false */
  hidden?: boolean;

  /** Whether this node's connected nodes are collapsed (hidden). Default: false */
  collapsed?: boolean;

  /** Whether this node's internal rows are condensed (summary view). Default: false */
  condensed?: boolean;

  /** Filter which rows are visible. Preset: 'all' (default), 'connected', 'unconnected'.
   *  Custom: a predicate `(row) => boolean` — rows returning false are hidden. */
  rowFilter?: RowFilter;

  /** Whether this node is excluded by a node-level filter. CSS-driven visibility. */
  filtered?: boolean;

  /** Dimensions to use when this group node is collapsed.
   *  Only meaningful on group nodes. Default: { width: 150, height: 60 } */
  collapsedDimensions?: Dimensions;

  /** Can this node be deleted via keyboard (Delete/Backspace)? Default: true */
  deletable?: boolean;

  /** Fully freeze this node — prevents drag, delete, connect, reconnect,
   *  select, and resize. Shows dashed border (.flow-node-locked).
   *  Individual flags (draggable, deletable, etc.) override locked when
   *  set explicitly. Default: false.
   *
   *  Distinct from the canvas-level `FlowCanvasConfig.interactive` switch:
   *  `locked` freezes one node, `interactive` governs pan/zoom/drag for the
   *  whole canvas. */
  locked?: boolean;

  /** When reconnectOnDelete is enabled globally, set to false to skip
   *  reconnection for this node. Default: true (inherits canvas config). */
  reconnectOnDelete?: boolean;

  /** Is this node currently selected? */
  selected?: boolean;

  /** Optional CSS class(es) */
  class?: string;

  /** Optional inline styles */
  style?: string | Record<string, string>;

  /** Parent node ID — position becomes relative to parent's top-left corner */
  parentId?: string;

  /** Clamp child within parent bounds during drag, or provide coordinate boundaries.
   *  'parent' is only used when parentId is set. CoordinateExtent works for any node. */
  extent?: 'parent' | CoordinateExtent;

  /** Grow parent dimensions when child reaches edge. Only used when parentId is set. */
  expandParent?: boolean;

  /** Explicit z-index. For children: computed = parentZ + 1 + zIndex */
  zIndex?: number;

  /** Default position for source handles. Handles without a position modifier inherit this. */
  sourcePosition?: HandlePosition;

  /** Default position for target handles. Handles without a position modifier inherit this. */
  targetPosition?: HandlePosition;

  /** Node shape variant. Applies shape CSS class and shape-aware edge connections. */
  shape?: NodeShape | string;

  /** Rotation angle in degrees. CSS transform applied by x-flow-node. Default: 0 */
  rotation?: number;

  /** Override `FlowCanvasConfig.avoidantEndpointSpread` for edges attaching to this node. */
  endpointSpread?: EndpointSpreadConfig;

  /** When true, this node accepts other nodes dropped onto it as children. */
  droppable?: boolean;

  /**
   * Optional predicate to filter which nodes may be dropped into this node.
   * Called with the dragged node during drop-target detection. If it returns
   * false the node is skipped as a target. Works with both `droppable` and
   * `childLayout` nodes.
   */
  acceptsDrop?: (node: FlowNode) => boolean;

  /** Opt-in layout for this node's children. Implies preventChildEscape: true.
   *  Children are auto-arranged and the parent auto-sizes to fit. */
  childLayout?: ChildLayout;

  /** Sort order within a layout parent. Lower = first. Auto-assigned on drop. */
  order?: number;

  /** Current child validation errors (populated by _recomputeChildValidation). */
  _validationErrors?: string[];

  /** Execution state for workflow visualization. Auto-applies CSS class `.flow-node-{state}`.
   *  'pending' means no class is applied (default visual). */
  runState?: FlowNodeRunState;
}

// ─── Child Layout ────────────────────────────────────────────────────────────

/** Configuration for automatic child arrangement within a parent node. */
export interface ChildLayout {
  /** Arrangement direction. */
  direction: 'vertical' | 'horizontal' | 'grid';

  /** How children stretch to fill the parent.
   *  Default: 'width' for vertical, 'height' for horizontal, 'both' for grid. */
  stretch?: 'none' | 'width' | 'height' | 'both';

  /** Space between children in px. Default: 8 */
  gap?: number;

  /** Inner padding of the parent in px. Default: 12 */
  padding?: number;

  /** Extra top offset for a parent label/header in px. Default: 0 (auto 30 when parent has data.label) */
  headerHeight?: number;

  /** Grid-only: number of columns. Default: 2 */
  columns?: number;

  /** Swap threshold for drag-to-reorder (0–1), inspired by SortableJS.
   *  Controls how far past a sibling the dragged node must move before
   *  swapping. Uses directional inversion so both up/down (or left/right)
   *  require the same penetration fraction. 0.5 = midpoint. Default: 0.5
   *  @see https://github.com/SortableJS/Sortable/wiki/Swap-Thresholds-and-Direction */
  swapThreshold?: number;
}

// ─── Child Validation ───────────────────────────────────────────────────────

/** Validation result from a child operation check. */
export interface ChildValidationResult {
  valid: boolean;
  rule?: string;
  message?: string;
}

/** Validation rules for parent nodes constraining their children. */
export interface ChildValidation {
  /** Minimum number of children. Parent is invalid below this count. */
  minChildren?: number;

  /** Maximum number of children. Adding beyond this count is rejected. */
  maxChildren?: number;

  /** Shorthand for minChildren: 1. Parent is invalid when empty. */
  requiredChildren?: boolean;

  /** Whitelist of allowed child node types. Unlisted types are rejected. */
  allowedChildTypes?: string[];

  /** Prevent children from being dragged out of this parent. */
  preventChildEscape?: boolean;

  /** Per-type min/max constraints. Keys are node type strings. */
  childTypeConstraints?: Record<string, { min?: number; max?: number }>;

  /** Custom validator. Return true to allow, or a string error message to reject. */
  validateChild?: (child: FlowNode, siblings: FlowNode[]) => boolean | string;
}

/** Detail passed to onChildValidationFail callback. */
export interface ChildValidationFailDetail {
  parent: FlowNode;
  child: FlowNode;
  operation: 'add' | 'remove' | 'move-in' | 'move-out';
  rule: string;
  message: string;
}

// ─── Edges ──────────────────────────────────────────────────────────────────

export type EdgeType = 'bezier' | 'smoothstep' | 'straight' | 'floating' | 'orthogonal' | 'avoidant' | 'editable';

/** Edge animation mode */
export type EdgeAnimationMode = 'none' | 'dash' | 'pulse' | 'dot';

import type { MarkerType, MarkerConfig } from './markers';

/** Two-color linear gradient for edge strokes. */
export interface EdgeGradient {
  from: string;
  to: string;
}

export interface FlowEdge<T = Record<string, any>> {
  id: string;
  source: string;
  target: string;

  /** Which handle on the source node (default: 'source') */
  sourceHandle?: string;

  /** Which handle on the target node (default: 'target') */
  targetHandle?: string;

  /** Edge path type. Default: 'bezier'. Custom strings are looked up in edgeTypes registry. */
  type?: EdgeType | (string & {});

  /** Path rendering style for floating edges. Only used when type is 'floating'. Default: 'bezier' */
  pathType?: 'bezier' | 'smoothstep' | 'straight';

  /** Whether/how this edge is animated. true or 'dash' for scrolling dashes,
   *  'pulse' for opacity breathing, 'dot' for traveling circle. Default: false */
  animated?: boolean | EdgeAnimationMode;

  /** Animation cycle duration (CSS time value, e.g. '1s', '300ms').
   *  Overrides the CSS variable for this edge. */
  animationDuration?: string;

  /** Is this edge currently selected? */
  selected?: boolean;

  /** Can this edge be reconnected by dragging its endpoints? Default: true.
   *  Set to 'source' or 'target' to allow only one end to be dragged. */
  reconnectable?: boolean | 'source' | 'target';

  /** Hide this edge from rendering. Default: false */
  hidden?: boolean;

  /** Can this edge be deleted via keyboard (Delete/Backspace)? Default: true */
  deletable?: boolean;

  /** Can this edge receive keyboard focus? Default: follows `edgesFocusable` config (true). */
  focusable?: boolean;

  /** Can this edge be selected? Default: follows `edgesSelectable` config (true). */
  selectable?: boolean;

  /** Override the ARIA role for this edge. Default: 'group' */
  ariaRole?: string;

  /** Override the auto-generated aria-label for this edge. */
  ariaLabel?: string;

  /** Arbitrary DOM attributes to apply to this edge's element (e.g. data-*, aria-describedby). */
  domAttributes?: Record<string, string>;

  /** Arbitrary data attached to the edge */
  data?: T;

  /** When labels become visible. 'always' (default) = always shown, 'hover' = on hover or
   *  when selected, 'selected' = only when selected. Applies to all labels (center, start, end). */
  labelVisibility?: 'always' | 'hover' | 'selected';

  /** Optional label displayed on the edge */
  label?: string;

  /**
   * Render the labels as HTML instead of text.
   *
   * Labels are written with `textContent` by default, so markup in them shows as the tags
   * themselves. Set this to render `label`, `labelStart` and `labelEnd` as HTML — for a label that
   * needs a line break, an icon or a piece of emphasis.
   *
   * The value goes to `innerHTML` unchanged. Like any HTML you hand a framework, it is trusted:
   * pass user input through your own escaping or sanitiser first.
   */
  labelHtml?: boolean;

  /** Position of the center label along the path (0 = source, 1 = target). Default: 0.5 */
  labelPosition?: number;

  /** Optional label displayed near the source end of the edge */
  labelStart?: string;

  /** Offset along edge path in flow coordinates (scales with zoom). Default: 30 */
  labelStartOffset?: number;

  /** Optional label displayed near the target end of the edge */
  labelEnd?: string;

  /** Offset along edge path in flow coordinates (scales with zoom). Default: 30 */
  labelEndOffset?: number;

  /** SVG marker at the start of the edge (arrowhead, etc.) */
  markerStart?: MarkerType | MarkerConfig;

  /** SVG marker at the end of the edge (arrowhead, etc.) */
  markerEnd?: MarkerType | MarkerConfig;

  /**
   * Stroke color. Accepts a solid color string or a gradient object.
   * When omitted, CSS rules apply (default via --flow-edge-stroke).
   *
   * @example
   * color: '#ef4444'                          // solid red
   * color: { from: '#22c55e', to: '#ef4444' } // green-to-red gradient
   *
   * // TODO(future): Radial gradients — { type: 'radial', from, to }
   * // TODO(future): Multi-stop gradients — array of { offset, color }
   * // TODO(future): Path-following gradients — gradient curves along edge path
   */
  color?: string | EdgeGradient;

  /** Direction of gradient color flow. Only applies when `color` is an EdgeGradient object. Default: 'source-target'. */
  gradientDirection?: 'source-target' | 'target-source';

  /** Visible stroke width in SVG units. Default: 1.5 */
  strokeWidth?: number;

  /** Invisible hit area width for click/hover detection (SVG units). Default: 20 */
  interactionWidth?: number;

  /** Optional CSS class(es) */
  class?: string;

  /** Optional inline styles */
  style?: string | Record<string, string>;

  /** Particle/dot fill color. Overrides --flow-edge-dot-fill for this edge.
   *  Also used as the default color for particles sent along this edge. */
  particleColor?: string;

  /** Particle/dot radius (unitless SVG). Overrides --flow-edge-dot-size for this edge. */
  particleSize?: number;

  /** User-placed waypoints for editable edges. Array of {x, y} in flow coordinates. */
  controlPoints?: { x: number; y: number }[];

  /** How to render the path between control points. Only used with type: 'editable'.
   *  Default: 'bezier' */
  pathStyle?: 'linear' | 'step' | 'smoothstep' | 'catmull-rom' | 'bezier';

  /** Whether to always show control point handles (vs only when selected). Default: false */
  showControlPoints?: boolean;

  /**
   * @internal Set by the bidirectional-edge collapse pass when this edge is
   * the primary side of a reciprocal pair. Causes the renderer to apply
   * `marker-start` (mirroring `marker-end`) so a single path carries arrows
   * at both ends. Not intended for user consumption.
   */
  _renderDualMarker?: boolean;

  /**
   * @internal Set by the bidirectional-edge collapse pass when this edge is
   * the mirror side of a reciprocal pair. Causes the renderer to hide the
   * edge's SVG (its partner draws the dual-marker pair). Not intended for
   * user consumption.
   */
  _hiddenByCollapse?: boolean;
}

/** Runtime check: does `obj` look like a FlowNode? */
export function isNode(obj: unknown): obj is FlowNode {
  return obj != null && typeof obj === 'object' && 'position' in obj && !('source' in obj);
}

/** Runtime check: does `obj` look like a FlowEdge? */
export function isEdge(obj: unknown): obj is FlowEdge {
  return (
    obj != null &&
    typeof obj === 'object' &&
    'source' in obj &&
    typeof (obj as any).source === 'string' &&
    'target' in obj &&
    typeof (obj as any).target === 'string'
  );
}

// ─── Handles ────────────────────────────────────────────────────────────────

export type HandleType = 'source' | 'target';

export type HandlePosition =
  | 'top' | 'right' | 'bottom' | 'left'
  | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface HandleConfig {
  type: HandleType;
  position: HandlePosition;
  id?: string;
}

/** Sides of a schema row a handle type is live on. See `schemaSourceHandles`. */
export type SchemaHandleSides = 'left' | 'right' | 'both';

// ─── Connection (in-progress edge) ──────────────────────────────────────────

export interface Connection {
  source: string;
  sourceHandle?: string;
  target: string;
  targetHandle?: string;
  /**
   * Position of the handle the connection actually started from, when it was
   * made with a pointer (drag or click). Distinguishes a schema row's left pip
   * from its right one, which share a handle id. Event-only: never copied onto
   * the created edge.
   */
  sourcePosition?: HandlePosition;
  /** Position of the handle the connection was dropped on. See `sourcePosition`. */
  targetPosition?: HandlePosition;
}

/**
 * Canvas-level connection rules checked before per-handle validators.
 * `byType` maps source node type → allowed target node types.
 * `validate` is a function for complex cross-node logic.
 * Both checks must pass; missing `byType` entry means unrestricted.
 */
export interface ConnectionRules {
  /** Map of source type → allowed target types. Unlisted source types are unrestricted. */
  byType?: Record<string, string[]>;
  /** Function-based validator. Return false to reject. Receives connection, source node, target node. */
  validate?: (connection: Connection, sourceNode: FlowNode, targetNode: FlowNode) => boolean;
}

export interface PendingConnection {
  source: string;
  sourceHandle?: string;
  /** Current mouse/pointer position in flow coordinates */
  position: XYPosition;
}

export interface PendingReconnection {
  edge: FlowEdge;
  draggedEnd: HandleType;
  anchorPosition: XYPosition;
  position: XYPosition;
}

/**
 * Keyboard-armed pending connection — set when a source handle is
 * activated via Enter/Space while `keyboardConnect` is enabled, and
 * cleared when Escape fires or a target handle completes the connection.
 */
export interface PendingKeyboardConnect {
  sourceNodeId: string;
  sourceHandleId: string;
}

/** Props passed to the custom connection line renderer. */
export interface ConnectionLineProps {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  source: string;
  sourceHandle?: string;
  connectionLineType: string;
  connectionLineStyle: { stroke: string; strokeWidth: number; strokeDasharray: string };
}

// ─── Events ─────────────────────────────────────────────────────────────────

/**
 * Origin discriminator for change / restore events (WS5).
 *
 * `nodes-change` / `edges-change` carry the first four: `'drop'` (drag-drop),
 * `'paste'` (clipboard), `'load'` (bulk programmatic load) and `'api'` (a direct
 * `addNodes`/`removeNodes`/… call — the default). Undo/redo never emit change
 * events. The `restore` event carries the last three: `'undo'` / `'redo'`
 * (history) and `'load'` (`fromObject`/`$reset`/`$clear`).
 */
export type ChangeOrigin = 'drop' | 'paste' | 'api' | 'load' | 'undo' | 'redo';

export interface FlowEvents {
  'node-click': { node: FlowNode; event: MouseEvent };
  'node-drag-start': { node: FlowNode };
  'node-drag': { node: FlowNode; position: XYPosition };
  'node-drag-end': { node: FlowNode; position: XYPosition };
  'node-resize-start': { node: FlowNode; dimensions: Dimensions };
  'node-resize': { node: FlowNode; dimensions: Dimensions };
  'node-resize-end': { node: FlowNode; dimensions: Dimensions };
  'edge-click': { edge: FlowEdge; event: MouseEvent };
  'connect-start': { source: string; sourceHandle?: string };
  'connect': { connection: Connection };
  'multi-connect': { connections: Connection[] };
  'connect-end': { connection: Connection | null; source: string; sourceHandle?: string; position: XYPosition };
  'reconnect-start': { edge: FlowEdge; handleType: HandleType };
  'reconnect': { oldEdge: FlowEdge; newConnection: Connection };
  'reconnect-end': { edge: FlowEdge; successful: boolean };
  'viewport-change': { viewport: Viewport };
  'viewport-move-start': { viewport: Viewport };
  'viewport-move': { viewport: Viewport };
  'viewport-move-end': { viewport: Viewport };
  'pane-click': { event: MouseEvent; position: XYPosition };
  'node-context-menu': { node: FlowNode; event: MouseEvent };
  'edge-context-menu': { edge: FlowEdge; event: MouseEvent };
  'pane-context-menu': { event: MouseEvent; position: XYPosition };
  'selection-context-menu': { nodes: FlowNode[]; edges: FlowEdge[]; event: MouseEvent };
  'selection-change': { nodes: string[]; edges: string[]; rows: string[] };
  'nodes-change': { type: 'add' | 'remove'; nodes: FlowNode[]; origin: 'drop' | 'paste' | 'api' | 'load' };
  'edges-change': { type: 'add' | 'remove'; edges: FlowEdge[]; origin: 'drop' | 'paste' | 'api' | 'load' };
  'node-collapse': { node: FlowNode; descendants: string[] };
  'node-expand': { node: FlowNode; descendants: string[] };
  'node-condense': { node: FlowNode };
  'node-uncondense': { node: FlowNode };
  'row-select': { rowId: string; nodeId: string; attrId: string };
  'row-deselect': { rowId: string; nodeId: string; attrId: string };
  'row-selection-change': { selectedRows: string[] };
  'node-filter-change': { filtered: FlowNode[]; visible: FlowNode[] };
  'helper-lines-change': { horizontal: number[]; vertical: number[] };
  'minimap-resize': { width: number; height: number };
  'nodes-patch': { patches: Record<string, DeepPartial<FlowNode>> };
  'edges-patch': { patches: Record<string, DeepPartial<FlowEdge>> };
  'restore': { nodes?: FlowNode[]; edges?: FlowEdge[]; viewport?: Partial<Viewport>; origin: 'undo' | 'redo' | 'load' };
  'layout': LayoutEventPayload;
  'layout-end': LayoutEventPayload;
  'init': undefined;
  'destroy': undefined;
}

/**
 * Where a layout decided each node goes, keyed by node id.
 *
 * A plain object rather than the `Map` the layout functions return: this travels in a DOM event,
 * and a `Map` survives neither `JSON.stringify` nor structured clone — which is exactly the road
 * this payload exists for, since persisting a layout means sending it somewhere.
 */
export type LayoutPositions = Record<string, XYPosition>;

/**
 * What a layout announces — carried by both `layout` (when the positions are computed) and
 * `layout-end` (when the nodes have settled there). Discriminated on `type`, so the settings each
 * engine reports are the ones it actually has.
 */
export type LayoutEventPayload =
  | { type: 'dagre'; direction: string; positions: LayoutPositions }
  | { type: 'force'; charge: number; distance: number; positions: LayoutPositions }
  | { type: 'tree'; layoutType: string; direction: string; positions: LayoutPositions }
  | { type: 'elk'; algorithm: string; direction: string; positions: LayoutPositions };

// ─── Export ──────────────────────────────────────────────────────────────────

/** Per-overlay visibility options for toImage(). All default to false (excluded). */
export interface ToImageOverlays {
  /** Include toolbar and other .canvas-overlay elements. Default: false */
  toolbar?: boolean;

  /** Include minimap (.flow-minimap). Default: false */
  minimap?: boolean;

  /** Include controls panel (.flow-controls). Default: false */
  controls?: boolean;

  /** Include flow panels (.flow-panel). Default: false */
  panels?: boolean;
}

export interface ToImageOptions {
  /** Image width in pixels. Default: 1920 */
  width?: number;

  /** Image height in pixels. Default: 1080 */
  height?: number;

  /** Padding as fraction of bounds. Default: 0.1 */
  padding?: number;

  /** Background color. Default: computed --flow-bg-color */
  background?: string;

  /** Export scope. 'all' fits every non-hidden node; 'viewport' captures current view. Default: 'all' */
  scope?: 'all' | 'viewport';

  /** Resolution multiplier for the output image — `2` renders a 1920x1080 export at
   *  3840x2160 for crisp/retina output. The layout is unchanged; only the raster
   *  resolution increases (the capture is vector, so it re-renders sharp rather than
   *  upscaling). Values are clamped so the canvas stays within browser limits.
   *  Default: 1 */
  scale?: number;

  /** Output format. `'svg'` returns the vector capture itself rather than rasterising
   *  it — sharp at any size, and it ignores `scale` (there is no raster resolution to
   *  multiply). Note that SVG files are typically MUCH larger than the raster formats,
   *  not smaller — a shortcoming of html-to-image, which inlines every element's entire
   *  computed style rather than sharing one stylesheet, so output grows with element
   *  count. `'jpeg'` is lossy; prefer it only when file size matters more than crisp
   *  text edges.
   *  Default: 'png' */
  format?: 'png' | 'jpeg' | 'svg';

  /** JPEG quality, 0-1. Ignored for other formats. Default: 0.92 */
  quality?: number;

  /** When provided, triggers a browser download with this filename. */
  filename?: string;

  /** Include UI overlays in the image. `true` includes all overlays; an object enables
   *  specific overlays individually. Selection box is always excluded. Default: false */
  includeOverlays?: boolean | ToImageOverlays;
}

// ─── Patch API ───────────────────────────────────────────────────────────────

/** Recursive partial — every nested object key becomes optional. */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends (infer U)[]
    ? U[]
    : T[P] extends object
      ? DeepPartial<T[P]>
      : T[P];
};

/** Configuration for automatic layout on structural changes. */
export interface AutoLayoutConfig {
  /** Which layout algorithm to use. */
  algorithm: 'dagre' | 'force' | 'hierarchy' | 'elk';
  /** Debounce delay in ms before re-layout triggers. Default: 50 */
  debounce?: number;
  /** Animation duration in ms. Default: 300 */
  duration?: number;
  /** Auto-fit viewport after layout. Default: true */
  fitView?: boolean;

  // Dagre options
  direction?: 'TB' | 'LR' | 'BT' | 'RL';
  nodesep?: number;
  ranksep?: number;
  adjustHandles?: boolean;

  // Force options
  strength?: number;
  distance?: number;
  charge?: number;
  iterations?: number;

  // Hierarchy options
  layoutType?: 'tree' | 'cluster';
  nodeWidth?: number;
  nodeHeight?: number;

  // ELK options
  elkAlgorithm?: 'layered' | 'force' | 'mrtree' | 'radial' | 'stress';
  nodeSpacing?: number;
  layerSpacing?: number;
}

/** Subset of FlowCanvasConfig that is safe to update at runtime. */
export interface PatchableConfig {
  minZoom?: number;
  maxZoom?: number;
  pannable?: boolean;
  zoomable?: boolean;
  snapToGrid?: false | [number, number];
  nodeExtent?: CoordinateExtent;
  background?: 'dots' | 'lines' | 'cross' | 'none' | BackgroundLayer[];
  backgroundGap?: number;
  patternColor?: string;
  panOnScroll?: boolean;
  panOnScrollDirection?: 'both' | 'vertical' | 'horizontal';
  panOnScrollSpeed?: number;
  debug?: boolean;
  autoPanOnNodeDrag?: boolean;
  autoPanOnConnect?: boolean;
  autoPanSpeed?: number;
  connectionSnapRadius?: number;
  edgesReconnectable?: boolean;
  reconnectSnapRadius?: number;
  minimapNodeColor?: string | ((node: FlowNode) => string);
  minimapMaskColor?: string;
  minimapPannable?: boolean;
  minimapZoomable?: boolean;
  minimapWidth?: number;
  minimapHeight?: number;
  defaultInteractionWidth?: number;
  preventOverlap?: boolean | number;
  reconnectOnDelete?: boolean;
  preventCycles?: boolean;
  colorMode?: 'light' | 'dark' | 'system';
  selectionMode?: 'partial' | 'full';
  selectionTool?: 'box' | 'lasso';
  lassoSelectsEdges?: boolean;
  loading?: boolean;
  loadingText?: string;
  childValidationRules?: Record<string, ChildValidation>;
  autoLayout?: AutoLayoutConfig | false;
  nodeOrigin?: [number, number];
}

/** A single background pattern layer. */
export interface BackgroundLayer {
  /** Pattern type: 'dots' (radial), 'lines' (grid), or 'cross' (plus signs). */
  variant: 'dots' | 'lines' | 'cross';
  /** Grid spacing in pixels. Default: uses --flow-bg-pattern-gap or 20. */
  gap?: number;
  /** Pattern color. Default: uses --flow-bg-pattern-color. */
  color?: string;
}

/** Built-in node shape names. */
export type NodeShape = 'circle' | 'diamond' | 'hexagon' | 'parallelogram' | 'triangle' | 'cylinder' | 'stadium';

/** Definition for a custom (or built-in) node shape. */
export interface ShapeDefinition {
  /** CSS clip-path value applied to the node element. Not needed for built-in shapes. */
  clipPath?: string;
  /**
   * Compute the edge connection point for a handle position on this shape.
   * Returns { x, y } relative to the node's top-left origin.
   * Falls back to rectangular bounding box if not provided.
   */
  perimeterPoint: (width: number, height: number, position: HandlePosition) => { x: number; y: number };
}

/** Options for fire-and-forget edge particles. */
export interface ParticleOptions {
  /**
   * Particle fill color. Falls back to edge.particleColor → --flow-edge-dot-fill.
   *
   * Note: for the `beam` renderer, `color` is ignored when `gradient` is set.
   */
  color?: string;
  /** Particle radius in SVG user units (scales with zoom). Falls back to edge.particleSize → --flow-edge-dot-size. */
  size?: number;
  /** Travel duration — CSS time value (e.g. '2s', '300ms') or numeric milliseconds (e.g. 800).
   *  Falls back to edge.animationDuration → --flow-edge-dot-duration.
   *  If `speed` is also provided, `speed` takes precedence. */
  duration?: string | number;
  /** CSS class(es) to add to the circle element. */
  class?: string;
  /** Called when the particle reaches the target and is removed. */
  onComplete?: () => void;
  /** Named renderer to use. Defaults to 'circle'. */
  renderer?: string;
  /** Travel speed in SVG units per second (alternative to duration). */
  speed?: number;
  /** Length of the beam renderer rectangle in SVG user units. */
  length?: number;
  /** Width (thickness) of the beam renderer rectangle in SVG user units. */
  width?: number;
  /** URL or SVG symbol href (e.g. '#my-symbol') for the image renderer. */
  href?: string;
  /**
   * Multi-stop gradient painted along the beam renderer's length.
   *
   * Each stop has `offset` in `0..1` (SVG-native), where:
   *   - `offset: 0` → **tail** of the beam (the trailing edge)
   *   - `offset: 1` → **head** of the beam (the leading edge, which travels first)
   *
   * When `gradient` is provided, it **overrides `color`** — `color` is ignored
   * by the beam renderer. For single-color beams with a fading tail, use a
   * 2-stop gradient rather than `color`.
   *
   * @example
   * // Simple fading tail — transparent back → solid front
   * gradient: [
   *   { offset: 0, color: '#8B5CF6', opacity: 0 },
   *   { offset: 1, color: '#8B5CF6', opacity: 1 },
   * ]
   *
   * @example
   * // Bright-head tracer — common photogenic pattern
   * gradient: [
   *   { offset: 0,    color: '#8B5CF6', opacity: 0 },   // transparent tail
   *   { offset: 0.7,  color: '#D946EF', opacity: 0.9 }, // magenta mid
   *   { offset: 1,    color: '#fff',    opacity: 1 },   // bright head
   * ]
   */
  gradient?: Array<{
    /** Position along the beam: 0 = tail (back), 1 = head (front). */
    offset: number;
    /** CSS color string for this stop. */
    color: string;
    /** Optional stop opacity (0..1). Defaults to 1. */
    opacity?: number;
  }>;
  /**
   * Beam renderer only. When `true` (default), the beam's tail continues past
   * the target after the head arrives — the trail "catches up" and fades off.
   * In this mode `duration` is the total beam lifetime (emerge → fully exit),
   * so **`onComplete` fires after the tail exits, not when the head arrives**.
   *
   * Set to `false` for the pre-v0.1.3 behavior where `duration` meant
   * "head reaches target" and the beam vanishes the instant the head arrives.
   * Useful when you want `onComplete` to fire at head-arrival time (e.g., to
   * trigger a downstream effect as the beam "hits" its target).
   */
  followThrough?: boolean;
}

/** State passed to particle renderers each frame. */
export interface ParticleRenderState {
  x: number;
  y: number;
  progress: number;      // 0-1
  /**
   * Position delta (SVG user units) since the previous frame — not a per-second velocity.
   * Direction is correct for angle computation (e.g. `Math.atan2(velocity.y, velocity.x)`);
   * magnitude varies with frame rate and is not suitable for speed calculations.
   */
  velocity: { x: number; y: number };
  pathLength: number;
  elapsed: number;       // ms since particle start
  /**
   * The SVG path element the particle is travelling along, if any. Renderers
   * that want to follow the path's curvature (e.g. the beam) can clone its
   * `d` attribute and drive `stroke-dasharray`/`stroke-dashoffset`. Optional
   * because some rendering contexts may not expose a backing path.
   */
  pathEl?: SVGPathElement;
}

/** Pluggable particle renderer — create/update/destroy lifecycle. */
export interface ParticleRenderer {
  create: (svgLayer: SVGElement, options: ParticleOptions) => SVGElement;
  update: (el: SVGElement, state: ParticleRenderState) => void;
  destroy: (el: SVGElement) => void;
}

/** Handle returned by sendParticle() for tracking a particle's position. */
export interface ParticleHandle {
  /** Get the particle's current SVG position, or null if it has completed. */
  getCurrentPosition(): XYPosition | null;
  /** Stop and remove the particle immediately. */
  stop(): void;
  /** Resolves when the particle finishes (naturally or via stop()). */
  readonly finished: Promise<void>;
}

/** Options for sendParticleBurst — sequenced multi-particle emission. */
export interface BurstOptions extends ParticleOptions {
  /** Number of particles to fire. */
  count: number;
  /** Milliseconds between each particle start. Default: 100. */
  stagger?: number;
  /** Per-particle customization function. Receives index and total count. */
  variant?: (i: number, total: number) => Partial<ParticleOptions>;
}

/** Handle returned by sendParticleBurst() for controlling the burst. */
export interface ParticleBurstHandle {
  /** Individual particle handles (grows as staggered particles fire). */
  readonly handles: ParticleHandle[];
  /** Resolves when all particles in the burst have completed. */
  readonly finished: Promise<void>;
  /** Cancel all pending timers and stop all active particles. */
  stopAll(): void;
}

/** Options for sendConverging — fan-in particle visualization. */
export interface ConvergingOptions extends ParticleOptions {
  /** ID of the target node where all particles converge. */
  targetNodeId: string;
  /** Whether to synchronize particle arrival or departure. Default: 'arrival'. */
  synchronize?: 'arrival' | 'departure';
  /** Called when all particles have arrived at the target. */
  onAllArrived?: () => void;
}

/** Handle returned by sendConverging() for controlling the fan-in. */
export interface ConvergingHandle {
  /** Individual particle handles. */
  readonly handles: ParticleHandle[];
  /** Resolves when all converging particles have completed. */
  readonly finished: Promise<void>;
  /** Stop all particles and cancel pending timers. */
  stopAll(): void;
}

// ─── Flow Canvas Config ─────────────────────────────────────────────────────

/** Endpoint-spread setting: `true` uses the default spacing; an object tunes it. */
export type EndpointSpreadConfig = boolean | { spacing?: number };

/**
 * Per-canvas endpoint-spread lane assignment, keyed by `"${nodeId}|${handleId}"`.
 * `count` is the number of edges sharing that handle; `lanes` maps each edge id
 * to its lane index (0-based, order = ascending opposite-endpoint position).
 */
export type EndpointSpreadGrouping = Map<string, { count: number; lanes: Map<string, number> }>;

// ── Schema render decorators ────────────────────────────────────────────────
// `x-flow-schema` owns the DOM it builds — header, body, and one row per field
// with icon/name/type/handle sub-slots — so consumers can't template it. These
// hooks hand those already-built slot elements back to the consumer to augment
// (classes, attributes, extra child spans) WITHOUT forking the directive. The
// primary use case is rendering `FlowSchemaField` metadata the base row omits:
// `description`, `deprecated`, `tags`, `defaultValue`.
//
// CONTRACT — decorators must be IDEMPOTENT. The directive re-runs its render on
// every tracked change and calls the decorator each time, AFTER writing its own
// content for the slot (it sets `header.textContent` and the name/type text, which
// clobbers any child elements a prior decoration wrote there). So a decorator must
// converge when re-applied: set text/attributes/classes, and add a child only when
// it isn't already present (e.g. guard on a querySelector) rather than append
// unconditionally. `isNew` distinguishes a freshly-built slot from a re-decoration.
//
// GEOMETRY — changing a row's or the header's HEIGHT breaks the uniform-row
// assumption behind state-derived edge geometry (see SchemaMetrics); such nodes
// silently fall back to DOM measurement. Purely additive decoration that preserves
// height is free. Both hooks no-op unless the schema addon is registered.

/** Node-level slots `x-flow-schema` builds, handed to a {@link SchemaNodeDecorator}. */
export interface SchemaNodeDecoratorContext {
  /** The `.flow-schema-node` container (the `x-flow-schema` host element). */
  host: HTMLElement;
  /** The `.flow-schema-header` element; its text is `node.data.label`. */
  header: HTMLElement;
  /** The `.flow-schema-body` element that holds the rows. */
  body: HTMLElement;
  /** The bound node (`data.label`, `data.fields`, `id`, …). */
  node: FlowNode<SchemaNodeData>;
  /** True only on the render that first created the header/body scaffold. */
  isNew: boolean;
}

/** The rendered sub-slots inside one `.flow-schema-row`. */
export interface SchemaRowSlots {
  /** `.flow-schema-row-icon` — present only when `field.icon` is set. */
  icon: HTMLElement | null;
  /** `.flow-schema-row-name` — text is `field.name`. */
  name: HTMLElement;
  /** `.flow-schema-row-type` — text is `field.type`. */
  type: HTMLElement;
  /** The interactive target handle (left edge). */
  target: HTMLElement;
  /** The interactive source handle (right edge). */
  source: HTMLElement;
  /** The hidden mirror target handle (right edge). */
  mirrorTarget: HTMLElement;
  /** The hidden mirror source handle (left edge). */
  mirrorSource: HTMLElement;
}

/** Row-level slots `x-flow-schema` builds, handed to a {@link SchemaRowDecorator}. */
export interface SchemaRowDecoratorContext {
  /** The `.flow-schema-row` element for this field. */
  row: HTMLElement;
  /** The field data driving this row. */
  field: FlowSchemaField;
  /** The owning node's id. */
  nodeId: string;
  /** The node-render slots within the row. */
  slots: SchemaRowSlots;
  /** True when this row was just created this render (vs. updated in place). */
  isNew: boolean;
}

/** Augments the node-level slots (`host`/`header`/`body`) of a schema node. */
export type SchemaNodeDecorator = (ctx: SchemaNodeDecoratorContext) => void;

/** Augments one row and its sub-slots (icon/name/type/handles) of a schema node. */
export type SchemaRowDecorator = (ctx: SchemaRowDecoratorContext) => void;

// ── Schema class resolvers ──────────────────────────────────────────────────
// The declarative, styling-only counterpart to the decorators above. Where a
// decorator gets the DOM to mutate imperatively, a class resolver is a PURE
// FUNCTION of the field/node data that returns CSS class names — the directive
// applies them and reconciles: classes the resolver stops returning are removed,
// and it never touches the directive's own structural classes (`flow-schema-row`,
// `--pk`/`--fk`/`--required`, `flow-schema-node`) or anything a decorator added.
// No idempotency burden on the consumer — returning the same value twice is a
// no-op. Both no-op unless the schema addon is registered.

/**
 * A class list a resolver returns: a class string (space-separated allowed), an
 * array of such strings, or a falsy value meaning "no classes for this element".
 */
export type SchemaClassValue = string | string[] | null | undefined | false;

/**
 * Per-slot class map a node resolver may return to target individual node slots
 * instead of just the host. Each slot reconciles independently. Omit a slot to
 * leave it alone; return it as falsy to clear the classes previously applied there.
 */
export interface SchemaNodeClassMap {
  /** Classes for the `.flow-schema-node` host (same as returning a bare value). */
  node?: SchemaClassValue;
  /** Classes for the `.flow-schema-header`. */
  header?: SchemaClassValue;
  /** Classes for the `.flow-schema-body` (the rows container). */
  body?: SchemaClassValue;
}

/**
 * Per-slot class map a row resolver may return to target individual row slots
 * instead of just the row. Each slot reconciles independently. Omit a slot to
 * leave it alone; return it as falsy to clear the classes previously applied there.
 */
export interface SchemaRowClassMap {
  /** Classes for the `.flow-schema-row` (same as returning a bare value). */
  row?: SchemaClassValue;
  /** Classes for the `.flow-schema-row-icon` (present only when `field.icon` is set). */
  icon?: SchemaClassValue;
  /** Classes for the `.flow-schema-row-name`. */
  name?: SchemaClassValue;
  /** Classes for the `.flow-schema-row-type`. */
  type?: SchemaClassValue;
  /** Classes for the interactive target handle (left edge). */
  target?: SchemaClassValue;
  /** Classes for the interactive source handle (right edge). */
  source?: SchemaClassValue;
  /** Classes for the hidden mirror target handle (right edge). */
  mirrorTarget?: SchemaClassValue;
  /** Classes for the hidden mirror source handle (left edge). */
  mirrorSource?: SchemaClassValue;
}

/** Context handed to a {@link SchemaRowClassResolver}. */
export interface SchemaRowClassContext {
  /** The field data driving this row. */
  field: FlowSchemaField;
  /** The owning node (for cross-field styling decisions). */
  node: FlowNode<SchemaNodeData>;
  /** The owning node's id. */
  nodeId: string;
  /** True when this row was just created this render (vs. updated in place). */
  isNew: boolean;
}

/** Context handed to a {@link SchemaNodeClassResolver}. */
export interface SchemaNodeClassContext {
  /** The bound node. */
  node: FlowNode<SchemaNodeData>;
  /** True only on the render that first created the header/body scaffold. */
  isNew: boolean;
}

/**
 * Resolves CSS classes for a `.flow-schema-row` from its data. Return a bare class
 * value to class the row itself, or a {@link SchemaRowClassMap} to target the row
 * plus any of its sub-slots (icon/name/type/handles) independently.
 */
export type SchemaRowClassResolver = (
  ctx: SchemaRowClassContext,
) => SchemaClassValue | SchemaRowClassMap;

/**
 * Resolves CSS classes for a schema node from its data. Return a bare class value
 * to class the `.flow-schema-node` host, or a {@link SchemaNodeClassMap} to target
 * the host, header, and body independently.
 */
export type SchemaNodeClassResolver = (
  ctx: SchemaNodeClassContext,
) => SchemaClassValue | SchemaNodeClassMap;

export interface FlowCanvasConfig {
  /** UI message overrides for this canvas. Missing keys fall back to English. */
  translations?: FlowTranslations;
  /**
   * BCP 47 locale used to pick plural forms (`_one`, `_few`, …) from `translations`.
   * Laravel-style `pt_BR` is accepted. Default: `document.documentElement.lang`, then `en`.
   */
  locale?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];

  /** Initial viewport state */
  viewport?: Partial<Viewport>;

  /** ARIA label for the flow container. Default: 'Flow diagram' */
  ariaLabel?: string;

  /**
   * Controls the canvas container's height. Non-breaking override for
   * `--flow-container-height` (default `400px`).
   *
   * - `undefined` / `'auto'` — default 400px fallback (current behavior)
   * - `'fill'` — fills parent via `--flow-container-height: 100%`
   * - `number` — pixel height
   * - `string` — passed through as a CSS length (`'80vh'`, `'calc(100vh - 60px)'`)
   *
   * See also `--flow-container-height` CSS variable — you can also override
   * via consumer CSS: `.my-wrapper .flow-container { --flow-container-height: 100%; }`
   */
  containerHeight?: 'auto' | 'fill' | number | string;

  /** Minimum zoom level. Default: 0.5 */
  minZoom?: number;

  /** Maximum zoom level. Default: 2 */
  maxZoom?: number;

  /** Enable panning. Default: true */
  pannable?: boolean;

  /** Enable zooming. Default: true */
  zoomable?: boolean;

  /**
   * Master interactivity switch — set `false` to start the canvas **locked**
   * (no pan, no zoom, no drag) without a post-ready `toggleInteractive()` call.
   * Default: `true`.
   *
   * Precedence: `interactive` is an overlay on top of the per-axis `pannable`
   * and `zoomable` options. When `false`, the canvas initialises with panning
   * and zooming off regardless of `pannable`/`zoomable`; `toggleInteractive()`
   * then restores the per-axis intent (an axis you set `false` stays off).
   *
   * Not to be confused with the **per-node** `locked` flag (`FlowNode.locked`),
   * which freezes a single node's drag/select/resize — `interactive` governs
   * the whole canvas's pan/zoom/drag interactivity.
   */
  interactive?: boolean;

  /**
   * Viewport culling: only render nodes/edges visible in the viewport (CSS `display` toggled on off-screen elements).
   * - `'auto'` (default): culling turns on automatically once the node count reaches `cullingAutoThreshold` (150).
   * - `true`: always on. `false`: always off.
   * Default: `'auto'`.
   */
  viewportCulling?: boolean | 'auto';

  /** Node-count threshold at/above which `viewportCulling: 'auto'` activates culling. Default: 150 */
  cullingAutoThreshold?: number;

  /** Buffer in flow-coordinate pixels around viewport for culling. Default: 100 */
  cullingBuffer?: number;

  /** Default anchor point for all nodes. [0,0] = top-left (default), [0.5,0.5] = center.
   *  Per-node `nodeOrigin` overrides this. */
  nodeOrigin?: [number, number];

  /** Default properties merged into edges created at runtime (drag-connect, click-to-connect, edge-drop).
   *  Edge-specific properties override these defaults. Does not affect initial config edges. */
  defaultEdgeOptions?: Partial<FlowEdge>;

  /** Default edge type applied to edges that don't specify their own `type`.
   *  Resolution: edge.type ?? canvas.defaultEdgeType ?? 'bezier'. Applies to both initial config edges and runtime-created edges. */
  defaultEdgeType?: EdgeType;

  /** While a node is dragged, avoidant/orthogonal edges touching it skip
   *  pathfinding and render as a bezier curve for the duration of the gesture;
   *  they re-route properly on drop. Set `false` to keep full pathfinding during
   *  drags. Default: true. */
  avoidantSimplifyOnDrag?: boolean;

  /** How schema-node edge endpoints are located.
   *  - `'auto'` (default): derive them from state — the cached `SchemaMetrics`
   *    plus the node's position/dimensions/fields — so an edge touching two
   *    schema nodes performs zero `getBoundingClientRect` calls. Any endpoint
   *    that isn't a plain, unrotated, visible schema node with a matching field
   *    falls back to DOM measurement automatically.
   *  - `'dom'`: always measure handle elements. Escape hatch for layouts whose
   *    rows aren't uniform or aren't rendered by `x-flow-schema`.
   *  Endpoints are identical either way; only how they're computed changes.
   *  Default: 'auto'. */
  schemaHandleGeometry?: 'auto' | 'dom';

  /** Opt-in level-of-detail for edges. When set, edges whose configured type is
   *  avoidant/orthogonal/bezier/etc. render as a plain straight line once the
   *  viewport zoom bucket is at or below `simplifyAt` — skipping pathfinding and
   *  curvature at low zoom where the detail isn't visible. Endpoint positions,
   *  markers, labels and CSS classes are unaffected; only the path geometry
   *  simplifies. Default: false (no LOD). */
  edgeLod?: false | { simplifyAt: 'far' | 'medium' };

  /**
   * Fan edges that share an endpoint handle across that handle's row extent
   * instead of stacking them on the exact centre. `true` uses the default lane
   * spacing; `{ spacing }` tunes it. Never changes row height — at high fan-in
   * the fan condenses within the row. Per-node override via `FlowNode.endpointSpread`.
   * Default: unset (off) — routes are byte-identical to spread-off.
   */
  avoidantEndpointSpread?: EndpointSpreadConfig;

  /**
   * Reorder avoidant/orthogonal edges that share a routing corridor into ordered
   * parallel lanes to reduce crossings. `true` uses the default channel gap;
   * `{ channelGap }` tunes the px separation between lanes. Canvas-level only —
   * crossing reduction is a corridor concern, not owned by a node. Off (the
   * default) is byte-identical to the non-reduced route. See spec §5.
   */
  avoidantCrossingReduction?: boolean | { channelGap?: number };

  /** When true, pairs of reciprocal edges (A→B + B→A) render as a single
   *  dual-marker path. The mirror edge is hidden from rendering; the primary
   *  edge gains a `marker-start` attribute mirroring its `marker-end`.
   *  Both edges still exist in `canvas.edges` — only rendering changes. Default: false */
  collapseBidirectionalEdges?: boolean;

  /** Default invisible hit area width for edges. Default: 20 */
  defaultInteractionWidth?: number;

  /** Snap node positions to grid. false or [gridX, gridY] */
  snapToGrid?: false | [number, number];

  /** Alignment guides during drag. true for defaults, object to configure, false/omitted to disable. */
  helperLines?: boolean | {
    /** Snap dragged node to alignment. Default: true */
    snap?: boolean;
    /** Distance threshold in flow pixels to trigger alignment. Default: 5 */
    threshold?: number;
  };

  /** Viewport pan boundaries [[minX, minY], [maxX, maxY]]. Default: unbounded */
  translateExtent?: CoordinateExtent;

  /** Global node position boundaries [[minX, minY], [maxX, maxY]]. Default: unbounded */
  nodeExtent?: CoordinateExtent;

  /** Enable debug logging to console. Default: false */
  debug?: boolean;

  /** Background pattern. A string shorthand, array of layers, or 'none'. Default: 'dots' */
  background?: 'dots' | 'lines' | 'cross' | 'none' | BackgroundLayer[];

  /** Grid spacing in pixels. Overrides --flow-bg-pattern-gap. Default: 20 */
  backgroundGap?: number;

  /** Pattern color (dot or line stroke). Overrides --flow-bg-pattern-color. Supports rgba for opacity. */
  patternColor?: string;

  /** Pan viewport on mouse wheel instead of zooming. Ctrl/Cmd+wheel zooms. Default: false */
  panOnScroll?: boolean;

  /** Which axes scroll-panning applies to. Default: 'both' */
  panOnScrollDirection?: 'both' | 'vertical' | 'horizontal';

  /** Multiplier for scroll pan sensitivity. Default: 1 */
  panOnScrollSpeed?: number;

  /** Custom connection validator. Return false to reject. Called after built-in checks. */
  isValidConnection?: (connection: Connection) => boolean;

  /**
   * Optional async validator run BEFORE an edge is committed on drop.
   * Return true to allow, false to silently reject, or
   * { allowed: false, reason: string } to reject with a toast-worthy reason.
   *
   * While the returned promise is pending, AlpineFlow adds
   * .flow-handle-validating to both the source and target handle elements and
   * dispatches a `flow-connect-validating` DOM event on the canvas container.
   * When the promise resolves, a `flow-connect-validated` event fires with
   * detail: { connection, allowed, reason }.
   *
   * Run ordering: synchronous `isValidConnection` runs first (cheap reject).
   * Only if it passes does `connectValidator` run.
   */
  connectValidator?: (connection: Connection) => Promise<boolean | { allowed: boolean; reason?: string }>;

  /**
   * CSS class added to source + target handles during `connectValidator`
   * execution. Default: 'flow-handle-validating'.
   */
  validatingHandleClass?: string;

  /**
   * Canvas-level connection rules based on node type.
   * Runs BEFORE per-handle validators — both must pass for a connection to be accepted.
   *
   * `byType`     — Map of source type → allowed target types.
   *                Source types not present in the map are unrestricted.
   * `validate`   — Function-based rule for complex logic. Receives the connection,
   *                source node, and target node. Return false to reject.
   *
   * @example
   * connectionRules: {
   *   byType: { page: ['page'] },
   *   validate: (conn, src, tgt) => src.type !== 'leaf',
   * }
   */
  connectionRules?: ConnectionRules;

  // ── Minimap ──────────────────────────────────────────────────────
  /** Show a minimap panel. Default: false */
  minimap?: boolean;

  /** Allow panning by clicking/dragging the minimap. Default: false */
  minimapPannable?: boolean;

  /** Allow zooming by scrolling on the minimap. Default: false */
  minimapZoomable?: boolean;

  /** Position on canvas. Default: 'bottom-right' */
  minimapPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

  /** Fill color for minimap node rects. Can be per-node function. */
  minimapNodeColor?: string | ((node: FlowNode) => string);

  /** Mask color for area outside viewport. Default: 'rgba(0,0,0,0.3)' */
  minimapMaskColor?: string;

  // ── Controls Panel ─────────────────────────────────────────────────
  /** Show a controls panel. Default: false */
  controls?: boolean;

  /** Position on canvas. Default: 'bottom-left' */
  controlsPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

  /** Layout direction. Default: 'vertical' */
  controlsOrientation?: 'vertical' | 'horizontal';

  /** Show zoom in/out buttons. Default: true */
  controlsShowZoom?: boolean;

  /** Show fit view button. Default: true */
  controlsShowFitView?: boolean;

  /** Show interactivity toggle. Default: true */
  controlsShowInteractive?: boolean;

  /** Show reset-panels button. Default: false */
  controlsShowResetPanels?: boolean;

  /** CSS selector for external container. When set, panel renders there instead of inside the canvas. */
  controlsContainer?: string;

  /**
   * How long the viewport takes to answer a control, in ms. Default: 0 (instant).
   *
   * Zoom in, zoom out and fit view all take a `duration` and animate when given one — the panel
   * simply never passed one, so its buttons jumped while a double-click zoom (300ms) and a layout
   * glided. Set this and the three buttons move the same way everything else on the canvas does.
   */
  controlsDuration?: number;

  /**
   * How big the minimap is drawn, in pixels. Defaults: 200 by 150.
   *
   * Not only how big the picture is — the scale that fits the graph into it and the rectangle that
   * marks the viewport are both computed against these, so a minimap whose ratio does not match the
   * canvas draws a viewport marker that is not the shape of the viewport. A consumer that wants it
   * to follow the container watches for a resize and calls `resize()` on the instance.
   */
  minimapWidth?: number;

  /**
   * The minimap's height in pixels (default 150). Pairs with `minimapWidth` — see there for how the
   * two together drive the fit scale and the shape of the viewport marker.
   */
  minimapHeight?: number;

  /**
   * Element to enter fullscreen mode, instead of the canvas container.
   * Useful when the page wraps the canvas + ancillary UI (inspectors,
   * toolbars) that should stay visible in fullscreen. Accepts a CSS
   * selector (resolved via `closest()` then `querySelector()` fallback),
   * an HTMLElement, or a resolver function. Defaults to the canvas container.
   */
  fullscreenTarget?: string | HTMLElement | ((container: HTMLElement) => HTMLElement | null);

  // ── Auto-Pan ───────────────────────────────────────────────────────
  /** Auto-pan when dragging nodes near canvas edge. Default: true */
  autoPanOnNodeDrag?: boolean;

  /** Auto-pan when drawing connections near canvas edge. Default: true */
  autoPanOnConnect?: boolean;

  /** Auto-pan speed multiplier. Default: 15 */
  autoPanSpeed?: number;

  // ── Keyboard Accessibility ──────────────────────────────────────────
  /** Allow nodes to receive keyboard focus via Tab. Default: true */
  nodesFocusable?: boolean;

  /** Allow edges to receive keyboard focus via Tab. Default: true */
  edgesFocusable?: boolean;

  /** Allow nodes to be selected by clicking, dragging or a selection box. Default: true.
   *  A node's own `selectable` overrides this. Programmatic selection is unaffected —
   *  this governs what a POINTER may do, not what the host may ask for. */
  nodesSelectable?: boolean;

  /** Allow edges to be selected by clicking or a selection box. Default: true.
   *  An edge's own `selectable` overrides this. Programmatic selection is unaffected. */
  edgesSelectable?: boolean;

  /** Disable arrow-key movement for selected nodes (Tab/Enter still work). Default: false */
  disableKeyboardA11y?: boolean;

  /** Screen reader announcements. true (default) = on, false = off,
   *  or object with formatMessage callback for custom messages. */
  announcements?: boolean | {
    formatMessage?: (event: string, detail: Record<string, any>, t: Translator) => string | null;
  };

  /** Compute mode. 'manual' (default) = explicit $flow.compute() calls,
   *  'auto' = re-propagate on node/edge changes (debounced). */
  computeMode?: 'auto' | 'manual';

  /** Customize keyboard shortcuts. Omit a key for default, set to null to disable. */
  keyboardShortcuts?: import('./keyboard-shortcuts').KeyboardShortcuts;

  /** Selection containment mode. 'partial' selects on any overlap (default), 'full' requires entire node inside box. */
  selectionMode?: 'partial' | 'full';

  /** Start selection box on plain left-click drag (no modifier needed). Pair with panOnDrag: [2] for whiteboard UX. Default: false */
  selectionOnDrag?: boolean;

  /** Selection tool: 'box' for rectangular, 'lasso' for freeform. Default: 'box' */
  selectionTool?: 'box' | 'lasso';

  /** Whether lasso selection also selects edges. Default: false */
  lassoSelectsEdges?: boolean;

  /** Bump z-index of selected nodes so they render above unselected nodes. Default: true */
  elevateNodesOnSelect?: boolean;

  // ── Touch ───────────────────────────────────────────────────────
  /** Action triggered by long-press on touch devices. Default: 'context-menu' */
  longPressAction?: 'context-menu' | 'select' | null;

  /** Duration in ms before long-press triggers. Default: 500 */
  longPressDuration?: number;

  /** Enable two-finger-tap to toggle touch selection mode. Default: true */
  touchSelectionMode?: boolean;

  /** Zoom-level thresholds for contextual zoom / level-of-detail rendering.
   *  Sets `data-zoom-level` attribute on the container (`'far'`, `'medium'`, `'close'`).
   *  Provide custom thresholds or `false` to disable. Default: `{ far: 0.4, medium: 0.75 }` */
  zoomLevels?: false | { far?: number; medium?: number };

  // ── Edge Reconnection ─────────────────────────────────────────────
  /** Allow edge endpoints to be dragged to different handles. Default: true */
  edgesReconnectable?: boolean;

  /** Proximity radius (in flow pixels) for snapping to endpoints. Default: 10 */
  reconnectSnapRadius?: number;

  /** Pixel radius for snapping connections to nearby handles. 0 disables. Default: 20 */
  connectionSnapRadius?: number;

  /** Enable click-to-connect: click source handle, then click target handle. Default: true */
  connectOnClick?: boolean;

  /**
   * Enable keyboard-driven drag-to-connect (a11y).
   * When true, source and target handles become focusable (`tabindex="0"`,
   * `role="button"`, `aria-label`). Enter/Space on a focused source handle
   * arms a pending connection; Enter/Space on a target handle completes it;
   * Escape cancels. Defaults to false to preserve existing tab order.
   */
  keyboardConnect?: boolean;

  /**
   * Drive every handle's connect / reconnect gesture from ONE delegated
   * `pointerdown` listener per canvas instead of one listener per handle.
   * A large schema graph can hold thousands of handles, so this removes
   * thousands of listener registrations at mount and on every re-stamp.
   *
   * Set to `false` to restore the per-handle listeners. Behaviour is identical
   * either way; the flag exists as a revert path. Read once at init — patching
   * it at runtime has no effect. Default: true
   */
  delegatedHandleEvents?: boolean;

  // ── Connection Line Customization ──────────────────────────────────
  /** Type of path used for the temporary connection drag line.
   *  Default: 'straight' */
  connectionLineType?: 'bezier' | 'smoothstep' | 'straight' | 'step';

  /** Style overrides for the temporary connection drag line. */
  connectionLineStyle?: {
    stroke?: string;
    strokeWidth?: number;
    strokeDasharray?: string;
  };

  /** Full custom renderer for the temp connection line.
   *  When set, overrides connectionLineType. Must return an SVG element. */
  connectionLine?: (props: ConnectionLineProps) => SVGElement;

  // ── Multi Connect ──────────────────────────────────────────────────
  /** When enabled, dragging from a selected node's source handle creates
   *  connection lines from ALL selected nodes' source handles to the cursor.
   *  On drop, valid connections are created in a single batch. Default: false */
  multiConnect?: boolean;

  // ── Easy Connect ──────────────────────────────────────────────────
  /** Enable connecting by holding a modifier key and dragging from node body. Default: false */
  easyConnect?: boolean;

  /** Modifier key for easy connect. Default: 'alt' */
  easyConnectKey?: 'alt' | 'meta' | 'shift';

  // ── Proximity Connect ─────────────────────────────────────────────
  /** Auto-create edges when dragging nodes near each other. Default: false */
  proximityConnect?: boolean;

  /** Distance threshold in flow pixels for proximity connect. Default: 150 */
  proximityConnectDistance?: number;

  /** Show visual confirmation before creating proximity edge. Default: false */
  proximityConnectConfirm?: boolean;

  /** Callback to validate or reject a proximity connection.
   *  Return false to prevent the edge from being created. */
  onProximityConnect?: (detail: {
    source: string;
    target: string;
    distance: number;
  }) => boolean | void;

  // ── Interaction Escape Hatches ──────────────────────────────────────
  /** CSS class that prevents node dragging when on or inside the event target. Default: 'nodrag' */
  noDragClassName?: string;

  /** CSS class that prevents canvas panning (drag) when on or inside the event target.
   *  Does NOT block wheel zoom — use noWheelClassName for that. Default: 'nopan' */
  noPanClassName?: string;

  /** CSS class that prevents wheel zoom when on or inside the event target. No element carries
   *  it by default, so this is opt-in: add the class to opt an element out of wheel zoom. Default: 'nowheel' */
  noWheelClassName?: string;

  /** Which mouse buttons trigger panning. true = left button (default), false = disabled,
   *  array of button indices (0=left, 1=middle, 2=right). */
  panOnDrag?: boolean | number[];

  /** Key code that temporarily enables panning when held (e.g. 'Space'). Default: 'Space'.
   *  Set to null to disable. Shows grab cursor while held. */
  panActivationKeyCode?: string | null;

  /** Key code that forces zoom-on-wheel when held, overriding panOnScroll. Default: null.
   *  Ctrl/Meta always force zoom when panOnScroll is active. */
  zoomActivationKeyCode?: string | null;

  /** Connection mode. 'strict' (default) = source handles only connect to target handles.
   *  'loose' = source handles can connect to any handle type. */
  connectionMode?: 'strict' | 'loose';

  /** Auto-pan viewport when a node receives keyboard focus. Default: false */
  autoPanOnNodeFocus?: boolean;

  // ── Type Registries ────────────────────────────────────────────────
  /** Map node type strings to template selectors or render functions.
   *  String values are CSS selectors for <template> elements.
   *  Function values receive (node, el) and should populate el's content. */
  nodeTypes?: Record<string, string | ((node: FlowNode, el: HTMLElement) => void)>;

  /** Per-type child validation rules. Keys are node type strings (e.g. 'group').
   *  Merged with node.data.childValidation per-instance overrides (shallow). */
  childValidationRules?: Record<string, ChildValidation>;

  /** Called when an automatic child validation check rejects an operation. */
  onChildValidationFail?: (detail: ChildValidationFailDetail) => void;

  /** Custom shape definitions. Merged with built-in shapes (circle, diamond, hexagon, etc.).
   *  Each entry provides a perimeterPoint function and optional clipPath CSS. */
  shapeTypes?: Record<string, ShapeDefinition>;

  /** Map edge type strings to custom path generator functions.
   *  Receives the endpoint params (same as built-in generators) plus the edge itself,
   *  so a generator can read per-edge routing data off it (e.g. precomputed waypoints
   *  on `edge.data`) — which, living on the edge, survives serialization. Returns
   *  { path, labelPosition }. The `edge` arg is optional for backward compatibility. */
  edgeTypes?: Record<string, (params: {
    sourceX: number; sourceY: number; sourcePosition: 'top' | 'right' | 'bottom' | 'left';
    targetX: number; targetY: number; targetPosition: 'top' | 'right' | 'bottom' | 'left';
  }, edge?: FlowEdge) => { path: string; labelPosition: { x: number; y: number } }>;

  /**
   * Optional vocabulary of field types for the schema addon's default-UI
   * inspector. When set, the "Add field" dropdown lists these options
   * instead of a free-text input. Order is preserved.
   *
   * Consumer examples:
   *   ['text', 'uuid', 'int4', 'date', 'timestamp']           // DB
   *   ['String!', 'Int!', 'ID', 'Boolean!']                   // GraphQL
   *   ['string', 'number', 'boolean', 'Date']                 // TypeScript
   *
   * Consumers writing their own inspector UI (custom slot content) can
   * read `canvas.fieldTypeRegistry` directly and render however they like.
   */
  fieldTypeRegistry?: string[];

  /**
   * When true, `x-flow-schema` auto-stamps `x-schema-reorderable` on each
   * row, enabling drag-to-reorder. The directive can also be stamped
   * manually by consumers writing custom node templates. Defaults to false.
   */
  rowsReorderable?: boolean;

  /**
   * Augment the node-level slots (`.flow-schema-node` host, header, body) that
   * `x-flow-schema` builds, without forking the directive. Called after the
   * directive sets its own content, on EVERY render — see
   * {@link SchemaNodeDecoratorContext} for the idempotency + geometry contract.
   * No-op unless the schema addon is registered.
   */
  schemaNodeDecorator?: SchemaNodeDecorator;

  /**
   * Augment each rendered row and its sub-slots (icon/name/type/handles) that
   * `x-flow-schema` builds. Called after the directive builds (new rows) or
   * updates (surviving rows) each row, on EVERY render — see
   * {@link SchemaRowDecoratorContext} for the idempotency + geometry contract.
   * This is the hook for rendering `FlowSchemaField` metadata the base row omits
   * (`description`, `deprecated`, `tags`, `defaultValue`). No-op unless the
   * schema addon is registered.
   */
  schemaRowDecorator?: SchemaRowDecorator;

  /**
   * Resolve CSS classes to apply to each `.flow-schema-row`, as a pure function of
   * the field/node data — the declarative, styling-only counterpart to
   * `schemaRowDecorator`. Return a class string / array to class the row, or a
   * {@link SchemaRowClassMap} to target the row's sub-slots (icon/name/type/handles)
   * individually. The directive reconciles them per slot (classes you stop
   * returning are removed) and never touches its own structural classes.
   * See {@link SchemaRowClassResolver}. No-op unless the schema addon is registered.
   */
  schemaRowClass?: SchemaRowClassResolver;

  /**
   * Which side(s) of a schema row a connection can START from: `'right'`
   * (default), `'left'`, or `'both'`. Interaction only — edges still route to
   * whichever side is nearer the other node, as they always have. With `'both'`,
   * a connection started from the left pip pins that end of the new edge to the
   * left (`sourceHandle` gets a `-l` suffix); the right side, the natural one,
   * stays unpinned. Read when rows render. No-op unless the schema addon is
   * registered.
   */
  schemaSourceHandles?: SchemaHandleSides;

  /**
   * Which side(s) of a schema row a connection can be DROPPED on: `'left'`
   * (default), `'right'`, or `'both'`. With `'both'`, a drop on the right pip pins
   * that end of the new edge to the right (`targetHandle` gets a `-r` suffix).
   * See `schemaSourceHandles`.
   */
  schemaTargetHandles?: SchemaHandleSides;

  /**
   * Resolve CSS classes to apply to a schema node, as a pure function of the node
   * data. Return a class string / array to class the `.flow-schema-node` host, or a
   * {@link SchemaNodeClassMap} to target the host, header, and body individually.
   * Same reconcile semantics as `schemaRowClass`. See {@link SchemaNodeClassResolver}.
   * No-op unless the schema addon is registered.
   */
  schemaNodeClass?: SchemaNodeClassResolver;

  // ── History (Undo/Redo) ─────────────────────────────────────────
  /** Enable undo/redo history tracking. Default: false */
  history?: boolean;

  /** Max snapshots to retain. Default: 50 */
  historyMaxSize?: number;

  // ── Animation ──────────────────────────────────────────────────
  /** Respect prefers-reduced-motion media query for $flow.animate().
   *  'auto' (default): check media query. true: always reduce. false: never reduce. */
  respectReducedMotion?: boolean | 'auto';

  // ── Event callbacks ────────────────────────────────────────────────

  /** Called when a node is clicked */
  onNodeClick?: (detail: FlowEvents['node-click'], ctx?: CanvasContext) => void;

  /** Called when node drag starts */
  onNodeDragStart?: (detail: FlowEvents['node-drag-start'], ctx?: CanvasContext) => void;

  /** Called continuously during node drag */
  onNodeDrag?: (detail: FlowEvents['node-drag'], ctx?: CanvasContext) => void;

  /** Called when node drag ends */
  onNodeDragEnd?: (detail: FlowEvents['node-drag-end'], ctx?: CanvasContext) => void;

  /** Called when node resize starts */
  onNodeResizeStart?: (detail: FlowEvents['node-resize-start'], ctx?: CanvasContext) => void;

  /** Called continuously during node resize */
  onNodeResize?: (detail: FlowEvents['node-resize'], ctx?: CanvasContext) => void;

  /** Called when node resize ends */
  onNodeResizeEnd?: (detail: FlowEvents['node-resize-end'], ctx?: CanvasContext) => void;

  /** Called when an edge is clicked */
  onEdgeClick?: (detail: FlowEvents['edge-click'], ctx?: CanvasContext) => void;

  /** Called when an edge reconnection drag starts */
  onReconnectStart?: (detail: FlowEvents['reconnect-start'], ctx?: CanvasContext) => void;

  /** Called when an edge is successfully reconnected */
  onReconnect?: (detail: FlowEvents['reconnect'], ctx?: CanvasContext) => void;

  /** Called when an edge reconnection drag ends (success or cancel) */
  onReconnectEnd?: (detail: FlowEvents['reconnect-end'], ctx?: CanvasContext) => void;

  /** Called when a connection drag starts */
  onConnectStart?: (detail: FlowEvents['connect-start'], ctx?: CanvasContext) => void;

  /** Called when a connection is successfully created */
  onConnect?: (detail: FlowEvents['connect'], ctx?: CanvasContext) => void;

  /** Called when multiple connections are created in a single multi-connect drag */
  onMultiConnect?: (detail: FlowEvents['multi-connect'], ctx?: CanvasContext) => void;

  /** Called when a connection drag ends (success or cancel) */
  onConnectEnd?: (detail: FlowEvents['connect-end'], ctx?: CanvasContext) => void;

  /** Called when the viewport changes (pan/zoom) */
  onViewportChange?: (detail: FlowEvents['viewport-change'], ctx?: CanvasContext) => void;

  /** Called when a user gesture (pan/zoom) starts */
  onViewportMoveStart?: (detail: FlowEvents['viewport-move-start'], ctx?: CanvasContext) => void;

  /** Called each frame during a user gesture (pan/zoom) */
  onViewportMove?: (detail: FlowEvents['viewport-move'], ctx?: CanvasContext) => void;

  /** Called when a user gesture (pan/zoom) ends */
  onViewportMoveEnd?: (detail: FlowEvents['viewport-move-end'], ctx?: CanvasContext) => void;

  /** Called when the minimap is drawn at a new size — a host that persists the size listens here */
  onMinimapResize?: (detail: FlowEvents['minimap-resize'], ctx?: CanvasContext) => void;

  /** Called when the canvas background is clicked */
  onPaneClick?: (detail: FlowEvents['pane-click'], ctx?: CanvasContext) => void;

  /** Called when a node is right-clicked */
  onNodeContextMenu?: (detail: FlowEvents['node-context-menu'], ctx?: CanvasContext) => void;

  /** Called when an edge is right-clicked */
  onEdgeContextMenu?: (detail: FlowEvents['edge-context-menu'], ctx?: CanvasContext) => void;

  /** Called when the pane background is right-clicked */
  onPaneContextMenu?: (detail: FlowEvents['pane-context-menu'], ctx?: CanvasContext) => void;

  /** Called when right-clicking with multiple nodes selected */
  onSelectionContextMenu?: (detail: FlowEvents['selection-context-menu'], ctx?: CanvasContext) => void;

  /** Called when node or edge selection changes */
  onSelectionChange?: (detail: FlowEvents['selection-change'], ctx?: CanvasContext) => void;

  /** Called when nodes are added or removed */
  onNodesChange?: (detail: FlowEvents['nodes-change'], ctx?: CanvasContext) => void;

  /** Called when edges are added or removed */
  onEdgesChange?: (detail: FlowEvents['edges-change'], ctx?: CanvasContext) => void;

  /** Called when nodes are patched */
  onNodesPatch?: (detail: FlowEvents['nodes-patch'], ctx?: CanvasContext) => void;

  /** Called when edges are patched */
  onEdgesPatch?: (detail: FlowEvents['edges-patch'], ctx?: CanvasContext) => void;

  /** Called after the canvas is fully initialized */
  onInit?: () => void;

  /** Called when the canvas is being destroyed */
  onDestroy?: () => void;

  /** Called when a node is collapsed */
  onNodeCollapse?: (detail: FlowEvents['node-collapse'], ctx?: CanvasContext) => void;

  /** Called when a node is expanded */
  onNodeExpand?: (detail: FlowEvents['node-expand'], ctx?: CanvasContext) => void;

  /** Called when a node is condensed */
  onNodeCondense?: (detail: FlowEvents['node-condense'], ctx?: CanvasContext) => void;

  /** Called when a node is uncondensed */
  onNodeUncondense?: (detail: FlowEvents['node-uncondense'], ctx?: CanvasContext) => void;

  /** Called before user-initiated deletion (keyboard Delete/Backspace or cut).
   *  Receives the nodes and edges about to be deleted (already filtered by `deletable`).
   *  Cascaded edges (connected to deleted nodes) are included.
   *  Return the subset to actually delete, or `false` to cancel entirely.
   *  Async — supports confirm dialogs, server validation, etc.
   *  Does NOT intercept programmatic `removeNodes()`/`removeEdges()` calls. */
  onBeforeDelete?: (detail: { nodes: FlowNode[]; edges: FlowEdge[] }) => Promise<{ nodes: FlowNode[]; edges: FlowEdge[] } | false>;

  /** Prevent dragged nodes from overlapping others. Default: false.
   *  Pass a number for custom gap in pixels. */
  preventOverlap?: boolean | number;

  /** Auto-bridge predecessors to successors when deleting middle nodes. Default: false */
  reconnectOnDelete?: boolean;

  /** Reject interactive connections that would create a directed cycle. Default: false */
  preventCycles?: boolean;

  /** Auto-layout on structural changes. Pass config to enable. Default: undefined (disabled) */
  autoLayout?: AutoLayoutConfig;

  /** Color mode for this flow instance. Default: undefined (no color mode management).
   *  'system' tracks OS preference via matchMedia. Adds/removes `.dark` class on the container. */
  colorMode?: 'light' | 'dark' | 'system';

  /** Automatically call fitView() after init. Default: false */
  fitViewOnInit?: boolean;

  /** Show loading overlay until setLoading(false) is called. Default: false */
  loading?: boolean;

  /** Custom text for the default loading indicator. Default: 'Loading…' */
  loadingText?: string;

  /** Enable real-time collaboration. Requires yjs peer dependency. */
  collab?: CollabConfig;

  // ── Wire Bridge (Livewire) ──────────────────────────────────────────
  /** Map of AlpineFlow event names to Livewire method names.
   *  When $wire is available, these events auto-call $wire.methodName()
   *  with extracted payload arguments. Set by WireFlow Blade component. */
  wireEvents?: Record<string, string>;

  // ── Drop Zone ───────────────────────────────────────────────────────
  /** MIME types accepted by the drop zone. Defaults to `['application/alpineflow']`.
   *  Builder applications can pass custom types (e.g. `'application/alpineform-field'`).
   *  The first matching MIME is reported in the `onDrop` detail as `mimeType`. */
  dropMimeTypes?: string[];

  /** Enable drag-and-drop onto canvas. When set, the container accepts drops from
   *  `x-flow-draggable` elements (or any source using a MIME type listed in `dropMimeTypes`).
   *  Return a FlowNode to add it, or falsy to cancel.
   *
   *  @param detail.data - The value set by x-flow-draggable (string or parsed object)
   *  @param detail.mimeType - The specific MIME type that matched from `dropMimeTypes`
   *  @param detail.position - Drop coordinates already converted via screenToFlowPosition
   *  @param detail.targetNode - The deepest FlowNode under the cursor at drop time, or null if dropped on empty space.
   *                             Traverse `node.parentId` upward if you need the outermost container. */
  onDrop?: (detail: { data: any; mimeType: string; position: XYPosition; targetNode: FlowNode | null }, ctx?: CanvasContext) => FlowNode | null | undefined | false;

  /** Called when a connection is dropped on empty canvas space. Return a FlowNode to auto-create
   *  it and connect it to the source. Return null to cancel. The auto-created edge uses defaults
   *  and respects `isValidConnection`. For custom edges, use `onConnectEnd` instead. */
  onEdgeDrop?: (detail: { source: string; sourceHandle?: string; position: XYPosition }) => FlowNode | null;

  /** Customize the ghost node preview shown during connection drag (requires `onEdgeDrop`).
   *  Return a string for label text, an HTMLElement for custom content, or null to hide.
   *  When not set, a default "New Node" placeholder is shown. */
  edgeDropPreview?: (detail: { source: string; sourceHandle?: string }) => string | HTMLElement | null;

  // ── Error Handling ──────────────────────────────────────────────────
  /** Global error/warning handler. When set, internal warnings are routed through
   *  this callback instead of (or in addition to) console.warn. */
  onError?: (code: string, message: string) => void;

  // ── Drag Threshold ──────────────────────────────────────────────────
  /** Minimum pixel distance before a node drag starts. Default: 0 (immediate) */
  nodeDragThreshold?: number;

  // ── Double-Click Zoom ─────────────────────────────────────────────
  /** Double-click zoom behaviour. Default: `true` (identical to `'step'`).
   *
   *  - `true` / `'step'` — d3-zoom's native handler: ×2 in per double-click,
   *    `shift`+double-click to step out, repeatable.
   *  - `'toggle'` — jump to {@link FlowCanvasConfig.dblClickZoomLevel} about the
   *    cursor; a second double-click restores the exact viewport you came from.
   *  - `false` — disabled. */
  zoomOnDoubleClick?: boolean | 'step' | 'toggle';
  /** Zoom level the first double-click animates to (the "readable" level). A second
   *  double-click at or above that level restores the viewport from before the
   *  zoom-in. Clamped to [minZoom, maxZoom]; must exceed `minZoom` for the toggle to
   *  have room to return to. Only consulted when `zoomOnDoubleClick: 'toggle'`.
   *  Default: 1.5 */
  dblClickZoomLevel?: number;
  /** Where a toggle double-click zooms out to when it has no remembered viewport to
   *  restore — the user reached this zoom by wheel or `setViewport`, or panned after
   *  zooming in, which drops the memory.
   *
   *  - `'min'` (default) — `minZoom`, about the cursor.
   *  - `'fit'` — the whole graph back on screen, the viewport `fitView()` computes.
   *  - `number` — a fixed level, about the cursor. Clamped to [minZoom, maxZoom].
   *
   *  A remembered viewport always wins over this. Only consulted when
   *  `zoomOnDoubleClick: 'toggle'`. Default: `'min'` */
  dblClickZoomOutLevel?: number | 'fit' | 'min';

  // ── Select on Drag ────────────────────────────────────────────────
  /** Automatically select nodes when they start being dragged. Default: true */
  selectNodesOnDrag?: boolean;
}

// ─── Animation API Types ─────────────────────────────────────────────────────

/** Per-element timing override (prefixed with _ to avoid collision with data properties). */
export interface ElementTimingOverrides {
  _duration?: number;
  _easing?: EasingName | ((t: number) => number);
  _motion?: MotionConfig | string;
}

/** Node animation targets. */
export type AnimateNodeTarget = {
  position?: Partial<XYPosition>;
  /** Path function or SVG path string for curved motion. Overrides `position`. */
  followPath?: PathFunction | string;
  /** Optional visible guide path overlay for string-based followPath. */
  guidePath?: { visible?: boolean; class?: string; autoRemove?: boolean };
  data?: Record<string, any>;
  class?: string;
  style?: string | Record<string, string>;
  dimensions?: Partial<Dimensions>;
  selected?: boolean;
  zIndex?: number;
} & ElementTimingOverrides;

/** Edge animation targets. */
export type AnimateEdgeTarget = {
  color?: string | { from: string; to: string };
  label?: string;
  strokeWidth?: number;
  animated?: boolean;
  class?: string;
  /**
   * Which path generator draws this edge — the same set `FlowEdge.type` accepts:
   * `'bezier'`, `'smoothstep'`, `'straight'`, `'floating'`, `'orthogonal'`,
   * `'avoidant'`, `'editable'`, or a type registered in `edgeTypes`.
   *
   * Applied instantly whatever the duration: a path type is a choice of generator,
   * not a value with a midpoint, so there is nothing to interpolate between a curve
   * and a set of right angles.
   */
  type?: EdgeType | (string & {});
} & ElementTimingOverrides;

/** Viewport animation target. */
export type AnimateViewportTarget = {
  pan?: Partial<XYPosition>;
  zoom?: number;
} & ElementTimingOverrides;

/** Targets for update() and animate(). */
export interface AnimateTargets {
  nodes?: Record<string, AnimateNodeTarget>;
  edges?: Record<string, AnimateEdgeTarget>;
  viewport?: AnimateViewportTarget;
}

/** Options for update() and animate(). */
export interface AnimateOptions {
  /** Duration in ms. 0 = instant snap. Default: 300. */
  duration?: number;
  /** Easing preset or custom function. Default: 'easeInOut'. */
  easing?: EasingName | ((t: number) => number);
  /** Physics-based motion config or preset string (e.g. 'spring.wobbly'). */
  motion?: MotionConfig | string;
  /** Maximum duration in ms when using physics-based motion. Default: 5000. */
  maxDuration?: number;
  /** Delay before starting in ms. Default: 0. */
  delay?: number;
  /** true = loop forever, 'reverse' | 'ping-pong' = ping-pong. Default: false. */
  loop?: boolean | 'reverse' | 'ping-pong';
  /** Start position. 'end' snaps to target and plays backward. Default: 'start'. */
  startAt?: 'start' | 'end';
  /** Called once on the first tick after delay elapses. */
  onStart?: () => void;
  /** Called each frame with progress 0–1. */
  onProgress?: (progress: number) => void;
  /** Called when animation completes. */
  onComplete?: () => void;
  /** Single tag for grouping animations by identity. */
  tag?: string;
  /** Multiple tags for grouping animations. Merged with `tag` when both are provided. */
  tags?: string[];
  /**
   * Predicate evaluated once per frame. When it returns `false`, the animation
   * auto-cancels using the mode defined by `whileStopMode`.
   */
  while?: () => boolean;
  /**
   * Declarative binding that is compiled into a `while` predicate by the canvas
   * integration layer (Task 8). The Animator itself only handles `while`.
   */
  boundTo?: { node: string; property: string; equals: any } | { edge: string; property: string; equals: any };
  /**
   * Controls how the animation stops when `while` returns false.
   * - 'jump-end'  — snap to target values (default)
   * - 'rollback'  — revert to snapshot values
   * - 'freeze'    — leave at current interpolated value
   */
  whileStopMode?: 'jump-end' | 'rollback' | 'freeze';
}

/** Options for handle.stop() / stopAll(). */
export interface StopOptions {
  mode?: 'jump-end' | 'rollback' | 'freeze';
}

/** Handle returned by animate(). */
export interface FlowAnimationHandle {
  pause(): void;
  resume(): void;
  stop(options?: StopOptions): void;
  reverse(): void;
  play(): void;
  playForward(): void;
  playBackward(): void;
  restart(options?: { direction?: 'forward' | 'backward' }): void;
  readonly direction: 'forward' | 'backward';
  readonly isFinished: boolean;
  readonly currentValue: Map<string, number | string>;
  readonly finished: Promise<void>;
  /** @internal Node IDs targeted by this animation (used by follow()). */
  _targetNodeIds?: string[];
}

/** Options for follow(). */
export interface FollowOptions {
  zoom?: number;
  padding?: number;
  easing?: EasingName | ((t: number) => number);
}

// ─── Flow Instance (public API surface) ─────────────────────────────────────

export interface FlowInstance {
  /** Reactive array of nodes */
  nodes: FlowNode[];

  /** Reactive array of edges */
  edges: FlowEdge[];

  /** Current viewport state */
  viewport: Viewport;

  /** Add one or more nodes. `source` tags the emitted `nodes-change` origin (default `'api'`). */
  addNodes(nodes: FlowNode | FlowNode[], options?: { center?: boolean; source?: ChangeOrigin }): void;

  /** Remove nodes by ID. `source` tags the emitted `nodes-change` origin (default `'api'`). */
  removeNodes(ids: string | string[], options?: { source?: ChangeOrigin }): void;

  /** Add one or more edges. `source` tags the emitted `edges-change` origin (default `'api'`). */
  addEdges(edges: FlowEdge | FlowEdge[], options?: { source?: ChangeOrigin }): void;

  /** Remove edges by ID. `source` tags the emitted `edges-change` origin (default `'api'`). */
  removeEdges(ids: string | string[], options?: { source?: ChangeOrigin }): void;

  /** Get a node by ID */
  getNode(id: string): FlowNode | undefined;

  /** Get an edge by ID */
  getEdge(id: string): FlowEdge | undefined;

  /** Convert screen coordinates to flow coordinates */
  screenToFlowPosition(x: number, y: number): XYPosition;

  /** Convert flow coordinates to screen coordinates */
  flowToScreenPosition(x: number, y: number): XYPosition;

  /**
   * Fit all nodes into the viewport. Resolves `true` once the fit runs, or
   * `false` if the retry budget is exhausted with nodes still unmeasured.
   */
  fitView(options?: { padding?: number; duration?: number }): Promise<boolean>;

  /** Zoom/pan the viewport to frame a specific rectangle in flow coordinates. */
  fitBounds(rect: Rect, options?: { padding?: number; duration?: number }): void;

  /** Get the bounding rectangle of specific nodes, or all visible nodes if omitted. */
  getNodesBounds(nodeIds?: string[]): Rect;

  /** Compute a viewport that frames the given bounds rectangle. Does not apply it.
   *  Uses config's minZoom/maxZoom and the container dimensions. */
  getViewportForBounds(bounds: Rect, padding?: number): Viewport;

  /** Set viewport programmatically */
  setViewport(viewport: Partial<Viewport>, options?: { duration?: number }): void;

  /** Zoom in by a step factor (default 1.2) */
  zoomIn(options?: { duration?: number }): void;

  /** Zoom out by a step factor (default 1.2) */
  zoomOut(options?: { duration?: number }): void;

  /** Center the viewport on a flow coordinate, optionally setting zoom. */
  setCenter(x: number, y: number, zoom?: number, options?: { duration?: number }): void;

  /** Pan the viewport by a delta in flow coordinates. */
  panBy(dx: number, dy: number, options?: { duration?: number }): void;

  /** Toggle interactivity (pannable + zoomable + node dragging) */
  toggleInteractive(): void;

  /** Draw the minimap at another size. Ignores a width or height that is not positive. */
  resizeMinimap(width: number, height: number): void;

  /** Whether interactivity is currently enabled */
  isInteractive: boolean;

  /** Get the absolute position of a node (resolves parentId chain) */
  getAbsolutePosition(nodeId: string): XYPosition;

  /** Serialize entire flow state to a plain JSON-serializable object. */
  toObject(): { nodes: FlowNode[]; edges: FlowEdge[]; viewport: Viewport };

  /** Restore flow state from a previously saved object. */
  fromObject(obj: { nodes?: FlowNode[]; edges?: FlowEdge[]; viewport?: Partial<Viewport> }): void;

  /** Reset the canvas to the initial config state (nodes, edges, viewport). */
  $reset(): void;

  /** Clear all nodes and edges, reset viewport to origin. */
  $clear(): void;

  /**
   * Replace the whole graph (nodes + optional edges) atomically via the
   * identity-preserving restore path — the first-class alternative to
   * `$clear()` + `addNodes()`. `edges` defaults to empty. The returned promise
   * resolves once the new nodes are measured, so an immediate `fitView()` fits.
   * Emits `restore` with `origin: 'load'`.
   */
  replaceNodes(nodes: FlowNode[], edges?: FlowEdge[]): Promise<void>;

  /**
   * Replace just the nodes, keeping current edges (react-flow-style `setNodes`).
   * Resolves once the new nodes are measured.
   */
  setNodes(nodes: FlowNode[]): Promise<void>;

  /** Undo the last structural change (requires history: true) */
  undo(): void;

  /** Redo the last undone change (requires history: true) */
  redo(): void;

  /** Whether an undo operation is available */
  canUndo: boolean;

  /** Whether a redo operation is available */
  canRedo: boolean;

  /** Export the canvas as a PNG image. Returns a data URL. */
  toImage(options?: ToImageOptions): Promise<string>;

  /** Animate nodes, edges, and/or viewport with smooth interpolation.
   *  Duration 0 = instant snap (replaces old patch()).
   *
   * @example
   * // Instant update (default duration: 0)
   * $flow.update({ nodes: { n1: { position: { x: 500, y: 200 } } } })
   *
   * // Update with custom transition
   * $flow.update({ nodes: { n1: { data: { label: 'Updated' } } } }, { duration: 500 })
   */
  update(targets: AnimateTargets, options?: AnimateOptions): FlowAnimationHandle;

  /** Animate nodes, edges, and/or viewport with smooth transitions.
   *  Convenience wrapper around `update()` that defaults to 300ms duration.
   *
   * @example
   * // Smooth transition (default 300ms)
   * $flow.animate({ nodes: { n1: { position: { x: 500, y: 200 } } } })
   */
  animate(targets: AnimateTargets, options?: AnimateOptions): FlowAnimationHandle;

  /** Track a target with the viewport camera. Returns a handle to stop tracking.
   *  Only affects viewport — all node/edge animations continue independently.
   */
  follow(target: string | FlowAnimationHandle | ParticleHandle | XYPosition, options?: FollowOptions): FlowAnimationHandle;

  /** Fire a particle along an edge path. Returns a handle for tracking, or undefined if the particle couldn't be created. */
  sendParticle(edgeId: string, options?: ParticleOptions): ParticleHandle | undefined;

  /** Fire a particle along an arbitrary SVG path string. A temporary invisible path element is injected and cleaned up on completion. */
  sendParticleAlongPath(svgPath: string, options?: ParticleOptions): ParticleHandle | undefined;

  /** Fire a particle along a straight line between two node centers. */
  sendParticleBetween(sourceNodeId: string, targetNodeId: string, options?: ParticleOptions): ParticleHandle | undefined;

  /** Fire a burst of staggered particles along an edge. */
  sendParticleBurst(edgeId: string, options: BurstOptions): ParticleBurstHandle;

  /** Fire particles from multiple edges converging on a target node. */
  sendConverging(sourceEdgeIds: string[], options: ConvergingOptions): ConvergingHandle;

  /** Register a custom particle renderer by name so it can be used via `renderer: 'name'` in sendParticle* options. */
  registerParticleRenderer(name: string, renderer: ParticleRenderer): void;

  /** Get all tracked animation handles, optionally filtered by tag. */
  getHandles(filter?: { tag?: string; tags?: string[] }): FlowAnimationHandle[];

  /** Cancel all animations matching a tag filter. */
  cancelAll(filter: { tag?: string; tags?: string[] }, options?: StopOptions): void;

  /** Pause all animations matching a tag filter. */
  pauseAll(filter: { tag?: string; tags?: string[] }): void;

  /** Resume all animations matching a tag filter. */
  resumeAll(filter: { tag?: string; tags?: string[] }): void;

  /** Create a named group that auto-tags all animations made through it. */
  group(name: string): FlowGroup;

  /** Create a transaction for grouped rollback of multiple animations. */
  transaction(fn: () => Promise<void> | void): Transaction;

  /** Capture current canvas state. Call restore() to revert. */
  snapshot(): { restore: () => void };

  /** Record canvas animation events during fn() execution. Returns a Recording. */
  record(fn: () => Promise<void> | void, options?: RecordOptions): Promise<Recording>;

  /** Replay a previously recorded Recording on this canvas. Returns a ReplayHandle. */
  replay(recording: Recording, options?: ReplayOptions): ReplayHandle;

  /** Condense a node — switch to summary view hiding internal rows */
  condenseNode(id: string): void;

  /** Uncondense a node — restore full row view */
  uncondenseNode(id: string): void;

  /** Toggle condensed state of a node */
  toggleCondense(id: string): void;

  /** Check if a node is condensed */
  isCondensed(id: string): boolean;

  /** Select a row by ID (nodeId.attrId format) */
  selectRow(rowId: string): void;

  /** Deselect a row by ID */
  deselectRow(rowId: string): void;

  /** Toggle row selection */
  toggleRowSelect(rowId: string): void;

  /** Get all selected row IDs */
  getSelectedRows(): string[];

  /** Check if a row is selected */
  isRowSelected(rowId: string): boolean;

  /** Deselect all rows */
  deselectAllRows(): void;

  /** Set row filter for a node. Accepts a preset or a custom predicate. */
  setRowFilter(nodeId: string, filter: RowFilter): void;

  /** Get row filter for a node */
  getRowFilter(nodeId: string): RowFilter;

  /** Get visible rows for a node based on its rowFilter and current edges */
  getVisibleRows(nodeId: string, schema: any[]): any[];

  /** Apply a filter predicate to all nodes. Nodes failing the predicate get `filtered: true`. */
  setNodeFilter(predicate: (node: FlowNode) => boolean): void;

  /** Clear node filter — sets `filtered: false` on all nodes. */
  clearNodeFilter(): void;

  /** Update runtime config options (zoom limits, background, colorMode, etc.). */
  patchConfig(changes: Partial<PatchableConfig>): void;

  /**
   * Translate a UI message of this canvas (`$flow.t('controls.zoomIn')` in templates).
   * Resolved once at creation from `translations` + `locale`; a numeric `count`
   * selects the plural form. Unknown or missing keys fall back to English.
   */
  t(key: TranslationKey, values?: Record<string, string | number>): string;

  /** Current resolved color mode, or undefined if not managed. */
  readonly colorMode?: 'light' | 'dark';

  /** Return all nodes whose bounding rect overlaps the given node.
   *  `partially` (default true) — any overlap counts. If false, only full containment. */
  getIntersectingNodes(nodeOrId: FlowNode | string, partially?: boolean): FlowNode[];

  /** Check if two nodes' bounding rects overlap. */
  isNodeIntersecting(nodeOrId: FlowNode | string, targetOrId: FlowNode | string, partially?: boolean): boolean;

  /** Get nodes connected via outgoing edges from this node. */
  getOutgoers(nodeId: string): FlowNode[];

  /** Get nodes connected via incoming edges to this node. */
  getIncomers(nodeId: string): FlowNode[];

  /** Get all edges connected to a node (incoming and outgoing). */
  getConnectedEdges(nodeId: string): FlowEdge[];

  /** Check if two nodes are directly connected by an edge. */
  areNodesConnected(nodeA: string, nodeB: string, directed?: boolean): boolean;

  /** Register a compute function for a node type. */
  registerCompute(nodeType: string, definition: { compute: (inputs: Record<string, any>, nodeData: Record<string, any>) => Record<string, any> }): void;

  /** Run compute propagation through the graph. If startNodeId is given, only recompute downstream from that node. */
  compute(startNodeId?: string): Map<string, Record<string, any>>;

  /** Collaboration instance. Only present when collab config is provided. */
  readonly collab?: CollabInstance;

  /** Return the registered DOM element for a node by ID, or undefined if not mounted. */
  getNodeElement(id: string): HTMLElement | undefined;

  /** Walk up from any element to find the enclosing node's ID via the data-flow-node-id attribute.
   *  Returns null if no ancestor (or the element itself) carries the attribute. */
  getNodeIdFromElement(el: HTMLElement): string | null;

  /** Return the deepest FlowNode under the given client coordinates.
   *  Uses document.elementsFromPoint and walks inward to find the first element carrying
   *  a data-flow-node-id attribute. Returns null if no node is found.
   *
   *  Useful beyond drops: context menus, tooltips, custom pointer interactions. */
  getNodeAtPoint(clientX: number, clientY: number): FlowNode | null;
}

/**
 * A single field (row) in a schema node. Each field renders as one row with
 * a labelled target handle on the left and a labelled source handle on the right.
 * Handle ids equal `field.name` — edges between schema nodes carry
 * sourceHandle + targetHandle values that match field names.
 */
export interface FlowSchemaField {
  /** Field name. Used as the handle id so edges can reference it. */
  name: string;

  /** Display type, e.g. 'uuid', 'text', 'int4', 'timestamp'. Rendered as a pill. */
  type: string;

  /** Optional key role — renders with .flow-schema-row--pk or --fk. */
  key?: 'primary' | 'foreign';

  /** Optional required flag — renders with .flow-schema-row--required. */
  required?: boolean;

  /** Optional icon — an emoji or CSS class name rendered before the field name. */
  icon?: string;

  /** Free-form description; consumer templates (inspector, hovercards, docs) render this. */
  description?: string;

  /** Mark a field deprecated — consumer CSS can style via `.flow-schema-row--deprecated`. */
  deprecated?: boolean;

  /** Free-form tags array — consumer-defined vocabulary (e.g., ['indexed', 'immutable', 'pii']). */
  tags?: string[];

  /** Default value hint for the field — consumer renders in the inspector / hovercard. Unknown type. */
  defaultValue?: unknown;
}

/**
 * Shape the x-flow-schema directive expects on `node.data`. Your node data
 * doesn't have to implement this type — any shape with `label: string` and
 * `fields: FlowSchemaField[]` works.
 */
export interface SchemaNodeData {
  label: string;
  fields: FlowSchemaField[];
  /** Optional consumer-defined discriminator (e.g., 'entity' | 'enum' | 'query' | 'view'). Stamps `data-flow-schema-kind="<value>"` on the node element for CSS theming. */
  kind?: string;
  _hiddenFields?: string[];
  _collapsed?: boolean;
  [key: string]: unknown;
}

/**
 * Measured header/row geometry for `x-flow-schema` nodes, captured once from
 * the first schema node that renders ≥2 rows — schema rows are uniform (bar the
 * final one; see `rowHeightLast`), so a single measurement covers every schema
 * node on the canvas. Consumed by edge code to derive handle endpoints from
 * state instead of measuring handle DOM.
 */
export interface SchemaMetrics {
  /** Header height in flow units (includes its border-bottom). */
  headerHeight: number;
  /**
   * Row STRIDE in flow units — the distance from one row's top to the next row's
   * top (`row[1].top − row[0].top`), NOT necessarily any row's own height.
   *
   * Measured as a stride rather than a height on purpose: it is the only quantity
   * the row-`i` offset actually needs, and it stays correct however the theme
   * distributes borders and margins within a row.
   */
  rowHeight: number;
  /**
   * Border-box height of the FINAL field row in flow units — which is NOT `rowHeight`.
   *
   * `css/theme-default.css` gives `.flow-schema-row` a `border-bottom` and then removes
   * it again on `:last-child`, so the last row of every schema node is exactly one border
   * shorter than the stride above it. Modelling all N rows as `rowHeight` overshoots the
   * node's real border box by that border — enough to trip the uniform-row cross-check in
   * `flow-edge.ts` and disqualify EVERY schema node from the state-derived fast path. Only
   * used to reconstruct the node's expected height; a theme with no row border simply
   * reports the same value as `rowHeight`.
   */
  rowHeightLast: number;
  /**
   * Handle CENTER y, measured from its row's top, in flow units.
   *
   * Measured, never derived from `rowHeight`, because a row's handle is NOT centered on
   * its border box. `.flow-schema-handle` is `top: 50%; translateY(-50%)`, and a
   * percentage `top` on an absolutely-positioned child resolves against its containing
   * block's PADDING box — so the theme's `border-bottom` on `.flow-schema-row` pulls every
   * handle center half a border ABOVE the row's box center. Deriving this as
   * `rowHeight / 2` puts every endpoint on a non-final row 0.5px off what the browser
   * paints (found by the real-browser parity test; jsdom has no cascade to get this wrong).
   */
  handleOffsetY: number;
  /**
   * Handle center y within the FINAL row, measured from that row's top, in flow units.
   *
   * Separate from `handleOffsetY` because the last row's padding box is not the same shape
   * as the others' (it lost its border-bottom). Under the shipped theme the two happen to
   * come out equal — the border that shrinks the padding box is the same border that makes
   * the row taller — but that is a coincidence of this stylesheet, not an invariant, so it
   * is measured rather than assumed.
   */
  handleOffsetYLast: number;
  /** Node border-box left → row left (node border-left + padding-left). */
  insetLeft: number;
  /** Row right → node border-box right (node border-right + padding-right). */
  insetRight: number;
  /** Node border-box top → header top (node border-top + padding-top). */
  insetTop: number;
  /**
   * Body/last-row bottom → node border-box bottom (node border-bottom +
   * padding-bottom). Lets a consumer of the metrics reconstruct a schema node's
   * expected border-box height — `insetTop + headerHeight + (rows − 1) × rowHeight
   * + rowHeightLast + insetBottom` — and so DETECT a node whose rows are not
   * uniform (a wrapped field name, bespoke markup) rather than assuming
   * uniformity.
   */
  insetBottom: number;
  /** Real handle box size — needed so marker endpoint-shortening matches the DOM path. */
  handleWidth: number;
  handleHeight: number;
}
