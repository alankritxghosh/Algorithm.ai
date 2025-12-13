"use client";

import { useCallback, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  NodeProps,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
} from "reactflow";
import "reactflow/dist/style.css";
import type { AgentBuild, AgentNode } from "@/lib/types/agent-schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  X, 
  Play, 
  Zap, 
  GitBranch, 
  CheckCircle2,
  XCircle,
  Code2,
  Key,
  AlertCircle,
} from "lucide-react";
import { useCredentialStore } from "@/lib/store/credential-store";
import { CredentialStatus } from "@/components/agent/integration-badge";

interface WorkflowVisualizerProps {
  agent: AgentBuild;
}

// Custom Node Components
function TriggerNode({ data, selected }: NodeProps) {
  return (
    <div className={`
      px-4 py-3 rounded-lg bg-zinc-900 border-2 min-w-[180px]
      ${selected ? "border-green-400" : "border-green-600"}
      shadow-lg shadow-green-900/20
    `}>
      <Handle type="source" position={Position.Right} className="!bg-green-500" />
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-md bg-green-600/20 flex items-center justify-center">
          <Play className="h-4 w-4 text-green-500" />
        </div>
        <div>
          <p className="text-sm font-medium text-zinc-100">{data.label}</p>
          {data.description && (
            <p className="text-xs text-zinc-500">{data.description}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ActionNode({ data, selected }: NodeProps) {
  const hasExecution = data.executionStatus !== undefined;
  const isSuccess = data.executionStatus === "success";
  const hasIntegration = !!data.integration;
  const hasCredentialFor = useCredentialStore((state) => state.hasCredentialFor);
  const credentialConfigured = hasIntegration ? hasCredentialFor(data.integration) : false;
  
  return (
    <div className={`
      px-4 py-3 rounded-lg bg-zinc-900 border-2 min-w-[180px] relative
      ${selected ? "border-blue-400" : "border-blue-600"}
      shadow-lg shadow-blue-900/20
    `}>
      <Handle type="target" position={Position.Left} className="!bg-blue-500" />
      <Handle type="source" position={Position.Right} className="!bg-blue-500" />
      
      {/* Execution Status Overlay */}
      {hasExecution && (
        <div className="absolute -top-2 -right-2">
          {isSuccess ? (
            <div className="h-5 w-5 rounded-full bg-green-500 flex items-center justify-center">
              <CheckCircle2 className="h-3 w-3 text-white" />
            </div>
          ) : (
            <div className="h-5 w-5 rounded-full bg-red-500 flex items-center justify-center">
              <XCircle className="h-3 w-3 text-white" />
            </div>
          )}
        </div>
      )}

      {/* Integration Credential Status */}
      {hasIntegration && !hasExecution && (
        <div className="absolute -top-2 -left-2">
          {credentialConfigured ? (
            <div className="h-5 w-5 rounded-full bg-green-600 flex items-center justify-center" title="Credentials configured">
              <Key className="h-3 w-3 text-white" />
            </div>
          ) : (
            <div className="h-5 w-5 rounded-full bg-yellow-600 flex items-center justify-center" title="Credentials needed">
              <AlertCircle className="h-3 w-3 text-white" />
            </div>
          )}
        </div>
      )}
      
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-md bg-blue-600/20 flex items-center justify-center">
          <Zap className="h-4 w-4 text-blue-500" />
        </div>
        <div>
          <p className="text-sm font-medium text-zinc-100">{data.label}</p>
          {data.description && (
            <p className="text-xs text-zinc-500">{data.description}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ConditionNode({ data, selected }: NodeProps) {
  return (
    <div className={`
      px-4 py-3 rounded-lg bg-zinc-900 border-2 min-w-[180px]
      ${selected ? "border-orange-400" : "border-orange-600"}
      shadow-lg shadow-orange-900/20
      transform rotate-0
    `}
    style={{
      clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
      minWidth: "160px",
      minHeight: "80px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
    >
      <Handle type="target" position={Position.Left} className="!bg-orange-500" />
      <Handle type="source" position={Position.Right} className="!bg-orange-500" id="yes" />
      <Handle type="source" position={Position.Bottom} className="!bg-orange-500" id="no" />
      
      <div className="text-center">
        <GitBranch className="h-5 w-5 text-orange-500 mx-auto mb-1" />
        <p className="text-xs font-medium text-zinc-100">{data.label}</p>
      </div>
    </div>
  );
}

const nodeTypes = {
  trigger: TriggerNode,
  action: ActionNode,
  condition: ConditionNode,
};

export function WorkflowVisualizer({ agent }: WorkflowVisualizerProps) {
  const [selectedNode, setSelectedNode] = useState<AgentNode | null>(null);

  // Fallback nodes if none exist
  const agentNodes = agent.nodes || [];
  const agentEdges = agent.edges || [];

  // Convert agent nodes to ReactFlow nodes
  const initialNodes: Node[] = useMemo(() => {
    if (agentNodes.length === 0) {
      // Generate default nodes based on manifest
      return [
        {
          id: "trigger-1",
          type: "trigger",
          position: { x: 50, y: 150 },
          data: {
            label: agent.manifest?.triggers?.[0] || "Trigger",
            description: "Agent start point",
          },
        },
        {
          id: "action-1",
          type: "action",
          position: { x: 300, y: 150 },
          data: {
            label: "Process",
            description: agent.manifest?.goal || "Execute agent logic",
          },
        },
        {
          id: "action-2",
          type: "action",
          position: { x: 550, y: 150 },
          data: {
            label: "Complete",
            description: "Return result",
          },
        },
      ];
    }
    return agentNodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: node.position,
      data: {
        label: node.data.label,
        description: node.data.description,
        code: node.data.code,
        config: node.data.config,
        integration: node.data.integration,
      },
    }));
  }, [agentNodes, agent.manifest]);

  // Convert agent edges to ReactFlow edges
  const initialEdges: Edge[] = useMemo(() => {
    if (agentEdges.length === 0 && agentNodes.length === 0) {
      // Generate default edges for fallback nodes
      return [
        { id: "e1", source: "trigger-1", target: "action-1", animated: true, style: { stroke: "#52525b", strokeWidth: 2 } },
        { id: "e2", source: "action-1", target: "action-2", animated: true, style: { stroke: "#52525b", strokeWidth: 2 } },
      ];
    }
    return agentEdges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      animated: edge.animated,
      style: { stroke: "#52525b", strokeWidth: 2 },
      labelStyle: { fill: "#a1a1aa", fontSize: 12 },
      label: edge.label,
    }));
  }, [agentEdges, agentNodes]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    const agentNode = agent.nodes.find((n) => n.id === node.id);
    if (agentNode) {
      setSelectedNode(agentNode);
    }
  }, [agent.nodes]);

  const closeInspector = () => setSelectedNode(null);

  return (
    <div className="h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        fitView
        className="bg-zinc-950"
        minZoom={0.3}
        maxZoom={2}
      >
        <Background color="#27272a" gap={20} size={1} />
        <Controls className="!bg-zinc-900 !border-zinc-800 !rounded-lg [&>button]:!bg-zinc-800 [&>button]:!border-zinc-700 [&>button]:!text-zinc-400 [&>button:hover]:!bg-zinc-700" />
        <MiniMap 
          className="!bg-zinc-900 !border-zinc-800 !rounded-lg"
          nodeColor={(node: Node) => {
            switch (node.type) {
              case "trigger": return "#16a34a";
              case "action": return "#2563eb";
              case "condition": return "#ea580c";
              default: return "#52525b";
            }
          }}
        />
      </ReactFlow>

      {/* Node Inspector Panel */}
      {selectedNode && (
        <div
          className="absolute top-0 right-0 h-full w-96 bg-zinc-900 border-l border-zinc-800 shadow-2xl transition-transform duration-200"
        >
          <div className="flex items-center justify-between p-4 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              {selectedNode.type === "trigger" && <Play className="h-4 w-4 text-green-500" />}
              {selectedNode.type === "action" && <Zap className="h-4 w-4 text-blue-500" />}
              {selectedNode.type === "condition" && <GitBranch className="h-4 w-4 text-orange-500" />}
              <h3 className="font-medium text-zinc-100">{selectedNode.data.label}</h3>
            </div>
            <Button variant="ghost" size="icon" onClick={closeInspector}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <ScrollArea className="h-[calc(100%-60px)]">
            <div className="p-4 space-y-4">
              {/* Node Type */}
              <div>
                <label className="text-xs text-zinc-500 uppercase tracking-wider">Type</label>
                <Badge 
                  variant="outline" 
                  className={`mt-1 ${
                    selectedNode.type === "trigger" 
                      ? "border-green-600 text-green-500"
                      : selectedNode.type === "action"
                      ? "border-blue-600 text-blue-500"
                      : "border-orange-600 text-orange-500"
                  }`}
                >
                  {selectedNode.type}
                </Badge>
              </div>

              {/* Description */}
              {selectedNode.data.description && (
                <div>
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">Description</label>
                  <p className="text-sm text-zinc-300 mt-1">{selectedNode.data.description}</p>
                </div>
              )}

              {/* Integration */}
              {selectedNode.data.integration && (
                <div>
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">Integration</label>
                  <Badge variant="outline" className="mt-1 border-zinc-700">
                    {selectedNode.data.integration}
                  </Badge>
                </div>
              )}

              {/* Credential Status */}
              {selectedNode.data.integration && (
                <div>
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">Credentials</label>
                  <CredentialStatus
                    integration={selectedNode.data.integration}
                    nodeId={selectedNode.id}
                    agentId={agent.id}
                    onConfigure={() => {
                      // Navigate to integrations tab - handled by parent
                      closeInspector();
                    }}
                  />
                </div>
              )}

              {/* Code Preview */}
              {selectedNode.data.code && (
                <div>
                  <label className="text-xs text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                    <Code2 className="h-3 w-3" />
                    Code
                  </label>
                  <pre className="mt-2 p-3 bg-zinc-950 rounded-lg border border-zinc-800 text-xs font-mono text-zinc-300 overflow-x-auto">
                    {selectedNode.data.code}
                  </pre>
                </div>
              )}

              {/* Config */}
              {selectedNode.data.config && (
                <div>
                  <label className="text-xs text-zinc-500 uppercase tracking-wider">Configuration</label>
                  <pre className="mt-2 p-3 bg-zinc-950 rounded-lg border border-zinc-800 text-xs font-mono text-zinc-300 overflow-x-auto">
                    {JSON.stringify(selectedNode.data.config, null, 2)}
                  </pre>
                </div>
              )}

              {/* Position */}
              <div>
                <label className="text-xs text-zinc-500 uppercase tracking-wider">Position</label>
                <p className="text-sm text-zinc-400 mt-1 font-mono">
                  x: {selectedNode.position.x}, y: {selectedNode.position.y}
                </p>
              </div>
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
