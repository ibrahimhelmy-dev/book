import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDown, BookOpen, HelpCircle, RotateCcw, Target, Wrench } from "lucide-react";
import type { UnitReview } from "@/types/unit-review";
import { LinkQuestionsLink } from "@/components/common/UnitBankLink";

export interface ReviewLesson {
  id: string;
  number: string;
  title: string;
  href: string;
  /** The book's own closing summary of the lesson. */
  summary: string[];
  /** The book's own key terms. */
  terms: { ar: string; en?: string; definition: string }[];
}

interface Props {
  partKey: string;
  chapterNumber: number;
  review: UnitReview;
  lessons: ReviewLesson[];
  questionCount: number;
  questionsPerLink: Record<string, number>;
}

const PRACTICE_BUTTON =
  "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors";

const NAV = [
  { id: "journey", label: "رحلة الوحدة" },
  { id: "links", label: "محاور الربط" },
  { id: "confusables", label: "لا تخلط بينها" },
  { id: "recap", label: "الوحدة في دقيقة" },
  { id: "questions", label: "الأسئلة" },
];

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-4">
      <div>
        <h2 id={`${id}-title`} className="text-xl sm:text-2xl font-black text-white">
          {title}
        </h2>
        {intro && <p className="mt-1.5 text-sm text-slate-400 leading-relaxed max-w-2xl">{intro}</p>}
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

function PageRef({ pages }: { pages: number[] }) {
  return <span className="mr-1.5 text-xs text-slate-400 whitespace-nowrap">(ص {pages.join("، ")})</span>;
}

/** A numbered chain: the line between the markers shows that each item follows from the one before it. */
function Chain({ items }: { items: { key: string; marker: React.ReactNode; body: React.ReactNode }[] }) {
  return (
    <ol>
      {items.map((item, i) => (
        <li key={item.key} className="flex gap-3 sm:gap-4">
          <div className="flex flex-col items-center shrink-0">
            {item.marker}
            {i < items.length - 1 && <span aria-hidden className="w-px flex-1 my-1.5 bg-indigo-500/30" />}
          </div>
          <div className={`min-w-0 flex-1 ${i < items.length - 1 ? "pb-5" : ""}`}>{item.body}</div>
        </li>
      ))}
    </ol>
  );
}

const StepNumber = ({ n }: { n: number }) => (
  <span className="w-7 h-7 rounded-full bg-indigo-500/15 border border-indigo-500/40 text-indigo-200 text-xs font-bold flex items-center justify-center">{n}</span>
);

function ExampleBox({ label, text }: { label: string; text: string }) {
  return (
    <div className="p-4 sm:p-5 rounded-xl bg-sky-950/30 border border-sky-500/25">
      <p className="text-xs font-bold text-sky-300 flex items-center gap-1.5 mb-2">
        <Wrench className="w-3.5 h-3.5" /> {label}
      </p>
      <p className="text-sm sm:text-base text-slate-200 leading-loose">
        <LessonText text={text} />
      </p>
    </div>
  );
}

/** The unit on one page: one journey through its lessons, then the ideas that cross them, then what not to mix up. */
export function UnitReviewView({ partKey, chapterNumber, review, lessons, questionCount, questionsPerLink }: Props) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const bank = { partKey, chapterId: review.chapterId, chapterNumber };
  const LessonTag = ({ id }: { id: string }) => {
    const lesson = byId.get(id)!;
    return (
      <Link
        href={lesson.href}
        title={lesson.title}
        className="inline-flex shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:text-white text-[11px] font-mono font-bold transition-colors"
      >
        {lesson.number}
      </Link>
    );
  };

  return (
    <div className="space-y-12 sm:space-y-16">
      <nav aria-label="أقسام المراجعة" className="flex flex-wrap gap-2">
        {NAV.map((n) => (
          <a
            key={n.id}
            href={`#${n.id}`}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-xs font-bold text-slate-300 hover:text-white transition-colors"
          >
            {n.label}
          </a>
        ))}
      </nav>

      <Section id="journey" title="رحلة الوحدة" intro="اقرأها بالترتيب: كل محطة تبدأ مما خرجت به من المحطة السابقة.">
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {review.stations.map((s) => (
            <li key={s.lessonId}>
              <a
                href={`#station-${s.lessonId}`}
                className="h-full p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 flex items-start gap-2.5 transition-colors"
              >
                <span className="text-xs font-mono font-bold text-indigo-300 mt-0.5 whitespace-nowrap">{byId.get(s.lessonId)!.number}</span>
                <span className="text-sm font-bold text-slate-100 leading-snug">{s.question}</span>
              </a>
            </li>
          ))}
        </ol>
        <ExampleBox label={review.example.title} text={review.example.scenario} />

        <div>
          {review.stations.map((s, i) => {
            const lesson = byId.get(s.lessonId)!;
            const last = i === review.stations.length - 1;
            return (
              <React.Fragment key={s.lessonId}>
                <article
                  id={`station-${s.lessonId}`}
                  className="scroll-mt-20 p-4 sm:p-7 rounded-2xl sm:rounded-3xl bg-slate-900/80 border border-slate-800 space-y-6"
                >
                  <header className="space-y-3">
                    <div className="flex items-center gap-2">
                      <LessonTag id={s.lessonId} />
                      <span className="text-xs text-slate-400 leading-snug">{lesson.title}</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-white leading-snug">{s.question}</h3>
                    <p className="text-sm sm:text-base text-indigo-200 leading-loose max-w-3xl">
                      <strong className="text-indigo-300">من أين نبدأ؟ </strong>
                      <LessonText text={s.carry} />
                    </p>
                  </header>

                  <div className="grid gap-6 lg:grid-cols-[5fr_3fr] lg:items-start">
                    <Chain
                      items={s.steps.map((step, n) => ({
                        key: step.title,
                        marker: <StepNumber n={n + 1} />,
                        body: (
                          <>
                            <h4 className="text-base font-bold text-white leading-7">{step.title}</h4>
                            <p className="mt-1 text-sm sm:text-base text-slate-300 leading-loose">
                              {step.text}
                              <PageRef pages={step.pages} />
                            </p>
                          </>
                        ),
                      }))}
                    />
                    <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-3 text-sm leading-relaxed">
                      <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" /> من الكتاب
                      </p>
                      {lesson.summary.map((t) => (
                        <p key={t} className="font-bold text-emerald-100">
                          {t}
                        </p>
                      ))}
                      <details>
                        <summary className="py-1 text-xs font-bold text-emerald-300 cursor-pointer">مصطلحات الدرس ({lesson.terms.length})</summary>
                        <dl className="mt-2 space-y-2.5">
                          {lesson.terms.map((t) => (
                            <div key={t.ar}>
                              <dt className="font-bold text-white">
                                {t.ar} {t.en && <bdi className="text-xs font-mono font-normal text-slate-400">{t.en}</bdi>}
                              </dt>
                              <dd className="text-slate-300">{t.definition}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    </div>
                  </div>

                  <ExampleBox label="نطبّق على المثال" text={s.example} />

                  <details className="rounded-xl border border-slate-700 bg-slate-950/40">
                    <summary className="p-4 text-sm font-bold text-slate-100 leading-relaxed cursor-pointer">
                      <HelpCircle className="inline w-4 h-4 ml-1.5 text-amber-400" />
                      فكّر ثم افتح الإجابة: {s.check.question}
                    </summary>
                    <p className="px-4 pb-4 text-sm sm:text-base text-slate-300 leading-loose">{s.check.answer}</p>
                  </details>
                </article>

                <div className="py-5 px-4 sm:px-8 flex gap-3 sm:gap-4 items-start">
                  {last ? (
                    <RotateCcw className="w-6 h-6 mt-0.5 shrink-0 text-indigo-400" />
                  ) : (
                    <ArrowDown className="w-6 h-6 mt-0.5 shrink-0 text-indigo-400" />
                  )}
                  <div className="text-sm sm:text-base leading-loose">
                    <p className="text-slate-300">
                      <strong className="text-white">خرجنا بـ: </strong>
                      {s.output}
                    </p>
                    <p className="font-bold text-indigo-300">
                      <LessonText text={s.handoff} />
                    </p>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </Section>

      <Section id="links" title="محاور الربط" intro="الآن نقرأ الوحدة بالعرض: فكرة واحدة تمر في أكثر من درس. تتبّع السلسلة، ثم حل أسئلة المحور قبل أن تنتقل إلى ما بعده.">
        <div className="space-y-4">
          {review.links.map((link, i) => (
            <article key={link.id} id={link.id} className="scroll-mt-20 p-5 sm:p-7 rounded-2xl sm:rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
              <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {link.lessonIds.map((id) => (
                    <LessonTag key={id} id={id} />
                  ))}
                </div>
                <h3 className="text-lg sm:text-xl font-black text-white leading-snug">
                  {i + 1}. {link.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
                  <LessonText text={link.idea} />
                </p>
              </header>
              <div className="grid gap-4 lg:grid-cols-[5fr_3fr] lg:items-start">
                <div>
                  <Chain
                    items={link.chain.map((c) => ({
                      key: c.text,
                      marker: <LessonTag id={c.lessonId} />,
                      body: (
                        <p className="text-sm sm:text-base text-slate-200 leading-loose -mt-1">
                          <LessonText text={c.text} />
                        </p>
                      ),
                    }))}
                  />
                  <p className="mt-4 text-sm sm:text-base font-bold text-indigo-200 leading-loose">
                    <span className="text-indigo-400">إذن: </span>
                    <LessonText text={link.so} />
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-3">
                  <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" /> من الكتاب
                  </p>
                  {link.quotes.map((q) => (
                    <blockquote key={q.text} className="text-sm text-slate-200 leading-relaxed">
                      <span className="font-mono text-[11px] font-bold text-emerald-300 ml-1.5">{byId.get(q.lessonId)!.number}</span>
                      {q.label && <strong className="text-emerald-200">{q.label}: </strong>}«{q.text}»
                      <PageRef pages={[q.page]} />
                    </blockquote>
                  ))}
                </div>
              </div>
              <ExampleBox label="مثال" text={link.example} />
              <p className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-sm text-amber-100 leading-relaxed flex gap-2.5">
                <AlertTriangle className="w-4 h-4 mt-1 text-amber-400 shrink-0" />
                <span>
                  <strong className="text-amber-300">انتبه: </strong>
                  <LessonText text={link.trap} />
                </span>
              </p>
              <LinkQuestionsLink {...bank} target={link.id} className={PRACTICE_BUTTON}>
                <Target className="w-4 h-4" /> اختبر نفسك في هذا المحور ({questionsPerLink[link.id] ?? 0})
              </LinkQuestionsLink>
            </article>
          ))}
        </div>
      </Section>

      <Section id="confusables" title="لا تخلط بينها" intro="مصطلحات من دروس مختلفة تتشابه في اللفظ أو المعنى. اسأل السؤال الفارق وستعرف أيها المقصود.">
        <div className="grid gap-4 lg:grid-cols-2">
          {review.confusables.map((c) => (
            <article key={c.title} className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
              <h3 className="text-base font-black text-white">{c.title}</h3>
              <p className="text-sm font-bold text-indigo-300 leading-relaxed">{c.tell}</p>
              <dl className="divide-y divide-slate-800">
                {c.items.map((item) => (
                  <div key={item.term} className="py-2.5 first:pt-0 last:pb-0">
                    <dt className="flex items-center gap-2 text-sm font-bold text-white">
                      <LessonTag id={item.lessonId} />
                      {item.term}
                    </dt>
                    <dd className="mt-1 text-sm text-slate-300 leading-relaxed">
                      {item.meaning}
                      <PageRef pages={[item.page]} />
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      </Section>

      <Section id="recap" title="الوحدة في دقيقة" intro="كل جملة تقود إلى التي بعدها. اقرأها مرة، ثم حاول أن تقولها بالترتيب دون أن تنظر.">
        <div className="p-4 sm:p-7 rounded-2xl sm:rounded-3xl bg-slate-900/80 border border-slate-800">
          <Chain
            items={review.recap.map((text, n) => ({
              key: text,
              marker: <StepNumber n={n + 1} />,
              body: <p className="text-sm sm:text-base font-bold text-slate-100 leading-7">{text}</p>,
            }))}
          />
        </div>
      </Section>

      <Section
        id="questions"
        title="أسئلة ربط الدروس"
        intro={`${questionCount} سؤالًا من أصعب مستوى، وتجدها في بنك أسئلة الوحدة تحت النوع «ربط الدروس». بعد كل إجابة ستجد الفخ ونص الكتاب بصفحته.`}
      >
        <LinkQuestionsLink {...bank} target="all" className={PRACTICE_BUTTON}>
          <Target className="w-4 h-4" /> افتح أسئلة الربط في بنك الوحدة ({questionCount})
        </LinkQuestionsLink>
      </Section>
    </div>
  );
}
