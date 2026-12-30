import { describe, expect, it } from 'vitest';
import type { Session, Task } from '../shared/types.ts';
import { draftUpdate, progress } from '../src/lib/update.ts';

const makeTask = (
  id: string,
  title: string,
  state: Task['state'],
): Task => ({
  id,
  requirementId: `req-${id}`,
  title,
  state,
});

const baseSession: Session = {
  id: 'sess-1',
  ownerUid: 'user-1',
  stage: 'executing',
  messages: [],
  requirements: [],
  tasks: [],
};

describe('progress', () => {
  it('returns 0 when there are no tasks', () => {
    expect(progress([])).toBe(0);
  });

  it('returns 0 when no tasks are done', () => {
    const tasks = [
      makeTask('1', 'Design homepage', 'todo'),
      makeTask('2', 'Build intake form', 'doing'),
    ];
    expect(progress(tasks)).toBe(0);
  });

  it('returns 100 * done / total for partial completion', () => {
    const tasks = [
      makeTask('1', 'Setup', 'done'),
      makeTask('2', 'Intake UI', 'doing'),
      makeTask('3', 'API wiring', 'todo'),
    ];
    expect(progress(tasks)).toBeCloseTo(100 / 3, 5);
  });

  it('returns 100 when all tasks are done', () => {
    const tasks = [
      makeTask('1', 'Setup', 'done'),
      makeTask('2', 'Deploy', 'done'),
    ];
    expect(progress(tasks)).toBe(100);
  });
});

describe('draftUpdate', () => {
  it('formats done count, work in progress, and open questions', () => {
    const session: Session = {
      ...baseSession,
      tasks: [
        makeTask('1', 'Create wireframe', 'done'),
        makeTask('2', 'Build contact form', 'doing'),
        makeTask('3', 'Add analytics', 'todo'),
      ],
      requirements: [
        {
          id: 'r1',
          category: 'deadline',
          value: 'Launch soon',
          status: 'UNCLEAR',
          sourceMessageId: 'm1',
          exactQuote: 'launch soon',
          clarificationQuestion: 'What is the exact launch date?',
          deferred: false,
        },
        {
          id: 'r2',
          category: 'design',
          value: 'Blue theme',
          status: 'CONFIRMED',
          sourceMessageId: 'm1',
          exactQuote: 'blue theme',
          clarificationQuestion: 'Which shade of blue?',
          deferred: false,
        },
        {
          id: 'r3',
          category: 'content',
          value: 'Case studies',
          status: 'MISSING',
          sourceMessageId: null,
          exactQuote: null,
          clarificationQuestion: 'Will you supply case study copy?',
          deferred: true,
        },
      ],
    };

    const text = draftUpdate(session);

    expect(text).toContain('Status update (executing)');
    expect(text).toContain('Done: 1/3 (33%)');
    expect(text).toContain('- Build contact form');
    expect(text).not.toContain('- Create wireframe');
    expect(text).not.toContain('- Add analytics');
    expect(text).toContain('- What is the exact launch date?');
    expect(text).not.toContain('Which shade of blue?');
    expect(text).not.toContain('Will you supply case study copy?');
  });

  it('shows None when there is no work in progress or open questions', () => {
    const text = draftUpdate(baseSession);

    expect(text).toContain('Done: 0/0 (0%)');
    expect(text).toContain('In progress:\n- None');
    expect(text).toContain('Open questions:\n- None');
  });
});
