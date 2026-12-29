import type { ProvenanceSource } from "./index";

export type CognitiveLevel =
  | "تحليل ومقارنة"
  | "تقييم واتخاذ قرار"
  | "تطبيق مركب"
  | "استكشاف أخطاء ونمذجة"
  | "فهم مباشر عميق"
  | "تمييز بين المفاهيم"
  | "تطبيق على موقف"
  | "تحليل واستنتاج"
  | "اكتشاف خطأ وتريكات"
  | "هلوسة والتحقق"
  | "أسئلة مركبة صعبة"
  | "فهم وتعريف"
  | "تطبيق سيناريو"
  | "كشف مفهوم خاطئ"
  | "تقييم"
  | "تحليل وربط"
  | "تركيب"
  | "تركيب وتقييم";

export type QuestionDifficulty = "easy" | "medium" | "hard" | "very-hard" | "expert";

export interface DeepQuestionProvenance {
  question: "derived-from-curriculum" | "official";
  explanation: "pedagogical-explanation";
  teacherPrompt: "pedagogical-extension";
}

export interface DeepQuestionValidation {
  distractorsPlausible: boolean;
  noExternalKnowledge: boolean;
  noDuplicate: boolean;
  conceptAligned: boolean;
  noAnswerLeakage?: boolean;
  optionsIndependent?: boolean;
}

export interface CurriculumEvidenceItem {
  excerpt: string;
  page: number;
  conceptId?: string;
}

/**
 * Exam question forms: numbered statements, two statements (assertion/reason), data to read or compute,
 * ordering steps, telling look-alikes apart, «ما عدا», deciding in a situation, true/false, essay.
 */
export type ExamForm = "statements" | "assertion" | "data" | "sequence" | "lookalike" | "except" | "decision" | "true_false" | "essay";

/** One gap of a fill_blank question (marked `____` in the question text, in order). */
export interface FillBlank {
  answer: string;
  /** Other spellings/forms accepted as correct (compared after Arabic normalization). */
  accept?: string[];
}

export interface DeepChallengingQuestion {
  question: string;
  options: string[]; // mcq: 4 options; true_false: ["صواب", "خطأ"]; fill_blank / essay: []
  answer: string;
  difficulty: QuestionDifficulty;
  id?: string;
  authoredId?: string;
  lessonId?: string;
  lessonNumber?: string; // e.g. "1-1", "1-2", "4-4"
  index?: number; // 1 to 50
  type?: "mcq" | "true_false" | "fill_blank" | "scenario" | "essay";
  /** true_false whose statement is false: the corrected statement («صحّح الخطأ»). */
  correction?: string;
  /** fill_blank: one entry per `____` in the question. */
  blanks?: FillBlank[];
  /** essay: the points a complete answer must cover (the learner self-checks them). */
  keyPoints?: string[];
  title?: string;
  modelAnswer?: string;
  cognitiveLevel?: CognitiveLevel;
  conceptId?: string;
  secondaryConceptIds?: string[];
  conceptIds?: string[];
  contentOrigin?: "official" | "authored";
  contentProvenance?: DeepQuestionProvenance;
  scenario?: string;
  correctAnswer?: number; // 0 | 1 | 2 | 3
  correctAnswerText?: string;
  /** Authored hint: a guiding question that does not give the answer away (shown as «توضيح إضافي»). */
  hint?: string;
  /** Built by build:data when there is no authored hint: concept names + source pages. */
  bookHint?: { terms: string[]; pages: number[] };
  misconceptionTrap?: string;
  depthExplanation?: string;
  teacherDiscussionPrompt?: string;
  trapType?: string;
  isExamLikely?: boolean;
  isUnitReview?: boolean;
  /** «تركات امتحان»: an authored trap question (authored/trap-questions) shown as its own difficulty level. */
  isExamTrick?: boolean;
  source?: ProvenanceSource & {
    curriculumEvidence?: string | CurriculumEvidenceItem;
  };
  validation?: DeepQuestionValidation;
  sourceBlockIds?: string[];
  /** How a unit review's question is asked (src/lib/unit-review.ts requires a mix of forms). */
  examForm?: ExamForm;
  /** Set at runtime on a unit review's questions: the link between lessons they practise. */
  linkId?: string;
}
