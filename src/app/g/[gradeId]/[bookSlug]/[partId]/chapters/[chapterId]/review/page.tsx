import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  chapterHref,
  getLesson,
  getUnitReview,
  getUnitReviewLinkCounts,
  lessonHref,
  partHref,
  requirePart,
  staticParams,
  unitReviewHref,
  type PartRouteParams,
} from "@/content";
import { Breadcrumbs } from "@/components/catalog/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { UnitReviewView } from "@/components/unit-review/UnitReviewView";
import { breadcrumbJsonLd, pageMetadata, partTrail } from "@/lib/seo";

interface Props {
  params: Promise<PartRouteParams & { chapterId: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return staticParams.unitReviews();
}

async function load(params: Props["params"]) {
  const { chapterId, ...ref } = await params;
  const part = requirePart(ref);
  const chapter = part.chapters.find((c) => c.id === chapterId);
  const review = chapter ? getUnitReview(part.key, chapter.id) : null;
  if (!chapter || !review) notFound();
  return { part, chapter, review };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { part, chapter, review } = await load(params);
  return pageMetadata({
    title: `مراجعة الوحدة ${chapter.number} وربط الدروس: ${chapter.title} | ${part.bookTitle}`,
    description: review.bigIdea,
    path: unitReviewHref(part.key, chapter.id),
    type: "article",
  });
}

export default async function UnitReviewPage({ params }: Props) {
  const { part, chapter, review } = await load(params);
  const chapterUrl = chapterHref(part.key, chapter.id);
  const questionsPerLink = getUnitReviewLinkCounts(part.key, chapter.id);
  const lessons = chapter.lessons.map((ref) => {
    const lesson = getLesson(part.key, ref.id)!;
    return {
      id: ref.id,
      number: ref.number,
      title: ref.title,
      href: lessonHref(part.key, chapter.id, ref.slug),
      summary: lesson.summary ?? [],
      terms: lesson.keyConcepts.map((k) => ({ ar: k.termAr, en: k.termEn, definition: k.definition })),
    };
  });

  return (
    <div className="max-w-5xl mx-auto w-full px-4 py-8">
      <JsonLd
        data={breadcrumbJsonLd([
          ...partTrail(part),
          { name: `الفصل ${chapter.number}: ${chapter.title}`, path: chapterUrl },
          { name: "مراجعة الوحدة", path: unitReviewHref(part.key, chapter.id) },
        ])}
      />
      <div className="mb-4">
        <Breadcrumbs
          items={[
            { label: `${part.bookTitle} — ${part.partShortTitle}`, href: partHref(part.key) },
            { label: `الفصل ${chapter.number}`, href: chapterUrl },
            { label: "مراجعة الوحدة" },
          ]}
        />
      </div>
      <header className="mb-8 space-y-4">
        <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
          مراجعة الوحدة {chapter.number}: {chapter.title}
        </h1>
        <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-3xl">{review.bigIdea}</p>
        <p className="text-xs text-amber-200/90 leading-relaxed max-w-3xl">
          💡 توضيح إضافي: هذه الصفحة شرح للمراجعة وليست من نص الكتاب. ما تحت عنوان «من الكتاب» منقول منه حرفيًا.
        </p>
      </header>
      <UnitReviewView
        partKey={part.key}
        chapterNumber={chapter.number}
        review={review}
        lessons={lessons}
        questionCount={part.unitReviewCounts?.[chapter.id] ?? 0}
        questionsPerLink={questionsPerLink}
      />
    </div>
  );
}
