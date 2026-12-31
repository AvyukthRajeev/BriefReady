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

type FreelancerAck =
  | 'understood'
  | 'needs_discussion'
  | 'tech_investigation'
  | 'completed';

const CATEGORY_LABELS: Record<Requirement['category'], string> = {
  pages: 'Project Requirements · Pages',
  feature: 'Technical & Features',
  content: 'Content & Assets',
  deadline: 'Timeline & Milestones',
  design: 'Design & UI/UX',
  acceptance: 'Scope & Acceptance',
};

const ACK_LABELS: Record<FreelancerAck, string> = {
  understood: 'Understood',
  needs_discussion: 'Needs discussion',
  tech_investigation: 'Requires technical investigation',
  completed: 'Completed',
};

function truncate(text: string, max = 50): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function RequirementsMindMap({
  requirements,
  projectName = 'Harbor Roast Coffee',
  onJumpToQuote,
}: {
  requirements: Requirement[];
  projectName?: string;
  onJumpToQuote?: (req: Requirement) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showPending, setShowPending] = useState(true);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [fullscreen, setFullscreen] = useState(false);

  // Private freelancer notes & acknowledgements (separate from client approval)
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [acks, setAcks] = useState<Record<string, FreelancerAck>>({});
  const [copiedAsk, setCopiedAsk] = useState(false);

  const visibleRequirements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requirements.filter((req) => {
      if (!showPending && req.status !== 'CONFIRMED') return false;
      if (q && !req.value.toLowerCase().includes(q) && !req.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [requirements, showPending, search]);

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
      data: { label: `${projectName}\nEvidence Graph` },
      style: {
        background: 'linear-gradient(135deg, #1f083b 0%, #3d0b63 100%)',
        color: '#f4f6f9',
        border: '1px solid rgba(212, 255, 0, 0.65)',
        borderRadius: '14px',
        fontWeight: 700,
        fontSize: '13px',
        padding: '12px 16px',
        width: 175,
        textAlign: 'center',
        whiteSpace: 'pre-line',
        boxShadow: '0 0 28px rgba(61, 11, 99, 0.55)',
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
      const isCollapsed = Boolean(collapsed[category]);
      const blockHeight = isCollapsed ? 82 : Math.max(items.length * 86, 86);
      const catY = currentY + (blockHeight - 56) / 2;

      builtNodes.push({
        id: catId,
        position: { x: 245, y: catY },
        data: {
          label: `${isCollapsed ? '▸' : '▾'} ${CATEGORY_LABELS[category]} (${items.length})`,
        },
        style: {
          background: '#1f083b',
          color: '#f4f6f9',
          border: '1px solid rgba(61, 11, 99, 0.85)',
          borderRadius: '10px',
          fontWeight: 600,
          fontSize: '12px',
          padding: '9px 12px',
          width: 210,
          cursor: 'pointer',
        },
      });

      builtEdges.push({
        id: `e-root-${catId}`,
        source: 'root',
        target: catId,
        style: { stroke: 'rgba(142, 155, 174, 0.55)', strokeWidth: 1.5 },
      });

      if (!isCollapsed) {
        items.forEach((req, idx) => {
          const isConfirmed =
            req.status === 'CONFIRMED' || req.status === 'CLIENT_CONFIRMED';
          const isUnclear = req.status === 'UNCLEAR';
          const isSelected = req.id === selectedId;
          const borderColor = isConfirmed
            ? '#d4ff00'
            : isUnclear
              ? '#8e9bae'
              : '#2e3b4e';
          const bgColor = isConfirmed
            ? 'rgba(212, 255, 0, 0.10)'
            : isUnclear
              ? 'rgba(142, 155, 174, 0.10)'
              : 'rgba(46, 59, 78, 0.28)';

          builtNodes.push({
            id: req.id,
            position: { x: 520, y: currentY + idx * 86 },
            data: {
              label: `${truncate(req.value)}${isConfirmed ? '' : ' [PENDING]'}`,
            },
            style: {
              background: bgColor,
              color: '#ffffff',
              border: isSelected
                ? `2px solid ${borderColor}`
                : `1px ${isConfirmed ? 'solid' : 'dashed'} ${borderColor}99`,
              borderRadius: '10px',
              fontSize: '12px',
              padding: '9px 12px',
              width: 260,
              cursor: 'pointer',
            },
          });

          builtEdges.push({
            id: `e-${catId}-${req.id}`,
            source: catId,
            target: req.id,
            animated: !isConfirmed,
            style: {
              stroke: `${borderColor}88`,
              strokeWidth: 1.5,
              strokeDasharray: isConfirmed ? undefined : '4 4',
            },
          });
        });
      }

      currentY += blockHeight + (catIndex < categoryEntries.length - 1 ? 26 : 0);
    });

    if (builtNodes[0]) {
      builtNodes[0].position = { x: 0, y: Math.max((currentY - 56) / 2, 0) };
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, [visibleRequirements, selectedId, collapsed, projectName]);

  async function handleAskClient(req: Requirement) {
    const q = req.clarificationQuestion ?? `Could you clarify: ${req.value}?`;
    try {
      await navigator.clipboard.writeText(q);
      setCopiedAsk(true);
      window.setTimeout(() => setCopiedAsk(false), 2000);
    } catch {
      setCopiedAsk(false);
    }
  }

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-4 z-50 flex flex-col rounded-2xl glass-panel-premium p-4'
          : 'space-y-3'
      }
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[#f4f6f9]">
            <span className="h-2 w-2 rounded-full bg-[#d4ff00]" /> Confirmed
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#8e9bae]">
            <span className="h-2 w-2 rounded-full bg-[#8e9bae]" /> Unclear
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#8e9bae]">
            <span className="h-2 w-2 rounded-full bg-[#2e3b4e]" /> Missing
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mind map…"
            className="w-40 rounded-lg border border-[#2e3b4e] bg-[#120324]/85 px-2.5 py-1 text-xs text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2e3b4e] bg-[#1f083b]/70 px-2.5 py-1 text-[#f4f6f9]">
            <input
              type="checkbox"
              checked={showPending}
              onChange={(e) => setShowPending(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#d4ff00]"
            />
            Show pending
          </label>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="btn-glass rounded-lg px-2.5 py-1 text-xs font-medium"
          >
            {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>

      {visibleRequirements.length === 0 ? (
        <EmptyState
          title="No matching mind map nodes"
          description="Try clearing the search or enabling pending items."
          actionLabel="Reset filters"
          onAction={() => {
            setSearch('');
            setShowPending(true);
          }}
        />
      ) : (
        <div
          className={`relative w-full overflow-hidden rounded-xl border border-[#2e3b4e] bg-[#120324] ${
            fullscreen ? 'mt-3 flex-1' : 'h-[460px]'
          }`}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodeClick={(_e, node) => {
              if (node.id.startsWith('cat-')) {
                const cat = node.id.replace('cat-', '');
                setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));
                return;
              }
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
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color="rgba(142, 155, 174, 0.2)"
            />
            <Controls showInteractive={false} />
          </ReactFlow>

          {selectedReq && (
            <div className="glass-panel-premium absolute right-3 bottom-3 left-3 z-10 max-h-[85%] overflow-y-auto rounded-xl p-4 sm:top-3 sm:bottom-auto sm:left-auto sm:w-80">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={selectedReq.status} />
                  <CategoryTag category={selectedReq.category} />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close details"
                  className="rounded px-1.5 py-0.5 text-xs text-[#d4d0e0] hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <p className="mt-3 text-sm font-medium text-[#ffffff]">
                {selectedReq.value}
              </p>

              <div className="mt-2.5 rounded-lg border border-[#3d0b63] bg-[#1f083b]/80 p-2.5 text-[11px]">
                <p className="font-semibold text-[#d4ff00]">
                  Evidence strength:{' '}
                  {selectedReq.status === 'CONFIRMED' ||
                  selectedReq.status === 'CLIENT_CONFIRMED'
                    ? 'Strong'
                    : selectedReq.exactQuote
                      ? 'Partial'
                      : 'None'}
                </p>
                <p className="mt-0.5 text-[#8e9bae]">
                  {selectedReq.contradictions?.length
                    ? 'Conflict detected across multiple quotes'
                    : selectedReq.exactQuote &&
                        (selectedReq.status === 'CONFIRMED' ||
                          selectedReq.status === 'CLIENT_CONFIRMED')
                      ? 'Quote found · client-authored · no negation · no conflict'
                      : selectedReq.exactQuote
                        ? 'Quote found · needs client clarification'
                        : 'No client quote attached yet'}
                </p>
              </div>

              {selectedReq.exactQuote ? (
                <div className="mt-3 rounded-lg border border-[#2e3b4e] bg-[#120324]/80 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8e9bae]">
                    Source quote
                  </p>
                  <p className="mt-1 text-xs italic text-[#d4ff00]">
                    &ldquo;{selectedReq.exactQuote}&rdquo;
                  </p>
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-[#2e3b4e] px-2.5 py-2 text-xs text-[#8e9bae]">
                  No source quote — marked pending until clarified.
                </p>
              )}

              {/* Freelancer Acknowledgement (private, does not change client approval) */}
              <div className="mt-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#8e9bae]">
                  Your acknowledgement (private)
                </label>
                <select
                  value={acks[selectedReq.id] ?? 'understood'}
                  onChange={(e) =>
                    setAcks((prev) => ({
                      ...prev,
                      [selectedReq.id]: e.target.value as FreelancerAck,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#2e3b4e] bg-[#120324] px-2.5 py-1.5 text-xs text-[#f4f6f9] focus:border-[#d4ff00]/65 focus:outline-none"
                >
                  {(Object.keys(ACK_LABELS) as FreelancerAck[]).map((k) => (
                    <option key={k} value={k}>
                      {ACK_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Freelancer Private Notes */}
              <div className="mt-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#8e9bae]">
                  Private freelancer notes
                </label>
                <textarea
                  rows={2}
                  value={notes[selectedReq.id] ?? ''}
                  onChange={(e) =>
                    setNotes((prev) => ({
                      ...prev,
                      [selectedReq.id]: e.target.value,
                    }))
                  }
                  placeholder="Add technical or planning notes…"
                  className="mt-1 w-full rounded-lg border border-[#2e3b4e] bg-[#120324] px-2.5 py-1.5 text-xs text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {selectedReq.status !== 'CONFIRMED' && (
                  <button
                    type="button"
                    onClick={() => void handleAskClient(selectedReq)}
                    className="btn-premium flex-1 rounded-lg px-3 py-1.5 text-xs"
                  >
                    {copiedAsk ? 'Question copied!' : 'Ask Client'}
                  </button>
                )}
                {onJumpToQuote && selectedReq.exactQuote && (
                  <button
                    type="button"
                    onClick={() => onJumpToQuote(selectedReq)}
                    className="btn-glass flex-1 rounded-lg px-3 py-1.5 text-xs"
                  >
                    Highlight quote
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
