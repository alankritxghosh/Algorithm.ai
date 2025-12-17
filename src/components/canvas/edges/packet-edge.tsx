"use client";

import { memo } from "react";
import { EdgeProps, getBezierPath, BaseEdge } from "reactflow";

function PacketEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
}: EdgeProps) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <>
      {/* Base path - static stroke */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: "#27272a", // zinc-800
          strokeWidth: 2,
        }}
      />
      
      {/* Animated overlay path - packet flow animation */}
      <path
        d={edgePath}
        fill="none"
        stroke="#6366f1" // indigo-500
        strokeWidth={2}
        strokeDasharray="5 5"
        className="packet-edge-animated"
      />
    </>
  );
}

// Memoize to prevent unnecessary re-renders
export const PacketEdge = memo(PacketEdgeComponent);
