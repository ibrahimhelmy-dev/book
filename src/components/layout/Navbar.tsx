"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Sparkles,
  BookA,
  Award,
  LayoutDashboard,
  Search,
  Menu,
  X,
  DownloadCloud,
  RefreshCw,
  Smartphone,
  CheckCircle,
  Library,
} from "lucide-react";
import type { NavCatalog } from "@/types/catalog";
import { partHref } from "@/content/paths";
import { SITE_NAME } from "@/lib/site";
import { usePWA } from "@/context/PWAContext";
import { useActivePart } from "./PartProvider";
import { PartSwitcher } from "./PartSwitcher";

function navLinksFor(partKey: string | null) {
  if (!partKey) {
    return [
      { href: "/", label: "الكتب الدراسية", icon: Library },
      { href: "/dashboard/", label: "لوحة الإنجاز", icon: LayoutDashboard },
    ];
  }
  return [
    { href: partHref(partKey), label: "الرئيسية", icon: BookOpen },
    { href: partHref(partKey, "exams"), label: "الأسئلة والامتحانات", icon: Award },
    { href: partHref(partKey, "simulators"), label: "المحاكيات التفاعلية", icon: Sparkles },
    { href: partHref(partKey, "glossary"), label: "المصطلحات", icon: BookA },
    { href: "/dashboard/", label: "لوحة الإنجاز", icon: LayoutDashboard },
  ];
}

const normalizePath = (p: string) => (p.endsWith("/") ? p : `${p}/`);

const SearchModal = dynamic(
  () => import("../common/SearchModal").then((mod) => mod.SearchModal),
  { ssr: false }
);

const LessonsIndexDrawer = dynamic(
  () => import("../common/LessonsIndexDrawer").then((mod) => mod.LessonsIndexDrawer),
  { ssr: false }
);

const OfflinePackModal = dynamic(
  () => import("../pwa/OfflinePackModal").then((mod) => mod.OfflinePackModal),
  { ssr: false }
);

export function Navbar({ catalog }: { catalog: NavCatalog }) {
  const pathname = usePathname();
  const params = useParams<{ gradeId?: string; bookSlug?: string; partId?: string }>();
  const routePartKey =
    params?.gradeId && params?.bookSlug && params?.partId ? `${params.gradeId}/${params.bookSlug}/${params.partId}` : null;
  const activePart = useActivePart();
  // Part-scoped links follow the part in the URL; on catalog pages they follow the last visited part.
  const linkPartKey = routePartKey ?? activePart?.key ?? null;
  const NAV_LINKS = navLinksFor(linkPartKey);
  const isActiveLink = (href: string) => {
    const current = normalizePath(pathname || "/");
    if (href === "/" || (linkPartKey && href === partHref(linkPartKey))) return current === href;
    return current.startsWith(href);
  };
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isIndexOpen, setIsIndexOpen] = useState(false);

  const {
    isInstalled,
    promptInstall,
    isOfflinePackReady,
    offlinePackState,
    isOfflinePackModalOpen,
    setIsOfflinePackModalOpen,
  } = usePWA();
  const isOfflinePackStale = offlinePackState === "stale";

  // Automatically scroll to the very top on every screen navigation
  React.useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
    }
  }, [pathname]);

  return (
    <>
      {/* Simple, Non-fixed Clean Header */}
      <header className="w-full bg-slate-950 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 h-16">
            {/* Clean Brand Title */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <Link href="/" className="flex items-center gap-3 group shrink-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md group-hover:bg-indigo-500 transition-colors">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="text-right hidden lg:block">
                  <div className="text-sm font-bold text-white tracking-tight">{SITE_NAME}</div>
                </div>
              </Link>

              <PartSwitcher catalog={catalog} activeKey={linkPartKey} />
            </div>

            {/* Clear, Minimal Navigation Links */}
            <nav className="hidden md:flex items-center gap-1.5" suppressHydrationWarning>
              {NAV_LINKS.map((link) => {
                const Icon = link.icon;
                const isActive = isActiveLink(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    suppressHydrationWarning
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      isActive
                        ? "bg-indigo-600 text-white"
                        : "text-slate-300 hover:text-white hover:bg-slate-900"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span suppressHydrationWarning>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Quick Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {activePart && (<>
              {/* Search button */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center gap-2 text-xs"
                title="بحث (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline text-slate-400">بحث...</span>
              </button>

              {/* Lessons Index Drawer Launcher */}
              <button
                type="button"
                onClick={() => setIsIndexOpen(true)}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 hover:text-white text-xs font-bold transition-all cursor-pointer hidden sm:flex items-center gap-1.5 shadow-xs hover:scale-105 active:scale-95"
                title="فتح فهرس الدروس والمنهج"
                aria-label="فهرس الدروس"
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">فهرس الدروس</span>
              </button>

              </>)}
              {/* PWA Install Button (Desktop/Tablet) */}
              {!isInstalled ? (
                <button
                  type="button"
                  onClick={() => promptInstall()}
                  className="hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:text-white text-xs font-bold transition-all cursor-pointer items-center gap-1.5 shadow-xs hover:scale-105 active:scale-95"
                  title="تثبيت المنصة كتطبيق على جهازك للعمل دون متصفح"
                  aria-label="تثبيت التطبيق"
                >
                  <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="hidden lg:inline">تثبيت التطبيق</span>
                </button>
              ) : (
                <div
                  className="hidden sm:flex px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold items-center gap-1"
                  title="التطبيق يعمل في وضع التثبيت المستقل"
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden xl:inline text-[11px]">مُثبَّت</span>
                </div>
              )}

              {activePart && (<>
              {/* Offline Pack Download Launcher (Desktop) */}
              <button
                type="button"
                onClick={() => setIsOfflinePackModalOpen(true)}
                className={`relative hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer items-center gap-1.5 shadow-xs hover:scale-105 active:scale-95 ${
                  isOfflinePackStale
                    ? "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-300"
                    : isOfflinePackReady
                      ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300"
                      : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-400 hover:text-emerald-300"
                }`}
                title={isOfflinePackStale ? "يوجد تحديث للنسخة المحفوظة محلياً — اضغط لتحميله" : "تحميل المنهج كاملاً للعمل بدون إنترنت"}
                aria-label={isOfflinePackStale ? "تحديث متاح للنسخة المحفوظة محلياً" : "تحميل المنهج بدون إنترنت"}
              >
                {isOfflinePackStale ? (
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <DownloadCloud className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="hidden lg:inline">
                  {isOfflinePackStale ? "تحديث متاح 🔄" : isOfflinePackReady ? "محفوظ محلياً ✓" : "بدون إنترنت"}
                </span>
                {isOfflinePackStale && (
                  <span className="absolute -top-1 -left-1 flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
                  </span>
                )}
              </button>

              </>)}
              {/* Mobile Install Button (compact) */}
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => promptInstall()}
                  className="hidden p-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 transition-colors cursor-pointer"
                  title="تثبيت التطبيق"
                  aria-label="تثبيت التطبيق"
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              )}

              {activePart && (<>
              {/* Offline Pack Download Launcher (Mobile compact) */}
              <button
                type="button"
                onClick={() => setIsOfflinePackModalOpen(true)}
                className={`relative sm:hidden shrink-0 px-2 py-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
                  isOfflinePackStale
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                    : isOfflinePackReady
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-400"
                }`}
                title={isOfflinePackStale ? "تحديث متاح للنسخة المحفوظة محلياً" : "تحميل المنهج بدون إنترنت"}
                aria-label={isOfflinePackStale ? "تحديث متاح للنسخة المحفوظة محلياً" : "تحميل المنهج بدون إنترنت"}
              >
                {isOfflinePackStale ? <RefreshCw className="w-4 h-4" /> : <DownloadCloud className="w-4 h-4" />}
                <span aria-hidden="true">
                  {isOfflinePackStale ? "تحديث" : isOfflinePackReady ? "محفوظ ✓" : "بدون نت"}
                </span>
                {isOfflinePackStale && (
                  <span className="absolute -top-1 -left-1 flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
                  </span>
                )}
              </button>

              </>)}
              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label="القائمة"
                aria-expanded={isMobileMenuOpen}
                className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-slate-950 p-3 space-y-1">
            {/* PWA Install Button in Mobile Menu */}
            {!isInstalled && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  promptInstall();
                }}
                className="w-full p-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors text-indigo-300 bg-indigo-950/50 hover:bg-indigo-900/60 border border-indigo-500/40 text-right cursor-pointer"
              >
                <Smartphone className="w-4 h-4 text-indigo-400" />
                <span>تثبيت التطبيق على جهازك (PWA) 📲</span>
              </button>
            )}

            {activePart && (<>
            {/* Offline Pack Action in Mobile Menu */}
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsOfflinePackModalOpen(true);
              }}
              className={`w-full p-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors text-right cursor-pointer border ${
                isOfflinePackStale
                  ? "text-amber-300 bg-amber-950/40 hover:bg-amber-900/50 border-amber-500/40"
                  : "text-emerald-300 bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-500/30"
              }`}
            >
              {isOfflinePackStale ? (
                <RefreshCw className="w-4 h-4 text-amber-400" />
              ) : (
                <DownloadCloud className="w-4 h-4 text-emerald-400" />
              )}
              <span>
                {isOfflinePackStale
                  ? "تحديث متاح للنسخة المحفوظة محلياً — اضغط للتحميل 🔄"
                  : isOfflinePackReady
                    ? "المنهج محفوظ محلياً بدون إنترنت ✓"
                    : "تحميل المنهج بدون إنترنت (Offline Pack) ⚡"}
              </span>
            </button>

            {/* Direct Quick Index in Mobile Menu */}
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsIndexOpen(true);
              }}
              className="w-full p-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-right cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-indigo-400" />
              <span>فهرس المنهج والدروس 📚</span>
            </button>
            </>)}

            {NAV_LINKS.map((link) => {
              const Icon = link.icon;
              const isActive = isActiveLink(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  suppressHydrationWarning
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`p-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors block ${
                    isActive ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span suppressHydrationWarning>{link.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {activePart && (
        <>
          <LessonsIndexDrawer part={activePart} isOpen={isIndexOpen} onClose={() => setIsIndexOpen(false)} />
          <SearchModal part={activePart} isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
          <OfflinePackModal
            part={activePart}
            isOpen={isOfflinePackModalOpen}
            onClose={() => setIsOfflinePackModalOpen(false)}
          />
        </>
      )}
    </>
  );
}
