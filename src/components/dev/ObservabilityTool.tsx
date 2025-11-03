"use client";

import React, { useState, useEffect } from "react";
import type { SessionId, NodeMap, NodeInstanceId, ActiveBlock } from "@/lib/types";
import { useBlockHistory } from "@/lib/stores/blockHistoryStore";
import { useActionHistory } from "@/lib/stores/actionHistoryStore";
import { useAllData } from "@/lib/stores/dataKVStore";
import { useExecutionState } from "@/lib/stores/executionStateStore";

export interface ObservabilityToolProps {
  sessionId: SessionId;
  nodeMap: NodeMap | null;
  activeBlockProcessorState?: {
    pendingContinueResolvers: NodeInstanceId[];
    currentActiveBlock: ActiveBlock | null;
  } | null;
  aiQueueState?: Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    writeDataId?: string;
  }>;
  pageQueueState?: Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    pageId?: string;
  }>;
  isOpen: boolean;
  onClose: () => void;
}

export const ObservabilityTool: React.FC<ObservabilityToolProps> = ({
  sessionId,
  nodeMap,
  activeBlockProcessorState,
  aiQueueState = [],
  pageQueueState = [],
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<"nodeMap" | "blockHistory" | "actionHistory" | "dataKV" | "activeBlock" | "queues">("nodeMap");
  const blockHistory = useBlockHistory(sessionId);
  const actionHistory = useActionHistory(sessionId);
  const allData = useAllData(sessionId);
  const executionState = useExecutionState(sessionId);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const latestNodeId = executionState?.latestNodeId;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b dark:border-gray-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Observability Tool
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b dark:border-gray-700 overflow-x-auto">
          {(["nodeMap", "blockHistory", "actionHistory", "dataKV", "activeBlock", "queues"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 font-medium text-sm transition-colors whitespace-nowrap ${
                activeTab === tab
                  ? "border-b-2 border-blue-500 text-blue-600 dark:text-blue-400"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              {tab === "nodeMap" ? "Node Map" : 
               tab === "blockHistory" ? "Block History" : 
               tab === "actionHistory" ? "Action History" : 
               tab === "dataKV" ? "Data KV" :
               tab === "activeBlock" ? "Active Block" :
               "Queues"}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === "nodeMap" && (
            <NodeMapView nodeMap={nodeMap} latestNodeId={latestNodeId} />
          )}
          {activeTab === "blockHistory" && (
            <BlockHistoryView blockHistory={blockHistory} />
          )}
          {activeTab === "actionHistory" && (
            <ActionHistoryView actionHistory={actionHistory} />
          )}
          {activeTab === "dataKV" && (
            <DataKVView allData={allData} />
          )}
          {activeTab === "activeBlock" && (
            <ActiveBlockView activeBlockProcessorState={activeBlockProcessorState} />
          )}
          {activeTab === "queues" && (
            <QueuesView aiQueueState={aiQueueState} pageQueueState={pageQueueState} />
          )}
        </div>
      </div>
    </div>
  );
};

// Node Map View
const NodeMapView: React.FC<{ nodeMap: NodeMap | null; latestNodeId?: string }> = ({ nodeMap, latestNodeId }) => {
  if (!nodeMap) {
    return <div className="text-gray-500 dark:text-gray-400">No node map available</div>;
  }

  return (
    <div className="space-y-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Node Map: {nodeMap["node-map-id"]}</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          First Node: <code className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">{nodeMap["first-node"]}</code>
          {latestNodeId && (
            <> | Latest: <code className="bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">{latestNodeId}</code></>
          )}
        </p>
      </div>
      
      <div className="space-y-2">
        {Object.entries(nodeMap.nodes).map(([nodeId, node]) => (
          <div
            key={nodeId}
            className={`p-4 border rounded-lg ${
              nodeId === latestNodeId
                ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                : "border-gray-200 dark:border-gray-700"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-mono text-sm font-semibold text-gray-900 dark:text-gray-100">{nodeId}</span>
                  {nodeId === latestNodeId && (
                    <span className="text-xs bg-blue-500 text-white px-2 py-1 rounded">Current</span>
                  )}
                  <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                    {node["node-type"]}
                  </span>
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <div>Component: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{node.component}@{node["component-version"]}</code></div>
                  {node["write-data-id"] && (
                    <div>Write Data ID: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{node["write-data-id"]}</code></div>
                  )}
                  {node.props && Object.keys(node.props).length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm">Props</summary>
                      <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs overflow-auto">
                        {JSON.stringify(node.props, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Block History View
const BlockHistoryView: React.FC<{ blockHistory: any }> = ({ blockHistory }) => {
  if (!blockHistory?.history || blockHistory.history.length === 0) {
    return <div className="text-gray-500 dark:text-gray-400">No block history available</div>;
  }

  return (
    <div className="space-y-2">
      {blockHistory.history.map((block: any, index: number) => (
        <div key={index} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
          <div className="flex items-start justify-between mb-2">
            <div>
              <span className="font-mono text-sm text-gray-600 dark:text-gray-400">
                {block.nodeInstanceId}
              </span>
              <span className="ml-2 text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                {block.type}
              </span>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {new Date(block.timestamp).toLocaleString()}
            </span>
          </div>
          <div className="text-sm text-gray-900 dark:text-gray-100">
            Component: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{block.component}</code>
          </div>
          {block.props && (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-gray-600 dark:text-gray-400">Props</summary>
              <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs overflow-auto">
                {JSON.stringify(block.props, null, 2)}
              </pre>
            </details>
          )}
        </div>
      ))}
    </div>
  );
};

// Action History View
const ActionHistoryView: React.FC<{ actionHistory: any }> = ({ actionHistory }) => {
  if (!actionHistory?.history || actionHistory.history.length === 0) {
    return <div className="text-gray-500 dark:text-gray-400">No action history available</div>;
  }

  const statusColors: Record<string, string> = {
    enqueued: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200",
    processing: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200",
    success: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200",
    error: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200",
  };

  const renderBranchAction = (action: any) => {
    const { switch: switchConfig, result } = action;
    
    return (
      <div className="space-y-3 mt-2">
        {/* Switch Configuration */}
        <div>
          <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Switch Configuration</div>
          <div className="p-2 bg-gray-50 dark:bg-gray-900 rounded text-sm font-mono">
            <div><span className="text-gray-500">var:</span> {switchConfig?.var}</div>
            <div className="mt-1"><span className="text-gray-500">cases:</span> {switchConfig?.cases?.length || 0} case(s)</div>
            {switchConfig?.default && (
              <div className="mt-1"><span className="text-gray-500">default:</span> {switchConfig.default}</div>
            )}
          </div>
        </div>
        
        {/* Switch Result */}
        {result && (
          <div>
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Switch Result
            </div>
            <div className="p-2 bg-gray-50 dark:bg-gray-900 rounded text-sm font-mono space-y-1">
              <div><span className="text-gray-500">Variable:</span> {result.var}</div>
              <div><span className="text-gray-500">Value:</span> {JSON.stringify(result.varValue)}</div>
              {result.matchedCase && (
                <div>
                  <span className="text-gray-500">Matched Case:</span> {JSON.stringify(result.matchedCase.value)} → <code className="text-blue-600 dark:text-blue-400">{result.matchedCase.to}</code>
                </div>
              )}
              {!result.matchedCase && result.routedTo && (
                <div>
                  <span className="text-gray-500">Using Default:</span> <code className="text-blue-600 dark:text-blue-400">{result.routedTo}</code>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Routed To */}
        {result?.routedTo && (
          <div>
            <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Routed To</div>
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded">
              <code className="text-sm font-bold text-blue-600 dark:text-blue-400">{result.routedTo}</code>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {actionHistory.history.map((action: any, index: number) => (
        <div key={index} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-1 rounded ${statusColors[action.status] || "bg-gray-100 dark:bg-gray-700"}`}>
                {action.status}
              </span>
              <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                {action.action?.type}
              </span>
              {action.nodeInstanceId && (
                <span className="font-mono text-xs text-gray-600 dark:text-gray-400">
                  {action.nodeInstanceId}
                </span>
              )}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {action.action?.timestamp && new Date(action.action.timestamp).toLocaleString()}
            </span>
          </div>
          {action.qid && (
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
              QID: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{action.qid}</code>
              {action.queueOrder && (
                <> | Order: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{action.queueOrder}</code></>
              )}
            </div>
          )}
          {action.error && (
            <div className="text-sm text-red-600 dark:text-red-400 mt-1">
              Error: {action.error}
            </div>
          )}
          
          {/* Special rendering for branch actions */}
          {action.action?.type === "branch" ? (
            renderBranchAction(action.action)
          ) : (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-gray-600 dark:text-gray-400">Action Details</summary>
              <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs overflow-auto">
                {JSON.stringify(action.action, null, 2)}
              </pre>
            </details>
          )}
        </div>
      ))}
    </div>
  );
};

// Data KV View
const DataKVView: React.FC<{ allData: any }> = ({ allData }) => {
  if (!allData || allData.length === 0) {
    return <div className="text-gray-500 dark:text-gray-400">No data available</div>;
  }

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (dataId: string) => {
    const newExpanded = new Set(expandedIds);
    if (newExpanded.has(dataId)) {
      newExpanded.delete(dataId);
    } else {
      newExpanded.add(dataId);
    }
    setExpandedIds(newExpanded);
  };

  return (
    <div className="space-y-2">
      {allData.map((dataKV: any) => (
        <div key={dataKV.dataId} className="border border-gray-200 dark:border-gray-700 rounded-lg">
          <button
            onClick={() => toggleExpand(dataKV.dataId)}
            className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <div>
              <code className="font-mono text-sm font-semibold text-gray-900 dark:text-gray-100">
                {dataKV.dataId}
              </code>
              <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                ({dataKV.instances?.length || 0} instances)
              </span>
            </div>
            <svg
              className={`w-5 h-5 text-gray-400 transition-transform ${
                expandedIds.has(dataKV.dataId) ? "rotate-180" : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {expandedIds.has(dataKV.dataId) && (
            <div className="px-4 pb-4 space-y-2">
              {dataKV.instances?.map((instance: any, idx: number) => (
                <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-gray-600 dark:text-gray-400">
                      Instance {idx + 1}
                    </span>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {instance.timestamp && new Date(instance.timestamp).toLocaleString()}
                    </div>
                  </div>
                  {instance.nodeInstanceId && (
                    <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                      Node Instance: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{instance.nodeInstanceId}</code>
                    </div>
                  )}
                  <pre className="text-xs bg-gray-100 dark:bg-gray-900 rounded p-2 overflow-auto">
                    {JSON.stringify(instance.data, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

// Active Block View
const ActiveBlockView: React.FC<{
  activeBlockProcessorState?: {
    pendingContinueResolvers: NodeInstanceId[];
    currentActiveBlock: ActiveBlock | null;
  } | null;
}> = ({ activeBlockProcessorState }) => {
  if (!activeBlockProcessorState) {
    return <div className="text-gray-500 dark:text-gray-400">No active block processor state available</div>;
  }

  const { pendingContinueResolvers, currentActiveBlock } = activeBlockProcessorState;

  return (
    <div className="space-y-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Active Block Processor</h3>
      </div>

      {/* Current Active Block */}
      <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">Current Active Block</h4>
        {currentActiveBlock ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-gray-600 dark:text-gray-400">
                {currentActiveBlock["node-instance-id"]}
              </span>
              <span className={`text-xs px-2 py-1 rounded ${
                currentActiveBlock.status === "active" 
                  ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200"
                  : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200"
              }`}>
                {currentActiveBlock.status}
              </span>
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Component: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{currentActiveBlock.ui.component}</code>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-gray-600 dark:text-gray-400">Props</summary>
              <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs overflow-auto">
                {JSON.stringify(currentActiveBlock.ui.props, null, 2)}
              </pre>
            </details>
          </div>
        ) : (
          <div className="text-sm text-gray-500 dark:text-gray-400">No active block</div>
        )}
      </div>

      {/* Pending Continue Resolvers */}
      <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Pending Continue Resolvers ({pendingContinueResolvers.length})
        </h4>
        {pendingContinueResolvers.length > 0 ? (
          <div className="space-y-2">
            {pendingContinueResolvers.map((nodeInstanceId) => (
              <div key={nodeInstanceId} className="p-2 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700">
                <code className="font-mono text-sm text-gray-900 dark:text-gray-100">{nodeInstanceId}</code>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-gray-500 dark:text-gray-400">No pending continue resolvers</div>
        )}
      </div>
    </div>
  );
};

// Queues View
const QueuesView: React.FC<{
  aiQueueState?: Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    writeDataId?: string;
  }>;
  pageQueueState?: Array<{
    qid: string;
    nodeInstanceId: NodeInstanceId;
    status: "pending" | "processing";
    queueOrder?: number;
    pageId?: string;
  }>;
}> = ({ aiQueueState = [], pageQueueState = [] }) => {
  const statusColors: Record<string, string> = {
    pending: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200",
    processing: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200",
  };

  return (
    <div className="space-y-6">
      {/* AI Queue */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
          AI Process Queue ({aiQueueState.length})
        </h3>
        {aiQueueState.length > 0 ? (
          <div className="space-y-2">
            {aiQueueState
              .sort((a, b) => (a.queueOrder || 0) - (b.queueOrder || 0))
              .map((entry) => (
                <div key={entry.qid} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded ${statusColors[entry.status] || "bg-gray-100 dark:bg-gray-700"}`}>
                        {entry.status}
                      </span>
                      {entry.queueOrder !== undefined && (
                        <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                          Order: {entry.queueOrder}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">QID: </span>
                      <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{entry.qid}</code>
                    </div>
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Node Instance: </span>
                      <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded font-mono text-xs">{entry.nodeInstanceId}</code>
                    </div>
                    {entry.writeDataId && (
                      <div>
                        <span className="text-gray-600 dark:text-gray-400">Write Data ID: </span>
                        <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{entry.writeDataId}</code>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-gray-500 dark:text-gray-400">No entries in AI queue</div>
        )}
      </div>

      {/* Page Queue */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Page Process Queue ({pageQueueState.length})
        </h3>
        {pageQueueState.length > 0 ? (
          <div className="space-y-2">
            {pageQueueState
              .sort((a, b) => (a.queueOrder || 0) - (b.queueOrder || 0))
              .map((entry) => (
                <div key={entry.qid} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded ${statusColors[entry.status] || "bg-gray-100 dark:bg-gray-700"}`}>
                        {entry.status}
                      </span>
                      {entry.queueOrder !== undefined && (
                        <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">
                          Order: {entry.queueOrder}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">QID: </span>
                      <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{entry.qid}</code>
                    </div>
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Node Instance: </span>
                      <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded font-mono text-xs">{entry.nodeInstanceId}</code>
                    </div>
                    {entry.pageId && (
                      <div>
                        <span className="text-gray-600 dark:text-gray-400">Page ID: </span>
                        <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{entry.pageId}</code>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-gray-500 dark:text-gray-400">No entries in Page queue</div>
        )}
      </div>
    </div>
  );
};

