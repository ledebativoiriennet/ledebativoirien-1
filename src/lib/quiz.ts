/** Nombre de bonnes réponses. `answers` vient du navigateur : { idQuestion: indexChoisi }. */
export function scoreQuiz(questions: { id: string; answer: number }[], answers: unknown): number {
  if (!answers || typeof answers !== "object") return 0;
  const given = answers as Record<string, unknown>;
  return questions.filter((q) => Object.hasOwn(given, q.id) && given[q.id] === q.answer).length;
}
