/**
 * مراجعة الوحدة: خلاصة قصيرة تربط دروس الوحدة، ومعها أسئلة ربط في بنك الوحدة.
 *
 * Authored content (authored/unit-reviews/<chapterId>/review.json): a teacher's cheat sheet in
 * Egyptian Arabic, not a second explanation of the lessons. The page marks all of it as
 * «💡 توضيح إضافي»; `build:data` rejects lines that are too long.
 */
export interface UnitStation {
  lessonId: string;
  /** What this lesson does in the unit, in two or three words. */
  step: string;
  /** The lesson's ideas in order, a few words each. */
  ideas: string[];
  /** The one line that leads to the next lesson. */
  next: string;
}

/** One idea that runs through two or more lessons; its questions carry `sourceBlockIds: [id]`. */
export interface UnitLink {
  id: string;
  title: string;
  lessonIds: string[];
  line: string;
}

/** Terms that are easily mixed up, and the question that tells them apart. */
export interface UnitConfusable {
  tell: string;
  items: { term: string; lessonId: string; meaning: string; page: number }[];
}

/** A statement that looks right in the exam, and what is actually right. */
export interface UnitTrap {
  lessonIds: string[];
  wrong: string;
  right: string;
  pages: number[];
}

export interface UnitReview {
  chapterId: string;
  contentOrigin: "authored";
  bigIdea: string;
  stations: UnitStation[];
  links: UnitLink[];
  confusables: UnitConfusable[];
  /** How to spot a trap by its wording. */
  trapHint: string;
  traps: UnitTrap[];
}
