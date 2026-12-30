import type { Session, Task } from '../../shared/types.ts';

export function progress(tasks: Task[]): number {
  if (tasks.length === 0) {
    return 0;
  }

  const doneCount = tasks.filter((task) => task.state === 'done').length;
  return (100 * doneCount) / tasks.length;
}

export function draftUpdate(session: Session): string {
  const totalTasks = session.tasks.length;
  const doneCount = session.tasks.filter((task) => task.state === 'done').length;
  const percent = Math.round(progress(session.tasks));

  const inProgressTasks = session.tasks
    .filter((task) => task.state === 'doing')
    .map((task) => task.title);

  const openQuestions = session.requirements
    .filter(
      (req) =>
        !req.deferred &&
        req.status !== 'CONFIRMED' &&
        req.clarificationQuestion !== null &&
        req.clarificationQuestion.trim().length > 0,
    )
    .map((req) => req.clarificationQuestion!.trim());

  const lines: string[] = [
    `Status update (${session.stage})`,
    `Done: ${doneCount}/${totalTasks} (${percent}%)`,
    '',
    'In progress:',
    ...(inProgressTasks.length > 0
      ? inProgressTasks.map((title) => `- ${title}`)
      : ['- None']),
    '',
    'Open questions:',
    ...(openQuestions.length > 0
      ? openQuestions.map((question) => `- ${question}`)
      : ['- None']),
  ];

  return lines.join('\n');
}
