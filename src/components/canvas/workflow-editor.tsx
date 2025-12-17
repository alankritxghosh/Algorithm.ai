"use client";

import { useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  NodeTypes,
  EdgeTypes,
  BackgroundVariant,
} from "reactflow";
import "reactflow/dist/style.css";
import { useFlowStore } from "@/lib/store/flow-store";
import { AlgoNode } from "./nodes/algo-node";
import { PacketEdge } from "./edges/packet-edge";

// Define custom node and edge types
const nodeTypes: NodeTypes = {
  algo: AlgoNode,
};

const edgeTypes: EdgeTypes = {
  packet: PacketEdge,
};

export function WorkflowEditor() {
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const onNodesChange = useFlowStore((state) => state.onNodesChange);
  const onEdgesChange = useFlowStore((state) => state.onEdgesChange);
  const onConnect = useFlowStore((state) => state.onConnect);
  const highlightedNodeId = useFlowStore((state) => state.highlightedNodeId);

  // Apply highlight styling to nodes
  const nodesWithHighlight = useCallback(() => {
    return nodes.map((node) => ({
      ...node,
      selected: node.id === highlightedNodeId,
    }));
  }, [nodes, highlightedNodeId]);

  return (
    <div className="h-full w-full bg-zinc-950">
      <ReactFlow
        nodes={nodesWithHighlight()}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        className="bg-zinc-950"
        minZoom={0.2}
        maxZoom={2}
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          color="#3f3f46" // zinc-700 with reduced opacity
          gap={20}
          size={1}
          variant={BackgroundVariant.Dots}
          className="opacity-20"
        />
        <Controls
          className="!bg-zinc-900 !border-white/10 !rounded-lg [&>button]:!bg-zinc-800 [&>button]:!border-white/10 [&>button]:!text-zinc-400 [&>button:hover]:!bg-zinc-700"
          position="bottom-left"
        />
      </ReactFlow>
    </div>
  );
}
