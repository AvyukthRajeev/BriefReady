export type Status =
  | 'CONFIRMED'
  | 'CLIENT_CONFIRMED'
  | 'UNCLEAR'
  | 'MISSING'
  | 'UNVERIFIED'
  | 'CLARIFIED_PENDING_REVIEW';

export type RequirementCategory =
  | 'pages'
  | 'feature'
  | 'content'
  | 'deadline'
  | 'design'
  | 'acceptance';

export interface ContradictionEntry {
  messageId: string;
  exactQuote: string;
  value?: string;
}

export interface Requirement {
  id: string;
  category: RequirementCategory;
  value: string;
  status: Status;
  sourceMessageId: string | null;
  exactQuote: string | null;
  quoteStart?: number | null;
  quoteEnd?: number | null;
  clarificationQuestion: string | null;
  deferred: boolean;
  aiFallback?: boolean;
  contradiction?: string | null;
  contradictions?: ContradictionEntry[];
  lastChangedBy?: string;
  lastChangedAt?: string;
}

export interface Message {
  id: string;
  from: 'client' | 'freelancer';
  text: string;
}

export interface Task {
  id: string;
  requirementId: string;
  title: string;
  state: 'todo' | 'doing' | 'done';
}

export interface Session {
  id: string;
  ownerUid: string;
  stage: 'intake' | 'review' | 'executing';
  messages: Message[];
  requirements: Requirement[];
  tasks: Task[];
}
