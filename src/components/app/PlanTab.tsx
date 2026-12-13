"use client";

import {
  AlertTriangle,
  ChevronRight,
  Clock3,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { AppStateDTO, MealPlanBlockDTO } from "@/lib/app-types";
import type { PlannerSettingDTO, RecipeDTO } from "@/lib/planner";
import { usePrefs } from "@/lib/prefs";
import RecipeCover from "@/components/app/RecipeCover";

export default function PlanTab({
  state,
  settings,
  busy,
  onAutoPlan,
  onSwap,
  onOpenRecipe,
  onToggleDays,
}: {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  busy: boolean;
  onAutoPlan: () => void;
  onSwap: (block: MealPlanBlockDTO) => void;
  onOpenRecipe: (recipe: RecipeDTO, servings?: number) => void;
  onToggleDays: (block: MealPlanBlockDTO) => void;
}) {
  const { L, money, showPerServing, blockLabel } = usePrefs();
  const blocks = state.mealPlan?.blocks ?? [];

  return (
    <div className="animate-fade-up px-5 pb-6 pt-6 lg:mx-auto lg:max-w-5xl lg:px-8 lg:pb-10 lg:pt-9">
      <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
        {L("Rencana makan", "Meal plan")}
      </p>
      <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
        {L("Minggu ini", "This week")}
      </h1>
      <p className="mt-0.5 text-sm font-medium text-stone-500">
        {L(
          `${settings.peopleCount} orang · ${settings.mealsPerDay}× makan/hari · masak tiap ${settings.batchDays} hari`,
          `${settings.peopleCount} people · ${settings.mealsPerDay}× meals/day · cook every ${settings.batchDays} ${settings.batchDays === 1 ? "day" : "days"}`
        )}
      </p>

      <button
        type="button"
        onClick={onAutoPlan}
        disabled={busy}
        className="mt-4 flex w-full items-center gap-3 rounded-[1.5rem] bg-ink p-4 text-left text-white shadow-card transition hover:bg-stone-800 disabled:opacity-60 lg:max-w-md"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <Sparkles className="h-5 w-5 text-amber-300" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold">
            {L("Acak menu", "Shuffle menu")}
          </span>
          <span className="block text-[11px] font-medium text-white/60">
            {L(
              "Ganti menu mingguan dengan variasi protein & harga terbaik",
              "Swap the weekly menu with better protein & price variety"
            )}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-white/50" />
      </button>

      {settings.noFridgeMode && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-[11px] leading-relaxed text-amber-900/90">
            <strong>{L("Mode tanpa kulkas:", "No-fridge mode:")}</strong>{" "}
            {L(
              "dinginkan sebelum wadah ditutup, ambil dengan sendok kering, lalu panaskan ulang hingga panas merata di hari ke-2.",
              "cool food before sealing, use a dry spoon, then reheat thoroughly on day 2."
            )}
          </p>
        </div>
      )}

      <div className="mt-5 space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {blocks.length === 0 && (
          <div className="rounded-[1.5rem] border border-dashed border-stone-300 bg-white/60 p-6 text-center lg:col-span-2">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand">
              <Sparkles className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-extrabold text-ink">
              {L("Belum ada rencana makan", "No meal plan yet")}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {L(
                "Tekan “Acak menu” untuk menyusun menu mingguan.",
                "Tap “Shuffle menu” to build your weekly plan."
              )}
            </p>
          </div>
        )}

        {blocks.map((block) => {
          const isLast = block.blockOrder === blocks.length;
          return (
            <article
              key={block.id}
              className="rounded-[1.75rem] bg-white p-4 shadow-soft ring-1 ring-stone-100 lg:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-brand-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-brand">
                  {blockLabel(block.label)}
                </span>
                <span className="text-xs font-extrabold text-leaf-600">
                  ±{money(block.estimatedBlockCostIdr)}
                </span>
              </div>

              <div className="mt-3 flex gap-3">
                <RecipeCover
                  recipe={block.recipe}
                  className="h-20 w-20 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-sm font-extrabold leading-snug text-ink">
                    {block.recipe.title}
                  </h2>
                  <p className="mt-1 text-[11px] font-medium text-stone-500">
                    {L(
                      `${block.daysCount} hari · ${block.servingsCount} porsi`,
                      `${block.daysCount} ${
                        block.daysCount === 1 ? "day" : "days"
                      } · ${block.servingsCount} servings`
                    )}
                    {showPerServing
                      ? ` · ±${money(block.estimatedPerServingIdr)}${L(
                          "/porsi lauk",
                          "/serving (side dish)"
                        )}`
                      : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                      {block.recipe.proteinType}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        block.recipe.isNonHalal
                          ? "bg-rose-50 text-rose-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {block.recipe.isNonHalal
                        ? L("Non-halal", "Non-halal")
                        : L("Halal", "Halal")}
                    </span>
                    <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                      {L(
                        `Tahan ±${block.recipe.shelfLifeHoursAc} jam`,
                        `Keeps ≈${block.recipe.shelfLifeHoursAc} h`
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    onOpenRecipe(block.recipe, block.servingsCount)
                  }
                  className="flex-1 rounded-xl bg-stone-100 py-2.5 text-[11px] font-bold text-stone-700 transition hover:bg-stone-200"
                >
                  {L("Lihat resep", "View recipe")}
                </button>
                <button
                  type="button"
                  onClick={() => onSwap(block)}
                  disabled={busy}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[11px] font-bold text-white transition hover:bg-brand-600 disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {L("Ganti menu", "Swap menu")}
                </button>
              </div>

              {isLast && (
                <button
                  type="button"
                  onClick={() => onToggleDays(block)}
                  disabled={busy}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-50 py-2 text-[10px] font-bold text-stone-500 transition hover:bg-stone-100"
                >
                  <Clock3 className="h-3 w-3" />
                  {block.daysCount === 1
                    ? L("Jadikan 2 hari", "Make it 2 days")
                    : L("Jadikan 1 hari", "Make it 1 day")}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
