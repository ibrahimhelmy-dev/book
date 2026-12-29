/**
 * Unit reviews (مراجعة الوحدة): validation of authored/unit-reviews/<chapterId>/{review,questions}.json.
 *
 * Pure (no data imports): the data build calls it and fails on any problem, so a review can't reach
 * the site with an altered quote, a question that stays inside one lesson, or an uncovered concept.
 */
import type { Chapter } from "@/types";
import type { DeepChallengingQuestion, ExamForm } from "@/types/deep-questions";
import type { UnitReview } from "@/types/unit-review";
import { TRUE_FALSE_OPTIONS, questionKind, splitBlanks } from "@/lib/deep-question-kinds";

/** Every unit review carries exactly this many linking questions. */
export const UNIT_REVIEW_QUESTION_COUNT = 60;

/** The page is a cheat sheet: a line longer than this is an explanation and belongs in the lesson. */
export const UNIT_REVIEW_LINE_MAX = 120;

/** The least number of questions of each form in a review, so it reads like an exam and not like one template. */
export const EXAM_FORM_MIN: Record<ExamForm, number> = {
  statements: 8,
  assertion: 6,
  data: 8,
  sequence: 4,
  lookalike: 6,
  except: 4,
  decision: 6,
  true_false: 4,
  essay: 6,
};

/** The fixed options of an "assertion" question. */
export const ASSERTION_OPTIONS = [
  "العبارتان صحيحتان، والثانية تفسر الأولى",
  "العبارتان صحيحتان، والثانية لا تفسر الأولى",
  "العبارة الأولى صحيحة، والثانية خاطئة",
  "العبارة الأولى خاطئة، والثانية صحيحة",
];

const OPTION_LETTERS = ["أ", "ب", "ج", "د"];
const HARD = ["very-hard", "expert"];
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

/** Every problem found, empty when the review is valid. `chapter` must be the canonical one (no merged answers). */
export function auditUnitReview(review: UnitReview, questions: DeepChallengingQuestion[], chapter: Chapter): string[] {
  const errors: string[] = [];
  const lessons = new Map(chapter.lessons.map((l) => [l.id, l]));
  // Questions of the lesson are left out: their model answers are not the book's explanation text.
  const allTexts = chapter.lessons.flatMap((l) => collectStrings({ ...l, questions: undefined }, []));
  const pages = new Set(chapter.lessons.flatMap((l) => l.source?.pages ?? []));
  const lessonOfConcept = new Map(chapter.lessons.flatMap((l) => (l.keyConcepts ?? []).flatMap((c) => (c.id ? [[c.id, l.id] as const] : []))));

  const checkLesson = (id: string, where: string) => lessons.has(id) || errors.push(`${where}: unknown lesson ${id}`);
  const checkPages = (list: number[], where: string) => {
    if (!list.length || list.some((p) => !pages.has(p))) errors.push(`${where}: pages [${list}] outside the chapter`);
  };
  const inOrder = (ids: string[], where: string) => {
    if (ids.join() !== chapter.lessons.map((l) => l.id).join()) errors.push(`${where}: must cover every lesson once, in order`);
  };

  const checkShort = (list: string[], where: string) =>
    list.forEach((t) => {
      if (!t?.trim() || t.length > UNIT_REVIEW_LINE_MAX) errors.push(`${where}: must be 1-${UNIT_REVIEW_LINE_MAX} characters: ${t}`);
    });

  if (review.chapterId !== chapter.id) errors.push(`chapterId is ${review.chapterId}`);
  checkShort([review.bigIdea, review.trapHint], "review");
  inOrder(review.stations.map((s) => s.lessonId), "stations");
  review.stations.forEach((s) => checkShort([s.step, ...s.ideas, s.next], `station ${s.lessonId}`));
  for (const link of review.links) {
    if (new Set(link.lessonIds).size < 2) errors.push(`${link.id}: must connect at least two lessons`);
    link.lessonIds.forEach((id) => checkLesson(id, link.id));
    checkShort([link.title, link.line], link.id);
  }
  for (const c of review.confusables) {
    const where = `confusable «${c.tell}»`;
    if (c.items.length < 2) errors.push(`${where}: needs at least two terms`);
    for (const i of c.items) {
      checkLesson(i.lessonId, where);
      checkPages([i.page], where);
      checkShort([c.tell, i.term, i.meaning], where);
    }
  }
  for (const t of review.traps) {
    const where = `trap «${t.wrong}»`;
    t.lessonIds.forEach((id) => checkLesson(id, where));
    checkPages(t.pages, where);
    checkShort([t.wrong, t.right], where);
  }

  if (questions.length !== UNIT_REVIEW_QUESTION_COUNT) errors.push(`needs ${UNIT_REVIEW_QUESTION_COUNT} questions, has ${questions.length}`);
  const seen = new Set<string>();
  const perLink = new Map(review.links.map((l) => [l.id, 0]));
  const usedConcepts = new Set<string>();
  const perForm = new Map((Object.keys(EXAM_FORM_MIN) as ExamForm[]).map((f) => [f, 0]));
  const positions = [0, 0, 0, 0];
  let freeMcq = 0; // four-option questions whose options are the author's own
  let longestIsCorrect = 0;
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

    if (q.examForm && perForm.has(q.examForm)) perForm.set(q.examForm, perForm.get(q.examForm)! + 1);
    else fail(`unknown examForm ${q.examForm}`);
    if (squash(q.question).length > 600) fail("the question is too long for an exam (600 characters at most)");

    const kind = questionKind(q);
    if (kind === "mcq") {
      if (q.examForm === "assertion") {
        if (q.options.join() !== ASSERTION_OPTIONS.join()) fail("an assertion question uses the fixed options");
      } else {
        const right = q.correctAnswer ?? 0;
        freeMcq++;
        positions[right]++;
        if (q.options.every((o, k) => k === right || o.length < q.options[right].length)) longestIsCorrect++;
        OPTION_LETTERS.forEach((l, k) => {
          if (k !== right && !q.depthExplanation?.includes(`(${l})`)) fail(`does not explain why option (${l}) is wrong`);
        });
      }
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
  perForm.forEach((n, form) => n < EXAM_FORM_MIN[form] && errors.push(`needs at least ${EXAM_FORM_MIN[form]} "${form}" questions, has ${n}`));
  // The answer must not be guessable from its place or its length
  if (positions.some((n) => n < freeMcq * 0.15 || n > freeMcq * 0.35)) errors.push(`correct answers are not spread over the options: ${positions}`);
  if (longestIsCorrect > freeMcq * 0.35) errors.push(`the longest option is the correct one in ${longestIsCorrect} of ${freeMcq} questions`);
  perLink.forEach((n, id) => n === 0 && errors.push(`${id}: has no questions`));
  const missing = [...lessonOfConcept.keys()].filter((c) => !usedConcepts.has(c));
  if (missing.length) errors.push(`concepts no question uses: ${missing.join(", ")}`);
  return errors;
}
