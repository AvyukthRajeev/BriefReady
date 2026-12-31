import type { Session } from '../../shared/types.ts';

export const DEMO_INTAKE_TOKEN = 'demo-intake';
export const DEMO_WORKSPACE_TOKEN = 'demo-workspace';

export const sampleSession: Session = {
  id: 'sess-harbor-roast-001',
  ownerUid: 'demo-owner',
  stage: 'review',
  messages: [
    {
      id: 'msg-1',
      from: 'client',
      text: 'Hi! We are Harbor Roast Coffee, a small roastery in Portland. We need a new website to show our menu, tell our story, and let people order whole beans online. We already have a logo and some shop photos, though we might need more copywriting. Ideally we want to launch before the autumn market next month. Design-wise, think warm, modern, and clean like a craft bakery site.',
    },
    {
      id: 'msg-2',
      from: 'client',
      text: 'Also, please make sure it works well on phones since most of our customers find us on Instagram.',
    },
  ],
  requirements: [
    {
      id: 'req-1',
      category: 'pages',
      value: 'Core pages: Menu, Our Story, and Online Bean Shop.',
      status: 'CONFIRMED',
      sourceMessageId: 'msg-1',
      exactQuote: 'show our menu, tell our story, and let people order whole beans online',
      clarificationQuestion: null,
      deferred: false,
    },
    {
      id: 'req-2',
      category: 'design',
      value: 'Warm, modern, and clean visual style inspired by a craft bakery.',
      status: 'CONFIRMED',
      sourceMessageId: 'msg-1',
      exactQuote: 'think warm, modern, and clean like a craft bakery site',
      clarificationQuestion: null,
      deferred: false,
    },
    {
      id: 'req-3',
      category: 'design',
      value: 'Mobile-first responsive layout for Instagram visitors.',
      status: 'CONFIRMED',
      sourceMessageId: 'msg-2',
      exactQuote: 'works well on phones since most of our customers find us on Instagram',
      clarificationQuestion: null,
      deferred: false,
    },
    {
      id: 'req-4',
      category: 'feature',
      value: 'Online whole-bean ordering flow (cart & checkout).',
      status: 'UNCLEAR',
      sourceMessageId: 'msg-1',
      exactQuote: 'let people order whole beans online',
      clarificationQuestion:
        'Do you need a full payment checkout (e.g., Stripe) with shipping rates, or local pickup reservations only?',
      deferred: false,
    },
    {
      id: 'req-5',
      category: 'content',
      value: 'Logo and shop photos available; copywriting scope unclear.',
      status: 'UNCLEAR',
      sourceMessageId: 'msg-1',
      exactQuote: 'we already have a logo and some shop photos, though we might need more copywriting',
      clarificationQuestion:
        'Will you provide the final text for the Menu and Our Story pages, or should we draft it for your review?',
      deferred: false,
    },
    {
      id: 'req-6',
      category: 'deadline',
      value: 'Target launch before the autumn market next month.',
      status: 'UNCLEAR',
      sourceMessageId: 'msg-1',
      exactQuote: 'launch before the autumn market next month',
      clarificationQuestion:
        'What is the exact launch date you need the site live by?',
      deferred: false,
    },
    {
      id: 'req-7',
      category: 'acceptance',
      value: 'Final sign-off criteria and launch checklist.',
      status: 'MISSING',
      sourceMessageId: null,
      exactQuote: null,
      clarificationQuestion:
        'Who will approve the final site, and what must be working on day one for you to consider it done?',
      deferred: false,
    },
    {
      id: 'req-8',
      category: 'feature',
      value: 'Domain, hosting, and analytics ownership.',
      status: 'MISSING',
      sourceMessageId: null,
      exactQuote: null,
      clarificationQuestion:
        'Do you already own a domain name and hosting account, and do you want analytics set up?',
      deferred: false,
    },
  ],
  tasks: [
    {
      id: 'task-1',
      requirementId: 'req-1',
      title: 'Draft sitemap for Menu, Our Story, and Shop pages',
      state: 'done',
    },
    {
      id: 'task-2',
      requirementId: 'req-2',
      title: 'Create warm, modern style tile with typography and palette',
      state: 'done',
    },
    {
      id: 'task-3',
      requirementId: 'req-3',
      title: 'Design mobile-first homepage wireframe',
      state: 'doing',
    },
    {
      id: 'task-4',
      requirementId: 'req-4',
      title: 'Confirm Stripe checkout vs. local pickup flow',
      state: 'todo',
    },
    {
      id: 'task-5',
      requirementId: 'req-5',
      title: 'Collect logo files, shop photos, and copy deck',
      state: 'todo',
    },
    {
      id: 'task-6',
      requirementId: 'req-6',
      title: 'Lock launch date and milestone schedule',
      state: 'todo',
    },
  ],
};

export function cloneSampleSession(): Session {
  return {
    ...sampleSession,
    messages: sampleSession.messages.map((m) => ({ ...m })),
    requirements: sampleSession.requirements.map((r) => ({ ...r })),
    tasks: sampleSession.tasks.map((t) => ({ ...t })),
  };
}

