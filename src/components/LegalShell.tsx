"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { CONTACT_EMAIL, gmailComposeUrl } from "@/lib/launch";
import { usePrefs } from "@/lib/prefs";

export function LegalContact() {
  return (
    <a
      href={gmailComposeUrl({ subject: "Halo WinnieCook" })}
      target="_blank"
      rel="noreferrer"
      className="font-bold text-brand hover:text-brand-600"
    >
      {CONTACT_EMAIL}
    </a>
  );
}

export default function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  const { L } = usePrefs();

  return (
    <div className="app-canvas min-h-dvh px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-2xl animate-fade-up">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[11px] font-bold text-stone-600 shadow-soft ring-1 ring-stone-100 transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {L("Kembali ke aplikasi", "Back to the app")}
        </Link>

        <h1 className="mt-5 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
          {title}
        </h1>
        <p className="mt-1 text-[11px] font-semibold text-stone-400">
          {L("Terakhir diperbarui", "Last updated")}: {updated}
        </p>

        <article
          className="mt-5 overflow-hidden rounded-[1.75rem] bg-white p-5 text-[13px] leading-relaxed text-stone-600 shadow-soft ring-1 ring-stone-100 sm:p-6 [&_a:hover]:underline [&_h2]:mt-6 [&_h2]:text-sm [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-ink [&_h2:first-child]:mt-0 [&_li]:mt-1 [&_li]:pl-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5"
        >
          {children}
        </article>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-stone-500">
          <Link href="/privacy" className="hover:text-ink">
            {L("Kebijakan Privasi", "Privacy Policy")}
          </Link>
          <span className="text-stone-300">·</span>
          <Link href="/terms" className="hover:text-ink">
            {L("Syarat & Ketentuan", "Terms of Service")}
          </Link>
        </div>
      </div>
    </div>
  );
}
