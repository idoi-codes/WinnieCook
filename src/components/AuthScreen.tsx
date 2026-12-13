"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  ShoppingBasket,
  Smile,
  UserRound,
  Wallet,
} from "lucide-react";
import { BRAND_LOGO } from "@/lib/preferences";
import { usePrefs } from "@/lib/prefs";

type Mode = "login" | "register";

export default function AuthScreen() {
  const router = useRouter();
  const { lang, update, L } = usePrefs();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          displayName,
          remember,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ??
            L("Terjadi kesalahan. Coba lagi.", "Something went wrong. Try again.")
        );
        return;
      }
      router.refresh();
    } catch {
      setError(
        L(
          "Tidak bisa terhubung. Periksa koneksi lalu coba lagi.",
          "Can't connect. Check your connection and try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-canvas relative flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6 lg:p-8">
      <div className="absolute right-4 top-4 z-10 flex overflow-hidden rounded-full bg-white/90 p-0.5 shadow-soft ring-1 ring-stone-100 backdrop-blur lg:right-10 lg:top-10">
        {(["id", "en"] as const).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => update({ lang: code })}
            aria-pressed={lang === code}
            className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
              lang === code
                ? "bg-brand text-white"
                : "text-stone-500 hover:text-ink"
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      <div className="w-full animate-fade-up lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:overflow-hidden lg:rounded-[2.5rem] lg:bg-white lg:shadow-card lg:ring-1 lg:ring-stone-200/70">
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#1F3D2B] via-[#265833] to-[#2E6F40] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full bg-black/10" />
          <div className="relative">
            <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-white/95 shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={BRAND_LOGO}
                alt="Logo WinnieCook"
                className="h-full w-full object-contain p-1.5"
              />
            </span>
            <h2 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight">
              {L("Masak hemat,", "Cook smart,")}
              <br />
              {L("tanpa drama belanja.", "without grocery drama.")}
            </h2>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">
              {L(
                "Menu mingguan yang pas dengan budget, porsi, dan seleramu — satu daftar belanja untuk semuanya.",
                "A weekly menu that fits your budget, portions, and taste — one shopping list for everything."
              )}
            </p>
          </div>
          <ul className="relative mt-10 space-y-4 text-sm font-semibold text-white/85">
            {[
              {
                Icon: Wallet,
                text: L(
                  "Budget terjaga, bahan dihitung sekali",
                  "Budget kept in check, ingredients counted once"
                ),
              },
              {
                Icon: ShoppingBasket,
                text: L(
                  "Daftar belanja mingguan yang akurat",
                  "Accurate weekly shopping lists"
                ),
              },
              {
                Icon: ShieldCheck,
                text: L(
                  "Sesuai selera, alergi, dan alat dapur",
                  "Matched to taste, allergies, and kitchen tools"
                ),
              },
            ].map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/15">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
          <p className="relative mt-10 text-[11px] font-medium text-white/45">
            WinnieCook ·{" "}
            {L("meal planner hemat untuk anak kos", "budget meal planner for students")}
          </p>
        </aside>

        <div className="p-0 lg:flex lg:flex-col lg:justify-center lg:p-9">
        <div className="mb-6 flex flex-col items-center justify-center gap-3 lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BRAND_LOGO}
            alt="Logo WinnieCook"
            className="h-28 w-28 object-contain drop-shadow-sm"
          />
          <p className="text-3xl font-extrabold tracking-tight text-ink">
            WinnieCook
          </p>
        </div>

        <div className="rounded-[2rem] border border-stone-200/80 bg-white p-5 shadow-card sm:p-6 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === "login"
                  ? "bg-white text-ink shadow-soft"
                  : "text-stone-500 hover:text-ink"
              }`}
            >
              {L("Masuk", "Sign in")}
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                mode === "register"
                  ? "bg-white text-ink shadow-soft"
                  : "text-stone-500 hover:text-ink"
              }`}
            >
              {L("Daftar", "Sign up")}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="displayName"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-stone-500"
                >
                  {L("Nama panggilan", "Display name")}
                </label>
                <div className="relative">
                  <Smile className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="displayName"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={L("Mau dipanggil apa?", "What should we call you?")}
                    maxLength={40}
                    autoComplete="name"
                    className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3.5 pl-11 pr-4 text-sm font-medium text-ink placeholder:text-stone-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-stone-500"
              >
                Username
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={L("mis. winnie", "e.g. winnie")}
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3.5 pl-11 pr-4 text-sm font-medium text-ink placeholder:text-stone-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-stone-500"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "register"
                      ? L("Minimal 6 karakter", "At least 6 characters")
                      : L("Password kamu", "Your password")
                  }
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  required
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3.5 pl-11 pr-12 text-sm font-medium text-ink placeholder:text-stone-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? L("Sembunyikan password", "Hide password")
                      : L("Tampilkan password", "Show password")
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl bg-stone-50 px-3.5 py-3 ring-1 ring-stone-100">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-brand accent-[#1C1917] focus:ring-brand-200"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-ink">
                  {L("Ingat saya", "Remember me")}
                </span>
                <span className="block text-[10px] font-medium text-stone-500">
                  {L(
                    "Tetap masuk selama 30 hari di perangkat ini",
                    "Stay signed in for 30 days on this device"
                  )}
                </span>
              </span>
            </label>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-100">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-sm font-bold text-white shadow-hero transition hover:bg-brand-600 active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {mode === "login"
                    ? L("Masuk ke dapur", "Enter the kitchen")
                    : L("Buat akun baru", "Create account")}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {mode === "register" && (
            <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
              {L("Dengan mendaftar, kamu menyetujui", "By signing up, you agree to our")}{" "}
              <Link
                href="/terms"
                className="font-bold text-brand hover:text-brand-600"
              >
                {L("Syarat & Ketentuan", "Terms of Service")}
              </Link>{" "}
              {L("dan", "and")}{" "}
              <Link
                href="/privacy"
                className="font-bold text-brand hover:text-brand-600"
              >
                {L("Kebijakan Privasi", "Privacy Policy")}
              </Link>
              .
            </p>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
          {L(
            "Akun kamu hanya menyimpan preferensi masak — tanpa email, tanpa ribet.",
            "Your account only stores cooking preferences — no email, no hassle."
          )}
        </p>
        <div className="mt-2 flex items-center justify-center gap-2 text-[11px] font-semibold text-stone-500">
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
    </div>
  );
}
