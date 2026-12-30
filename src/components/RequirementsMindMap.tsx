import { useMemo, useState } from 'react';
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
import { CategoryTag, StatusBadge } from './StatusBadge.tsx';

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
  onJumpToQuote,
}: {
  requirements: Requirement[];
  onJumpToQuote?: (req: Requirement) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showPending, setShowPending] = useState(true);

  const visibleRequirements = useMemo(
    () =>
      showPending
        ? requirements
        : requirements.filter((req) => req.status === 'CONFIRMED'),
    [requirements, showPending],
  );

  const selectedReq = useMemo(
    () => requirements.find((r) => r.id === selectedId) ?? null,
    [requirements, selectedId],
  );

  const { nodes, edges } = useMemo(() => {
    const builtNodes: Node[] = [];
    const builtEdges: Edge[] = [];

    if (visibleRequirements.length === 0) {
      return { nodes: builtNodes, edges: builtEdges };
    }

    builtNodes.push({
      id: 'root',
      position: { x: 0, y: 120 },
      data: { label: 'Website Brief' },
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
    for (const req of visibleRequirements) {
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
        const isConfirmed = req.status === 'CONFIRMED';
        const isSelected = req.id === selectedId;
        const borderColor = isConfirmed
          ? 'rgba(52, 211, 153, 0.55)'
          : req.status === 'UNCLEAR'
            ? 'rgba(251, 191, 36, 0.65)'
            : 'rgba(251, 113, 133, 0.65)';

        builtNodes.push({
          id: req.id,
          position: { x: 445, y: currentY + idx * 82 },
          data: {
            label: `${truncate(req.value)}${isConfirmed ? '' : ' [PENDING]'}`,
          },
          style: {
            background: isConfirmed ? '#0d211b' : '#1b1420',
            color: isConfirmed ? '#d1fae5' : '#fde68a',
            border: isSelected
              ? '2px solid #f472b6'
              : `1px ${isConfirmed ? 'solid' : 'dashed'} ${borderColor}`,
            borderRadius: '10px',
            fontSize: '12px',
            padding: '8px 12px',
            width: 255,
            cursor: 'pointer',
          },
        });

        builtEdges.push({
          id: `e-${catId}-${req.id}`,
          source: catId,
          target: req.id,
          animated: !isConfirmed,
          style: {
            stroke: borderColor,
            strokeWidth: 1.5,
            strokeDasharray: isConfirmed ? undefined : '4 4',
          },
        });
      });

      currentY += blockHeight + (catIndex < categoryEntries.length - 1 ? 24 : 0);
    });

    if (builtNodes[0]) {
      builtNodes[0].position = { x: 0, y: Math.max((currentY - 56) / 2, 0) };
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, [visibleRequirements, selectedId]);

  if (visibleRequirements.length === 0) {
    return (
      <EmptyState
        title="No matching requirements"
        description="Turn on pending items or confirm at least one requirement."
        actionLabel={!showPending ? 'Show pending items' : undefined}
        onAction={!showPending ? () => setShowPending(true) : undefined}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <span>Click any requirement node to inspect its source quote.</span>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1">
          <input
            type="checkbox"
            checked={showPending}
            onChange={(e) => setShowPending(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-white/25 bg-black/40 text-pink-500"
          />
          Show pending items
        </label>
      </div>

      <div className="relative h-[400px] w-full overflow-hidden rounded-xl border border-white/12 bg-[#07060c] sm:h-[460px]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodeClick={(_e, node) => {
            if (requirements.some((r) => r.id === node.id)) {
              setSelectedId(node.id);
            }
          }}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable={false}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#261c33" />
          <Controls showInteractive={false} />
        </ReactFlow>

        {selectedReq && (
          <div className="absolute right-3 bottom-3 left-3 z-10 rounded-xl border border-white/20 bg-[#12101c]/95 p-4 shadow-2xl backdrop-blur-xl sm:top-3 sm:bottom-auto sm:left-auto sm:w-80">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={selectedReq.status} />
                <CategoryTag category={selectedReq.category} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="mt-2.5 text-sm text-white">{selectedReq.value}</p>
            {selectedReq.exactQuote ? (
              <p className="mt-2 rounded-lg border border-white/10 bg-black/40 p-2 text-xs italic text-amber-200">
                &ldquo;{selectedReq.exactQuote}&rdquo;
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                No source quote yet — marked pending.
              </p>
            )}
            {onJumpToQuote && selectedReq.exactQuote && (
              <button
                type="button"
                onClick={() => onJumpToQuote(selectedReq)}
                className="mt-3 w-full rounded-lg border border-pink-500/45 bg-pink-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pink-500/35"
              >
                Highlight in source message
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
