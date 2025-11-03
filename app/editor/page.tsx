"use client";

import React, { useEffect, useCallback, useState, useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  Handle,
  Position,
  MarkerType,
} from "reactflow";
import "reactflow/dist/style.css";
import type { NodeMap, NodeObject, NodeId, NodeType } from "@/lib/types";

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface CustomNodeData {
  nodeId: NodeId;
  nodeType: NodeType;
  component: string;
  componentVersion: string;
  props: Record<string, any>;
  writeDataId?: string;
  nextNode?: NodeId;
  metadata?: {
    label?: string;
    notes?: string;
  };
}

// Custom Node Component
const CustomNode = ({ data }: { data: CustomNodeData }) => {
  const nodeTypeColors = {
    display: "bg-blue-500",
    input: "bg-green-500",
    ai: "bg-purple-500",
    page: "bg-orange-500",
    branch: "bg-yellow-500",
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border-2 border-gray-200 dark:border-gray-700 min-w-[200px]">
      {/* Header */}
      <div className={`${nodeTypeColors[data.nodeType]} text-white px-4 py-2 rounded-t-lg`}>
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm uppercase">{data.nodeType}</span>
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded">{data.nodeId}</span>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-3">
        <div className="text-xs font-mono text-gray-600 dark:text-gray-400 mb-2">
          {data.component}@{data.componentVersion}
        </div>
        
        {data.metadata?.label && (
          <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
            {data.metadata.label}
          </div>
        )}
        
        <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
          {data.writeDataId && (
            <div>Write: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{data.writeDataId}</code></div>
          )}
          {data.nextNode && (
            <div>Next: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{data.nextNode}</code></div>
          )}
        </div>
      </div>
      
      {/* Handles */}
      <Handle type="target" position={Position.Top} className="!bg-gray-500" />
      <Handle type="source" position={Position.Bottom} className="!bg-gray-500" />
    </div>
  );
};

const nodeTypes = {
  customNode: CustomNode,
};

// Convert NodeMap to ReactFlow nodes and edges
const convertNodeMapToFlow = (nodeMap: NodeMap): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  
  const nodePositions: Record<NodeId, { x: number; y: number }> = {};
  const layout = generateLayout(nodeMap);
  
  Object.entries(nodeMap.nodes).forEach(([nodeId, node], index) => {
    const position = layout[nodeId] || { x: 0, y: index * 150 };
    
    nodes.push({
      id: nodeId,
      type: "customNode",
      position,
      data: {
        nodeId: node["node-id"],
        nodeType: node["node-type"],
        component: node.component,
        componentVersion: node["component-version"],
        props: node.props,
        writeDataId: node["write-data-id"],
        nextNode: node["next-node"],
        metadata: node.metadata,
      },
    });
    
    // Create edge for next-node
    if (node["next-node"]) {
      edges.push({
        id: `${nodeId}-${node["next-node"]}`,
        source: nodeId,
        target: node["next-node"],
        markerEnd: {
          type: MarkerType.ArrowClosed,
        },
        style: { stroke: "#64748b", strokeWidth: 2 },
      });
    }
  });
  
  return { nodes, edges };
};

// Simple layout algorithm (DFS with vertical stacking)
const generateLayout = (nodeMap: NodeMap): Record<NodeId, { x: number; y: number }> => {
  const positions: Record<NodeId, { x: number; y: number }> = {};
  const visited = new Set<NodeId>();
  
  const layoutNode = (nodeId: NodeId, x: number, y: number) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    
    positions[nodeId] = { x, y };
    
    const node = nodeMap.nodes[nodeId];
    if (node && node["next-node"]) {
      layoutNode(node["next-node"], x, y + 200);
    }
  };
  
  // Start from first node
  layoutNode(nodeMap["first-node"], 250, 50);
  
  // Handle nodes not in main flow (e.g., branch targets)
  Object.keys(nodeMap.nodes).forEach((nodeId) => {
    if (!visited.has(nodeId)) {
      positions[nodeId] = { x: 500, y: Object.keys(positions).length * 200 };
    }
  });
  
  return positions;
};

// Convert ReactFlow nodes/edges back to NodeMap
const convertFlowToNodeMap = (nodes: Node[], edges: Edge[], metadata: NodeMap["metadata"]): NodeMap => {
  const nodeMapNodes: Record<NodeId, NodeObject> = {};
  const edgeMap = new Map<string, string>();
  
  // Build edge map
  edges.forEach((edge) => {
    edgeMap.set(edge.source, edge.target);
  });
  
  nodes.forEach((node) => {
    const data = node.data as CustomNodeData;
    const nodeObj: NodeObject = {
      "node-id": data.nodeId,
      "node-type": data.nodeType,
      component: data.component,
      "component-version": data.componentVersion,
      props: data.props,
      "write-data-id": data.writeDataId,
      "next-node": edgeMap.get(node.id),
      metadata: data.metadata,
    };
    nodeMapNodes[data.nodeId] = nodeObj;
  });
  
  // Determine first-node (node with no incoming edges)
  const allTargets = new Set(edges.map((e) => e.target));
  const firstNode = nodes.find((n) => !allTargets.has(n.id));
  
  return {
    "node-map-id": metadata.title?.toLowerCase().replace(/\s+/g, "-") + "-1" || "custom-flow-1",
    "first-node": firstNode ? firstNode.id : nodes[0]?.id || "node-1",
    nodes: nodeMapNodes,
    metadata,
  };
};

export default function EditorPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [nodeMapMetadata, setNodeMapMetadata] = useState<NodeMap["metadata"]>({
    title: "New Template",
    version: "1.0.0",
    createdAt: new Date().toISOString(),
  });

  // Fetch templates on mount
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const response = await fetch("/api/templates");
        if (response.ok) {
          const data = await response.json();
          setTemplates(data);
          // Set first template as default if available
          if (data.length > 0 && !selectedTemplate) {
            setSelectedTemplate(data[0].id);
          }
        } else {
          console.error("Failed to fetch templates");
        }
      } catch (error) {
        console.error("Error fetching templates:", error);
      } finally {
        setTemplatesLoading(false);
      }
    };

    fetchTemplates();
  }, []);

  // Load template
  const loadTemplate = useCallback(async (templateId: string) => {
    try {
      const response = await fetch(`/api/templates/${templateId}`);
      if (response.ok) {
        const template = (await response.json()) as NodeMap;
        const { nodes: flowNodes, edges: flowEdges } = convertNodeMapToFlow(template);
        setNodes(flowNodes);
        setEdges(flowEdges);
        setNodeMapMetadata(template.metadata);
      } else {
        console.error(`Template not found: ${templateId}`);
      }
    } catch (error) {
      console.error("Error loading template:", error);
    }
  }, [setNodes, setEdges]);

  // Load template when selectedTemplate changes
  useEffect(() => {
    if (selectedTemplate) {
      loadTemplate(selectedTemplate);
    }
  }, [selectedTemplate, loadTemplate]);

  // Handle edge connections
  const onConnect = useCallback(
    (params: Edge | Connection) => {
      setEdges((eds) => addEdge({ ...params, animated: true }, eds));
    },
    [setEdges]
  );

  // Handle node selection
  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
    setIsEditing(true);
  }, []);

  // Export as JSON
  const exportAsJSON = useCallback(() => {
    const nodeMap = convertFlowToNodeMap(nodes, edges, nodeMapMetadata);
    const dataStr = JSON.stringify(nodeMap, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${nodeMapMetadata.title?.toLowerCase().replace(/\s+/g, "-") || "template"}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [nodes, edges, nodeMapMetadata]);

  // Check if in development mode
  if (process.env.NODE_ENV === "production") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-black">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Editor Not Available
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            The Node Map Editor is only available in development mode.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-gray-50 dark:bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
              Node Map Editor
            </h1>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600 dark:text-gray-400">Template:</label>
              {templatesLoading ? (
                <div className="px-3 py-1 text-sm text-gray-500">Loading...</div>
              ) : (
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                >
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.icon} {template.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <button
            onClick={exportAsJSON}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors text-sm font-medium"
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* ReactFlow Canvas */}
      <div className="h-full w-full pt-14">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          fitView
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </div>

      {/* Edit Panel */}
      {isEditing && selectedNode && (
        <div className="absolute top-16 right-4 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-20 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Edit Node
            </h2>
            <button
              onClick={() => setIsEditing(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Node editing coming soon. You can export the JSON and manually edit it.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

