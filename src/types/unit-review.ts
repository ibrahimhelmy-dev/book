/**
 * مراجعة الوحدة: صفحة واحدة تربط دروس الوحدة، ومعها أسئلة ربط.
 *
 * Authored content (authored/unit-reviews/<chapterId>/review.json). Only `quotes` are the book's own
 * words: `build:data` rejects a quote that is not verbatim in its lesson. Everything else is an
 * explanation and the page marks it as «💡 توضيح إضافي».
 */
export interface UnitStation {
  lessonId: string;
  /** The question this lesson answers. */
  question: string;
  /** What the learner brings from the previous station, and why it is not enough yet. */
  carry: string;
  /** The explanation: each step follows from the one before it. */
  steps: { title: string; text: string; pages: number[] }[];
  /** The unit's running example (`UnitReview.example`), one stage further. */
  example: string;
  /** What the learner has in hand after the lesson. */
  output: string;
  /** The question that leads to the next lesson (the last one closes the loop). */
  handoff: string;
  check: { question: string; answer: string };
}

export interface UnitQuote {
  lessonId: string;
  label?: string;
  text: string;
  page: number;
}

/** One idea that runs through two or more lessons; its questions carry `sourceBlockIds: [id]`. */
export interface UnitLink {
  id: string;
  title: string;
  lessonIds: string[];
  idea: string;
  /** Cause and effect across the lessons, in reading order. */
  chain: { lessonId: string; text: string }[];
  /** What the chain adds up to. */
  so: string;
  example: string;
  quotes: UnitQuote[];
  trap: string;
}

/** Terms of different lessons that are easily mixed up, and the question that tells them apart. */
export interface UnitConfusable {
  title: string;
  tell: string;
  items: { term: string; lessonId: string; meaning: string; page: number }[];
}

export interface UnitReview {
  chapterId: string;
  contentOrigin: "authored";
  bigIdea: string;
  /** One case that runs through every station. */
  example: { title: string; scenario: string; page: number };
  stations: UnitStation[];
  links: UnitLink[];
  confusables: UnitConfusable[];
  /** The whole unit as one chain of sentences. */
  recap: string[];
}
