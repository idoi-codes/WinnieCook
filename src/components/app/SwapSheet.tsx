"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import type { MealPlanBlockDTO } from "@/lib/app-types";
import type { RecipeDTO } from "@/lib/planner";
import { usePrefs } from "@/lib/prefs";
import RecipeCover from "@/components/app/RecipeCover";

export default function SwapSheet({
  block,
  recipes,
  remainingBudgetIdr,
  busy,
  onSelect,
  onClose,
}: {
  block: MealPlanBlockDTO;
  recipes: RecipeDTO[];
  remainingBudgetIdr: number | null;
  busy: boolean;
  onSelect: (recipeId: number) => void;
  onClose: () => void;
}) {
  const { L, money, moneyFull } = usePrefs();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Semua");

  const categories = useMemo(() => {
    const set = new Set(recipes.map((recipe) => recipe.proteinType));
    return [
      "Semua",
      ...Array.from(set).sort((a, b) => a.localeCompare(b, "id")),
    ];
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((recipe) => {
      if (filter !== "Semua" && recipe.proteinType !== filter) return false;
      if (!q) return true;
      const haystack = [
        recipe.title,
        recipe.proteinType,
        ...recipe.ingredients.map((item) => item.ingredient.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [recipes, filter, query]);

  const overBudget = remainingBudgetIdr !== null && remainingBudgetIdr < 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="animate-sheet-up flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[2rem] bg-cream sm:rounded-[2.5rem] lg:max-h-[80dvh] lg:max-w-2xl">
        <div className="shrink-0 border-b border-stone-200/70 px-5 pb-3 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
                {L("Ganti menu", "Swap menu")}
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-ink">
                {block.label}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-stone-500">
                {L(
                  `${block.daysCount} hari · ${block.servingsCount} porsi · hanya menu yang tidak membuat belanja membengkak`,
                  `${block.daysCount} ${
                    block.daysCount === 1 ? "day" : "days"
                  } · ${block.servingsCount} servings · only menus that won't increase your groceries`
                )}
              </p>
              {remainingBudgetIdr !== null && (
                <p
                  className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    overBudget
                      ? "bg-rose-50 text-rose-700"
                      : "bg-leaf-50 text-leaf-700"
                  }`}
                >
                  {overBudget
                    ? L(
                        `Sudah lewat budget ${moneyFull(
                          -remainingBudgetIdr
                        )} — hanya menu yang tidak lebih mahal`,
                        `Over budget by ${moneyFull(
                          -remainingBudgetIdr
                        )} — only menus that aren't more expensive`
                      )
                    : L(
                        `Sisa budget mingguan ±${moneyFull(remainingBudgetIdr)}`,
                        `≈${moneyFull(remainingBudgetIdr)} left this week`
                      )}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={L("Tutup", "Close")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-500 shadow-soft ring-1 ring-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={L(
                "Cari menu atau bahan...",
                "Search menu or ingredient..."
              )}
              className="w-full rounded-2xl border border-stone-200 bg-white py-2.5 pl-10 pr-3 text-xs font-medium text-ink placeholder:text-stone-400 shadow-soft focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </div>

          <div className="no-scrollbar -mx-5 mt-2.5 flex gap-1.5 overflow-x-auto px-5 pb-1">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setFilter(category)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold transition ${
                  filter === category
                    ? "bg-ink text-white"
                    : "bg-white text-stone-600 shadow-soft ring-1 ring-stone-100 hover:bg-stone-50"
                }`}
              >
                {category === "Semua" ? L("Semua", "All") : category}
              </button>
            ))}
          </div>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-3">
          {recipes.length === 0 && (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm font-semibold text-stone-500 ring-1 ring-stone-100">
              {overBudget
                ? L(
                    "Tidak ada menu yang lebih murah atau sama dengan menu sekarang.",
                    "No menus are cheaper than or equal to the current one."
                  )
                : L(
                    "Belum ada menu lain yang cocok dengan preferensi & budget-mu.",
                    "No other menus match your preferences & budget yet."
                  )}
            </p>
          )}
          {recipes.length > 0 && filtered.length === 0 && (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm font-semibold text-stone-500 ring-1 ring-stone-100">
              {L(
                "Tidak ada menu yang cocok dengan pencarian.",
                "No menus match your search."
              )}
            </p>
          )}
          {filtered.length > 0 && (
            <p className="px-1 pb-2 text-[10px] font-semibold text-stone-400">
              {L(
                `${filtered.length} menu tersedia`,
                `${filtered.length} menus available`
              )}
            </p>
          )}
          <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0">
            {filtered.map((recipe) => {
              const estimate = money(
                recipe.estimatedCostPerServingIdr * block.servingsCount
              );
              return (
                <li
                  key={recipe.id}
                  className="flex items-center gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-stone-100"
                >
                  <RecipeCover
                    recipe={recipe}
                    className="h-14 w-14 shrink-0"
                    rounded="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {recipe.title}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-stone-500">
                      {recipe.proteinType} · ±{estimate}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSelect(recipe.id)}
                    className="shrink-0 rounded-xl bg-brand px-3 py-2 text-[11px] font-bold text-white transition hover:bg-brand-600 disabled:opacity-50"
                  >
                    {L("Pilih", "Choose")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
