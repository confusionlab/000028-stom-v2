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
  getBezierPath,
  useReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";
import type { NodeMap, NodeObject, NodeId, NodeType, BranchSwitch } from "@/lib/types";
import { extractDataIds } from "@/lib/data/dataDependencyHelper";
import { DEFAULT_AI_MODEL } from "@/lib/config";

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface ComponentRegistry {
  "component-id": string;
  version: string;
  "node-types": NodeType[];
  propsSchema: any;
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

// Operation Item Component (for ai-modular)
const OperationItem = ({ 
  opKey, 
  op, 
  onUpdate, 
  onDelete, 
  onKeyChange 
}: { 
  opKey: string; 
  op: any; 
  onUpdate: (opKey: string, operation: any) => void;
  onDelete: (opKey: string) => void;
  onKeyChange: (oldKey: string, newKey: string) => void;
}) => {
  const [localOpKey, setLocalOpKey] = React.useState(opKey);
  const [localOp, setLocalOp] = React.useState(op);

  React.useEffect(() => {
    setLocalOpKey(opKey);
    setLocalOp(op);
  }, [opKey, op]);

  const handleOpKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalOpKey(e.target.value);
  };

  const handleOpKeyBlur = () => {
    if (localOpKey.trim() && localOpKey !== opKey) {
      onKeyChange(opKey, localOpKey);
    } else {
      setLocalOpKey(opKey);
    }
  };

  return (
    <div className="border border-gray-300 dark:border-gray-600 rounded p-2 bg-gray-50 dark:bg-gray-900/50">
      <div className="flex items-start justify-between mb-2">
        <input
          type="text"
          value={localOpKey}
          onChange={handleOpKeyChange}
          onBlur={handleOpKeyBlur}
          placeholder="Operation key"
          className="flex-1 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs font-mono mr-2"
        />
        <button
          onClick={() => onDelete(opKey)}
          className="px-1.5 py-0.5 text-xs bg-red-500 hover:bg-red-600 text-white rounded"
        >
          ×
        </button>
      </div>

      {/* Operation Type */}
      <div className="mb-2">
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Type
        </label>
        <select
          value={localOp.type || "process"}
          onChange={(e) => {
            const newOp = { ...localOp, type: e.target.value };
            setLocalOp(newOp);
            onUpdate(opKey, newOp);
          }}
          className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
        >
          <option value="process">Process</option>
          <option value="select">Select</option>
        </select>
      </div>

      {/* Prompt */}
      <div className="mb-2">
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Prompt <span className="text-red-500">*</span>
        </label>
        <textarea
          value={localOp.prompt || ""}
          onChange={(e) => {
            const newOp = { ...localOp, prompt: e.target.value };
            setLocalOp(newOp);
          }}
          onBlur={() => onUpdate(opKey, localOp)}
          placeholder="Enter prompt for this operation"
          className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
          rows={2}
        />
      </div>

      {/* Options (for select type) */}
      {localOp.type === "select" && (
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
            Options <span className="text-red-500">*</span>
          </label>
          <textarea
            value={(localOp.options || []).join("\n")}
            onChange={(e) => {
              const options = e.target.value.split("\n").filter(o => o.trim());
              const newOp = { ...localOp, options };
              setLocalOp(newOp);
            }}
            onBlur={() => onUpdate(opKey, localOp)}
            placeholder="Enter options, one per line"
            className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
            rows={3}
          />
        </div>
      )}
    </div>
  );
};

// AI Modular Props Editor Component (separate component to avoid hooks order issues)
const AIModularPropsEditor = ({ 
  props, 
  schema, 
  onChange 
}: { 
  props: Record<string, any>; 
  schema: any; 
  onChange: (props: Record<string, any>) => void;
}) => {
  const [localContext, setLocalContext] = React.useState(props.context || "");
  const [localOperations, setLocalOperations] = React.useState(props.operations || {});
  const [localModel, setLocalModel] = React.useState(props.model || schema.properties?.model?.default || DEFAULT_AI_MODEL);

  // Sync local state with props when they change externally
  React.useEffect(() => {
    setLocalContext(props.context || "");
    setLocalOperations(props.operations || {});
    setLocalModel(props.model || schema.properties?.model?.default || DEFAULT_AI_MODEL);
  }, [props.context, props.operations, props.model, schema.properties?.model?.default]);

  const updateProp = (key: string, value: any) => {
    onChange({ ...props, [key]: value });
  };

  const updateOperation = React.useCallback((opKey: string, operation: any) => {
    const newOperations = { ...localOperations, [opKey]: operation };
    setLocalOperations(newOperations);
    updateProp("operations", newOperations);
  }, [localOperations, props, onChange]);

  const deleteOperation = React.useCallback((opKey: string) => {
    const newOperations = { ...localOperations };
    delete newOperations[opKey];
    setLocalOperations(newOperations);
    updateProp("operations", newOperations);
  }, [localOperations, props, onChange]);

  const addOperation = React.useCallback(() => {
    const newKey = `operation-${Object.keys(localOperations).length + 1}`;
    const newOperations = { ...localOperations, [newKey]: { type: "process", prompt: "" } };
    setLocalOperations(newOperations);
    updateProp("operations", newOperations);
  }, [localOperations, props, onChange]);

  const updateOperationKey = React.useCallback((oldKey: string, newKey: string) => {
    if (newKey === oldKey || !newKey.trim()) return;
    const newOperations: any = {};
    Object.keys(localOperations).forEach(key => {
      if (key === oldKey) {
        newOperations[newKey] = localOperations[key];
      } else {
        newOperations[key] = localOperations[key];
      }
    });
    setLocalOperations(newOperations);
    updateProp("operations", newOperations);
  }, [localOperations, props, onChange]);

  const handleContextChange = React.useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setLocalContext(e.target.value);
  }, []);

  const handleContextBlur = React.useCallback(() => {
    updateProp("context", localContext);
  }, [localContext, props, onChange]);

  const handleModelChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalModel(e.target.value);
  }, []);

  const handleModelBlur = React.useCallback(() => {
    updateProp("model", localModel);
  }, [localModel, props, onChange]);

  return (
    <div className="space-y-3">
      {/* Context */}
      <div>
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
          Context <span className="text-red-500">*</span>
        </label>
        <textarea
          value={localContext}
          onChange={handleContextChange}
          onBlur={handleContextBlur}
          placeholder="Text that can be interpolated (e.g., ${data-id})"
          className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
          rows={3}
        />
      </div>

      {/* Operations */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
            Operations <span className="text-red-500">*</span>
          </label>
          <button
            onClick={addOperation}
            className="px-2 py-0.5 text-xs bg-purple-500 hover:bg-purple-600 text-white rounded"
          >
            + Add
          </button>
        </div>
        
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {Object.entries(localOperations).map(([opKey, op]: [string, any]) => (
            <OperationItem
              key={opKey}
              opKey={opKey}
              op={op}
              onUpdate={updateOperation}
              onDelete={deleteOperation}
              onKeyChange={updateOperationKey}
            />
          ))}
          
          {Object.keys(localOperations).length === 0 && (
            <div className="text-xs text-gray-500 dark:text-gray-400 italic text-center py-4">
              No operations yet. Click "Add" to create one.
            </div>
          )}
        </div>
      </div>

      {/* Model (optional) */}
      {schema.properties.model && (
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
            Model
          </label>
          <input
            type="text"
            value={localModel}
            onChange={handleModelChange}
            onBlur={handleModelBlur}
            className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
            placeholder={DEFAULT_AI_MODEL}
          />
        </div>
      )}
    </div>
  );
};

// Custom Node Component
const CustomNode = ({ data, id }: { data: CustomNodeData; id: string }) => {
  const [componentSchema, setComponentSchema] = React.useState<any>(null);
  const { setNodes, getNodes } = useReactFlow();
  const nodeTypeColors = {
    display: "bg-blue-500",
    input: "bg-green-500",
    ai: "bg-purple-500",
    page: "bg-orange-500",
    branch: "bg-yellow-500",
  };

  // Fetch component schema
  React.useEffect(() => {
    const fetchSchema = async () => {
      try {
        const res = await fetch('/api/components');
        if (res.ok) {
          const components = await res.json();
          const component = components.find((c: any) => 
            c["component-id"] === data.component && c.version === data.componentVersion
          );
          if (component) {
            setComponentSchema(component.propsSchema);
          }
        }
      } catch (error) {
        console.error('Error fetching component schema:', error);
      }
    };
    fetchSchema();
  }, [data.component, data.componentVersion]);

  const updateProps = React.useCallback((newProps: Record<string, any>) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? { ...node, data: { ...node.data, props: newProps } }
          : node
      )
    );
  }, [id, setNodes]);

  const renderPropsEditor = (props: Record<string, any>, schema: any, onChange: (props: Record<string, any>) => void) => {
    if (!schema || !schema.properties) {
      return (
        <div className="text-xs text-gray-500 italic">
          No schema available.
        </div>
      );
    }

    const updateProp = (key: string, value: any) => {
      onChange({ ...props, [key]: value });
    };

    // Special handling for ai-modular component
    if (data.component === "ai-modular" || data.component.startsWith("ai-modular@")) {
      return <AIModularPropsEditor props={props} schema={schema} onChange={onChange} />;
    }

    // Standard prop editor for other components
    return (
      <div className="space-y-2">
        {Object.entries(schema.properties).map(([key, prop]: [string, any]) => {
          const isRequired = schema.required?.includes(key);
          const value = props[key] ?? prop.default ?? "";

          if (prop.type === "string") {
            return (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={typeof value === "string" ? value : JSON.stringify(value)}
                  onChange={(e) => updateProp(key, e.target.value)}
                  className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
                  rows={2}
                />
              </div>
            );
          } else if (prop.type === "number" || prop.type === "integer") {
            return (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateProp(key, prop.type === "integer" ? parseInt(e.target.value) : parseFloat(e.target.value))}
                  className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
                />
              </div>
            );
          } else if (prop.type === "boolean") {
            return (
              <div key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={value === true}
                  onChange={(e) => updateProp(key, e.target.checked)}
                  className="w-3 h-3"
                />
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
              </div>
            );
          } else if (prop.type === "array" || prop.type === "object") {
            return (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={JSON.stringify(value, null, 2)}
                  onChange={(e) => {
                    try {
                      updateProp(key, JSON.parse(e.target.value));
                    } catch {
                      // Invalid JSON, ignore
                    }
                  }}
                  className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs font-mono"
                  rows={3}
                />
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border-2 border-gray-200 dark:border-gray-700 min-w-[200px] font-inter">
      {/* Header */}
      <div className={`${nodeTypeColors[data.nodeType]} text-white px-4 py-2 rounded-t-lg`}>
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm uppercase">{data.component}</span>
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded">{data.nodeId}</span>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-3">
        {data.metadata?.label && (
          <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
            {data.metadata.label}
          </div>
        )}
        
        <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
          {data.writeDataId && (
            <div>Write: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{data.writeDataId}</code></div>
          )}
          {data.nodeType === "branch" && data.props.switch && (() => {
            const switchConfig = data.props.switch;
            const cases = switchConfig.cases || [];
            const getNodeDisplayText = (nodeId: string) => {
              const allNodes = getNodes();
              const node = allNodes.find((n) => n.id === nodeId);
              if (!node) return nodeId;
              const nodeData = node.data as CustomNodeData;
              return nodeId + (nodeData.metadata?.label ? ` - ${nodeData.metadata.label}` : "");
            };
            
            return (
              <div className="mt-2 space-y-2">
                <div className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  Switch: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{switchConfig.var}</code>
                </div>
                {cases.length > 0 && (
                  <div className="space-y-1.5">
                    {cases.map((caseItem: any, index: number) => (
                      <div key={index} className="border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-gray-50 dark:bg-gray-900/50">
                        <div className="text-xs">
                          <span className="font-medium text-gray-700 dark:text-gray-300">
                            {typeof caseItem.value === "string" ? `"${caseItem.value}"` : JSON.stringify(caseItem.value)}
                          </span>
                          {caseItem.to && (
                            <span className="text-gray-600 dark:text-gray-400 ml-1">
                              → {getNodeDisplayText(caseItem.to)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {switchConfig.default && (
                  <div className="border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-gray-50 dark:bg-gray-900/50">
                    <div className="text-xs">
                      <span className="font-medium text-gray-700 dark:text-gray-300">default</span>
                      <span className="text-gray-600 dark:text-gray-400 ml-1">
                        → {getNodeDisplayText(switchConfig.default)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Props Editor */}
        {componentSchema && (
          <div className="mt-3 border-t border-gray-200 dark:border-gray-700 pt-2">
            <div className="mt-2">
              {renderPropsEditor(data.props, componentSchema, updateProps)}
            </div>
          </div>
        )}
      </div>
      
      {/* Handles - All sides for dynamic positioning based on closest edge */}
      <Handle type="target" position={Position.Top} id="target-top" className="!bg-gray-500" />
      <Handle type="target" position={Position.Right} id="target-right" className="!bg-gray-500" />
      <Handle type="target" position={Position.Bottom} id="target-bottom" className="!bg-gray-500" />
      <Handle type="target" position={Position.Left} id="target-left" className="!bg-gray-500" />
      <Handle type="source" position={Position.Top} id="source-top" className="!bg-gray-500" />
      <Handle type="source" position={Position.Right} id="source-right" className="!bg-gray-500" />
      <Handle type="source" position={Position.Bottom} id="source-bottom" className="!bg-gray-500" />
      <Handle type="source" position={Position.Left} id="source-left" className="!bg-gray-500" />
    </div>
  );
};

const nodeTypes = {
  customNode: CustomNode,
};

// Utility function to get edge parameters for floating edges
const getEdgeParams = (source: Node, target: Node) => {
  const sourceNode = source;
  const targetNode = target;

  if (!sourceNode || !targetNode) {
    return {
      sx: 0,
      sy: 0,
      tx: 0,
      ty: 0,
      sourcePos: Position.Top,
      targetPos: Position.Top,
    };
  }

  const sourceWidth = sourceNode.width || 0;
  const sourceHeight = sourceNode.height || 0;
  const targetWidth = targetNode.width || 0;
  const targetHeight = targetNode.height || 0;

  const sourcePosition = sourceNode.position;
  const targetPosition = targetNode.position;

  // Calculate center positions
  const sourceCenterX = sourcePosition.x + sourceWidth / 2;
  const sourceCenterY = sourcePosition.y + sourceHeight / 2;
  const targetCenterX = targetPosition.x + targetWidth / 2;
  const targetCenterY = targetPosition.y + targetHeight / 2;

  // Calculate direction from source to target
  const dx = targetCenterX - sourceCenterX;
  const dy = targetCenterY - sourceCenterY;

  // Determine source position
  let sx = sourceCenterX;
  let sy = sourceCenterY;
  let sourcePos = Position.Top;

  if (Math.abs(dx) > Math.abs(dy)) {
    // Horizontal connection
    sx = dx > 0 ? sourcePosition.x + sourceWidth : sourcePosition.x;
    sy = sourceCenterY;
    sourcePos = dx > 0 ? Position.Right : Position.Left;
  } else {
    // Vertical connection
    sx = sourceCenterX;
    sy = dy > 0 ? sourcePosition.y + sourceHeight : sourcePosition.y;
    sourcePos = dy > 0 ? Position.Bottom : Position.Top;
  }

  // Determine target position
  let tx = targetCenterX;
  let ty = targetCenterY;
  let targetPos = Position.Top;

  if (Math.abs(dx) > Math.abs(dy)) {
    // Horizontal connection
    tx = dx > 0 ? targetPosition.x : targetPosition.x + targetWidth;
    ty = targetCenterY;
    targetPos = dx > 0 ? Position.Left : Position.Right;
  } else {
    // Vertical connection
    tx = targetCenterX;
    ty = dy > 0 ? targetPosition.y : targetPosition.y + targetHeight;
    targetPos = dy > 0 ? Position.Top : Position.Bottom;
  }

  return { sx, sy, tx, ty, sourcePos, targetPos };
};

// Floating Edge Component
const FloatingEdge = ({
  id,
  source,
  target,
  markerEnd,
  style,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
}: any) => {
  const { getNode } = useReactFlow();
  const sourceNode = getNode(source);
  const targetNode = getNode(target);

  if (!sourceNode || !targetNode) {
    return null;
  }

  const { sx, sy, tx, ty, sourcePos, targetPos } = getEdgeParams(sourceNode, targetNode);

  const [edgePath] = getBezierPath({
    sourceX: sx,
    sourceY: sy,
    sourcePosition: sourcePos,
    targetPosition: targetPos,
    targetX: tx,
    targetY: ty,
  });

  return (
    <path
      id={id}
      className="react-flow__edge-path"
      d={edgePath}
      markerEnd={markerEnd}
      style={style}
    />
  );
};

// Floating Connection Line Component
const FloatingConnectionLine = ({
  fromX,
  fromY,
  toX,
  toY,
  fromPosition,
  toPosition,
  fromNode,
}: any) => {
  if (!fromNode) {
    return null;
  }

  // Calculate points based on source node dimensions
  const sourceWidth = fromNode.width || 0;
  const sourceHeight = fromNode.height || 0;
  const sourcePosX = fromNode.position.x;
  const sourcePosY = fromNode.position.y;
  
  // Determine source connection point based on direction
  const dx = toX - (sourcePosX + sourceWidth / 2);
  const dy = toY - (sourcePosY + sourceHeight / 2);
  
  let sx = sourcePosX + sourceWidth / 2;
  let sy = sourcePosY + sourceHeight / 2;
  
  if (Math.abs(dx) > Math.abs(dy)) {
    sx = dx > 0 ? sourcePosX + sourceWidth : sourcePosX;
  } else {
    sy = dy > 0 ? sourcePosY + sourceHeight : sourcePosY;
  }

  const [edgePath] = getBezierPath({
    sourceX: sx,
    sourceY: sy,
    sourcePosition: fromPosition,
    targetPosition: toPosition,
    targetX: toX,
    targetY: toY,
  });

  return (
    <g>
      <path
        fill="none"
        stroke="#64748b"
        strokeWidth={2}
        className="animated"
        d={edgePath}
      />
      <circle
        cx={toX}
        cy={toY}
        fill="#fff"
        r={3}
        stroke="#64748b"
        strokeWidth={2}
      />
    </g>
  );
};

const edgeTypes = {
  floating: FloatingEdge,
};

// Convert NodeMap to ReactFlow nodes and edges
const convertNodeMapToFlow = (nodeMap: NodeMap): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  
  // Use saved positions if available, otherwise generate layout
  const savedPositions = nodeMap.metadata?.editor?.positions;
  const layout = savedPositions ? savedPositions : generateLayout(nodeMap);
  
  Object.entries(nodeMap.nodes).forEach(([nodeId, node]) => {
    const position = layout[nodeId] || { x: 0, y: 0 };
    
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
    
    // Create edge for next-node (non-branch nodes)
    if (node["next-node"] && node["node-type"] !== "branch") {
      edges.push({
        id: `${nodeId}-${node["next-node"]}`,
        source: nodeId,
        target: node["next-node"],
        type: "floating",
        markerEnd: {
          type: MarkerType.ArrowClosed,
        },
        style: { stroke: "#64748b", strokeWidth: 2 },
      });
    }
    
    // Create edges for branch nodes (one per case + default)
    if (node["node-type"] === "branch" && node.props.switch) {
      const switchConfig = node.props.switch;
      // Create edge for default
      if (switchConfig.default) {
        edges.push({
          id: `${nodeId}-default-${switchConfig.default}`,
          source: nodeId,
          target: switchConfig.default,
          type: "floating",
          markerEnd: {
            type: MarkerType.ArrowClosed,
          },
          style: { stroke: "#64748b", strokeWidth: 2 },
          data: { branchCase: "default" },
        });
      }
      // Create edges for each case
      if (switchConfig.cases) {
        switchConfig.cases.forEach((caseItem: any, index: number) => {
          if (caseItem.to) {
            const caseValueStr = JSON.stringify(caseItem.value);
            edges.push({
              id: `${nodeId}-case-${caseValueStr.replace(/[^a-zA-Z0-9]/g, '-')}-${caseItem.to}`,
              source: nodeId,
              target: caseItem.to,
              type: "floating",
              markerEnd: {
                type: MarkerType.ArrowClosed,
              },
              style: { stroke: "#64748b", strokeWidth: 2 },
              data: { branchCase: caseValueStr },
            });
          }
        });
      }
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
const convertFlowToNodeMap = (
  nodes: Node[],
  edges: Edge[],
  metadata: NodeMap["metadata"],
  originalNodeMapId?: string,
  explicitFirstNode?: NodeId
): NodeMap => {
  const nodeMapNodes: Record<NodeId, NodeObject> = {};
  const edgeMap = new Map<string, string>();
  const branchEdgeMap = new Map<string, Array<{ value: any; to: NodeId }>>();
  const branchDefaultMap = new Map<string, NodeId>();
  
  // Extract node positions for editor metadata
  const positions: Record<NodeId, { x: number; y: number }> = {};
  nodes.forEach((node) => {
    if (node.position) {
      positions[node.id] = { x: node.position.x, y: node.position.y };
    }
  });
  
  // Build edge map for non-branch nodes
  // Build branch edge map for branch nodes
  edges.forEach((edge) => {
    const sourceNode = nodes.find((n) => n.id === edge.source);
    const sourceData = sourceNode?.data as CustomNodeData | undefined;
    
    if (sourceData?.nodeType === "branch") {
      // This is a branch edge
      if (edge.data?.branchCase === "default") {
        branchDefaultMap.set(edge.source, edge.target);
      } else if (edge.data?.branchCase) {
        // Parse case value from edge data
        try {
          const caseValue = JSON.parse(edge.data.branchCase);
          if (!branchEdgeMap.has(edge.source)) {
            branchEdgeMap.set(edge.source, []);
          }
          branchEdgeMap.get(edge.source)!.push({
            value: caseValue,
            to: edge.target,
          });
        } catch {
          // Invalid case value, skip
        }
      }
    } else {
      // Regular edge
      edgeMap.set(edge.source, edge.target);
    }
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
    
    // Update branch node props with cases and default from edges
    if (data.nodeType === "branch") {
      const cases = branchEdgeMap.get(node.id) || [];
      const defaultTo = branchDefaultMap.get(node.id);
      
      if (nodeObj.props && nodeObj.props.switch) {
        nodeObj.props.switch = {
          ...nodeObj.props.switch,
          cases,
          default: defaultTo || nodeObj.props.switch.default || "",
        };
      } else {
        nodeObj.props = {
          ...nodeObj.props,
          switch: {
            var: data.props.switch?.var || "",
            cases,
            default: defaultTo || "",
          },
        };
      }
    }
    
    nodeMapNodes[data.nodeId] = nodeObj;
  });
  
  // Use explicit first-node if provided, otherwise determine automatically
  let firstNodeId: NodeId;
  if (explicitFirstNode && nodes.find((n) => n.id === explicitFirstNode)) {
    firstNodeId = explicitFirstNode;
  } else {
    const allTargets = new Set(edges.map((e) => e.target));
    const firstNode = nodes.find((n) => !allTargets.has(n.id));
    firstNodeId = firstNode ? firstNode.id : nodes[0]?.id || "node-1";
  }
  
  // Create metadata with editor positions
  const nodeMapMetadata: NodeMap["metadata"] = {
    ...metadata,
    editor: {
      positions,
    },
  };
  
  return {
    "node-map-id": originalNodeMapId || metadata.title?.toLowerCase().replace(/\s+/g, "-") + "-1" || "custom-flow-1",
    "first-node": firstNodeId,
    nodes: nodeMapNodes,
    metadata: nodeMapMetadata,
  };
};

export default function EditorPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [components, setComponents] = useState<ComponentRegistry[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isMetadataEditing, setIsMetadataEditing] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null);
  const [firstNodeId, setFirstNodeId] = useState<NodeId | null>(null);
  const [originalNodeMapId, setOriginalNodeMapId] = useState<string>("");
  const [nodeMapMetadata, setNodeMapMetadata] = useState<NodeMap["metadata"]>({
    title: "New Template",
    version: "1.0.0",
    createdAt: new Date().toISOString(),
  });
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [nextNodeSearch, setNextNodeSearch] = useState("");
  const [nextNodeDropdownOpen, setNextNodeDropdownOpen] = useState(false);
  const [nextNodeHighlightIndex, setNextNodeHighlightIndex] = useState(-1);
  const [branchCaseSearches, setBranchCaseSearches] = useState<Record<string, string>>({});
  const [branchCaseDropdowns, setBranchCaseDropdowns] = useState<Record<string, boolean>>({});
  const [branchDefaultSearch, setBranchDefaultSearch] = useState("");
  const [branchDefaultDropdownOpen, setBranchDefaultDropdownOpen] = useState(false);
  const [showDataTable, setShowDataTable] = useState(false);
  const reactFlowInstanceRef = React.useRef<any>(null);
  
  // Track selected nodes for auto arrange button
  const selectedNodeIds = useMemo(() => {
    return nodes.filter((n) => n.selected).map((n) => n.id);
  }, [nodes]);


  // Fetch templates and components on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [templatesRes, componentsRes] = await Promise.all([
          fetch("/api/templates"),
          fetch("/api/components"),
        ]);
        
        if (templatesRes.ok) {
          const templatesData = await templatesRes.json();
          setTemplates(templatesData);
          if (templatesData.length > 0 && !selectedTemplate) {
            setSelectedTemplate(templatesData[0].id);
          }
        }
        
        if (componentsRes.ok) {
          const componentsData = await componentsRes.json();
          setComponents(componentsData);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setTemplatesLoading(false);
      }
    };

    fetchData();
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
        setOriginalNodeMapId(template["node-map-id"]);
        setFirstNodeId(template["first-node"]);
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

  // Update first node when nodes/edges change
  useEffect(() => {
    if (nodes.length === 0) {
      setFirstNodeId(null);
      return;
    }
    
    const allTargets = new Set(edges.map((e) => e.target));
    const firstNode = nodes.find((n) => !allTargets.has(n.id));
    setFirstNodeId(firstNode ? firstNode.id : nodes[0]?.id || null);
  }, [nodes, edges]);

  // Sync nextNodeSearch with selected nextNode value
  useEffect(() => {
    if (selectedNode) {
      const data = selectedNode.data as CustomNodeData;
      const currentNextNode = data.nextNode;
      if (currentNextNode) {
        const node = nodes.find((n) => n.id === currentNextNode);
        if (node) {
          const nodeData = node.data as CustomNodeData;
          const displayText = node.id + (nodeData.metadata?.label ? ` - ${nodeData.metadata.label}` : "");
          setNextNodeSearch(displayText);
        } else {
          setNextNodeSearch("");
        }
      } else {
        setNextNodeSearch("");
      }
      setNextNodeDropdownOpen(false);
      setNextNodeHighlightIndex(-1);
    }
  }, [selectedNode?.id, selectedNode?.data, nodes]);

  // Reset search when selectedNode changes
  useEffect(() => {
    setNextNodeSearch("");
    setNextNodeDropdownOpen(false);
    setNextNodeHighlightIndex(-1);
  }, [selectedNode?.id]);

  // Initialize branch case searches when branch node is selected
  useEffect(() => {
    if (selectedNode) {
      const data = selectedNode.data as CustomNodeData;
      if (data.nodeType === "branch") {
        const switchConfig = data.props.switch || { var: "", cases: [], default: "" };
        const cases = switchConfig.cases || [];
        const branchEdges = edges.filter(e => e.source === selectedNode.id);
        
        // Helper to get node display text
        const getNodeDisplayText = (nodeId: string) => {
          const node = nodes.find((n) => n.id === nodeId);
          if (!node) return nodeId;
          const nodeData = node.data as CustomNodeData;
          return nodeId + (nodeData.metadata?.label ? ` - ${nodeData.metadata.label}` : "");
        };
        
        // Initialize default search
        const defaultEdge = branchEdges.find(e => e.data?.branchCase === "default");
        if (defaultEdge) {
          setBranchDefaultSearch(getNodeDisplayText(defaultEdge.target));
        } else if (switchConfig.default) {
          setBranchDefaultSearch(getNodeDisplayText(switchConfig.default));
        } else {
          setBranchDefaultSearch("");
        }
        
        // Initialize case searches
        const newSearches: Record<string, string> = {};
        cases.forEach((caseItem: any, index: number) => {
          if (caseItem.to) {
            const edge = branchEdges.find(e => 
              e.data?.branchCase === JSON.stringify(caseItem.value)
            );
            if (edge) {
              newSearches[`case-${index}`] = getNodeDisplayText(edge.target);
            } else {
              newSearches[`case-${index}`] = getNodeDisplayText(caseItem.to);
            }
          }
        });
        setBranchCaseSearches(newSearches);
      } else {
        // Clear branch searches when not a branch node
        setBranchDefaultSearch("");
        setBranchCaseSearches({});
      }
    } else {
      // Clear branch searches when no node selected
      setBranchDefaultSearch("");
      setBranchCaseSearches({});
    }
  }, [selectedNode?.id, selectedNode?.data, edges, nodes]);

  // Handle edge connections
  const onConnect = useCallback(
    (params: Edge | Connection) => {
      const source = params.source;
      const target = params.target;
      
      // Validate source and target are strings
      if (!source || !target) {
        return;
      }
      
      const sourceNode = nodes.find((n) => n.id === source);
      const sourceData = sourceNode?.data as CustomNodeData | undefined;
      
      // Handle branch nodes differently - allow multiple edges
      if (sourceData?.nodeType === "branch") {
        // For branch nodes, we'll create edges but they'll be managed through the branch UI
        // We'll need to add a case or update default through the UI
        // For now, create a temporary edge that will be properly configured in the UI
        const newEdge: Edge = {
          ...params,
          id: `${source}-temp-${Date.now()}`,
          source,
          target,
          type: "floating",
          animated: true,
          markerEnd: {
            type: MarkerType.ArrowClosed,
          },
          style: { stroke: "#64748b", strokeWidth: 2 },
          data: { branchCase: "default" }, // Default to default case, can be changed in UI
        };
        
        setEdges((eds) => [...eds, newEdge]);
      } else {
        // Non-branch nodes: remove any existing edges from the same source (since next node can only be single)
        setEdges((eds) => {
          const filteredEdges = eds.filter((edge) => edge.source !== source);
          
          // Add the new edge
          const newEdge: Edge = {
            ...params,
            id: `${source}-${target}`,
            source,
            target,
            type: "floating",
            animated: true,
            markerEnd: {
              type: MarkerType.ArrowClosed,
            },
            style: { stroke: "#64748b", strokeWidth: 2 },
          };
          
          return [...filteredEdges, newEdge];
        });
        
        // Update the source node's nextNode data
        setNodes((nds) =>
          nds.map((node) =>
            node.id === source
              ? { ...node, data: { ...node.data, nextNode: target } }
              : node
          )
        );
        
        // Update selectedNode if it's the source node
        if (selectedNode && selectedNode.id === source) {
          setSelectedNode({
            ...selectedNode,
            data: { ...selectedNode.data, nextNode: target },
          });
        }
      }
    },
    [setEdges, setNodes, selectedNode, nodes]
  );

  // Handle edge deletion
  const onEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      setEdges((eds) => eds.filter((edge) => !deleted.some((d) => edge.id === d.id)));
      
      // Handle branch edge deletion - remove case or default
      deleted.forEach((edge) => {
        const sourceNode = nodes.find((n) => n.id === edge.source);
        const sourceData = sourceNode?.data as CustomNodeData | undefined;
        
        if (sourceData?.nodeType === "branch" && edge.data?.branchCase) {
          const switchConfig = sourceData.props.switch || { var: "", cases: [], default: "" };
          
          if (edge.data.branchCase === "default") {
            // Remove default
            setNodes((nds) =>
              nds.map((node) =>
                node.id === edge.source
                  ? {
                      ...node,
                      data: {
                        ...node.data,
                        props: {
                          ...(node.data as CustomNodeData).props,
                          switch: {
                            ...switchConfig,
                            default: "",
                          },
                        },
                      },
                    }
                  : node
              )
            );
            setBranchDefaultSearch("");
          } else {
            // Remove case
            try {
              const caseValue = JSON.parse(edge.data.branchCase);
              const newCases = switchConfig.cases.filter((caseItem: any) => 
                !(JSON.stringify(caseItem.value) === edge.data.branchCase)
              );
              
              setNodes((nds) =>
                nds.map((node) =>
                  node.id === edge.source
                    ? {
                        ...node,
                        data: {
                          ...node.data,
                          props: {
                            ...(node.data as CustomNodeData).props,
                            switch: {
                              ...switchConfig,
                              cases: newCases,
                            },
                          },
                        },
                      }
                    : node
                )
              );
            } catch {
              // Invalid case value, ignore
            }
          }
        }
      });
      
      // Clear nextNode for source nodes whose edges were deleted (non-branch)
      const sourceNodesToUpdate = new Set(
        deleted
          .filter((edge) => {
            const sourceNode = nodes.find((n) => n.id === edge.source);
            const sourceData = sourceNode?.data as CustomNodeData | undefined;
            return sourceData?.nodeType !== "branch";
          })
          .map((edge) => edge.source)
      );
      
      setNodes((nds) =>
        nds.map((node) =>
          sourceNodesToUpdate.has(node.id)
            ? { ...node, data: { ...node.data, nextNode: undefined } }
            : node
        )
      );
      
      // Update selectedNode if its edge was deleted
      if (selectedNode && sourceNodesToUpdate.has(selectedNode.id)) {
        setSelectedNode({
          ...selectedNode,
          data: { ...selectedNode.data, nextNode: undefined },
        });
      }
      
      setSelectedEdge(null);
    },
    [setEdges, setNodes, selectedNode, nodes]
  );

  // Handle edge click
  const onEdgeClick = useCallback((event: React.MouseEvent, edge: Edge) => {
    setSelectedEdge(edge);
    setSelectedNode(null);
    setIsEditing(false);
  }, []);

  // Handle node selection
  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    // Shift-click for multi-select
    if (event.shiftKey) {
      // Toggle selection state
      setNodes((nds) =>
        nds.map((n) =>
          n.id === node.id ? { ...n, selected: !n.selected } : n
        )
      );
    }
    // Always update selectedNode for editing panel
    setSelectedNode(node);
    setSelectedEdge(null);
    setIsEditing(true);
  }, [setNodes]);

  // Handle pane click to deselect
  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
    setIsEditing(false);
  }, []);

  // Update node data
  const updateNodeData = useCallback((updates: Partial<CustomNodeData>) => {
    if (!selectedNode) return;
    
    setNodes((nds) =>
      nds.map((node) =>
        node.id === selectedNode.id
          ? { ...node, data: { ...node.data, ...updates } }
          : node
      )
    );
    
    setSelectedNode({ ...selectedNode, data: { ...selectedNode.data, ...updates } });
  }, [selectedNode, setNodes]);

  // Delete node
  const deleteNode = useCallback(() => {
    if (!selectedNode) return;
    
    setNodes((nds) => nds.filter((node) => node.id !== selectedNode.id));
    setEdges((eds) => eds.filter((edge) => edge.source !== selectedNode.id && edge.target !== selectedNode.id));
    setIsEditing(false);
    setSelectedNode(null);
  }, [selectedNode, setNodes, setEdges]);

  // Keyboard shortcut for deleting edges/nodes
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.key === "Delete" || event.key === "Backspace") && !event.target) {
        if (selectedEdge) {
          setEdges((eds) => eds.filter((edge) => edge.id !== selectedEdge.id));
          
          // Clear nextNode for the source node
          setNodes((nds) =>
            nds.map((node) =>
              node.id === selectedEdge.source
                ? { ...node, data: { ...node.data, nextNode: undefined } }
                : node
            )
          );
          
          // Update selectedNode if it's the source node
          if (selectedNode && selectedNode.id === selectedEdge.source) {
            setSelectedNode({
              ...selectedNode,
              data: { ...selectedNode.data, nextNode: undefined },
            });
          }
          
          setSelectedEdge(null);
        } else if (selectedNode) {
          deleteNode();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedEdge, selectedNode, setEdges, setNodes, deleteNode]);

  // Add new node
  const addNode = useCallback(() => {
    const newNodeId = `node-${Date.now()}`;
    const newNode: Node = {
      id: newNodeId,
      type: "customNode",
      position: { x: Math.random() * 400 + 100, y: Math.random() * 400 + 100 },
      data: {
        nodeId: newNodeId,
        nodeType: "display",
        component: "text-simple",
        componentVersion: "1.0.0",
        props: {},
        metadata: {},
      },
    };
    
    setNodes((nds) => [...nds, newNode]);
    setSelectedNode(newNode);
    setIsEditing(true);
  }, [setNodes]);

  // Validate node map
  const validateNodeMap = useCallback((nodeMap: NodeMap): string[] => {
    const errors: string[] = [];

    // Check for empty nodes
    if (Object.keys(nodeMap.nodes).length === 0) {
      errors.push("Template must have at least one node");
    }

    // Check for first-node validity
    if (!nodeMap["first-node"]) {
      errors.push("Template must have a first-node");
    } else if (!nodeMap.nodes[nodeMap["first-node"]]) {
      errors.push(`First node "${nodeMap["first-node"]}" does not exist in nodes`);
    }

    // Check for duplicate node IDs
    const nodeIds = Object.keys(nodeMap.nodes);
    const duplicates = nodeIds.filter((id, index) => nodeIds.indexOf(id) !== index);
    if (duplicates.length > 0) {
      errors.push(`Duplicate node IDs found: ${duplicates.join(", ")}`);
    }

    // Check each node has required fields
    Object.entries(nodeMap.nodes).forEach(([nodeId, node]) => {
      if (!node["node-id"]) {
        errors.push(`Node "${nodeId}" is missing node-id`);
      }
      if (!node["node-type"]) {
        errors.push(`Node "${nodeId}" is missing node-type`);
      }
      if (!node.component) {
        errors.push(`Node "${nodeId}" is missing component`);
      }
      if (!node["component-version"]) {
        errors.push(`Node "${nodeId}" is missing component-version`);
      }
      if (nodeId !== node["node-id"]) {
        errors.push(`Node key "${nodeId}" does not match node-id "${node["node-id"]}"`);
      }
    });

    // Check for orphaned nodes (nodes with no incoming edges that aren't first-node)
    const allTargets = new Set(
      Object.values(nodeMap.nodes)
        .map((n) => n["next-node"])
        .filter((id): id is NodeId => !!id)
    );
    Object.keys(nodeMap.nodes).forEach((nodeId) => {
      if (nodeId !== nodeMap["first-node"] && !allTargets.has(nodeId)) {
        // This is just a warning, not an error - orphaned nodes are allowed
      }
    });

    return errors;
  }, []);

  // Save template
  const saveTemplate = useCallback(async () => {
    if (!selectedTemplate) return;
    
    setSaving(true);
    setValidationErrors([]);
    
    try {
      const nodeMap = convertFlowToNodeMap(
        nodes,
        edges,
        nodeMapMetadata,
        originalNodeMapId,
        firstNodeId || undefined
      );
      
      // Validate before saving
      const errors = validateNodeMap(nodeMap);
      if (errors.length > 0) {
        setValidationErrors(errors);
        alert(`Validation errors:\n${errors.join("\n")}`);
        setSaving(false);
        return;
      }

      const response = await fetch(`/api/templates/${selectedTemplate}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nodeMap),
      });
      
      if (response.ok) {
        setValidationErrors([]);
        alert("Template saved successfully!");
      } else {
        const error = await response.json();
        alert(`Failed to save: ${error.error}`);
      }
    } catch (error) {
      console.error("Error saving template:", error);
      alert("Failed to save template");
    } finally {
      setSaving(false);
    }
  }, [selectedTemplate, nodes, edges, nodeMapMetadata, originalNodeMapId, firstNodeId, validateNodeMap]);

  // Export as JSON
  const exportAsJSON = useCallback(() => {
    const nodeMap = convertFlowToNodeMap(nodes, edges, nodeMapMetadata, originalNodeMapId, firstNodeId || undefined);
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
  }, [nodes, edges, nodeMapMetadata, originalNodeMapId, firstNodeId]);

  // Auto-arrange nodes
  const autoArrangeNodes = useCallback((nodeIdsToArrange: NodeId[]) => {
    if (nodeIdsToArrange.length === 0) return;

    // Build adjacency map
    const adjacencyMap = new Map<NodeId, NodeId[]>();
    const inDegreeMap = new Map<NodeId, number>();
    
    // Initialize all nodes
    nodeIdsToArrange.forEach((nodeId) => {
      adjacencyMap.set(nodeId, []);
      inDegreeMap.set(nodeId, 0);
    });

    // Build graph from edges and node connections
    const targetNodes = new Set(nodeIdsToArrange);
    edges.forEach((edge) => {
      if (targetNodes.has(edge.source) && targetNodes.has(edge.target)) {
        const neighbors = adjacencyMap.get(edge.source) || [];
        neighbors.push(edge.target);
        adjacencyMap.set(edge.source, neighbors);
        inDegreeMap.set(edge.target, (inDegreeMap.get(edge.target) || 0) + 1);
      }
    });

    // Also check next-node connections
    nodes.forEach((node) => {
      if (targetNodes.has(node.id)) {
        const data = node.data as CustomNodeData;
        if (data.nextNode && targetNodes.has(data.nextNode) && data.nodeType !== "branch") {
          const neighbors = adjacencyMap.get(node.id) || [];
          if (!neighbors.includes(data.nextNode)) {
            neighbors.push(data.nextNode);
            adjacencyMap.set(node.id, neighbors);
            inDegreeMap.set(data.nextNode, (inDegreeMap.get(data.nextNode) || 0) + 1);
          }
        }
        
        // Handle branch nodes
        if (data.nodeType === "branch" && data.props.switch) {
          const switchConfig = data.props.switch;
          if (switchConfig.cases) {
            switchConfig.cases.forEach((caseItem: any) => {
              if (caseItem.to && targetNodes.has(caseItem.to)) {
                const neighbors = adjacencyMap.get(node.id) || [];
                if (!neighbors.includes(caseItem.to)) {
                  neighbors.push(caseItem.to);
                  adjacencyMap.set(node.id, neighbors);
                  inDegreeMap.set(caseItem.to, (inDegreeMap.get(caseItem.to) || 0) + 1);
                }
              }
            });
          }
          if (switchConfig.default && targetNodes.has(switchConfig.default)) {
            const neighbors = adjacencyMap.get(node.id) || [];
            if (!neighbors.includes(switchConfig.default)) {
              neighbors.push(switchConfig.default);
              adjacencyMap.set(node.id, neighbors);
              inDegreeMap.set(switchConfig.default, (inDegreeMap.get(switchConfig.default) || 0) + 1);
            }
          }
        }
      }
    });

    // Find root nodes (nodes with no incoming edges in the selection)
    const rootNodes = nodeIdsToArrange.filter((nodeId) => {
      const inDegree = inDegreeMap.get(nodeId) || 0;
      // Also check if it's the first node or has no incoming edges from selected nodes
      return inDegree === 0 || nodeId === firstNodeId;
    });

    // If no root found, use first node in selection or first node overall
    const startNode = rootNodes[0] || (firstNodeId && targetNodes.has(firstNodeId) ? firstNodeId : nodeIdsToArrange[0]);

    // Calculate levels using BFS
    const levelMap = new Map<NodeId, number>();
    const queue: { nodeId: NodeId; level: number }[] = [{ nodeId: startNode, level: 0 }];
    const visited = new Set<NodeId>();
    visited.add(startNode);
    levelMap.set(startNode, 0);

    while (queue.length > 0) {
      const { nodeId, level } = queue.shift()!;
      const neighbors = adjacencyMap.get(nodeId) || [];
      
      neighbors.forEach((neighborId) => {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          levelMap.set(neighborId, level + 1);
          queue.push({ nodeId: neighborId, level: level + 1 });
        } else {
          // If already visited, update level if this path is longer
          const currentLevel = levelMap.get(neighborId) || 0;
          if (level + 1 > currentLevel) {
            levelMap.set(neighborId, level + 1);
          }
        }
      });
    }

    // Assign levels to unvisited nodes (orphaned)
    const maxLevel = levelMap.size > 0 ? Math.max(...Array.from(levelMap.values())) : -1;
    nodeIdsToArrange.forEach((nodeId) => {
      if (!levelMap.has(nodeId)) {
        levelMap.set(nodeId, maxLevel + 1);
      }
    });

    // Group nodes by level
    const levelGroups = new Map<number, NodeId[]>();
    levelMap.forEach((level, nodeId) => {
      if (!levelGroups.has(level)) {
        levelGroups.set(level, []);
      }
      levelGroups.get(level)!.push(nodeId);
    });

    // Calculate positions
    const VERTICAL_GAP = 50; // Gap between nodes
    const HORIZONTAL_SPACING = 300;
    const START_X = 250;
    const START_Y = 50;

    const newPositions = new Map<NodeId, { x: number; y: number }>();

    // Sort levels
    const sortedLevels = Array.from(levelGroups.keys()).sort((a, b) => a - b);

    // Track cumulative Y position based on node heights
    let currentY = START_Y;

    sortedLevels.forEach((level) => {
      const nodesInLevel = levelGroups.get(level) || [];
      
      // Find the maximum height of nodes in this level
      let maxHeightInLevel = 0;
      nodesInLevel.forEach((nodeId) => {
        const node = nodes.find((n) => n.id === nodeId);
        if (node) {
          const nodeHeight = node.height || 150; // Default height if not available
          maxHeightInLevel = Math.max(maxHeightInLevel, nodeHeight);
        }
      });
      
      // Calculate horizontal positions with even distribution
      const nodeCount = nodesInLevel.length;
      const totalWidth = (nodeCount - 1) * HORIZONTAL_SPACING;
      const startX = START_X - totalWidth / 2;

      nodesInLevel.forEach((nodeId, index) => {
        newPositions.set(nodeId, {
          x: startX + index * HORIZONTAL_SPACING,
          y: currentY,
        });
      });
      
      // Move to next level: current Y + max height in this level + gap
      currentY += maxHeightInLevel + VERTICAL_GAP;
    });

    // Update node positions
    setNodes((nds) =>
      nds.map((node) => {
        const newPos = newPositions.get(node.id);
        if (newPos) {
          return {
            ...node,
            position: newPos,
          };
        }
        return node;
      })
    );

  }, [nodes, edges, firstNodeId, setNodes]);

  // Get components for a node type
  const getComponentsForNodeType = useCallback((nodeType: NodeType) => {
    return components.filter((c) => c["node-types"].includes(nodeType));
  }, [components]);

  // Analyze data-ids: created by and read by which nodes
  const analyzeDataIds = useMemo(() => {
    const dataMap = new Map<string, { createdBy: NodeId; readBy: Set<NodeId> }>();
    
    // First pass: find all nodes that create data
    nodes.forEach((node) => {
      const data = node.data as CustomNodeData;
      if (data.writeDataId) {
        dataMap.set(data.writeDataId, {
          createdBy: data.nodeId,
          readBy: new Set(),
        });
      }
    });
    
    // Second pass: find all nodes that read data
    nodes.forEach((node) => {
      const data = node.data as CustomNodeData;
      const readDataIds = extractDataIds(data.props);
      
      readDataIds.forEach((dataId) => {
        if (dataMap.has(dataId)) {
          dataMap.get(dataId)!.readBy.add(data.nodeId);
        } else {
          // Data-id is read but never created (orphaned reference)
          dataMap.set(dataId, {
            createdBy: "" as NodeId,
            readBy: new Set([data.nodeId]),
          });
        }
      });
    });
    
    // Build node order map by traversing graph from first node (BFS)
    const nodeOrderMap = new Map<NodeId, number>();
    let orderCounter = 0;
    const visited = new Set<NodeId>();
    const queue: NodeId[] = [];
    
    // Start from first node
    if (firstNodeId) {
      queue.push(firstNodeId);
      visited.add(firstNodeId);
    }
    
    // BFS traversal
    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      nodeOrderMap.set(nodeId, orderCounter++);
      
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) continue;
      
      const data = node.data as CustomNodeData;
      const nextNodes: NodeId[] = [];
      
      // Follow next-node for regular nodes
      if (data.nextNode && data.nodeType !== "branch") {
        nextNodes.push(data.nextNode);
      }
      
      // For branch nodes, follow all cases and default
      if (data.nodeType === "branch" && data.props.switch) {
        const switchConfig = data.props.switch;
        if (switchConfig.cases) {
          switchConfig.cases.forEach((caseItem: any) => {
            if (caseItem.to) {
              nextNodes.push(caseItem.to);
            }
          });
        }
        if (switchConfig.default) {
          nextNodes.push(switchConfig.default);
        }
      }
      
      // Add unvisited next nodes to queue
      nextNodes.forEach((nextId) => {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      });
    }
    
    // For nodes not in the main flow (orphaned), assign them a high order number
    nodes.forEach((node) => {
      if (!nodeOrderMap.has(node.id)) {
        nodeOrderMap.set(node.id, 9999 + orderCounter++);
      }
    });
    
    // Convert to array and sort by node order (when created)
    const result = Array.from(dataMap.entries()).map(([dataId, info]) => ({
      dataId,
      createdBy: info.createdBy,
      readBy: Array.from(info.readBy),
      createdByOrder: nodeOrderMap.get(info.createdBy) ?? 99999,
    }));
    
    // Sort by creation order, then by data ID name as tiebreaker
    return result.sort((a, b) => {
      if (a.createdByOrder !== b.createdByOrder) {
        return a.createdByOrder - b.createdByOrder;
      }
      return a.dataId.localeCompare(b.dataId);
    });
  }, [nodes, firstNodeId]);

  // Render props editor based on schema
  const renderPropsEditor = (props: Record<string, any>, schema: any, onChange: (props: Record<string, any>) => void) => {
    if (!schema || !schema.properties) {
      return (
        <div className="text-sm text-gray-500 italic">
          No schema available. Edit as JSON below.
        </div>
      );
    }

    const updateProp = (key: string, value: any) => {
      onChange({ ...props, [key]: value });
    };

    return (
      <div className="space-y-3">
        {Object.entries(schema.properties).map(([key, prop]: [string, any]) => {
          const isRequired = schema.required?.includes(key);
          const value = props[key] ?? prop.default ?? "";

          if (prop.type === "string") {
            return (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={typeof value === "string" ? value : JSON.stringify(value)}
                  onChange={(e) => updateProp(key, e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                  rows={3}
                />
                {prop.description && (
                  <p className="text-xs text-gray-500 mt-1">{prop.description}</p>
                )}
              </div>
            );
          } else if (prop.type === "number" || prop.type === "integer") {
            return (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateProp(key, prop.type === "integer" ? parseInt(e.target.value) : parseFloat(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                />
              </div>
            );
          } else if (prop.type === "boolean") {
            return (
              <div key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={value === true}
                  onChange={(e) => updateProp(key, e.target.checked)}
                  className="w-4 h-4"
                />
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
              </div>
            );
          } else if (prop.type === "array") {
            return (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={JSON.stringify(value, null, 2)}
                  onChange={(e) => {
                    try {
                      updateProp(key, JSON.parse(e.target.value));
                    } catch {
                      // Invalid JSON, ignore
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm font-mono"
                  rows={4}
                />
              </div>
            );
          } else if (prop.type === "object") {
            return (
              <div key={key}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {key} {isRequired && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={JSON.stringify(value, null, 2)}
                  onChange={(e) => {
                    try {
                      updateProp(key, JSON.parse(e.target.value));
                    } catch {
                      // Invalid JSON, ignore
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm font-mono"
                  rows={6}
                />
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  };

  // Check if in development mode
  if (process.env.NODE_ENV === "production") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-black">
        <div className="text-center">
          <h1 className="text-2xl text-gray-900 dark:text-gray-100 mb-4">
            Editor Not Available
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            The Node Map Editor is only available in development mode.
          </p>
        </div>
      </div>
    );
  }

  const selectedComponent = components.find(
    (c) => c["component-id"] === (selectedNode?.data as CustomNodeData)?.component &&
           c.version === (selectedNode?.data as CustomNodeData)?.componentVersion
  );
  const nodeData = selectedNode?.data as CustomNodeData | undefined;

  return (
    <div className="h-screen w-screen bg-gray-50 dark:bg-black font-inter">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 shadow-sm font-inter">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl text-gray-900 dark:text-gray-100">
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
            <button
              onClick={() => setIsMetadataEditing(true)}
              className="px-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              Edit Metadata
            </button>
            <button
              onClick={() => setShowDataTable(true)}
              className="px-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              Data IDs
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={addNode}
              className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors text-sm font-medium"
            >
              Add Node
            </button>
            <button
              onClick={saveTemplate}
              disabled={saving || !selectedTemplate}
              className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={exportAsJSON}
              className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors text-sm font-medium"
            >
              Export JSON
            </button>
          </div>
        </div>
      </div>

      {/* ReactFlow Canvas */}
      <div className="h-full w-full pt-14">
        {nodes.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                No Nodes
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Click "Add Node" to create your first node
              </p>
              <button
                onClick={addNode}
                className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors"
              >
                Add First Node
              </button>
            </div>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes.map((node) => ({
              ...node,
              style: {
                ...node.style,
                border: node.selected ? "3px solid #3b82f6" : undefined,
              },
            }))}
            edges={edges.map((edge) => ({
              ...edge,
              selected: edge.id === selectedEdge?.id,
            }))}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onEdgesDelete={onEdgesDelete}
            onEdgeClick={onEdgeClick}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionLineComponent={FloatingConnectionLine}
            fitView
            deleteKeyCode={["Delete", "Backspace"]}
            multiSelectionKeyCode={["Shift"]}
            selectionOnDrag={true}
            panOnScroll={true}
            zoomOnScroll={false}
            panOnDrag={false}
            zoomOnPinch={true}
            nodesDraggable={true}
            nodesConnectable={true}
            elementsSelectable={true}
            onInit={(instance) => {
              reactFlowInstanceRef.current = instance;
            }}
            minZoom={0.033}
            maxZoom={2}
            onWheel={(event) => {
              // Cmd/Ctrl + scroll = zoom
              if (event.metaKey || event.ctrlKey) {
                event.preventDefault();
                const delta = event.deltaY > 0 ? -0.1 : 0.1;
                const instance = reactFlowInstanceRef.current;
                if (instance) {
                  const currentZoom = instance.getZoom();
                  const newZoom = Math.max(0.033, Math.min(2, currentZoom + delta));
                  instance.zoomTo(newZoom);
                }
              }
              // Regular scroll = pan (handled by panOnScroll)
            }}
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        )}
      </div>

      {/* Auto Arrange Button */}
      {selectedNodeIds.length > 0 && (
        <div className="absolute bottom-4 left-4 z-10">
          <button
            onClick={() => autoArrangeNodes(selectedNodeIds)}
            className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-md shadow-lg text-sm font-medium transition-colors font-inter"
          >
            Auto Arrange ({selectedNodeIds.length} node{selectedNodeIds.length !== 1 ? 's' : ''})
          </button>
        </div>
      )}

      {/* Selected Edge Panel */}
      {selectedEdge && !isEditing && (
        <div className="absolute top-16 right-4 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-20 p-4 font-inter">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Edge Connection
            </h2>
            <button
              onClick={() => setSelectedEdge(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="space-y-2 text-sm">
            <div>
              <span className="font-medium text-gray-700 dark:text-gray-300">From:</span>{" "}
              <span className="font-mono text-gray-900 dark:text-gray-100">{selectedEdge.source}</span>
            </div>
            <div>
              <span className="font-medium text-gray-700 dark:text-gray-300">To:</span>{" "}
              <span className="font-mono text-gray-900 dark:text-gray-100">{selectedEdge.target}</span>
            </div>
            <button
              onClick={() => {
                setEdges((eds) => eds.filter((edge) => edge.id !== selectedEdge.id));
                
                // Clear nextNode for the source node
                setNodes((nds) =>
                  nds.map((node) =>
                    node.id === selectedEdge.source
                      ? { ...node, data: { ...node.data, nextNode: undefined } }
                      : node
                  )
                );
                
                // Update selectedNode if it's the source node
                if (selectedNode && selectedNode.id === selectedEdge.source) {
                  setSelectedNode({
                    ...selectedNode,
                    data: { ...selectedNode.data, nextNode: undefined },
                  });
                }
                
                setSelectedEdge(null);
              }}
              className="w-full mt-4 px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors text-sm font-medium"
            >
              Delete Connection
            </button>
            <p className="text-xs text-gray-500 mt-2">
              Press Delete or Backspace to remove
            </p>
          </div>
        </div>
      )}

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="absolute bottom-4 right-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg shadow-lg z-10 p-4 max-w-md font-inter">
          <h3 className="text-sm font-semibold text-red-900 dark:text-red-100 mb-2">
            Validation Errors
          </h3>
          <ul className="list-disc list-inside space-y-1 text-xs text-red-800 dark:text-red-200">
            {validationErrors.map((error, idx) => (
              <li key={idx}>{error}</li>
            ))}
          </ul>
          <button
            onClick={() => setValidationErrors([])}
            className="mt-2 text-xs text-red-600 dark:text-red-400 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Metadata Edit Panel */}
      {isMetadataEditing && (
        <div className="absolute top-16 left-4 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-20 p-4 font-inter">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Template Metadata
            </h2>
            <button
              onClick={() => setIsMetadataEditing(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Title
              </label>
              <input
                type="text"
                value={nodeMapMetadata.title || ""}
                onChange={(e) => setNodeMapMetadata({ ...nodeMapMetadata, title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Version
              </label>
              <input
                type="text"
                value={nodeMapMetadata.version}
                onChange={(e) => setNodeMapMetadata({ ...nodeMapMetadata, version: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>
        </div>
      )}

      {/* Node Edit Panel */}
      {isEditing && selectedNode && nodeData && (
        <div className="absolute top-16 right-4 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-20 p-4 max-h-[calc(100vh-80px)] overflow-y-auto font-inter">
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
          
          <div className="space-y-4">
            {/* Node ID */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Node ID
              </label>
              <input
                type="text"
                value={nodeData.nodeId}
                onChange={(e) => {
                  const newId = e.target.value;
                  
                  // Check for duplicate
                  const isDuplicate = nodes.some((n) => n.id === newId && n.id !== selectedNode.id);
                  if (isDuplicate) {
                    alert(`Node ID "${newId}" already exists`);
                    return;
                  }
                  
                  // Update node ID in all places
                  setNodes((nds) =>
                    nds.map((node) =>
                      node.id === selectedNode.id
                        ? { ...node, id: newId, data: { ...node.data, nodeId: newId } }
                        : node
                    )
                  );
                  
                  // Update edges
                  setEdges((eds) =>
                    eds.map((edge) => ({
                      ...edge,
                      id: edge.id.replace(selectedNode.id, newId),
                      source: edge.source === selectedNode.id ? newId : edge.source,
                      target: edge.target === selectedNode.id ? newId : edge.target,
                    }))
                  );
                  
                  // Update first node if needed
                  if (firstNodeId === selectedNode.id) {
                    setFirstNodeId(newId);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>

            {/* First Node Toggle */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={firstNodeId === nodeData.nodeId}
                onChange={(e) => {
                  if (e.target.checked) {
                    setFirstNodeId(nodeData.nodeId);
                  }
                }}
                className="w-4 h-4"
              />
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Set as First Node
              </label>
            </div>

            {/* Node Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Node Type
              </label>
              <select
                value={nodeData.nodeType}
                onChange={(e) => {
                  const newType = e.target.value as NodeType;
                  updateNodeData({ nodeType: newType });
                  // Reset component to first available for this type
                  const availableComponents = getComponentsForNodeType(newType);
                  if (availableComponents.length > 0) {
                    updateNodeData({
                      component: availableComponents[0]["component-id"],
                      componentVersion: availableComponents[0].version,
                    });
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="display">Display</option>
                <option value="input">Input</option>
                <option value="ai">AI</option>
                <option value="page">Page</option>
                <option value="branch">Branch</option>
              </select>
            </div>

            {/* Component */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Component
              </label>
              <select
                value={`${nodeData.component}@${nodeData.componentVersion}`}
                onChange={(e) => {
                  const [component, version] = e.target.value.split("@");
                  updateNodeData({ component, componentVersion: version });
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                {getComponentsForNodeType(nodeData.nodeType).map((comp) => (
                  <option key={`${comp["component-id"]}@${comp.version}`} value={`${comp["component-id"]}@${comp.version}`}>
                    {comp["component-id"]}@{comp.version}
                  </option>
                ))}
              </select>
            </div>

            {/* Props Editor */}
            {selectedComponent && nodeData.nodeType !== "branch" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Properties
                </label>
                {renderPropsEditor(
                  nodeData.props || {},
                  selectedComponent.propsSchema,
                  (newProps) => updateNodeData({ props: newProps })
                )}
              </div>
            )}

            {/* Write Data ID */}
            {(nodeData.nodeType === "input" || nodeData.nodeType === "ai") && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Write Data ID
                </label>
                <input
                  type="text"
                  value={nodeData.writeDataId || ""}
                  onChange={(e) => updateNodeData({ writeDataId: e.target.value || undefined })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="e.g., name, response"
                />
              </div>
            )}

            {/* Branch Switch - Custom UI */}
            {nodeData.nodeType === "branch" && (() => {
              const switchConfig = nodeData.props.switch || { var: "", cases: [], default: "" };
              const cases = switchConfig.cases || [];
              
              // Helper to update branch switch config
              const updateBranchSwitch = (updates: Partial<typeof switchConfig>) => {
                const newSwitch = { ...switchConfig, ...updates };
                const updatedCases = updates.cases !== undefined ? updates.cases : switchConfig.cases || [];
                updateNodeData({
                  props: {
                    ...nodeData.props,
                    switch: newSwitch,
                  },
                });
                
                // Sync edges with cases
                setEdges((eds) => {
                  const branchEdges = eds.filter(e => e.source === selectedNode.id);
                  const otherEdges = eds.filter(e => e.source !== selectedNode.id);
                  
                  // Build map of case values to target nodes
                  const caseValueToTarget = new Map<string, string>();
                  updatedCases.forEach((caseItem: any) => {
                    if (caseItem.to) {
                      caseValueToTarget.set(JSON.stringify(caseItem.value), caseItem.to);
                    }
                  });
                  
                  // Keep existing edges that match current cases, update targets if needed
                  const updatedBranchEdges: Edge[] = [];
                  
                  // Process case edges
                  caseValueToTarget.forEach((target, caseValueStr) => {
                    const existingEdge = branchEdges.find(e => 
                      e.data?.branchCase === caseValueStr
                    );
                    if (existingEdge) {
                      // Update target if changed
                      if (existingEdge.target !== target) {
                        updatedBranchEdges.push({
                          ...existingEdge,
                          target,
                          id: `${selectedNode.id}-case-${caseValueStr.replace(/[^a-zA-Z0-9]/g, '-')}-${target}`,
                        });
                      } else {
                        updatedBranchEdges.push(existingEdge);
                      }
                    } else {
                      // Create new edge
                      updatedBranchEdges.push({
                        id: `${selectedNode.id}-case-${caseValueStr.replace(/[^a-zA-Z0-9]/g, '-')}-${target}`,
                        source: selectedNode.id,
                        target,
                        type: "floating",
                        markerEnd: { type: MarkerType.ArrowClosed },
                        style: { stroke: "#64748b", strokeWidth: 2 },
                        data: { branchCase: caseValueStr },
                      });
                    }
                  });
                  
                  // Process default edge
                  if (newSwitch.default) {
                    const defaultEdge = branchEdges.find(e => e.data?.branchCase === "default");
                    if (defaultEdge) {
                      if (defaultEdge.target !== newSwitch.default) {
                        updatedBranchEdges.push({
                          ...defaultEdge,
                          target: newSwitch.default,
                          id: `${selectedNode.id}-default-${newSwitch.default}`,
                        });
                      } else {
                        updatedBranchEdges.push(defaultEdge);
                      }
                    } else {
                      updatedBranchEdges.push({
                        id: `${selectedNode.id}-default-${newSwitch.default}`,
                        source: selectedNode.id,
                        target: newSwitch.default,
                        type: "floating",
                        markerEnd: { type: MarkerType.ArrowClosed },
                        style: { stroke: "#64748b", strokeWidth: 2 },
                        data: { branchCase: "default" },
                      });
                    }
                  }
                  
                  return [...otherEdges, ...updatedBranchEdges];
                });
              };
              
              // Helper to get node display text
              const getNodeDisplayText = (nodeId: string) => {
                const node = nodes.find((n) => n.id === nodeId);
                if (!node) return nodeId;
                const data = node.data as CustomNodeData;
                return nodeId + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
              };
              
              // Helper to handle case target selection
              const handleCaseTargetSelect = (caseIndex: number, targetNodeId: string | undefined) => {
                const newCases = [...cases];
                if (targetNodeId) {
                  newCases[caseIndex] = {
                    ...newCases[caseIndex],
                    to: targetNodeId,
                  };
                  updateBranchSwitch({ cases: newCases });
                  
                  // Update search state
                  const displayText = getNodeDisplayText(targetNodeId);
                  setBranchCaseSearches({ ...branchCaseSearches, [`case-${caseIndex}`]: displayText });
                }
                setBranchCaseDropdowns({ ...branchCaseDropdowns, [`case-${caseIndex}`]: false });
              };
              
              // Helper to handle default target selection
              const handleDefaultTargetSelect = (targetNodeId: string | undefined) => {
                if (targetNodeId) {
                  updateBranchSwitch({ default: targetNodeId });
                  setBranchDefaultSearch(getNodeDisplayText(targetNodeId));
                }
                setBranchDefaultDropdownOpen(false);
              };
              
              return (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Variable Path <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={switchConfig.var || ""}
                      onChange={(e) => updateBranchSwitch({ var: e.target.value })}
                      placeholder="e.g., option.last.selected"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Path to the variable value to check (e.g., "option.last.selected")
                    </p>
                  </div>
                  
                  {/* Cases */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Cases
                      </label>
                      <button
                        onClick={() => {
                          updateBranchSwitch({
                            cases: [...cases, { value: "", to: "" }],
                          });
                        }}
                        className="text-xs px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        + Add Case
                      </button>
                    </div>
                    
                    <div className="space-y-3">
                      {cases.map((caseItem: any, index: number) => {
                        const caseSearchKey = `case-${index}`;
                        const caseSearch = branchCaseSearches[caseSearchKey] || "";
                        const filteredNodes = nodes
                          .filter((n) => n.id !== selectedNode.id)
                          .filter((n) => {
                            const data = n.data as CustomNodeData;
                            const displayText = n.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                            return displayText.toLowerCase().includes(caseSearch.toLowerCase());
                          });
                        
                        return (
                          <div key={index} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-gray-50 dark:bg-gray-900/50">
                            <div className="flex items-start gap-2">
                              <div className="flex-1 space-y-2">
                                <div>
                                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                    Value
                                  </label>
                                  <input
                                    type="text"
                                    value={typeof caseItem.value === "string" ? caseItem.value : JSON.stringify(caseItem.value)}
                                    onChange={(e) => {
                                      try {
                                        const parsed = JSON.parse(e.target.value);
                                        const newCases = [...cases];
                                        newCases[index] = { ...newCases[index], value: parsed };
                                        updateBranchSwitch({ cases: newCases });
                                      } catch {
                                        // Not JSON, treat as string
                                        const newCases = [...cases];
                                        newCases[index] = { ...newCases[index], value: e.target.value };
                                        updateBranchSwitch({ cases: newCases });
                                      }
                                    }}
                                    placeholder='e.g., "option1" or 42'
                                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono"
                                  />
                                </div>
                                
                                <div className="relative">
                                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                    Target Node
                                  </label>
                                  <input
                                    type="text"
                                    value={caseSearch}
                                    onChange={(e) => {
                                      setBranchCaseSearches({ ...branchCaseSearches, [caseSearchKey]: e.target.value });
                                      setBranchCaseDropdowns({ ...branchCaseDropdowns, [caseSearchKey]: true });
                                    }}
                                    onFocus={() => setBranchCaseDropdowns({ ...branchCaseDropdowns, [caseSearchKey]: true })}
                                    onBlur={() => setTimeout(() => setBranchCaseDropdowns({ ...branchCaseDropdowns, [caseSearchKey]: false }), 200)}
                                    placeholder="Type to search..."
                                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                                  />
                                  {branchCaseDropdowns[caseSearchKey] && (
                                    <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-40 overflow-auto">
                                      {filteredNodes.length === 0 ? (
                                        <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                                          No nodes found
                                        </div>
                                      ) : (
                                        filteredNodes.map((node) => {
                                          const data = node.data as CustomNodeData;
                                          const displayText = node.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                                          return (
                                            <button
                                              key={node.id}
                                              onClick={() => handleCaseTargetSelect(index, node.id)}
                                              className="w-full text-left px-3 py-2 text-xs hover:bg-gray-100 dark:hover:bg-gray-700"
                                            >
                                              {displayText}
                                            </button>
                                          );
                                        })
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <button
                                onClick={() => {
                                  const newCases = cases.filter((_: any, i: number) => i !== index);
                                  updateBranchSwitch({ cases: newCases });
                                  // Remove edge for this case
                                  const edgeToRemove = edges.find(e =>
                                    e.source === selectedNode.id &&
                                    e.data?.branchCase === JSON.stringify(caseItem.value)
                                  );
                                  if (edgeToRemove) {
                                    setEdges((eds) => eds.filter(e => e.id !== edgeToRemove.id));
                                  }
                                }}
                                className="text-red-500 hover:text-red-700 text-sm p-1"
                                title="Remove case"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      
                      {cases.length === 0 && (
                        <div className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                          No cases added. Click "Add Case" to create one.
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Default Case */}
                  <div className="relative">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Default Node <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={branchDefaultSearch}
                      onChange={(e) => {
                        setBranchDefaultSearch(e.target.value);
                        setBranchDefaultDropdownOpen(true);
                      }}
                      onFocus={() => setBranchDefaultDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setBranchDefaultDropdownOpen(false), 200)}
                      placeholder="Type to search..."
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    />
                    {branchDefaultDropdownOpen && (
                      <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                        {nodes
                          .filter((n) => n.id !== selectedNode.id)
                          .filter((n) => {
                            const data = n.data as CustomNodeData;
                            const displayText = n.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                            return displayText.toLowerCase().includes(branchDefaultSearch.toLowerCase());
                          })
                          .length === 0 ? (
                          <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                            No nodes found
                          </div>
                        ) : (
                          nodes
                            .filter((n) => n.id !== selectedNode.id)
                            .filter((n) => {
                              const data = n.data as CustomNodeData;
                              const displayText = n.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                              return displayText.toLowerCase().includes(branchDefaultSearch.toLowerCase());
                            })
                            .map((node) => {
                              const data = node.data as CustomNodeData;
                              const displayText = node.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                              return (
                                <button
                                  key={node.id}
                                  onClick={() => handleDefaultTargetSelect(node.id)}
                                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700"
                                >
                                  {displayText}
                                </button>
                              );
                            })
                        )}
                      </div>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      Node to route to when no case matches
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Next Node - Hidden for branch nodes */}
            {nodeData.nodeType !== "branch" && (
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Next Node
                </label>
              {(() => {
                const handleNextNodeSelect = (nextNodeId: string | undefined) => {
                  updateNodeData({ nextNode: nextNodeId });
                  
                  // Update edges to reflect this connection
                  const existingEdge = edges.find(edge => edge.source === selectedNode.id);
                  
                  if (nextNodeId) {
                    const selectedNodeOption = nodes.find((n) => n.id === nextNodeId);
                    if (selectedNodeOption) {
                      const data = selectedNodeOption.data as CustomNodeData;
                      const displayText = nextNodeId + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                      setNextNodeSearch(displayText);
                    }
                    
                    if (existingEdge) {
                      // Update existing edge
                      setEdges((eds) =>
                        eds.map(edge =>
                          edge.id === existingEdge.id
                            ? { ...edge, target: nextNodeId, type: "floating" }
                            : edge
                        )
                      );
                    } else {
                      // Create new edge
                      setEdges((eds) => [
                        ...eds,
                        {
                          id: `${selectedNode.id}-${nextNodeId}`,
                          source: selectedNode.id,
                          target: nextNodeId,
                          type: "floating",
                          animated: true,
                          markerEnd: {
                            type: MarkerType.ArrowClosed,
                          },
                          style: { stroke: "#64748b", strokeWidth: 2 },
                        },
                      ]);
                    }
                  } else if (existingEdge) {
                    // Remove edge if nextNode is cleared
                    setEdges((eds) => eds.filter(edge => edge.id !== existingEdge.id));
                  }
                  
                  setNextNodeDropdownOpen(false);
                  setNextNodeHighlightIndex(-1);
                };

                const filteredNodes = nodes
                  .filter((node) => node.id !== selectedNode.id && node.data)
                  .filter((node) => {
                    const data = node.data as CustomNodeData;
                    const displayText = node.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                    return displayText.toLowerCase().includes(nextNodeSearch.toLowerCase());
                  });

                return (
                  <div className="relative">
                    <input
                      type="text"
                      value={nextNodeSearch}
                      onChange={(e) => {
                        const searchValue = e.target.value;
                        setNextNodeSearch(searchValue);
                        setNextNodeDropdownOpen(true);
                        setNextNodeHighlightIndex(-1);
                        
                        // If search is cleared, clear the nextNode
                        if (searchValue === "") {
                          handleNextNodeSelect(undefined);
                        }
                      }}
                      onFocus={() => setNextNodeDropdownOpen(true)}
                      onBlur={() => {
                        // Delay closing to allow click events
                        setTimeout(() => setNextNodeDropdownOpen(false), 200);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setNextNodeDropdownOpen(true);
                          setNextNodeHighlightIndex((prev) => 
                            prev < filteredNodes.length - 1 ? prev + 1 : prev
                          );
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setNextNodeHighlightIndex((prev) => (prev > -1 ? prev - 1 : -1));
                        } else if (e.key === "Enter") {
                          e.preventDefault();
                          if (nextNodeHighlightIndex >= 0 && filteredNodes[nextNodeHighlightIndex]) {
                            handleNextNodeSelect(filteredNodes[nextNodeHighlightIndex].id);
                          } else if (nextNodeHighlightIndex === -1) {
                            handleNextNodeSelect(undefined);
                          }
                        } else if (e.key === "Escape") {
                          setNextNodeDropdownOpen(false);
                          setNextNodeHighlightIndex(-1);
                        }
                      }}
                      placeholder="Type to search..."
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    />
                    {nextNodeDropdownOpen && (
                      <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                        {filteredNodes.length === 0 ? (
                          <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                            No nodes found
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleNextNodeSelect(undefined)}
                              className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                nextNodeHighlightIndex === -1 ? "bg-gray-100 dark:bg-gray-700" : ""
                              }`}
                            >
                              -- None --
                            </button>
                            {filteredNodes.map((node, index) => {
                              const data = node.data as CustomNodeData;
                              const displayText = node.id + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                              return (
                                <button
                                  key={node.id}
                                  onClick={() => handleNextNodeSelect(node.id)}
                                  className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                    nextNodeHighlightIndex === index ? "bg-gray-100 dark:bg-gray-700" : ""
                                  }`}
                                >
                                  {displayText}
                                </button>
                              );
                            })}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
              </div>
            )}

            {/* Metadata */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Label
              </label>
              <input
                type="text"
                value={nodeData.metadata?.label || ""}
                onChange={(e) =>
                  updateNodeData({
                    metadata: { ...nodeData.metadata, label: e.target.value || undefined },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes
              </label>
              <textarea
                value={nodeData.metadata?.notes || ""}
                onChange={(e) =>
                  updateNodeData({
                    metadata: { ...nodeData.metadata, notes: e.target.value || undefined },
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                rows={3}
              />
            </div>

            {/* Delete Button */}
            <button
              onClick={deleteNode}
              className="w-full px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors text-sm font-medium"
            >
              Delete Node
            </button>
          </div>
        </div>
      )}

      {/* Data IDs Table Modal */}
      {showDataTable && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowDataTable(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-[90vw] max-w-4xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                Data IDs Analysis
              </h2>
              <button
                onClick={() => setShowDataTable(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="overflow-auto flex-1 p-4">
              {analyzeDataIds.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  No data IDs found in this template.
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left p-3 font-semibold text-gray-900 dark:text-gray-100">Data ID</th>
                      <th className="text-left p-3 font-semibold text-gray-900 dark:text-gray-100">Created By</th>
                      <th className="text-left p-3 font-semibold text-gray-900 dark:text-gray-100">Read By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analyzeDataIds.map((item) => {
                      const getNodeDisplayText = (nodeId: NodeId) => {
                        const node = nodes.find((n) => n.id === nodeId);
                        if (!node) return nodeId;
                        const data = node.data as CustomNodeData;
                        return nodeId + (data.metadata?.label ? ` - ${data.metadata.label}` : "");
                      };
                      
                      const getNodeType = (nodeId: NodeId): NodeType | null => {
                        const node = nodes.find((n) => n.id === nodeId);
                        if (!node) return null;
                        const data = node.data as CustomNodeData;
                        return data.nodeType;
                      };
                      
                      const getNodeTypeColor = (nodeType: NodeType | null): string => {
                        if (!nodeType) return "bg-gray-400";
                        const colors = {
                          display: "bg-blue-500",
                          input: "bg-green-500",
                          ai: "bg-purple-500",
                          page: "bg-orange-500",
                          branch: "bg-yellow-500",
                        };
                        return colors[nodeType] || "bg-gray-400";
                      };
                      
                      const handleNodeClick = (nodeId: NodeId) => {
                        const instance = reactFlowInstanceRef.current;
                        if (instance) {
                          const node = instance.getNode(nodeId);
                          if (node) {
                            instance.fitView({
                              nodes: [{ id: nodeId }],
                              padding: 0.2,
                              duration: 500,
                            });
                            setSelectedNode(node);
                            setIsEditing(true);
                            setShowDataTable(false);
                          }
                        }
                      };
                      
                      return (
                        <tr key={item.dataId} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/50">
                          <td className="p-3">
                            <code className="text-sm font-mono text-gray-900 dark:text-gray-100 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                              {item.dataId}
                            </code>
                          </td>
                          <td className="p-3">
                            {item.createdBy ? (
                              <button
                                onClick={() => handleNodeClick(item.createdBy)}
                                className="text-sm text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 group"
                              >
                                <span className={`w-3 h-3 rounded-full ${getNodeTypeColor(getNodeType(item.createdBy))}`}></span>
                                <span className="group-hover:underline">
                                  {getNodeDisplayText(item.createdBy)}
                                </span>
                              </button>
                            ) : (
                              <span className="text-sm text-red-500 dark:text-red-400 italic">
                                Not created
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            {item.readBy.length > 0 ? (
                              <div className="flex flex-col gap-1">
                                {item.readBy.map((nodeId) => {
                                  const nodeType = getNodeType(nodeId);
                                  return (
                                    <button
                                      key={nodeId}
                                      onClick={() => handleNodeClick(nodeId)}
                                      className="text-sm text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 group text-left"
                                    >
                                      <span className={`w-3 h-3 rounded-full ${getNodeTypeColor(nodeType)}`}></span>
                                      <span className="group-hover:underline">
                                        {getNodeDisplayText(nodeId)}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400 dark:text-gray-500 italic">
                                Not read
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
