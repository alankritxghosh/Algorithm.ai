"use client";

import { create } from "zustand";
import {
  Node,
  Edge,
  OnNodesChange,
  OnEdgesChange,
  applyNodeChanges,
  applyEdgeChanges,
  Connection,
  addEdge,
} from "reactflow";

/**
 * Node types supported by the canvas
 */
export type NodeType = "trigger" | "action" | "logic";

/**
 * Node status for visual indicators
 */
export type NodeStatus = "active" | "pending" | "error";

/**
 * Data structure for AlgoNode
 */
export interface AlgoNodeData {
  label: string;
  type: NodeType;
  service?: string;
  config?: Record<string, unknown>;
  isGhost?: boolean;
  status?: NodeStatus;
  rationale?: string;
  isPulsing?: boolean;
}

/**
 * Flow State Interface
 */
interface FlowState {
  // State
  nodes: Node<AlgoNodeData>[];
  edges: Edge[];
  highlightedNodeId: string | null;

  // React Flow change handlers
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: (connection: Connection) => void;

  // Custom actions
  addGhostNode: (
    type: NodeType,
    position: { x: number; y: number },
    data?: Partial<AlgoNodeData>
  ) => string;
  confirmGhostNode: (id: string) => void;
  removeNode: (id: string) => void;
  highlightNode: (id: string | null) => void;
  updateNodeData: (id: string, data: Partial<AlgoNodeData>) => void;
  addEdgeBetween: (sourceId: string, targetId: string) => void;
  setNodes: (nodes: Node<AlgoNodeData>[]) => void;
  setEdges: (edges: Edge[]) => void;
  reset: () => void;
}

/**
 * Generate unique node ID
 */
const generateNodeId = () => `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Generate unique edge ID
 */
const generateEdgeId = (source: string, target: string) => `edge-${source}-${target}`;

/**
 * Initial nodes for the canvas
 */
const initialNodes: Node<AlgoNodeData>[] = [];

/**
 * Initial edges for the canvas
 */
const initialEdges: Edge[] = [];

/**
 * Zustand Flow Store
 * 
 * Wraps React Flow's node/edge state and adds ghost node logic
 * for the Tactical Void dashboard.
 */
export const useFlowStore = create<FlowState>((set, get) => ({
  // Initial state
  nodes: initialNodes,
  edges: initialEdges,
  highlightedNodeId: null,

  // Handle node changes from React Flow
  onNodesChange: (changes) => {
    set({
      nodes: applyNodeChanges(changes, get().nodes),
    });
  },

  // Handle edge changes from React Flow
  onEdgesChange: (changes) => {
    set({
      edges: applyEdgeChanges(changes, get().edges),
    });
  },

  // Handle new connections
  onConnect: (connection) => {
    set({
      edges: addEdge(
        {
          ...connection,
          type: "packet",
          animated: true,
        },
        get().edges
      ),
    });
  },

  /**
   * Add a ghost node to the canvas
   * Ghost nodes are preview states before user confirmation
   */
  addGhostNode: (type, position, data = {}) => {
    const id = generateNodeId();
    const newNode: Node<AlgoNodeData> = {
      id,
      type: "algo",
      position,
      data: {
        label: data.label || `New ${type}`,
        type,
        service: data.service,
        config: data.config || {},
        isGhost: true,
        status: "pending",
        rationale: data.rationale,
        isPulsing: false,
      },
    };

    set({
      nodes: [...get().nodes, newNode],
    });

    return id;
  },

  /**
   * Confirm a ghost node, making it permanent
   * Triggers pulse animation state
   */
  confirmGhostNode: (id) => {
    set({
      nodes: get().nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              data: {
                ...node.data,
                isGhost: false,
                status: "active",
                isPulsing: true,
              },
            }
          : node
      ),
    });

    // Reset pulse animation after duration
    setTimeout(() => {
      set({
        nodes: get().nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                data: {
                  ...node.data,
                  isPulsing: false,
                },
              }
            : node
        ),
      });
    }, 600);
  },

  /**
   * Remove a node from the canvas
   */
  removeNode: (id) => {
    set({
      nodes: get().nodes.filter((node) => node.id !== id),
      edges: get().edges.filter(
        (edge) => edge.source !== id && edge.target !== id
      ),
    });
  },

  /**
   * Highlight a node (for chat interaction)
   */
  highlightNode: (id) => {
    set({ highlightedNodeId: id });
  },

  /**
   * Update node data
   */
  updateNodeData: (id, data) => {
    set({
      nodes: get().nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              data: {
                ...node.data,
                ...data,
              },
            }
          : node
      ),
    });
  },

  /**
   * Add edge between two nodes
   */
  addEdgeBetween: (sourceId, targetId) => {
    const newEdge: Edge = {
      id: generateEdgeId(sourceId, targetId),
      source: sourceId,
      target: targetId,
      type: "packet",
      animated: true,
    };

    set({
      edges: [...get().edges, newEdge],
    });
  },

  /**
   * Set nodes directly
   */
  setNodes: (nodes) => {
    set({ nodes });
  },

  /**
   * Set edges directly
   */
  setEdges: (edges) => {
    set({ edges });
  },

  /**
   * Reset the store
   */
  reset: () => {
    set({
      nodes: initialNodes,
      edges: initialEdges,
      highlightedNodeId: null,
    });
  },
}));

