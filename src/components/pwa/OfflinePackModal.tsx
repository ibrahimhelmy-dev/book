"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  DownloadCloud,
  CheckCircle2,
  X,
  FileText,
  Image as ImageIcon,
  Database,
  RefreshCw,
  HardDrive,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  Smartphone,
  Download,
} from "lucide-react";
import type { PartManifest } from "@/types/catalog";
import {
  deletePack,
  fetchLiveOfflineList,
  getPackStatus,
  packCacheName,
  savePack,
  type OfflinePackList,
  type OfflinePackRecord,
} from "@/lib/offline-db";
import { getAssetPath } from "@/lib/utils";
import { usePWA } from "@/context/PWAContext";

type PackStatus = "idle" | "downloading" | "verifying" | "ready" | "stale" | "partial_error" | "quota_error";

interface Props {
  part: PartManifest;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Urls per service-worker message. Small batches keep each service-worker event short: mobile
 * browsers stop a worker busy with one long event, which left a pack half downloaded.
 */
const BATCH_SIZE = 24;
/** Inactivity timeout for one batch; the next batch wakes a stopped service worker up again. */
const WATCHDOG_MS = 20000;
/** Parallel fetches when no service worker controls the page yet. */
const DIRECT_CONCURRENCY = 6;

const formatMB = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 2 : 1)} MB`;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Lookup keys a cached url may be stored under (packs from older versions also hold pages without the slash). */
function cacheKeysFor(url: string): string[] {
  const full = new URL(url, window.location.href).href;
  if (full.endsWith("/") && new URL(full).pathname !== "/") return [full, full.slice(0, -1)];
  return [full];
}

/** Asks the browser not to evict the downloaded packs when the device runs low on space. */
async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported: the pack still works, the browser just may evict it */
  }
}

/** Keeps the phone screen on while a pack downloads (a locked screen freezes the page). */
async function requestWakeLock(): Promise<{ release: () => Promise<void> } | null> {
  try {
    const wl = (navigator as any).wakeLock;
    return wl ? await wl.request("screen") : null;
  } catch {
    return null;
  }
}

export function OfflinePackModal({ part, isOpen, onClose }: Props) {
  const { isInstalled, promptInstall, refreshOfflinePackStatus } = usePWA();
  const [status, setStatus] = useState<PackStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<string>("");
  const [record, setRecord] = useState<OfflinePackRecord | null>(null);
  const [packList, setPackList] = useState<OfflinePackList | null>(null);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>("");

  const busyRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const unmountedRef = useRef(false);
  const packTitle = `${part.bookTitle} — ${part.partShortTitle}`;

  const loadList = useCallback(async (): Promise<OfflinePackList | null> => {
    // null when offline, or under `next dev` (the list is written by scripts/build.mjs after the export)
    const list = await fetchLiveOfflineList(part.key);
    if (list) setPackList(list);
    return list;
  }, [part.key]);

  const checkStatus = useCallback(
    async (liveList?: OfflinePackList | null) => {
      const { state, record: rec } = await getPackStatus(part, liveList);
      setRecord(rec);
      setStatus(state === "ready" ? "ready" : state === "stale" ? "stale" : "idle");
      await refreshOfflinePackStatus();
    },
    [part, refreshOfflinePackStatus]
  );

  useEffect(() => {
    if (!isOpen || busyRef.current) return;
    setPackList(null);
    setFailedUrls([]);
    setErrorMessage("");
    loadList().then(checkStatus);
  }, [isOpen, checkStatus, loadList]);

  // Detach service-worker listeners / timers and stop sending batches if the modal unmounts mid-download
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cleanupRef.current?.();
    };
  }, []);

  /**
   * Physical integrity audit: every listed url must be in this part's pack cache. The cache's key
   * list is read once (the service worker only stores 200 responses); matching url by url with
   * `ignoreSearch` scans the whole cache each time and took minutes on a phone.
   */
  const findMissing = async (requiredUrls: string[]): Promise<string[]> => {
    try {
      const cache = await caches.open(packCacheName(part.key));
      const keys = new Set((await cache.keys()).map((req) => req.url));
      return requiredUrls.filter((url) => !cacheKeysFor(url).some((key) => keys.has(key)));
    } catch (e) {
      console.warn("CacheStorage verification error:", e);
      return requiredUrls;
    }
  };

  // Audit and finalize: ONLY save the pack record if every listed file is physically present
  const runFinalVerification = async (list: OfflinePackList, allRequiredUrls: string[], onVerified?: () => void) => {
    setStatus("verifying");
    setCurrentStep("🔍 جاري التحقق النهائي من سلامة واكتمال كافة الملفات محلياً...");
    setProgress(95);

    const missing = await findMissing(allRequiredUrls);
    busyRef.current = false;

    if (missing.length === 0) {
      onVerified?.();
      const rec: OfflinePackRecord = {
        partKey: part.key,
        contentHash: list.contentHash || part.contentHash,
        packVersion: list.packVersion,
        downloadedAt: new Date().toISOString(),
        fileCount: allRequiredUrls.length,
        counts: list.counts,
        sizeBytes: list.bytes,
      };
      await savePack(rec);
      setRecord(rec);
      setProgress(100);
      setCurrentStep("اكتمل التحقق بنجاح! كافة ملفات هذا الجزء جاهزة للعمل بدون إنترنت 🚀");
      setTimeout(() => {
        checkStatus(list);
      }, 800);
    } else {
      setFailedUrls(missing);
      setStatus("partial_error");
      setErrorMessage(`لم يكتمل التحميل: فشل تنزيل ${missing.length} مورد من أصل ${allRequiredUrls.length}.`);
    }
  };

  /** One batch through the controlling service worker; resolves when it reports completion or goes quiet. */
  const swBatch = (
    controller: ServiceWorker,
    urls: string[],
    runId: string,
    batchIndex: number,
    onProgress: (done: number) => void
  ) =>
    new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = () => {
        if (timer) clearTimeout(timer);
        navigator.serviceWorker.removeEventListener("message", onMessage);
        cleanupRef.current = null;
        resolve();
      };
      const arm = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(finish, WATCHDOG_MS);
      };
      // A service worker from before batching does not echo runId / batchIndex: accept its messages too
      const isOurs = (d: any) =>
        d?.partKey === part.key && (d.runId === undefined || (d.runId === runId && d.batchIndex === batchIndex));
      function onMessage(event: MessageEvent) {
        if (!isOurs(event.data)) return;
        if (event.data.type === "OFFLINE_PACK_PROGRESS") {
          arm();
          onProgress(event.data.completed || 0);
        } else if (event.data.type === "OFFLINE_PACK_COMPLETE") {
          // A full device: stop here instead of failing every remaining file one by one
          if (event.data.quotaExceeded) reject(new DOMException("Storage is full", "QuotaExceededError"));
          finish();
        }
      }
      cleanupRef.current?.();
      cleanupRef.current = finish;
      navigator.serviceWorker.addEventListener("message", onMessage);
      arm();
      controller.postMessage({ type: "CACHE_OFFLINE_PACK", partKey: part.key, urls, runId, batchIndex, prune: false });
    });

  /** One batch fetched by the page itself (no service worker controls it yet). */
  const directBatch = async (cache: Cache, urls: string[], onProgress: (done: number) => void) => {
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < urls.length) {
        const url = urls[next++];
        try {
          const resp = await fetch(url, { cache: "no-cache" });
          if (resp.status === 200) {
            await cache.put(cacheKeysFor(url)[0], resp);
          }
        } catch (e: any) {
          if (e?.name === "QuotaExceededError") throw e;
        }
        onProgress(++done);
      }
    };
    await Promise.all(Array.from({ length: Math.min(DIRECT_CONCURRENCY, urls.length) }, worker));
  };

  const handleStartDownload = async (urlsToRetry?: string[]) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus("downloading");
    setProgress(0);
    setFailedUrls([]);
    setErrorMessage("");
    setCurrentStep("جاري تجهيز قائمة ملفات الحزمة...");

    const list = (await loadList()) ?? packList;
    if (!list) {
      busyRef.current = false;
      setStatus("partial_error");
      setErrorMessage("تعذّر تحميل قائمة ملفات الحزمة. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.");
      return;
    }

    const fullList = list.urls.map((url) => getAssetPath(url));
    const isRetry = !!urlsToRetry && urlsToRetry.length > 0;
    const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    let batchCount = 0;
    const wakeLock = await requestWakeLock();
    await requestPersistentStorage();

    /** Downloads `urls` in batches; progress counts against `total`. */
    const downloadAll = async (urls: string[], label: string) => {
      const total = urls.length;
      let doneBefore = 0;
      const report = (done: number) => {
        const overall = Math.min(total, doneBefore + done);
        setProgress(Math.min(94, Math.round((overall / Math.max(total, 1)) * 94)));
        setCurrentStep(`${label}: ${overall} من ${total} مورد...`);
      };
      report(0);
      const directCache = "caches" in window ? await caches.open(packCacheName(part.key)) : null;
      for (let i = 0; i < urls.length; i += BATCH_SIZE) {
        if (unmountedRef.current) return;
        const batch = urls.slice(i, i + BATCH_SIZE);
        const controller = navigator.serviceWorker?.controller;
        if (controller) {
          await swBatch(controller, batch, runId, batchCount++, report);
        } else if (directCache) {
          await directBatch(directCache, batch, report);
        }
        doneBefore += batch.length;
        report(0);
      }
    };

    try {
      if (!("caches" in window)) {
        await runFinalVerification(list, fullList);
        return;
      }

      await downloadAll(urlsToRetry && urlsToRetry.length > 0 ? urlsToRetry : fullList, "تنزيل الصفحات والبيانات والرسوم");
      // One automatic second pass over whatever did not land (a dropped request, a stopped worker)
      const missing = await findMissing(fullList);
      if (missing.length > 0 && !unmountedRef.current) {
        await downloadAll(missing, "إعادة تنزيل الملفات المتبقية");
      }
      if (unmountedRef.current) return;

      await runFinalVerification(list, fullList, () => {
        // Full download verified: drop the previous build's files from the pack cache
        if (!isRetry) {
          navigator.serviceWorker?.controller?.postMessage({
            type: "FINISH_OFFLINE_PACK",
            partKey: part.key,
            runId,
            batchCount,
          });
        }
      });
    } catch (error: any) {
      console.error("Failed to download offline pack:", error);
      busyRef.current = false;
      if (error?.name === "QuotaExceededError") {
        setStatus("quota_error");
        setErrorMessage("مساحة التخزين في جهازك ممتلئة. يرجى تحرير مساحة على القرص والمحاولة ثانية.");
      } else {
        setStatus("partial_error");
        setErrorMessage("حدث انقطاع في الشبكة أثناء تنزيل بعض الملفات. يمكنك إعادة المحاولة.");
      }
    } finally {
      busyRef.current = false;
      wakeLock?.release().catch(() => {});
    }
  };

  const handleClearCache = async () => {
    if (!confirm(`هل تريد حذف حزمة «${packTitle}» المحلية وإخلاء مساحة التخزين؟`)) return;
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: "DELETE_OFFLINE_PACK", partKey: part.key });
    } catch {
      /* no service worker */
    }
    if (typeof window !== "undefined" && "caches" in window) {
      await caches.delete(packCacheName(part.key)).catch(() => false);
    }
    await deletePack(part.key).catch(() => {});
    setRecord(null);
    setFailedUrls([]);
    setStatus("idle");
    await refreshOfflinePackStatus();
  };

  if (!isOpen) return null;

  const counts = packList?.counts ?? record?.counts ?? null;
  const sizeBytes = packList?.bytes ?? record?.sizeBytes ?? null;
  const downloadedDate = record?.downloadedAt ? formatDate(record.downloadedAt) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <DownloadCloud className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">{packTitle}</h3>
              <p className="text-xs text-slate-400">
                حزمة العمل بدون إنترنت (Offline Pack) — تنزيل هذا الجزء كاملاً للتصفح والحل دون اتصال
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PWA App Install Action Card */}
        <div className="p-4 bg-slate-950/90 border border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-inner">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">الخطوة ١: تثبيت المنصة كتطبيق (PWA)</span>
                <span className="px-1.5 py-0.2 rounded-md bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold">
                  تطبيق مستقل
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isInstalled
                  ? "المنصة مثبتة وتعمل كنافذة تطبيق مستقلة بدون شريط متصفح."
                  : "شغّل المنصة كبرنامج مستقل وسريع على سطح المكتب أو هاتفك."}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto shrink-0">
            {isInstalled ? (
              <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>مثبت بالفعل ✓</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await promptInstall();
                }}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/30 flex items-center justify-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تثبيت التطبيق الآن</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Breakdown Header */}
        <div className="text-right">
          <span className="text-xs font-bold text-slate-300">الخطوة ٢: محتويات حزمة {part.partShortTitle} بدون إنترنت:</span>
        </div>

        {/* Content Breakdown */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 text-center space-y-1">
            <FileText className="w-4 h-4 text-indigo-400 mx-auto" />
            <div className="text-lg font-black font-mono text-white">{part.stats.totalLessons}</div>
            <div className="text-[10px] text-slate-400">
              درساً {counts ? `• ${counts.pages} صفحة` : ""}
            </div>
          </div>
          <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 text-center space-y-1">
            <Database className="w-4 h-4 text-purple-400 mx-auto" />
            <div className="text-lg font-black font-mono text-white">{counts ? counts.data : "—"}</div>
            <div className="text-[10px] text-slate-400">ملف بيانات وأسئلة</div>
          </div>
          <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 text-center space-y-1">
            <ImageIcon className="w-4 h-4 text-emerald-400 mx-auto" />
            <div className="text-lg font-black font-mono text-white">{counts ? counts.images : "—"}</div>
            <div className="text-[10px] text-slate-400">مخططاً ورسماً</div>
          </div>
        </div>

        {/* Measured Size & Architectural Guarantee */}
        <div className="p-4 bg-indigo-950/30 border border-indigo-500/30 rounded-2xl space-y-2 text-xs">
          {sizeBytes ? (
            <div className="flex items-center justify-between font-semibold text-indigo-300">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-indigo-400" />
                الحجم التقريبي للحزمة:
              </span>
              <span className="font-mono bg-indigo-900/60 px-2 py-0.5 rounded-md border border-indigo-500/40 text-emerald-400 font-bold">
                ~{formatMB(sizeBytes)}
              </span>
            </div>
          ) : null}
          <p className="text-slate-300 leading-relaxed text-[11px]">
            كل محتوى التعلم والتدريب لهذا الجزء متاح محليًا بعد اكتمال تنزيل Offline Pack والتحقق من سلامته، ولا يعتمد على Backend أو حسابات مستخدمين، مع خضوع التخزين لسياسات المتصفح والجهاز.
          </p>
        </div>

        {/* State 1: Downloading or Verifying */}
        {(status === "downloading" || status === "verifying") && (
          <div className="space-y-3 p-4 bg-slate-950 rounded-2xl border border-slate-800 animate-fadeIn">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                {status === "verifying" ? "جاري الفحص والتحقق..." : "جاري التنزيل..."}
              </span>
              <span className="font-mono text-indigo-400">{progress}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 truncate">{currentStep}</p>
          </div>
        )}

        {/* State 2: Partial Error (explicit failure state) */}
        {status === "partial_error" && (
          <div className="p-4 bg-amber-950/40 border border-amber-500/50 rounded-2xl space-y-3 animate-fadeIn">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-amber-300">⚠️ لم يكتمل التحميل</div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  {errorMessage || `فشل تنزيل ${failedUrls.length} مورد بسبب بطء أو انقطاع اتصال الإنترنت.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleStartDownload(failedUrls)}
              className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {failedUrls.length > 0
                  ? `إعادة محاولة الموارد المتبقية (${failedUrls.length})`
                  : "إعادة المحاولة"}
              </span>
            </button>
          </div>
        )}

        {/* State 3: Quota Exceeded Error */}
        {status === "quota_error" && (
          <div className="p-4 bg-red-950/40 border border-red-500/50 rounded-2xl space-y-2 animate-fadeIn text-xs">
            <div className="flex items-center gap-2 font-bold text-red-400">
              <HardDrive className="w-4 h-4" />
              <span>مساحة التخزين ممتلئة</span>
            </div>
            <p className="text-slate-300 text-[11px]">
              لا توجد مساحة كافية على جهازك أو في المتصفح لتخزين الحزمة كاملة. يرجى إخلاء بعض المساحة وإعادة المحاولة.
            </p>
          </div>
        )}

        {/* State 4: Update available (downloaded pack is older than the current content) */}
        {status === "stale" && (
          <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-2xl flex items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-amber-300">تحديث متاح</div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  نُشر تحديث للمنصة أو لمحتوى هذا الجزء منذ آخر تنزيل. حدّث الحزمة لتحصل على أحدث نسخة بدون إنترنت.
                </p>
                {downloadedDate && <div className="text-[10px] text-slate-400">آخر تنزيل: {downloadedDate}</div>}
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearCache}
              title="حذف الحزمة وإخلاء المساحة"
              aria-label="حذف الحزمة"
              className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-900 rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* State 5: Verified Ready (only when every listed file is physically present) */}
        {status === "ready" && (
          <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-2xl flex items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  هذا الجزء جاهز ومفحوص تماماً للعمل بدون إنترنت
                </div>
                {record && (
                  <div className="text-[10px] text-slate-300 font-mono mt-0.5">
                    {record.counts.pages} صفحة • {record.counts.data} ملف بيانات • {record.counts.images} رسماً
                    {record.sizeBytes ? ` • ${formatMB(record.sizeBytes)}` : ""}
                  </div>
                )}
                {downloadedDate && <div className="text-[10px] text-slate-400">آخر تحديث: {downloadedDate}</div>}
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearCache}
              title="حذف الحزمة وإخلاء المساحة"
              aria-label="حذف الحزمة"
              className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-900 rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div>
          {status === "idle" && (
            <button
              type="button"
              onClick={() => handleStartDownload()}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            >
              <DownloadCloud className="w-5 h-5" />
              <span>
                تحميل {part.partShortTitle} كاملاً للعمل بدون إنترنت{sizeBytes ? ` (~${formatMB(sizeBytes)})` : ""}
              </span>
            </button>
          )}

          {status === "stale" && (
            <button
              type="button"
              onClick={() => handleStartDownload()}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-xl shadow-amber-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            >
              <RefreshCw className="w-5 h-5" />
              <span>تحديث الحزمة الآن{sizeBytes ? ` (~${formatMB(sizeBytes)})` : ""}</span>
            </button>
          )}

          {status === "ready" && (
            <button
              type="button"
              onClick={() => handleStartDownload()}
              className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
              <span>إعادة التنزيل والتحقق من سلامة الملفات</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
