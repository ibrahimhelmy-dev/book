/**
 * Unit reviews (مراجعة الوحدة): validation of authored/unit-reviews/<chapterId>/{review,questions}.json.
 *
 * Pure (no data imports): the data build calls it and fails on any problem, so a review can't reach
 * the site with an altered quote, a question that stays inside one lesson, or an uncovered concept.
 */
import type { Chapter } from "@/types";
import type { DeepChallengingQuestion } from "@/types/deep-questions";
import type { UnitReview } from "@/types/unit-review";
import { TRUE_FALSE_OPTIONS, questionKind, splitBlanks } from "@/lib/deep-question-kinds";

/** Every unit review carries exactly this many linking questions. */
export const UNIT_REVIEW_QUESTION_COUNT = 60;

const HARD = ["hard", "very-hard", "expert"];
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const trimEnd = (s: string) => squash(s).replace(/[.،؛]$/, "");

function collectStrings(value: unknown, out: string[]): string[] {
  if (typeof value === "string") out.push(squash(value));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** «…» (ص N): the notation that marks a text as quoted from the book. */
export function citedQuotes(text: string): { text: string; page: number }[] {
  return [...text.matchAll(/«([^»]+)»\s*\(ص (\d+)\)/g)].map((m) => ({ text: m[1], page: Number(m[2]) }));
}

/**
 * Wraps every lesson number («4-1») in direction isolates: after an Arabic word the browser would
 * otherwise draw it as «1-4». Works in plain text, so also in <option> labels. Ids are left alone.
 */
export function isolateLessonNumbers<T>(value: T): T {
  if (typeof value === "string") return value.replace(/(?<![\w-])\d-\d(?![\w-])/g, "\u2066$&\u2069") as T;
  if (Array.isArray(value)) return value.map(isolateLessonNumbers) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, isolateLessonNumbers(v)])) as T;
  }
  return value;
}

/** Every problem found, empty when the review is valid. `chapter` must be the canonical one (no merged answers). */
export function auditUnitReview(review: UnitReview, questions: DeepChallengingQuestion[], chapter: Chapter): string[] {
  const errors: string[] = [];
  const lessons = new Map(chapter.lessons.map((l) => [l.id, l]));
  // Questions of the lesson are left out: their model answers are not the book's explanation text.
  const texts = new Map(chapter.lessons.map((l) => [l.id, collectStrings({ ...l, questions: undefined }, [])]));
  const allTexts = [...texts.values()].flat();
  const pages = new Set(chapter.lessons.flatMap((l) => l.source?.pages ?? []));
  const lessonOfConcept = new Map(chapter.lessons.flatMap((l) => (l.keyConcepts ?? []).flatMap((c) => (c.id ? [[c.id, l.id] as const] : []))));

  const checkLesson = (id: string, where: string) => lessons.has(id) || errors.push(`${where}: unknown lesson ${id}`);
  const checkPages = (list: number[], where: string) => {
    if (!list.length || list.some((p) => !pages.has(p))) errors.push(`${where}: pages [${list}] outside the chapter`);
  };
  const inOrder = (ids: string[], where: string) => {
    if (ids.join() !== chapter.lessons.map((l) => l.id).join()) errors.push(`${where}: must cover every lesson once, in order`);
  };

  if (review.chapterId !== chapter.id) errors.push(`chapterId is ${review.chapterId}`);
  inOrder(review.stations.map((s) => s.lessonId), "stations");
  for (const s of review.stations) {
    if (s.steps.length < 3) errors.push(`station ${s.lessonId}: needs at least 3 explained steps`);
    s.steps.forEach((step, i) => checkPages(step.pages, `station ${s.lessonId} step ${i + 1}`));
  }
  checkPages([review.example.page], "example");
  review.confusables.forEach((c) =>
    c.items.forEach((i) => {
      checkLesson(i.lessonId, `confusable «${c.title}»`);
      checkPages([i.page], `confusable «${c.title}»`);
    })
  );
  for (const link of review.links) {
    if (new Set(link.lessonIds).size < 2) errors.push(`${link.id}: must connect at least two lessons`);
    link.lessonIds.forEach((id) => checkLesson(id, link.id));
    if ([...new Set(link.chain.map((c) => c.lessonId))].sort().join() !== [...link.lessonIds].sort().join()) {
      errors.push(`${link.id}: its chain must pass through exactly the lessons it lists`);
    }
    for (const q of link.quotes) {
      checkPages([q.page], link.id);
      if (!link.lessonIds.includes(q.lessonId)) errors.push(`${link.id}: quote from ${q.lessonId}, which the link does not list`);
      if (!texts.get(q.lessonId)?.some((t) => t.includes(trimEnd(q.text)))) errors.push(`${link.id}: quote is not verbatim in ${q.lessonId}: ${q.text}`);
    }
  }

  if (questions.length !== UNIT_REVIEW_QUESTION_COUNT) errors.push(`needs ${UNIT_REVIEW_QUESTION_COUNT} questions, has ${questions.length}`);
  const seen = new Set<string>();
  const perLink = new Map(review.links.map((l) => [l.id, 0]));
  const usedConcepts = new Set<string>();
  questions.forEach((q, i) => {
    const tag = q.id || `#${i + 1}`;
    const fail = (msg: string) => errors.push(`${tag}: ${msg}`);
    if (!q.id || seen.has(q.id)) fail("missing or duplicate id");
    seen.add(tag);
    if (!q.question?.trim() || !q.misconceptionTrap?.trim() || !q.depthExplanation?.trim()) fail("empty question, trap or explanation");
    if (!HARD.includes(q.difficulty)) fail(`difficulty ${q.difficulty} is too low for a unit review`);

    const linkId = q.sourceBlockIds?.[0] ?? "";
    if (perLink.has(linkId)) perLink.set(linkId, perLink.get(linkId)! + 1);
    else fail(`sourceBlockIds must name a link, got "${linkId}"`);

    const concepts = q.conceptIds ?? [];
    concepts.forEach((c) => (lessonOfConcept.has(c) ? usedConcepts.add(c) : fail(`unknown concept ${c}`)));
    if (new Set(concepts.map((c) => lessonOfConcept.get(c))).size < 2) fail("must connect concepts of at least two lessons");
    checkPages(q.source?.pages ?? [], tag);

    const kind = questionKind(q);
    if (kind === "mcq") {
      if (q.options.length !== 4 || new Set(q.options.map(squash)).size !== 4) fail("needs 4 distinct options");
      if (q.options[q.correctAnswer ?? -1] !== q.correctAnswerText || q.answer !== q.correctAnswerText) fail("correct answer does not match its option");
    } else if (kind === "true_false") {
      if (q.options.join() !== TRUE_FALSE_OPTIONS.join() || q.options[q.correctAnswer ?? -1] !== q.answer) fail("invalid true/false answer");
      if (q.correctAnswer === 1 && !q.correction?.trim()) fail("a false statement needs its correction");
    } else if (kind === "fill_blank") {
      if (!q.blanks?.length || splitBlanks(q.question).length !== q.blanks.length + 1) fail("blanks do not match the gaps");
    } else if (!q.modelAnswer?.trim() || (q.keyPoints?.length ?? 0) < 2) fail("an essay needs a model answer and 2+ key points");

    for (const quote of citedQuotes([q.depthExplanation, q.modelAnswer, q.correction].filter(Boolean).join("\n"))) {
      if (!pages.has(quote.page)) fail(`cites page ${quote.page}, outside the chapter`);
      if (!allTexts.some((t) => t.includes(trimEnd(quote.text)))) fail(`quote is not verbatim in the chapter: ${quote.text}`);
    }
  });
  perLink.forEach((n, id) => n === 0 && errors.push(`${id}: has no questions`));
  const missing = [...lessonOfConcept.keys()].filter((c) => !usedConcepts.has(c));
  if (missing.length) errors.push(`concepts no question uses: ${missing.join(", ")}`);
  return errors;
}
