"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { AppStateDTO } from "@/lib/app-types";
import type { PlannerSettingDTO, RecipeDTO } from "@/lib/planner";
import { isRecipeBlockedReason } from "@/lib/planner";
import { usePrefs } from "@/lib/prefs";
import RecipeCover from "@/components/app/RecipeCover";

export default function RecipesTab({
  state,
  settings,
  onOpenRecipe,
}: {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  onOpenRecipe: (recipe: RecipeDTO, blockedReason?: string | null) => void;
}) {
  const { L, lang, money, showPerServing } = usePrefs();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Semua");

  const proteins = useMemo(() => {
    const set = new Set(state.recipes.map((recipe) => recipe.proteinType));
    return [
      "Semua",
      ...Array.from(set).sort((a, b) =>
        a.localeCompare(b, lang === "en" ? "en" : "id")
      ),
    ];
  }, [state.recipes, lang]);

  const eligibleCount = useMemo(
    () =>
      state.recipes.filter(
        (recipe) => isRecipeBlockedReason(recipe, settings, lang) === null
      ).length,
    [state.recipes, settings, lang]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.recipes.filter((recipe) => {
      if (filter !== "Semua" && recipe.proteinType !== filter) return false;
      if (!q) return true;
      const haystack = [
        recipe.title,
        recipe.description,
        recipe.proteinType,
        ...recipe.dietTags,
        ...recipe.ingredients.map((item) => item.ingredient.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [state.recipes, filter, query]);

  return (
    <div className="animate-fade-up px-5 pb-6 pt-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pb-10 lg:pt-9">
      <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
        {L("Koleksi resep", "Recipe collection")}
      </p>
      <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
        {L("Masak apa hari ini?", "What's cooking today?")}
      </h1>
      <p className="mt-0.5 text-sm font-medium text-stone-500">
        {L(
          `${eligibleCount} dari ${state.recipes.length} resep sesuai preferensimu`,
          `${eligibleCount} of ${state.recipes.length} recipes match your preferences`
        )}
      </p>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={L("Cari resep atau bahan...", "Search recipes or ingredients...")}
          className="w-full rounded-2xl border border-stone-200 bg-white py-3.5 pl-11 pr-4 text-sm font-medium text-ink placeholder:text-stone-400 shadow-soft focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
      </div>

      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
        {proteins.map((protein) => (
          <button
            key={protein}
            type="button"
            onClick={() => setFilter(protein)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-bold transition ${
              filter === protein
                ? "bg-ink text-white"
                : "bg-white text-stone-600 shadow-soft ring-1 ring-stone-100 hover:bg-stone-50"
            }`}
          >
            {protein === "Semua" ? L("Semua", "All") : protein}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-[1.5rem] border border-dashed border-stone-300 bg-white/60 p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
            <SlidersHorizontal className="h-6 w-6" />
          </span>
          <p className="mt-3 text-sm font-extrabold text-ink">
            {L("Resep tidak ditemukan", "No recipes found")}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {L("Coba kata kunci atau filter lain.", "Try another keyword or filter.")}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
          {filtered.map((recipe) => {
            const blockedReason = isRecipeBlockedReason(recipe, settings, lang);
            return (
              <button
                key={recipe.id}
                type="button"
                onClick={() => onOpenRecipe(recipe, blockedReason)}
                className={`overflow-hidden rounded-2xl bg-white text-left shadow-soft ring-1 transition hover:ring-brand-200 ${
                  blockedReason ? "opacity-75 ring-rose-100" : "ring-stone-100"
                }`}
              >
                <div className="relative">
                  <RecipeCover
                    recipe={recipe}
                    className="h-28 w-full lg:h-36"
                    rounded="rounded-none"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-extrabold text-stone-600 backdrop-blur">
                    {recipe.proteinType}
                  </span>
                  {recipe.mealType !== "MAIN" ? (
                    <span className="absolute right-2 top-2 rounded-full bg-stone-900/80 px-2 py-0.5 text-[9px] font-bold text-white">
                      {recipe.mealType === "SNACK"
                        ? L("Camilan", "Snack")
                        : L("Sayur", "Side")}
                    </span>
                  ) : (
                    blockedReason && (
                      <span className="absolute right-2 top-2 rounded-full bg-rose-500/90 px-2 py-0.5 text-[9px] font-bold text-white">
                        {L("Tidak sesuai", "Not matching")}
                      </span>
                    )
                  )}
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-2 text-xs font-extrabold leading-snug text-ink">
                    {recipe.title}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <p className="text-[10px] font-medium text-stone-400">
                      {recipe.prepMinutes + recipe.cookMinutes}
                      {L(" mnt", " min")}
                      {showPerServing
                        ? ` · ±${money(recipe.estimatedCostPerServingIdr)}${L(
                            "/porsi",
                            "/serving"
                          )}`
                        : ""}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                        recipe.isNonHalal
                          ? "bg-rose-50 text-rose-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {recipe.isNonHalal ? "Non-halal" : "Halal"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
