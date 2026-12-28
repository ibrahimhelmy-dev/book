"use client";

import React from "react";
import Link from "next/link";
import { Network } from "lucide-react";
import { unitReviewHref } from "@/content/paths";

/** Last row of a unit in the curriculum index: opens its one-page review. */
export function UnitReviewLink({
  partKey,
  chapterId,
  chapterNumber,
  pathname,
  onNavigate,
}: {
  partKey: string;
  chapterId: string;
  chapterNumber: number;
  pathname: string;
  onNavigate?: () => void;
}) {
  const href = unitReviewHref(partKey, chapterId);
  const isActive = pathname.replace(/\/?$/, "/") === href;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={`p-2.5 rounded-xl text-xs flex items-center gap-2 transition-all ${
        isActive ? "bg-indigo-600 text-white font-bold" : "text-indigo-300 hover:bg-slate-800/70 hover:text-white"
      }`}
    >
      <Network className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">مراجعة الوحدة {chapterNumber} وربط الدروس</span>
    </Link>
  );
}
