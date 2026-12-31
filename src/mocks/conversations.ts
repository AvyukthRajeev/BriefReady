import type { Requirement, Task } from '../../shared/types.ts';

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

export type ProjectType =
  | 'Website'
  | 'Web App'
  | 'Mobile App'
  | 'E-commerce'
  | 'Design'
  | 'Branding'
  | 'Video'
  | 'Copywriting'
  | 'Marketing'
  | 'Photography'
  | 'Consulting'
  | 'General';

export type PriorityLevel = 'high' | 'medium' | 'low';

export interface ConversationThread {
  id: string;
  title: string;
  counterparty: string;
  description?: string;
  projectType?: ProjectType;
  intakeToken?: string;
  priority?: PriorityLevel;
  deadline?: string;
  daysLeft?: number | null;
  nextAction?: string;
  confirmedCount?: number;
  openQuestions?: number;
  frozen?: boolean;
  avatarInitials: string;
  avatarColor: string;
  stage: 'intake' | 'review' | 'executing';
  progress: number;
  unread: number;
  token: string;
  messages: ConversationMessage[];
  requirements?: Requirement[];
  tasks?: Task[];
}

export const INITIAL_FREELANCER_THREADS: ConversationThread[] = [
  {
    id: 'proj-harbor-roast',
    title: 'Harbor Roast Coffee Website',
    counterparty: 'Maya Patel (Client)',
    avatarInitials: 'HR',
    avatarColor: 'from-pink-500 to-fuchsia-500',
    stage: 'review',
    projectType: 'Website',
    priority: 'high',
    deadline: 'Jan 5',
    daysLeft: 5,
    nextAction: 'Confirm launch date & collect 5 page names',
    confirmedCount: 3,
    openQuestions: 2,
    frozen: false,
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
    projectType: 'Web App',
    priority: 'medium',
    deadline: 'Jan 20',
    daysLeft: 20,
    nextAction: 'Finish trial pass signup form validation',
    confirmedCount: 4,
    openQuestions: 0,
    frozen: true,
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
    projectType: 'Website',
    priority: 'low',
    deadline: 'TBD',
    daysLeft: null,
    nextAction: 'Waiting for client to send official Request',
    confirmedCount: 0,
    openQuestions: 1,
    frozen: false,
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
  {
    id: 'proj-novafit-reels',
    title: 'NovaFit Launch Reels (10x)',
    counterparty: 'Karan Verma (Client)',
    avatarInitials: 'NF',
    avatarColor: 'from-rose-500 to-orange-500',
    stage: 'review',
    projectType: 'Video',
    priority: 'high',
    deadline: 'Jan 3',
    daysLeft: 3,
    nextAction: 'Get client approval on 3 rough-cut hooks',
    confirmedCount: 5,
    openQuestions: 1,
    frozen: false,
    progress: 70,
    unread: 3,
    token: 'demo-workspace',
    messages: [
      {
        id: 'nf1',
        sender: 'client',
        kind: 'request',
        text: '10 vertical Instagram reels (30s each) with dynamic captions. Deliver first 3 by Jan 3.',
        timestamp: '9:30 AM',
        aiSummary: { confirmed: 5, unclear: 1, missing: 0 },
      },
    ],
  },
  {
    id: 'proj-kora-brand',
    title: 'Kora Skincare Brand Identity',
    counterparty: 'Ananya Rao (Client)',
    avatarInitials: 'KS',
    avatarColor: 'from-fuchsia-500 to-purple-500',
    stage: 'executing',
    projectType: 'Branding',
    priority: 'medium',
    deadline: 'Jan 12',
    daysLeft: 12,
    nextAction: 'Finalize packaging typography & color guide',
    confirmedCount: 6,
    openQuestions: 0,
    frozen: true,
    progress: 85,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 'ks1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Primary logo and earthy palette approved! Building the full brand guideline PDF next.',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'proj-velox-copy',
    title: 'Velox AI Sales Copy & Emails',
    counterparty: 'Rohan Kapoor (Client)',
    avatarInitials: 'VA',
    avatarColor: 'from-sky-500 to-blue-500',
    stage: 'review',
    projectType: 'Copywriting',
    priority: 'high',
    deadline: 'Jan 6',
    daysLeft: 6,
    nextAction: 'Confirm brand tone (bold vs formal) for 5-email sequence',
    confirmedCount: 2,
    openQuestions: 2,
    frozen: false,
    progress: 45,
    unread: 1,
    token: 'demo-workspace',
    messages: [
      {
        id: 'va1',
        sender: 'client',
        kind: 'request',
        text: 'Landing page headline rewrite + 5 onboarding emails. Make it sound punchy and modern.',
        timestamp: 'Tue',
        aiSummary: { confirmed: 2, unclear: 2, missing: 0 },
      },
    ],
  },
  {
    id: 'proj-bloom-social',
    title: 'Bloom Florals Monthly Social',
    counterparty: 'Neha Singh (Client)',
    avatarInitials: 'BF',
    avatarColor: 'from-emerald-500 to-teal-500',
    stage: 'executing',
    projectType: 'Marketing',
    priority: 'low',
    deadline: 'Jan 28',
    daysLeft: 28,
    nextAction: 'Schedule week 2 carousel posts & ad budget check',
    confirmedCount: 4,
    openQuestions: 0,
    frozen: true,
    progress: 55,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 'bf1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Week 1 posts are scheduled. Sharing January content calendar link tomorrow.',
        timestamp: 'Mon',
      },
    ],
  },
  {
    id: 'proj-amber-shoot',
    title: 'Amber Cafe Menu Photoshoot',
    counterparty: 'Vikram Joshi (Client)',
    avatarInitials: 'AC',
    avatarColor: 'from-amber-400 to-yellow-500',
    stage: 'intake',
    projectType: 'Photography',
    priority: 'medium',
    deadline: 'Jan 14',
    daysLeft: 14,
    nextAction: 'Collect shot list & final dish count from chef',
    confirmedCount: 1,
    openQuestions: 3,
    frozen: false,
    progress: 15,
    unread: 2,
    token: 'demo-workspace',
    messages: [
      {
        id: 'ac1',
        sender: 'client',
        kind: 'chat',
        text: 'We want morning natural-light photos for the new winter menu — around 20 dishes maybe?',
        timestamp: 'Sun',
      },
    ],
  },
  {
    id: 'proj-zenith-consulting',
    title: 'Zenith Growth Strategy Sprint',
    counterparty: 'Meera Iyer (Client)',
    avatarInitials: 'ZG',
    avatarColor: 'from-indigo-500 to-violet-500',
    stage: 'executing',
    projectType: 'Consulting',
    priority: 'medium',
    deadline: 'Jan 18',
    daysLeft: 18,
    nextAction: 'Prepare Q1 funnel audit deck for Friday call',
    confirmedCount: 5,
    openQuestions: 0,
    frozen: true,
    progress: 68,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 'zg1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Reviewed your CRM numbers. Found 2 high-impact drop-off points to cover Friday.',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'proj-pulse-mobile',
    title: 'Pulse Habit Tracker iOS UI',
    counterparty: 'Siddharth Sen (Client)',
    avatarInitials: 'PH',
    avatarColor: 'from-cyan-500 to-sky-500',
    stage: 'review',
    projectType: 'Mobile App',
    priority: 'high',
    deadline: 'Jan 7',
    daysLeft: 7,
    nextAction: 'Confirm dark-mode onboarding screens before handoff',
    confirmedCount: 7,
    openQuestions: 1,
    frozen: false,
    progress: 78,
    unread: 1,
    token: 'demo-workspace',
    messages: [
      {
        id: 'ph1',
        sender: 'client',
        kind: 'request',
        text: '12 iOS Figma screens with streak widgets, reminders, and dark mode.',
        timestamp: 'Wed',
        aiSummary: { confirmed: 7, unclear: 1, missing: 0 },
      },
    ],
  },
  {
    id: 'proj-craft-store',
    title: 'CraftLoom Shopify Store',
    counterparty: 'Divya Menon (Client)',
    avatarInitials: 'CL',
    avatarColor: 'from-teal-500 to-emerald-500',
    stage: 'executing',
    projectType: 'E-commerce',
    priority: 'medium',
    deadline: 'Jan 22',
    daysLeft: 22,
    nextAction: 'Connect Razorpay checkout & shipping slabs',
    confirmedCount: 8,
    openQuestions: 0,
    frozen: true,
    progress: 64,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 'cl1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Product catalog (42 SKUs) uploaded. Testing mobile checkout next.',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'proj-orbit-pitch',
    title: 'Orbit Seed Pitch Deck Design',
    counterparty: 'Arjun Malhotra (Client)',
    avatarInitials: 'OP',
    avatarColor: 'from-violet-500 to-pink-500',
    stage: 'intake',
    projectType: 'Design',
    priority: 'low',
    deadline: 'Jan 25',
    daysLeft: 25,
    nextAction: 'Request final traction metrics & team bios',
    confirmedCount: 2,
    openQuestions: 2,
    frozen: false,
    progress: 25,
    unread: 0,
    token: 'demo-workspace',
    messages: [
      {
        id: 'op1',
        sender: 'client',
        kind: 'chat',
        text: 'Sending over our draft Google Slides deck tonight for a visual overhaul.',
        timestamp: 'Tue',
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
    projectType: 'Website',
    priority: 'high',
    deadline: 'Jan 5',
    daysLeft: 5,
    nextAction: 'Confirm launch date & collect 5 page names',
    confirmedCount: 3,
    openQuestions: 2,
    frozen: false,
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
