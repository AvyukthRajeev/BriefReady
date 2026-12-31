export type ConversationRole = 'freelancer' | 'client';
export type MessageKind = 'chat' | 'request';

export interface ConversationMessage {
  id: string;
  sender: 'client' | 'freelancer';
  kind: MessageKind;
  text: string;
  timestamp: string;
  aiSummary?: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
}

export interface ConversationThread {
  id: string;
  title: string;
  counterparty: string;
  avatarInitials: string;
  avatarColor: string;
  stage: 'intake' | 'review' | 'executing';
  progress: number;
  unread: number;
  token: string;
  messages: ConversationMessage[];
}

export const INITIAL_FREELANCER_THREADS: ConversationThread[] = [
  {
    id: 'proj-harbor-roast',
    title: 'Harbor Roast Coffee Website',
    counterparty: 'Maya Patel (Client)',
    avatarInitials: 'HR',
    avatarColor: 'from-pink-500 to-fuchsia-500',
    stage: 'review',
    progress: 62,
    unread: 2,
    token: 'demo-workspace',
    messages: [
      {
        id: 'm1',
        sender: 'client',
        kind: 'chat',
        text: 'Hey! Good catching up earlier. Sharing the project details below.',
        timestamp: '10:12 AM',
      },
      {
        id: 'm2',
        sender: 'client',
        kind: 'request',
        text: 'Build a 5-page coffee roastery website with a contact form and bean shop. Launch ASAP, and I’ll send page names later.',
        timestamp: '10:14 AM',
        aiSummary: { confirmed: 3, unclear: 1, missing: 1 },
      },
      {
        id: 'm3',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Got it! BriefReady extracted 3 confirmed items and flagged the launch date + page names so nothing gets guessed.',
        timestamp: '10:18 AM',
      },
      {
        id: 'm4',
        sender: 'client',
        kind: 'chat',
        text: 'Super clear. Let’s hop on a quick call after lunch?',
        timestamp: '10:25 AM',
      },
    ],
  },
  {
    id: 'proj-solace-yoga',
    title: 'Solace Yoga Booking Portal',
    counterparty: 'Aarav Mehta (Client)',
    avatarInitials: 'SY',
    avatarColor: 'from-emerald-500 to-cyan-500',
    stage: 'executing',
    progress: 80,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 's1',
        sender: 'client',
        kind: 'request',
        text: 'Class schedule page, instructor bios, and trial pass signup form. Target launch: January 20.',
        timestamp: 'Yesterday',
        aiSummary: { confirmed: 4, unclear: 0, missing: 0 },
      },
      {
        id: 's2',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Homepage and instructor cards are live on staging. Working on the trial signup form next.',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'proj-lumen-labs',
    title: 'Lumen Labs Landing Page',
    counterparty: 'Priya Nair (Client)',
    avatarInitials: 'LL',
    avatarColor: 'from-amber-500 to-orange-500',
    stage: 'intake',
    progress: 20,
    unread: 1,
    token: 'demo-workspace',
    messages: [
      {
        id: 'l1',
        sender: 'client',
        kind: 'chat',
        text: 'Hi! Do you have availability next week for a small product launch site?',
        timestamp: 'Mon',
      },
      {
        id: 'l2',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Yes! Drop your official requirements using the Request toggle and BriefReady will verify everything.',
        timestamp: 'Mon',
      },
    ],
  },
];

export const INITIAL_CLIENT_THREADS: ConversationThread[] = [
  {
    id: 'fl-eklavya',
    title: 'Website Redesign · Brief v1',
    counterparty: 'Eklavya Studio (Freelancer)',
    avatarInitials: 'ES',
    avatarColor: 'from-pink-500 to-fuchsia-500',
    stage: 'review',
    progress: 62,
    unread: 1,
    token: 'demo-intake',
    messages: [
      {
        id: 'c1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Welcome! Chat casually anytime, or switch to Request when sending official project scope.',
        timestamp: '10:05 AM',
      },
      {
        id: 'c2',
        sender: 'client',
        kind: 'request',
        text: 'Need a modern 5-page site with a contact form and online inquiry button.',
        timestamp: '10:09 AM',
        aiSummary: { confirmed: 2, unclear: 1, missing: 1 },
      },
    ],
  },
  {
    id: 'fl-rohan',
    title: 'Brand Identity & Logo Pack',
    counterparty: 'Rohan Design Co. (Freelancer)',
    avatarInitials: 'RD',
    avatarColor: 'from-emerald-500 to-cyan-500',
    stage: 'executing',
    progress: 75,
    unread: 0,
    token: 'demo-intake',
    messages: [
      {
        id: 'r1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Shared two color palettes in Figma — let me know which one feels closer to your brand!',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'fl-dev',
    title: 'SEO & Performance Audit',
    counterparty: 'Dev Digital (Freelancer)',
    avatarInitials: 'DD',
    avatarColor: 'from-violet-500 to-indigo-500',
    stage: 'intake',
    progress: 15,
    unread: 0,
    token: 'demo-intake',
    messages: [
      {
        id: 'd1',
        sender: 'client',
        kind: 'chat',
        text: 'Hey! What do you need from me to kick off the SEO audit?',
        timestamp: 'Tue',
      },
    ],
  },
];
