import fs from "fs";
import path from "path";
import { getSources } from "../../scripts/sources-config.mjs";
import { auditUnitReview, citedQuotes, isolateLessonNumbers, UNIT_REVIEW_QUESTION_COUNT } from "../../src/lib/unit-review";
import type { Book, Chapter } from "../../src/types";
import type { PartManifest } from "../../src/types/catalog";
import type { DeepChallengingQuestion } from "../../src/types/deep-questions";
import type { UnitReview } from "../../src/types/unit-review";

let pass = 0;
let fail = 0;
function assert(condition: boolean, name: string) {
  if (condition) {
    console.log(`✅ PASS: ${name}`);
    pass++;
  } else {
    console.error(`❌ FAIL: ${name}`);
    fail++;
  }
}

const readJson = <T,>(...parts: string[]) => JSON.parse(fs.readFileSync(path.join(...parts), "utf8")) as T;
const sources = getSources("term-1");
const book = readJson<Book>(sources.canonicalBookFile);
const chapter = book.chapters.find((c) => c.id === "chapter-4") as Chapter;
const review = readJson<UnitReview>(sources.unitReviewsDir, "chapter-4", "review.json");
const questions = readJson<DeepChallengingQuestion[]>(sources.unitReviewsDir, "chapter-4", "questions.json");

const valid = auditUnitReview(review, questions, chapter);
assert(valid.length === 0, `chapter 4 review is valid ${valid.join("; ")}`);

// Each case breaks one thing in a copy; the audit must name it
function rejects(name: string, pattern: RegExp, change: (r: UnitReview, q: DeepChallengingQuestion[]) => void) {
  const r = structuredClone(review);
  const q = structuredClone(questions);
  change(r, q);
  assert(auditUnitReview(r, q, chapter).some((e) => pattern.test(e)), name);
}
const mcq = questions.findIndex((q) => q.options.length === 4);
rejects("rejects an altered book quote on the page", /not verbatim/, (r) => (r.links[0].quotes[0].text += " زيادة"));
rejects("rejects an altered book quote in an explanation", /not verbatim/, (_, q) => (q[0].depthExplanation += " «نص ليس من الكتاب» (ص 88)"));
rejects("rejects a page outside the chapter", /outside the chapter/, (r) => (r.stations[0].steps[0].pages = [3]));
rejects("rejects a question that stays inside one lesson", /at least two lessons/, (_, q) => (q[0].conceptIds = [q[0].conceptIds![0]]));
rejects("rejects a question that names no link", /must name a link/, (_, q) => (q[0].sourceBlockIds = ["link-99"]));
rejects("rejects a correct answer that is not its option", /does not match its option/, (_, q) => (q[mcq].correctAnswer = (q[mcq].correctAnswer! + 1) % 4));
rejects("rejects an easy question", /too low/, (_, q) => (q[0].difficulty = "easy" as never));
rejects("rejects a missing question", /needs 60 questions/, (_, q) => q.pop());
rejects("rejects a skipped lesson", /every lesson once/, (r) => r.stations.pop());
rejects("rejects a link whose chain skips one of its lessons", /chain must pass/, (r) => (r.links[0].chain = r.links[0].chain.slice(0, 1)));
assert(citedQuotes("«أ» (ص 90) ثم «ب» بلا صفحة").length === 1, "only «…» (ص N) counts as a book quote");

const isolated = isolateLessonNumbers({ id: "lesson-4-1", conceptIds: ["concept-4-1-01"], text: "الدرسين 4-1 و4-2" });
assert(isolated.id === "lesson-4-1" && isolated.conceptIds[0] === "concept-4-1-01", "ids keep their lesson numbers untouched");
assert(isolated.text === "الدرسين \u20664-1\u2069 و\u20664-2\u2069", "lesson numbers in text are isolated");

// Generated data (after build:data)
const partDir = path.resolve("public", "data", "secondary-2", "programming-ai", "term-1");
const manifest = readJson<PartManifest>(partDir, "manifest.json");
assert(manifest.unitReviewCounts?.["chapter-4"] === UNIT_REVIEW_QUESTION_COUNT, "manifest announces the chapter 4 review");
for (const [chapterId, count] of Object.entries(manifest.unitReviewCounts ?? {})) {
  const list = readJson<DeepChallengingQuestion[]>(partDir, "unit-reviews", `${chapterId}-questions.json`);
  const page = readJson<UnitReview>(partDir, "unit-reviews", `${chapterId}.json`);
  assert(list.length === count, `${chapterId}: generated file has ${count} questions`);
  assert(page.links.every((l) => list.some((q) => q.sourceBlockIds?.[0] === l.id)), `${chapterId}: every link has questions`);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
