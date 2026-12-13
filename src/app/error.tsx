"use client";

import { AlertTriangle, MessageCircle, RotateCcw } from "lucide-react";
import { FEEDBACK_URL } from "@/lib/launch";
import { usePrefs } from "@/lib/prefs";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { L } = usePrefs();

  return (
    <div className="app-canvas flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-fade-up rounded-[1.75rem] bg-white p-6 text-center shadow-card ring-1 ring-stone-100">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-extrabold tracking-tight text-ink">
          {L("Ada yang tidak beres", "Something went wrong")}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
          {L(
            "Halaman gagal dimuat. Datamu aman — coba muat ulang dulu. Kalau masih bermasalah, laporkan ke kami.",
            "This page failed to load. Your data is safe — try reloading first. If it keeps happening, report it to us."
          )}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3 text-sm font-bold text-white shadow-hero transition hover:bg-brand-600"
        >
          <RotateCcw className="h-4 w-4" />
          {L("Muat ulang", "Try again")}
        </button>
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-100 py-3 text-xs font-bold text-stone-600 transition hover:bg-stone-200"
        >
          <MessageCircle className="h-4 w-4" />
          {L("Laporkan masalah", "Report the problem")}
        </a>
      </div>
    </div>
  );
}
