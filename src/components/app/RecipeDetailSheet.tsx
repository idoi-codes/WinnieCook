"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ChefHat,
  Clock3,
  ExternalLink,
  Flame,
  Snowflake,
  ThermometerSun,
  Users,
  Wallet,
} from "lucide-react";
import type { RecipeDTO } from "@/lib/planner";
import { dietLabel } from "@/lib/preferences";
import { usePrefs } from "@/lib/prefs";
import RecipeCover from "@/components/app/RecipeCover";

function formatQuantity(value: number, locale: string): string {
  return value.toLocaleString(locale, { maximumFractionDigits: 1 });
}

export default function RecipeDetailSheet({
  recipe,
  servings,
  blockedReason,
  onClose,
}: {
  recipe: RecipeDTO;
  servings?: number;
  blockedReason?: string | null;
  onClose: () => void;
}) {
  const { L, lang, moneyFull, T } = usePrefs();
  const targetServings = servings ?? recipe.baseServings;
  const ratio = recipe.baseServings > 0 ? targetServings / recipe.baseServings : 1;
  const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;
  const sourceUrl =
    recipe.sourceInspiration.match(/https?:\/\/\S+/)?.[0] ?? null;
  const sourceLabel = (
    sourceUrl
      ? recipe.sourceInspiration.replace(sourceUrl, "")
      : recipe.sourceInspiration
  )
    .replace(/[·|—–-]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-black/45 backdrop-blur-sm sm:py-6">
      <div className="animate-sheet-up relative flex h-full w-full max-w-md flex-col overflow-hidden bg-cream sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-[2.5rem] lg:h-[min(88dvh,760px)] lg:max-h-none lg:max-w-5xl lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:rounded-[2.5rem]">
        <div className="relative h-60 shrink-0 lg:col-start-1 lg:row-start-1 lg:h-full">
          <RecipeCover
            recipe={recipe}
            rounded="rounded-none"
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-black/25" />
          <button
            type="button"
            onClick={onClose}
            aria-label={L("Tutup resep", "Close recipe")}
            className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition hover:bg-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold backdrop-blur">
              {recipe.proteinType}
            </span>
            <h2 className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight">
              {recipe.title}
            </h2>
          </div>
        </div>

        <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-h-0 lg:flex-col">
        <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-8 pt-5 lg:px-7">
          <p className="text-sm leading-relaxed text-stone-600">
            {recipe.description}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <MetaTile
              icon={<Users className="h-4 w-4" />}
              label={L("Porsi", "Servings")}
              value={L(`${targetServings} porsi`, `${targetServings} servings`)}
            />
            <MetaTile
              icon={<Clock3 className="h-4 w-4" />}
              label={L("Waktu", "Time")}
              value={L(`${totalMinutes} mnt`, `${totalMinutes} min`)}
            />
            <MetaTile
              icon={<Wallet className="h-4 w-4" />}
              label={L("Per porsi", "Per serving")}
              value={moneyFull(recipe.estimatedCostPerServingIdr)}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                recipe.isNonHalal
                  ? "bg-rose-50 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {recipe.isNonHalal ? L("Non-halal", "Non-halal") : L("Halal", "Halal")}
            </span>
            {recipe.dietTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-leaf-50 px-2.5 py-1 text-[11px] font-bold text-leaf-700"
              >
                {T(dietLabel(tag))}
              </span>
            ))}
            {recipe.hasShrimpDerivative && (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                {L("Bumbu turunan udang", "Shrimp-derived seasoning")}
              </span>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-white px-3.5 py-3 shadow-soft ring-1 ring-stone-100">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
              <ChefHat className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-stone-400">
                {L("Sumber inspirasi", "Inspiration source")}
              </p>
              <p className="mt-0.5 text-xs font-semibold leading-snug text-stone-700">
                {sourceLabel}
              </p>
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
                >
                  {L("Buka sumber asli", "Open original source")}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          {blockedReason && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold leading-relaxed text-rose-700 ring-1 ring-rose-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {L(
                  `Tidak masuk rencana: ${blockedReason}.`,
                  `Not in your plan: ${blockedReason}.`
                )}
              </span>
            </div>
          )}

          <div className="mt-5 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
              <ThermometerSun className="h-4 w-4" />
              {L("Simpan & panaskan ulang", "Storage & reheating")}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-amber-900/90">
              {recipe.storageMethod}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
              {recipe.reheatGuide}
            </p>
            <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-800">
              <Snowflake className="h-3.5 w-3.5" />
              {L(
                `Tahan di ruang AC ±${recipe.shelfLifeHoursAc} jam`,
                `Keeps ≈${recipe.shelfLifeHoursAc} h at room temp (AC)`
              )}
            </p>
          </div>

          <section className="mt-6">
            <h3 className="text-base font-extrabold tracking-tight text-ink">
              {L("Bahan-bahan", "Ingredients")}
              <span className="ml-1 text-xs font-semibold text-stone-400">
                {L(
                  `untuk ${targetServings} porsi`,
                  `for ${targetServings} servings`
                )}
              </span>
            </h3>
            <ul className="mt-3 space-y-1.5">
              {recipe.ingredients.map((ri) => (
                <li
                  key={ri.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 text-xs shadow-soft ring-1 ring-stone-100"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-stone-800">
                      {ri.ingredient.name}
                    </p>
                    <p className="truncate text-[11px] text-stone-400">
                      {ri.unitNote}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 font-bold text-stone-600">
                    {formatQuantity(ri.quantity * ratio, lang === "en" ? "en-US" : "id-ID")}{" "}
                    {ri.ingredient.unit}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6">
            <h3 className="flex items-center gap-1.5 text-base font-extrabold tracking-tight text-ink">
              <Flame className="h-4 w-4 text-brand" />
              {L("Langkah masak", "Cooking steps")}
            </h3>
            <ol className="mt-3 space-y-3">
              {recipe.steps.map((step, index) => (
                <li key={index} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand">
                    {index + 1}
                  </span>
                  <p className="pt-0.5 text-sm leading-relaxed text-stone-700">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <div className="mt-6 rounded-2xl bg-leaf-50 p-4 ring-1 ring-leaf-100">
            <p className="text-xs font-extrabold text-leaf-800">
              {L("Pendamping segar", "Fresh side")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-leaf-800/90">
              {recipe.freshSideSuggestion}
            </p>
          </div>
        </div>

        <div className="safe-bottom shrink-0 border-t border-stone-200/70 bg-cream/95 px-5 pb-4 pt-3 backdrop-blur">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-ink py-3.5 text-sm font-bold text-white transition hover:bg-stone-800 active:scale-[0.99]"
          >
            {L("Tutup resep", "Close recipe")}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}

function MetaTile({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-soft ring-1 ring-stone-100">
      <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand">
        {icon}
      </span>
      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-stone-400">
        {label}
      </p>
      <p className="text-[11px] font-extrabold text-ink">{value}</p>
    </div>
  );
}
