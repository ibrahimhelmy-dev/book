import React from "react";
import Link from "next/link";
import { Check, Target, X } from "lucide-react";
import type { UnitReview } from "@/types/unit-review";
import { LinkQuestionsLink } from "@/components/common/UnitBankLink";

export interface ReviewLesson {
  id: string;
  number: string;
  title: string;
  href: string;
}

interface Props {
  partKey: string;
  chapterNumber: number;
  review: UnitReview;
  lessons: ReviewLesson[];
  questionCount: number;
  questionsPerLink: Record<string, number>;
}

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="text-lg sm:text-xl font-black text-white">
          {title}
        </h2>
        {hint && <p className="text-sm text-slate-400 leading-relaxed">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Keeps a lesson number («4-1») on one line inside running text. */
function LessonText({ text }: { text: string }) {
  return text.split(/(\d-\d)/).map((part, i) =>
    i % 2 ? (
      <bdi key={i} className="whitespace-nowrap">
        {part}
      </bdi>
    ) : (
      part
    )
  );
}

const PageRef = ({ pages }: { pages: number[] }) => (
  <span className="mr-1 text-xs text-slate-400 whitespace-nowrap">(ص {pages.join("، ")})</span>
);

/** The unit on one short page: the order of its ideas, what links them, what looks alike, and the exam traps. */
export function UnitReviewView({ partKey, chapterNumber, review, lessons, questionCount, questionsPerLink }: Props) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const bank = { partKey, chapterId: review.chapterId, chapterNumber };
  const LessonTag = ({ id }: { id: string }) => {
    const lesson = byId.get(id)!;
    return (
      <Link
        href={lesson.href}
        title={lesson.title}
        className="inline-block shrink-0 whitespace-nowrap px-1.5 rounded-md bg-indigo-500/15 text-indigo-300 hover:text-white text-[11px] leading-5 font-mono font-bold transition-colors"
      >
        {lesson.number}
      </Link>
    );
  };

  return (
    <div className="space-y-8">
      <Section id="order" title="ترتيب الأفكار">
        <ol className="grid gap-px rounded-2xl overflow-hidden border border-slate-800 bg-slate-800 sm:grid-cols-2 lg:grid-cols-4">
          {review.stations.map((s) => (
            <li key={s.lessonId} className="p-3.5 bg-slate-900 flex flex-col gap-1.5">
              <h3 className="flex items-center gap-2 text-base font-black text-white">
                <LessonTag id={s.lessonId} /> {s.step}
              </h3>
              <ul className="text-sm text-slate-300 leading-relaxed">
                {s.ideas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
              <p className="mt-auto text-sm font-bold text-indigo-300">← {s.next}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="links" title="الدروس ماسكة في بعض إزاي؟" hint="الرقم بيفتح أسئلة المحور في بنك الوحدة.">
        <ul className="rounded-2xl border border-slate-800 bg-slate-900 divide-y divide-slate-800">
          {review.links.map((link) => (
            <li key={link.id} className="px-3.5 py-2.5 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  {link.lessonIds.map((id) => (
                    <LessonTag key={id} id={id} />
                  ))}
                </div>
                <p className="mt-0.5 text-sm text-slate-200 leading-relaxed">
                  <LessonText text={link.line} />
                </p>
              </div>
              <LinkQuestionsLink
                {...bank}
                target={link.id}
                label={`أسئلة محور «${link.title}» (${questionsPerLink[link.id] ?? 0})`}
                className="shrink-0 min-h-10 px-3 rounded-xl border border-indigo-500/40 text-indigo-200 hover:bg-indigo-600 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Target className="w-3.5 h-3.5" /> {questionsPerLink[link.id] ?? 0}
              </LinkQuestionsLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="confusables" title="المتشابهات">
        <div className="grid gap-px rounded-2xl overflow-hidden border border-slate-800 bg-slate-800 md:grid-cols-2">
          {review.confusables.map((c) => (
            <article key={c.tell} className="p-3.5 bg-slate-900">
              <h3 className="text-sm font-black text-amber-300">{c.tell}</h3>
              <ul className="mt-1 space-y-0.5">
                {c.items.map((item) => (
                  <li key={item.term} className="text-sm text-slate-300 leading-relaxed">
                    <LessonTag id={item.lessonId} /> <strong className="text-white">{item.term}:</strong> {item.meaning}
                    <PageRef pages={[item.page]} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </Section>

      <Section id="traps" title="التركات" hint={review.trapHint}>
        <ul className="grid gap-px rounded-2xl overflow-hidden border border-slate-800 bg-slate-800 md:grid-cols-2">
          {review.traps.map((t) => (
            <li key={t.wrong} className="p-3.5 bg-slate-900 text-sm leading-relaxed">
              <p className="flex gap-2 text-rose-200">
                <X aria-label="غلط" className="w-4 h-4 mt-1 shrink-0 text-rose-400" />
                <span>
                  {t.lessonIds.map((id) => (
                    <React.Fragment key={id}>
                      <LessonTag id={id} />{" "}
                    </React.Fragment>
                  ))}
                  {t.wrong}
                </span>
              </p>
              <p className="flex gap-2 text-slate-100">
                <Check aria-label="الصح" className="w-4 h-4 mt-1 shrink-0 text-emerald-400" />
                <span>
                  <LessonText text={t.right} />
                  <PageRef pages={t.pages} />
                </span>
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <LinkQuestionsLink
        {...bank}
        target="all"
        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold transition-colors"
      >
        <Target className="w-4 h-4" /> افتح أسئلة الربط في بنك الوحدة ({questionCount})
      </LinkQuestionsLink>
    </div>
  );
}
