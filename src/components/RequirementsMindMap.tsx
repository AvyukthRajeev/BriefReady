import { useMemo } from 'react';
import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { Requirement } from '../../shared/types.ts';
import { EmptyState } from './StatePanel.tsx';

const CATEGORY_LABELS: Record<Requirement['category'], string> = {
  pages: 'Pages',
  feature: 'Feature',
  content: 'Content',
  deadline: 'Deadline',
  design: 'Design',
  acceptance: 'Acceptance',
};

function truncate(text: string, max = 56): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function RequirementsMindMap({
  requirements,
}: {
  requirements: Requirement[];
}) {
  const confirmed = useMemo(
    () => requirements.filter((req) => req.status === 'CONFIRMED'),
    [requirements],
  );

  const { nodes, edges } = useMemo(() => {
    const builtNodes: Node[] = [];
    const builtEdges: Edge[] = [];

    if (confirmed.length === 0) {
      return { nodes: builtNodes, edges: builtEdges };
    }

    builtNodes.push({
      id: 'root',
      position: { x: 0, y: 120 },
      data: { label: 'Verified Brief' },
      style: {
        background: '#0f172a',
        color: '#ffffff',
        border: '1px solid #0f172a',
        borderRadius: '10px',
        fontWeight: 600,
        fontSize: '13px',
        padding: '10px 16px',
        width: 150,
        textAlign: 'center',
      },
    });

    const grouped = new Map<Requirement['category'], Requirement[]>();
    for (const req of confirmed) {
      const list = grouped.get(req.category) ?? [];
      list.push(req);
      grouped.set(req.category, list);
    }

    let currentY = 0;
    const categoryEntries = Array.from(grouped.entries());

    categoryEntries.forEach(([category, items], catIndex) => {
      const catId = `cat-${category}`;
      const blockHeight = Math.max(items.length * 82, 82);
      const catY = currentY + (blockHeight - 60) / 2;

      builtNodes.push({
        id: catId,
        position: { x: 220, y: catY },
        data: { label: `${CATEGORY_LABELS[category]} (${items.length})` },
        style: {
          background: '#eff6ff',
          color: '#1e3a8a',
          border: '1px solid #bfdbfe',
          borderRadius: '8px',
          fontWeight: 600,
          fontSize: '12px',
          padding: '8px 12px',
          width: 150,
          textAlign: 'center',
        },
      });

      builtEdges.push({
        id: `e-root-${catId}`,
        source: 'root',
        target: catId,
        style: { stroke: '#94a3b8', strokeWidth: 1.5 },
      });

      items.forEach((req, idx) => {
        const reqId = `req-node-${req.id}`;
        builtNodes.push({
          id: reqId,
          position: { x: 440, y: currentY + idx * 82 },
          data: { label: truncate(req.value) },
          style: {
            background: '#ecfdf5',
            color: '#065f46',
            border: '1px solid #a7f3d0',
            borderRadius: '8px',
            fontSize: '12px',
            padding: '8px 12px',
            width: 240,
          },
        });

        builtEdges.push({
          id: `e-${catId}-${reqId}`,
          source: catId,
          target: reqId,
          style: { stroke: '#6ee7b7', strokeWidth: 1.5 },
        });
      });

      currentY += blockHeight + (catIndex < categoryEntries.length - 1 ? 24 : 0);
    });

    // Center root node vertically against the full tree
    const rootNode = builtNodes[0];
    if (rootNode) {
      rootNode.position = { x: 0, y: Math.max((currentY - 60) / 2, 0) };
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, [confirmed]);

  if (confirmed.length === 0) {
    return (
      <EmptyState
        title="No verified requirements yet"
        description="Confirm at least one requirement above to generate the mind map."
      />
    );
  }

  return (
    <div className="h-[380px] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:h-[440px]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={16} size={1} color="#e2e8f0" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
