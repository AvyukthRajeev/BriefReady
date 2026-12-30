import { useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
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

function truncate(text: string, max = 52): string {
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
        background: 'linear-gradient(135deg, #831843 0%, #4c1d95 100%)',
        color: '#fdf2f8',
        border: '1px solid rgba(244, 114, 182, 0.7)',
        borderRadius: '12px',
        fontWeight: 600,
        fontSize: '13px',
        padding: '10px 16px',
        width: 155,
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
      const catY = currentY + (blockHeight - 56) / 2;

      builtNodes.push({
        id: catId,
        position: { x: 225, y: catY },
        data: { label: `${CATEGORY_LABELS[category]} (${items.length})` },
        style: {
          background: '#171324',
          color: '#f5d0fe',
          border: '1px solid rgba(236, 72, 153, 0.45)',
          borderRadius: '10px',
          fontWeight: 600,
          fontSize: '12px',
          padding: '8px 12px',
          width: 155,
          textAlign: 'center',
        },
      });

      builtEdges.push({
        id: `e-root-${catId}`,
        source: 'root',
        target: catId,
        style: { stroke: 'rgba(236, 72, 153, 0.5)', strokeWidth: 1.5 },
      });

      items.forEach((req, idx) => {
        const reqId = `req-node-${req.id}`;
        builtNodes.push({
          id: reqId,
          position: { x: 445, y: currentY + idx * 82 },
          data: { label: truncate(req.value) },
          style: {
            background: '#0d211b',
            color: '#d1fae5',
            border: '1px solid rgba(52, 211, 153, 0.5)',
            borderRadius: '10px',
            fontSize: '12px',
            padding: '8px 12px',
            width: 245,
          },
        });

        builtEdges.push({
          id: `e-${catId}-${reqId}`,
          source: catId,
          target: reqId,
          style: { stroke: 'rgba(52, 211, 153, 0.5)', strokeWidth: 1.5 },
        });
      });

      currentY += blockHeight + (catIndex < categoryEntries.length - 1 ? 24 : 0);
    });

    if (builtNodes[0]) {
      builtNodes[0].position = { x: 0, y: Math.max((currentY - 56) / 2, 0) };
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
    <div className="h-[380px] w-full overflow-hidden rounded-xl border border-white/12 bg-[#07060c] sm:h-[440px]">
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
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#261c33" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
