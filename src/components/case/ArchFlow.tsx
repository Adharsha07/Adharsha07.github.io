"use client";

import "@xyflow/react/dist/style.css";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import { useMemo } from "react";
import type { ArchEdge, ArchNode } from "@/content/caseStudies";

export type NodeState = "idle" | "sel" | "near" | "done" | "dim";
export type EdgeState = "idle" | "on" | "dim";

const COL_W = 214; // with 164px nodes, a 50px gap: room for the edge labels
const ROW_H = 126; // CaseArchitecture reserves the diagram's height with the same number

const KIND_LABEL: Record<ArchNode["kind"], string> = {
  source: "Source",
  process: "Processing",
  store: "Storage",
  ai: "AI / ML",
  guard: "Control",
  serve: "Serving",
  consumer: "Users",
};

type NData = { node: ArchNode; state: NodeState };
function ArchNodeView({ data }: NodeProps<Node<NData>>) {
  const { node, state } = data;
  return (
    <div className={`archf-node is-${state}`} data-kind={node.kind}>
      {(["Left", "Right", "Top", "Bottom"] as const).map((side) => (
        <span key={side}>
          <Handle type="target" id={`t${side}`} position={Position[side]} className="archf-handle" />
          <Handle type="source" id={`s${side}`} position={Position[side]} className="archf-handle" />
        </span>
      ))}
      <span className="archf-kind">{KIND_LABEL[node.kind]}</span>
      <span className="archf-label">{node.label}</span>
      <span className="archf-tech">{node.tech.slice(0, 3).join(" · ")}</span>
    </div>
  );
}

type EData = { state: EdgeState; i: number; reduce: boolean };
function FlowEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, label }: EdgeProps<Edge<EData>>) {
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, curvature: 0.3 });
  const state = data?.state ?? "idle";
  const dur = state === "on" ? 1.1 : 2.8;
  return (
    <g className={`archf-edge is-${state}`}>
      <BaseEdge id={id} path={path} />
      {!data?.reduce && state !== "dim" && (
        // Negative begin: every dot is already mid-path at load instead of waiting at the origin.
        <circle r={state === "on" ? 4 : 2.6} className="archf-dot">
          <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={path} begin={`-${((data?.i ?? 0) * 0.37) % dur}s`} />
        </circle>
      )}
      {label && (
        // HTML above the nodes: the gap between columns is narrower than some labels.
        <EdgeLabelRenderer>
          <span className={`archf-elabel is-${state}`} style={{ transform: `translate(${lx}px, ${ly - 3}px) translate(-50%, -100%)` }}>
            {label as string}
          </span>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

const nodeTypes = { arch: ArchNodeView };
const edgeTypes = { flow: FlowEdge };

function handles(a: ArchNode, b: ArchNode) {
  if (b.col > a.col) return { sourceHandle: "sRight", targetHandle: "tLeft" };
  if (b.col < a.col) return { sourceHandle: "sLeft", targetHandle: "tRight" };
  return b.row < a.row ? { sourceHandle: "sTop", targetHandle: "tBottom" } : { sourceHandle: "sBottom", targetHandle: "tTop" };
}

export default function ArchFlow({
  nodes,
  edges,
  nodeState,
  edgeState,
  onSelect,
  reduce,
}: {
  nodes: ArchNode[];
  edges: ArchEdge[];
  nodeState: (id: string) => NodeState;
  edgeState: (e: ArchEdge) => EdgeState;
  onSelect: (id: string) => void;
  reduce: boolean;
}) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const rfNodes: Node<NData>[] = nodes.map((n) => ({
    id: n.id,
    type: "arch",
    position: { x: n.col * COL_W, y: n.row * ROW_H },
    data: { node: n, state: nodeState(n.id) },
    draggable: false,
    selectable: false,
  }));
  const rfEdges: Edge<EData>[] = edges.map((e, i) => ({
    id: `${e.from}-${e.to}`,
    source: e.from,
    target: e.to,
    type: "flow",
    label: e.label,
    data: { state: edgeState(e), i, reduce },
    ...handles(byId.get(e.from)!, byId.get(e.to)!),
  }));
  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      fitView
      fitViewOptions={{ padding: 0.045 }}
      onNodeClick={(_, n) => onSelect(n.id)}
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={false}
      edgesFocusable={false}
      elementsSelectable={false}
      panOnDrag={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
      zoomOnDoubleClick={false}
      preventScrolling={false}
      proOptions={{ hideAttribution: false }}
      minZoom={0.3}
    />
  );
}
