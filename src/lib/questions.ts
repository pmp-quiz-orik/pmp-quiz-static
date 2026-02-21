import type { Question, Chapter } from "./types";
import { getBasePath } from "./utils";

let questionsCache: Question[] | null = null;
let chaptersCache: Chapter[] | null = null;

export async function loadQuestions(): Promise<Question[]> {
  if (questionsCache) return questionsCache;
  const res = await fetch(`${getBasePath()}/data/questions.json`);
  if (!res.ok) throw new Error("Failed to load questions");
  questionsCache = (await res.json()) as Question[];
  return questionsCache;
}

export async function loadChapters(): Promise<Chapter[]> {
  if (chaptersCache) return chaptersCache;
  const res = await fetch(`${getBasePath()}/data/chapters.json`);
  if (!res.ok) throw new Error("Failed to load chapters");
  chaptersCache = (await res.json()) as Chapter[];
  return chaptersCache;
}

export function getQuestionsByChapter(
  questions: Question[],
  chapterSlug: string
): Question[] {
  return questions.filter((q) => q.chapterSlug === chapterSlug);
}

export function getQuestionById(
  questions: Question[],
  id: string
): Question | undefined {
  return questions.find((q) => q.id === id);
}

export function getQuestionsByIds(
  questions: Question[],
  ids: string[]
): Question[] {
  const idSet = new Set(ids);
  const map = new Map(questions.filter((q) => idSet.has(q.id)).map((q) => [q.id, q]));
  return ids.map((id) => map.get(id)).filter((q): q is Question => q !== undefined);
}
