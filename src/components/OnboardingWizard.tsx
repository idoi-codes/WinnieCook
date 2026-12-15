"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { BRAND_LOGO } from "@/lib/preferences";
import type { PlannerSettingDTO } from "@/lib/planner";
import { dailyBudgetIdr, weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { usePrefs } from "@/lib/prefs";
import type { AppStateDTO, UserDTO } from "@/lib/app-types";
import {
  ALLERGEN_OPTIONS,
  BUDGET_PERIODS,
  COUNTRY_SCOPES,
  DEFAULT_DISLIKED_INGREDIENTS,
  DEFAULT_LIKED_INGREDIENTS,
  DIET_TYPES,
  EATING_PREFERENCES,
  HALAL_OPTIONS,
  KITCHEN_TOOLS,
  MEALS_PER_DAY_OPTIONS,
} from "@/lib/preferences";

interface OnboardingWizardProps {
  user: UserDTO;
  ingredientNames: string[];
  initialSettings: PlannerSettingDTO | null;
  onDone?: (state: AppStateDTO) => void;
  onClose?: () => void;
}

const STEPS = [
  { key: "people", title: "Berapa orang yang akan makan?", titleEn: "How many people will eat?" },
  { key: "meals", title: "Berapa kali makan sehari?", titleEn: "How many meals a day?" },
  { key: "eating", title: "Gaya makan kamu?", titleEn: "What's your eating style?" },
  { key: "diet", title: "Jenis diet yang kamu mau?", titleEn: "Which diet do you want?" },
  { key: "country", title: "Menu dari negara mana?", titleEn: "Which cuisine do you want?" },
  { key: "halal", title: "Preferensi kehalalan menu?", titleEn: "Halal preference?" },
  { key: "tools", title: "Alat dapur yang kamu punya?", titleEn: "Which kitchen tools do you have?" },
  { key: "liked", title: "Bahan yang kamu suka?", titleEn: "Ingredients you like?" },
  { key: "alergi", title: "Ada alergi makanan?", titleEn: "Any food allergies?" },
  { key: "disliked", title: "Bahan yang tidak kamu makan?", titleEn: "Ingredients you don't eat?" },
  { key: "budget", title: "Budget belanja untuk berapa hari?", titleEn: "Grocery budget for how many days?" },
] as const;

const LOADING_MESSAGES = [
  { id: "Menyusun menu yang sesuai selera...", en: "Building a menu that fits your taste..." },
  { id: "Menghitung porsi & kebutuhan bahan...", en: "Calculating servings & ingredients..." },
  { id: "Mencari kombinasi paling hemat...", en: "Finding the most budget-friendly combo..." },
  { id: "Menyiapkan daftar belanjamu...", en: "Preparing your shopping list..." },
];

export default function OnboardingWizard({
  user,
  ingredientNames,
  initialSettings,
  onDone,
  onClose,
}: OnboardingWizardProps) {
  const router = useRouter();
  const { L, lang, T, moneyFull } = usePrefs();
  const [stepIndex, setStepIndex] = useState(0);
  const [peopleCount, setPeopleCount] = useState(
    initialSettings?.peopleCount ?? 2
  );
  const [mealsPerDay, setMealsPerDay] = useState(
    initialSettings?.mealsPerDay ?? 2
  );
  const [eatingPreference, setEatingPreference] = useState(
    initialSettings?.eatingPreference ?? "Meat-based"
  );
  const [dietType, setDietType] = useState(
    initialSettings?.dietType ?? "Hemat Anak Kos"
  );
  const [countryScope, setCountryScope] = useState(
    initialSettings?.countryScope ?? "Indonesia"
  );
  const [halalPreference, setHalalPreference] = useState(
    initialSettings?.halalPreference ?? "Keduanya"
  );
  const [allergens, setAllergens] = useState<string[]>(
    initialSettings?.avoidAllergens ?? []
  );
  const [hasFridge, setHasFridge] = useState(
    initialSettings ? !initialSettings.noFridgeMode : true
  );
  const [mainMealsOnly, setMainMealsOnly] = useState(
    initialSettings?.mainMealsOnly ?? true
  );
  const [tools, setTools] = useState<string[]>(
    initialSettings?.kitchenTools?.length
      ? initialSettings.kitchenTools
      : ["Kompor & Wajan"]
  );
  const [liked, setLiked] = useState<string[]>(
    initialSettings?.likedIngredients?.length
      ? initialSettings.likedIngredients
      : DEFAULT_LIKED_INGREDIENTS
  );
  const [disliked, setDisliked] = useState<string[]>(
    initialSettings?.dislikedIngredients?.length
      ? initialSettings.dislikedIngredients
      : DEFAULT_DISLIKED_INGREDIENTS
  );
  const [budget, setBudget] = useState(
    initialSettings?.weeklyBudgetIdr ?? 350000
  );
  const [budgetDraft, setBudgetDraft] = useState(
    String(initialSettings?.weeklyBudgetIdr ?? 350000)
  );
  const [budgetPeriodDays, setBudgetPeriodDays] = useState(
    initialSettings?.budgetPeriodDays ?? 7
  );
  const [includeRice, setIncludeRice] = useState(
    initialSettings?.includeRiceInBudget ?? true
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step = STEPS[stepIndex];
  const progress = ((stepIndex + 1) / STEPS.length) * 100;
  const isLast = stepIndex === STEPS.length - 1;
  const loadingMessage = useMemo(() => {
    const entry = LOADING_MESSAGES[stepIndex % LOADING_MESSAGES.length];
    return lang === "en" ? entry.en : entry.id;
  }, [stepIndex, lang]);

  function toggle(list: string[], value: string): string[] {
    return list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];
  }

  function goNext() {
    setError(null);
    if (step.key === "budget") {
      const parsed = Number(budgetDraft.replace(/\D/g, ""));
      if (!parsed || parsed < 50000) {
        setError(
          L(
            "Budget minimal Rp50.000 supaya menu tetap layak.",
            "Minimum budget is Rp50,000 so the menu stays realistic."
          )
        );
        return;
      }
      setBudget(parsed);
      void submit(parsed);
      return;
    }
    setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
  }

  function goBack() {
    setError(null);
    if (stepIndex === 0 && onClose) {
      onClose();
      return;
    }
    setStepIndex((i) => Math.max(0, i - 1));
  }

  async function submit(finalBudget: number) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peopleCount,
          mealsPerDay,
          batchDays: initialSettings?.batchDays ?? 2,
          weeklyBudgetIdr: finalBudget,
          budgetPeriodDays,
          includeRiceInBudget: includeRice,
          eatingPreference,
          dietType,
          countryScope,
          halalPreference,
          kitchenTools: tools,
          likedIngredients: liked,
          dislikedIngredients: disliked,
          avoidAllergens: allergens,
          noFridgeMode: !hasFridge,
          mainMealsOnly,
          onboardingDone: true,
          lang,
          regenerate: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error ??
            L(
              "Gagal menyimpan preferensi. Coba lagi.",
              "Failed to save preferences. Try again."
            )
        );
        setSubmitting(false);
        return;
      }
      if (onDone) {
        onDone(data as AppStateDTO);
      } else {
        router.refresh();
      }
    } catch {
      setError(
        L(
          "Tidak bisa terhubung. Periksa koneksi lalu coba lagi.",
          "Can't connect. Check your connection and try again."
        )
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="app-canvas flex h-[100dvh] justify-center overflow-hidden sm:py-6">
      <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-cream shadow-card sm:h-[calc(100dvh-3rem)] sm:rounded-[2.5rem] lg:max-w-6xl lg:flex-row">
        <aside className="hidden w-[300px] shrink-0 flex-col justify-between border-r border-stone-200/70 bg-white/60 p-6 lg:flex">
          <div className="min-h-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BRAND_LOGO}
                  alt="Logo WinnieCook"
                  className="h-full w-full object-contain p-1"
                />
              </span>
              <span className="text-base font-extrabold tracking-tight text-ink">
                WinnieCook
              </span>
            </div>
            <p className="mt-7 text-[11px] font-bold uppercase tracking-widest text-brand">
              {L("Persiapan dapur", "Kitchen setup")}
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold leading-tight tracking-tight text-ink">
              {L("Kenalan dulu, yuk.", "Let's get to know you.")}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-stone-500">
              {L(
                "Jawab 11 pertanyaan singkat. Menu dan daftar belanja disusun otomatis dari jawabanmu.",
                "Answer 11 quick questions. Your menu and shopping list build themselves from your answers."
              )}
            </p>

            <ol className="no-scrollbar mt-5 max-h-[calc(100dvh-22rem)] space-y-0.5 overflow-y-auto pr-1">
              {STEPS.map((entry, index) => {
                const active = index === stepIndex;
                const done = index < stepIndex;
                return (
                  <li key={entry.key}>
                    <button
                      type="button"
                      onClick={() => {
                        if (index <= stepIndex) setStepIndex(index);
                      }}
                      disabled={index > stepIndex}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                        active
                          ? "bg-white shadow-soft ring-1 ring-stone-100"
                          : index <= stepIndex
                          ? "text-stone-500 hover:bg-white/70"
                          : "text-stone-300"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                          done
                            ? "bg-leaf text-white"
                            : active
                            ? "bg-brand text-white"
                            : "bg-stone-100 text-stone-400"
                        }`}
                      >
                        {done ? <Check className="h-3 w-3" /> : index + 1}
                      </span>
                      <span
                        className={`text-[11px] font-bold leading-tight ${
                          active ? "text-ink" : ""
                        }`}
                      >
                        {lang === "en" ? entry.titleEn : entry.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="pt-4">
            <div className="flex items-center justify-between text-[10px] font-bold text-stone-400">
              <span>
                {L("Progres", "Progress")} {stepIndex + 1}/{STEPS.length}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
              <div
                className="h-full rounded-full bg-brand transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </aside>

        <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="px-5 pb-3 pt-5 lg:px-8 lg:pt-7">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={goBack}
              disabled={(stepIndex === 0 && !onClose) || submitting}
              aria-label={L("Kembali", "Back")}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink shadow-soft ring-1 ring-stone-100 transition disabled:opacity-30"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BRAND_LOGO}
                  alt="Logo WinnieCook"
                  className="h-full w-full object-contain p-0.5"
                />
              </div>
              <span className="text-sm font-extrabold tracking-tight">
                WinnieCook
              </span>
            </div>
            <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-stone-500 ring-1 ring-stone-100">
              {stepIndex + 1}/{STEPS.length}
            </span>
          </div>

          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </header>

        <main
          key={step.key}
          className="no-scrollbar flex-1 animate-fade-up overflow-y-auto px-5 pb-32 pt-3 lg:px-8 lg:pb-10"
        >
          <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
            {L(
              `Halo, ${user.displayName.split(" ")[0]}`,
              `Hi, ${user.displayName.split(" ")[0]}`
            )}
          </p>
          <h1 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
            {lang === "en" ? step.titleEn : step.title}
          </h1>

          <div className="mt-6">
            {step.key === "people" && (
              <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-6 text-center shadow-soft">
                <p className="text-xs font-semibold text-stone-500">
                  {L("Termasuk kamu", "Including you")}
                </p>
                <div className="mt-3 flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={() =>
                      setPeopleCount((v) => Math.max(1, v - 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-ink transition hover:bg-stone-200 active:scale-95"
                    aria-label={L("Kurangi orang", "Remove person")}
                  >
                    <Minus className="h-5 w-5" />
                  </button>
                  <div className="min-w-[5rem]">
                    <span className="text-6xl font-extrabold tracking-tight text-ink">
                      {peopleCount}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-stone-500">
                      {L("orang", "people")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPeopleCount((v) => Math.min(10, v + 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-hero transition hover:bg-brand-600 active:scale-95"
                    aria-label={L("Tambah orang", "Add person")}
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-5 text-xs leading-relaxed text-stone-500">
                  {L(
                    "Porsi makan dan daftar belanja akan otomatis menyesuaikan jumlah orang.",
                    "Servings and the shopping list adjust to the number of people automatically."
                  )}
                </p>
              </div>
            )}

            {step.key === "meals" && (
              <div className="space-y-2.5">
                {MEALS_PER_DAY_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.value}
                    active={mealsPerDay === option.value}
                    onClick={() => setMealsPerDay(option.value)}
                    emoji={option.emoji}
                    title={T(option.label)}
                    description={T(option.description)}
                  />
                ))}
              </div>
            )}

            {step.key === "eating" && (
              <div className="space-y-2.5">
                {EATING_PREFERENCES.map((option) => (
                  <OptionCard
                    key={option.value}
                    active={eatingPreference === option.value}
                    onClick={() => setEatingPreference(option.value)}
                    emoji={option.emoji}
                    title={T(option.label)}
                    description={T(option.description)}
                  />
                ))}
              </div>
            )}

            {step.key === "diet" && (
              <div className="space-y-2.5">
                {DIET_TYPES.map((option) => (
                  <OptionCard
                    key={option.value}
                    active={dietType === option.value}
                    onClick={() => setDietType(option.value)}
                    emoji={option.emoji}
                    title={T(option.label)}
                    description={T(option.description)}
                  />
                ))}
              </div>
            )}

            {step.key === "country" && (
              <div className="space-y-2.5">
                {COUNTRY_SCOPES.map((option) => (
                  <OptionCard
                    key={option.value}
                    active={countryScope === option.value}
                    onClick={() => setCountryScope(option.value)}
                    emoji={option.emoji}
                    title={T(option.label)}
                    description={T(option.description)}
                  />
                ))}
                <p className="rounded-2xl bg-stone-100 px-4 py-3 text-xs font-medium leading-relaxed text-stone-600">
                  {L(
                    "Pilih “Internasional saja” kalau mau menu luar negeri (pasta, katsu, bulgogi, dll.). Pilih “Campuran” untuk keduanya, atau “Khusus Indonesia” untuk hanya menu lokal.",
                    "Pick “International only” for foreign dishes (pasta, katsu, bulgogi, etc.). Choose “Mixed” for both, or “Indonesia only” for local menus."
                  )}
                </p>
              </div>
            )}

            {step.key === "halal" && (
              <div className="space-y-2.5">
                {HALAL_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.value}
                    active={halalPreference === option.value}
                    onClick={() => setHalalPreference(option.value)}
                    emoji={option.emoji}
                    title={T(option.label)}
                    description={T(option.description)}
                  />
                ))}
                <p className="rounded-2xl bg-stone-100 px-4 py-3 text-xs font-medium leading-relaxed text-stone-600">
                  {L(
                    "Menu yang mengandung babi, minyak/lemak babi, atau alkohol (mis. mirin, sake, wine) ditandai non-halal.",
                    "Dishes with pork, pork fat, or alcohol (e.g. mirin, sake, wine) are marked non-halal."
                  )}
                </p>
              </div>
            )}

            {step.key === "tools" && (
              <div>
                <div className="grid grid-cols-2 gap-2.5">
                  {KITCHEN_TOOLS.map((tool) => {
                    const active = tools.includes(tool.value);
                    return (
                      <button
                        key={tool.value}
                        type="button"
                        onClick={() =>
                          setTools((prev) => toggle(prev, tool.value))
                        }
                        aria-pressed={active}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3.5 text-left text-sm font-bold transition active:scale-[0.98] ${
                          active
                            ? "border-brand bg-brand-50 text-brand-700 ring-1 ring-brand-200"
                            : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                        }`}
                      >
                        <span className="text-xl">{tool.emoji}</span>
                        <span className="leading-tight">{tool.label}</span>
                        {active && (
                          <Check className="ml-auto h-4 w-4 text-brand" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium leading-relaxed text-amber-800 ring-1 ring-amber-100">
                  {L(
                    "Pilih semua alat yang kamu punya. Menu yang butuh alat lain akan otomatis dihindari.",
                    "Pick every tool you own. Menus that need other tools are skipped automatically."
                  )}
                </p>

                <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  {L("Jenis menu", "Menu type")}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {[
                    {
                      value: true,
                      emoji: "🍛",
                      title: "Makan besar",
                      desc: "Hanya lauk berprotein, tanpa camilan atau sayur",
                    },
                    {
                      value: false,
                      emoji: "🥟",
                      title: "Bebas",
                      desc: "Camilan & sayur boleh ikut jadi menu",
                    },
                  ].map((option) => {
                    const active = mainMealsOnly === option.value;
                    return (
                      <button
                        key={option.title}
                        type="button"
                        onClick={() => setMainMealsOnly(option.value)}
                        aria-pressed={active}
                        className={`rounded-2xl border px-3.5 py-3.5 text-left transition active:scale-[0.98] ${
                          active
                            ? "border-brand bg-brand-50 ring-1 ring-brand-200"
                            : "border-stone-200 bg-white hover:border-stone-300"
                        }`}
                      >
                        <span className="text-xl">{option.emoji}</span>
                        <span className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-ink">
                          {T(option.title)}
                          {active && <Check className="h-4 w-4 text-brand" />}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium leading-snug text-stone-500">
                          {T(option.desc)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  {L("Kulkas di dapur", "Fridge in the kitchen")}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {[
                    {
                      value: true,
                      emoji: "🧊",
                      title: "Ada kulkas",
                      desc: "Boleh menu yang perlu disimpan dingin",
                    },
                    {
                      value: false,
                      emoji: "🌡️",
                      title: "Tanpa kulkas",
                      desc: "Hanya menu tahan suhu ruang 2 hari",
                    },
                  ].map((option) => {
                    const active = hasFridge === option.value;
                    return (
                      <button
                        key={option.title}
                        type="button"
                        onClick={() => setHasFridge(option.value)}
                        aria-pressed={active}
                        className={`rounded-2xl border px-3.5 py-3.5 text-left transition active:scale-[0.98] ${
                          active
                            ? "border-brand bg-brand-50 ring-1 ring-brand-200"
                            : "border-stone-200 bg-white hover:border-stone-300"
                        }`}
                      >
                        <span className="text-xl">{option.emoji}</span>
                        <span className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-ink">
                          {T(option.title)}
                          {active && <Check className="h-4 w-4 text-brand" />}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium leading-snug text-stone-500">
                          {T(option.desc)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step.key === "alergi" && (
              <div>
                <div className="grid grid-cols-2 gap-2">
                  {ALLERGEN_OPTIONS.map((option) => {
                    const active = allergens.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() =>
                          setAllergens((prev) => toggle(prev, option.value))
                        }
                        aria-pressed={active}
                        className={`flex items-center gap-2 rounded-2xl border px-3 py-3 text-left text-xs font-bold transition active:scale-[0.98] ${
                          active
                            ? "border-rose-300 bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                        }`}
                      >
                        <span className="text-lg">{option.emoji}</span>
                        <span className="leading-tight">{option.label}</span>
                        {active && <Check className="ml-auto h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 ring-1 ring-rose-100">
                  {L(
                    "Resep yang mengandung alergen terpilih tidak akan masuk rencana. Kosongkan jika tidak ada alergi.",
                    "Recipes with selected allergens are left out of your plan. Leave empty if you have no allergies."
                  )}
                </p>
              </div>
            )}

            {(step.key === "liked" || step.key === "disliked") && (
              <div>
                <div className="flex flex-wrap gap-2">
                  {ingredientNames.map((name) => {
                    const active =
                      step.key === "liked"
                        ? liked.includes(name)
                        : disliked.includes(name);
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          if (step.key === "liked") {
                            setLiked((prev) => toggle(prev, name));
                          } else {
                            setDisliked((prev) => toggle(prev, name));
                          }
                        }}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                          active
                            ? step.key === "liked"
                              ? "border-leaf bg-leaf-50 text-leaf-700 ring-1 ring-leaf-200"
                              : "border-rose-300 bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                        }`}
                      >
                        {active && (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        {name}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 rounded-2xl bg-stone-100 px-4 py-3 text-xs font-medium leading-relaxed text-stone-600">
                  {step.key === "liked"
                    ? L(
                        "Menu dengan bahan favoritmu akan lebih sering muncul.",
                        "Menus with your favorite ingredients show up more often."
                      )
                    : L(
                        "Menu yang mengandung bahan ini tidak akan dimasukkan ke rencana.",
                        "Menus containing these ingredients are left out of your plan."
                      )}
                </p>
              </div>
            )}

            {step.key === "budget" && (
              <div>
                <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-soft">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-600">
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                        {L("Budget belanja", "Grocery budget")}
                      </p>
                      <div className="mt-0.5 flex items-baseline gap-1">
                        <span className="text-lg font-extrabold text-stone-400">
                          Rp
                        </span>
                        <input
                          inputMode="numeric"
                          value={budgetDraft}
                          onChange={(e) =>
                            setBudgetDraft(
                              e.target.value.replace(/[^\d]/g, "")
                            )
                          }
                          className="w-full bg-transparent text-3xl font-extrabold tracking-tight text-ink focus:outline-none"
                          aria-label={L("Budget belanja", "Grocery budget")}
                        />
                      </div>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={100000}
                    max={1000000}
                    step={25000}
                    value={Math.min(1000000, Math.max(100000, Number(budgetDraft) || 0))}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    className="mt-5 w-full"
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-semibold text-stone-400">
                    <span>{L("Rp100rb", "Rp100k")}</span>
                    <span>{L("Rp1jt", "Rp1M")}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {[250000, 350000, 500000, 750000].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => setBudgetDraft(String(amount))}
                        className={`rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                          Number(budgetDraft) === amount
                            ? "border-leaf bg-leaf text-white"
                            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                        }`}
                      >
                        {L(`Rp${amount / 1000}rb`, `Rp${amount / 1000}k`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                    {L(
                      "Budget ini untuk berapa hari?",
                      "How many days is this budget for?"
                    )}
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {BUDGET_PERIODS.map((period) => {
                      const active = budgetPeriodDays === period.days;
                      return (
                        <button
                          key={period.days}
                          type="button"
                          onClick={() => setBudgetPeriodDays(period.days)}
                          aria-pressed={active}
                          className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                            active
                              ? "border-leaf bg-leaf text-white"
                              : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                          }`}
                        >
                          {L(`${period.days} hari`, `${period.days} days`)}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-stone-500">
                    {L("≈", "≈")}{" "}
                    <span className="font-extrabold text-ink">
                      {moneyFull(
                        dailyBudgetIdr({
                          weeklyBudgetIdr: Number(budgetDraft) || 0,
                          budgetPeriodDays,
                        })
                      )}
                    </span>{" "}
                    {L("per hari · setara", "per day · ≈")}{" "}
                    <span className="font-extrabold text-ink">
                      {moneyFull(
                        weeklyBudgetEquivalentIdr({
                          weeklyBudgetIdr: Number(budgetDraft) || 0,
                          budgetPeriodDays,
                        })
                      )}
                    </span>{" "}
                    {L(
                      "per minggu. Menu akan disusun ulang otomatis mengikuti budget & durasi ini.",
                      "per week. Your menu rebuilds automatically to match this budget & duration."
                    )}
                  </p>
                </div>

                <div className="mt-3 rounded-[1.75rem] border border-stone-200/80 bg-white p-5 shadow-soft">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                    {L("Hitung beras di budget?", "Count rice in the budget?")}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIncludeRice(true)}
                      aria-pressed={includeRice}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        includeRice
                          ? "border-leaf bg-leaf text-white"
                          : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                      }`}
                    >
                      {L("Termasuk beras", "Rice included")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncludeRice(false)}
                      aria-pressed={!includeRice}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        !includeRice
                          ? "border-leaf bg-leaf text-white"
                          : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                      }`}
                    >
                      {L("Tanpa beras", "Rice excluded")}
                    </button>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-stone-500">
                    {includeRice
                      ? L(
                          "Biaya beras ikut dihitung karena stok di rumah perlu dibeli minggu ini.",
                          "Rice is included because you still need to buy it this week."
                        )
                      : L(
                          "Biaya beras tidak dihitung karena stok di rumah masih ada.",
                          "Rice is excluded because you still have stock at home."
                        )}
                  </p>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-stone-500">
                  {L(
                    "Budget ini dipakai untuk menghitung estimasi belanja. Tidak ada pembayaran apa pun di aplikasi ini.",
                    "This budget is only used to estimate groceries. No payments happen in this app."
                  )}
                </p>
              </div>
            )}
          </div>

          {error && (
            <p className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-100">
              {error}
            </p>
          )}
        </main>

        <div className="safe-bottom absolute inset-x-0 bottom-0 border-t border-stone-200/60 bg-cream/95 px-5 pb-5 pt-3 backdrop-blur lg:static lg:px-8 lg:pb-6">
          <button
            type="button"
            onClick={goNext}
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-sm font-bold text-white shadow-hero transition hover:bg-brand-600 active:scale-[0.99] disabled:opacity-60"
          >
            {isLast ? (
              <>
                {onClose
                  ? L("Simpan perubahan", "Save changes")
                  : L("Buat rencana makanku", "Build my meal plan")}
                <Sparkles className="h-4 w-4" />
              </>
            ) : (
              <>
                {L("Lanjut", "Next")}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {submitting && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-cream/95 px-10 text-center backdrop-blur">
            <div className="flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-brand text-white shadow-hero">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <p className="mt-5 text-lg font-extrabold tracking-tight text-ink">
              {loadingMessage}
            </p>
            <p className="mt-1.5 max-w-[16rem] text-xs leading-relaxed text-stone-500">
              {L(
                `Kami menyesuaikan ${peopleCount} orang · ${mealsPerDay}× makan/hari · ${
                  budgetDraft ? moneyFull(Number(budgetDraft)) : "budget"
                } untuk ${budgetPeriodDays} hari.`,
                `Adjusting for ${peopleCount} people · ${mealsPerDay}× meals/day · ${
                  budgetDraft ? moneyFull(Number(budgetDraft)) : "budget"
                } for ${budgetPeriodDays} days.`
              )}
            </p>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

function OptionCard({
  active,
  onClick,
  emoji,
  title,
  description,
}: {
  active: boolean;
  onClick: () => void;
  emoji: string;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition active:scale-[0.99] ${
        active
          ? "border-brand bg-brand-50 ring-1 ring-brand-200"
          : "border-stone-200 bg-white hover:border-stone-300"
      }`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-soft">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block text-sm font-extrabold ${
            active ? "text-brand-700" : "text-ink"
          }`}
        >
          {title}
        </span>
        <span className="mt-0.5 block text-xs font-medium leading-snug text-stone-500">
          {description}
        </span>
      </span>
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
          active
            ? "border-brand bg-brand text-white"
            : "border-stone-200 bg-white"
        }`}
      >
        {active && <Check className="h-3.5 w-3.5" />}
      </span>
    </button>
  );
}
