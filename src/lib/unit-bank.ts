/**
 * The unit question bank on the chapter page: the review bank (deep/<n>-review.json) plus, for units
 * with a unit review, its questions that link the lessons (unit-reviews/<chapterId>-questions.json).
 * Pure and client-safe.
 */
import type { PartManifest } from "@/types/catalog";
import type { DeepChallengingQuestion } from "@/types/deep-questions";

/** Element id of the bank on the chapter page. */
export const UNIT_BANK_ANCHOR = "unit-bank";
/** "all" = every linking question; otherwise the id of one link of the unit review ("link-3"). */
export type UnitBankTarget = "all" | (string & {});

export function unitBankCount(
  part: Pick<PartManifest, "deepQuestionCounts" | "unitReviewCounts">,
  chapter: { id: string; number: number }
): number {
  return (part.deepQuestionCounts[`${chapter.number}-review`] ?? 0) + (part.unitReviewCounts?.[chapter.id] ?? 0);
}

/** #unit-bank, or #unit-bank-links / #unit-bank-link-3 to open it on the linking questions. */
export function unitBankHash(target?: UnitBankTarget): string {
  if (!target) return `#${UNIT_BANK_ANCHOR}`;
  return `#${UNIT_BANK_ANCHOR}-${target === "all" ? "links" : target}`;
}

/** Null when the hash is not about the bank. */
export function parseUnitBankHash(hash: string): { target?: UnitBankTarget } | null {
  const rest = hash.match(/^#unit-bank(?:-(links|link-\d+))?$/);
  if (!rest) return null;
  if (!rest[1]) return {};
  return { target: rest[1] === "links" ? "all" : rest[1] };
}

/** Marks the unit review's questions with the link they belong to (authored in `sourceBlockIds`). */
export function tagLinkQuestions(questions: DeepChallengingQuestion[]): DeepChallengingQuestion[] {
  return questions.map((q) => ({ ...q, linkId: q.sourceBlockIds?.[0] }));
}
