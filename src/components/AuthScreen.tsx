"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Smile,
  Sparkles,
  UserRound,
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

  function fillDemo() {
    setMode("login");
    setUsername("winnie");
    setPassword("winnie123");
    setError(null);
  }

  function fillAdminDemo() {
    setMode("login");
    setUsername("admin");
    setPassword("admin123");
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
    <div className="app-canvas relative flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6">
      <div className="absolute right-4 top-4 flex overflow-hidden rounded-full bg-white/90 p-0.5 shadow-soft ring-1 ring-stone-100 backdrop-blur">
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

      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-5 flex items-center justify-center gap-2.5">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-hero ring-1 ring-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={BRAND_LOGO}
              alt="Logo WinnieCook"
              className="h-full w-full object-contain p-1"
            />
          </div>
          <div>
            <p className="text-xl font-extrabold tracking-tight text-ink">
              WinnieCook
            </p>
            <p className="text-[11px] font-medium text-stone-500">
              {L(
                "Meal planner hemat untuk sehari-hari",
                "Budget meal planner for every day"
              )}
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 p-6 text-white shadow-hero">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-black/10" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              {L(
                "Masak 2 hari sekali, hemat waktu & uang",
                "Cook every 2 days, save time & money"
              )}
            </span>
            <h1 className="mt-4 text-[26px] font-extrabold leading-tight tracking-tight">
              {L("Masak hemat,", "Cook on a budget,")}
              <br />
              {L("makan tetap enak.", "still eat well.")}
            </h1>
            <p className="mt-2 max-w-[19rem] text-sm text-white/85">
              {L(
                "Menu mingguan, daftar belanja, dan resep yang disesuaikan dengan selera, alat dapur, dan budget kamu.",
                "Weekly menus, shopping lists, and recipes tailored to your taste, kitchen tools, and budget."
              )}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-white/90">
              <span className="rounded-full bg-white/15 px-3 py-1.5">
                {L("🍱 Porsi fleksibel", "🍱 Flexible servings")}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1.5">
                {L("🧺 Daftar belanja otomatis", "🧺 Auto shopping list")}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1.5">
                {L("🥗 Sesuai selera", "🥗 Fits your taste")}
              </span>
            </div>
          </div>
        </div>

        <div className="relative -mt-4 rounded-[2rem] border border-stone-200/80 bg-white p-5 shadow-card sm:p-6">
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

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-stone-500">
            <span className="flex items-center gap-1.5">
              {L("Coba demo:", "Try demo:")}
              <button
                type="button"
                onClick={fillDemo}
                className="font-bold text-brand hover:text-brand-600"
              >
                winnie / winnie123
              </button>
            </span>
            <span className="flex items-center gap-1.5">
              {L("Admin:", "Admin:")}
              <button
                type="button"
                onClick={fillAdminDemo}
                className="font-bold text-leaf-700 hover:text-leaf-600"
              >
                admin / admin123
              </button>
            </span>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-500">
          {L(
            "Akun kamu hanya menyimpan preferensi masak — tanpa email, tanpa ribet.",
            "Your account only stores cooking preferences — no email, no hassle."
          )}
        </p>
      </div>
    </div>
  );
}
