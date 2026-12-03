"use client";

import {
  Check,
  Copy,
  RotateCcw,
  ShoppingBasket,
  Wallet,
} from "lucide-react";
import type { AppStateDTO } from "@/lib/app-types";
import type { PlannerSettingDTO } from "@/lib/planner";
import { weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { buildMenuShopping } from "@/lib/menu-shopping";
import { usePrefs } from "@/lib/prefs";

export default function ShoppingTab({
  state,
  settings,
  busy,
  onToggle,
  onReset,
  onCopy,
}: {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  busy: boolean;
  onToggle: (ingredientId: number, checked: boolean) => void;
  onReset: () => void;
  onCopy: () => void;
}) {
  const { L, lang, money, moneyFull } = usePrefs();
  const checkedMap = new Map(
    state.shopping.items.map((item) => [item.ingredientId, item.checked])
  );
  const rice = settings.includeRiceInBudget
    ? state.ingredients.find((i) => i.slug === "beras-medium")
    : undefined;
  const { sections } = buildMenuShopping(
    state.mealPlan?.blocks ?? [],
    checkedMap,
    rice,
    state.mealPlan?.totalWeeklyPortions ?? 0,
    lang
  );
  const totalIdr = state.shopping.totalPackCostIdr;
  const minimumSpend = state.shopping.minimumSpendIdr;
  const allLines = sections.flatMap((section) => section.lines);
  const uniqueIds = new Set(allLines.map((line) => line.ingredientId));
  const checkedCount = new Set(
    allLines.filter((line) => line.checked).map((line) => line.ingredientId)
  ).size;
  const budget = weeklyBudgetEquivalentIdr(settings);
  const budgetPct = Math.min(
    100,
    Math.round((totalIdr / Math.max(1, budget)) * 100)
  );
  const isOverBudget = totalIdr > budget;
  const isBelowMinimum = minimumSpend > 0 && budget < minimumSpend;
  const portions = state.mealPlan?.totalWeeklyPortions ?? 0;

  return (
    <div className="animate-fade-up px-5 pb-6 pt-6">
      <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
        {L("Daftar belanja", "Shopping list")}
      </p>
      <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
        {L("Belanja per menu", "Groceries per menu")}
      </h1>
      <p className="mt-0.5 text-sm font-medium text-stone-500">
        {L(
          `${checkedCount}/${uniqueIds.size} bahan sudah dibeli`,
          `${checkedCount}/${uniqueIds.size} items bought`
        )}
      </p>

      <div className="mt-4 rounded-[1.75rem] bg-white p-4 shadow-soft ring-1 ring-stone-100">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
              {L("Estimasi belanja", "Estimated groceries")}
            </p>
            <p className="text-[10px] font-semibold text-stone-400">
              {L(
                "Bahan sama dihitung sekali",
                "Same ingredient counted once"
              )}
              {settings.includeRiceInBudget ? "" : L(" · tanpa beras", " · rice excluded")}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold tracking-tight ${
                isOverBudget ? "text-rose-600" : "text-leaf-600"
              }`}
            >
              {money(totalIdr)}
            </p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-400">
              <Wallet className="h-3.5 w-3.5" />
              {L("Budget", "Budget")}
            </p>
            <p className="mt-1 text-sm font-extrabold text-ink">
              {money(settings.weeklyBudgetIdr)}
            </p>
            <p className="text-[10px] font-semibold text-stone-400">
              {L(
                `untuk ${settings.budgetPeriodDays} hari`,
                `for ${settings.budgetPeriodDays} days`
              )}
            </p>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
          <div
            className={`h-full rounded-full transition-all ${
              isOverBudget ? "bg-rose-400" : "bg-leaf"
            }`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[10px] font-semibold text-stone-400">
          {isOverBudget
            ? L(
                `Melebihi budget setara mingguan ${moneyFull(totalIdr - budget)}`,
                `${moneyFull(totalIdr - budget)} over the weekly-equivalent budget`
              )
            : L(
                `Sisa budget setara mingguan ${moneyFull(budget - totalIdr)}`,
                `${moneyFull(budget - totalIdr)} left of the weekly-equivalent budget`
              )}
        </p>
      </div>

      {isBelowMinimum && (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-100">
          <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="text-xs font-extrabold text-rose-900">
              {L("Budget di bawah biaya minimum", "Budget is below the minimum cost")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-rose-900/80">
              {L(
                `Bahan termurah yang memungkinkan ±${moneyFull(
                  minimumSpend
                )} untuk ${portions} porsi ${
                  settings.includeRiceInBudget
                    ? "(sudah termasuk beras)"
                    : "(tanpa beras)"
                }. Budget kamu ${moneyFull(
                  budget
                )}, jadi belanja bisa melebihi budget.`,
                `The cheapest possible ingredients cost ≈${moneyFull(
                  minimumSpend
                )} for ${portions} servings (${
                  settings.includeRiceInBudget ? "rice included" : "rice excluded"
                }). Your budget is ${moneyFull(
                  budget
                )}, so groceries may exceed it.`
              )}
            </p>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-leaf py-3 text-[11px] font-bold text-white transition hover:bg-leaf-600"
        >
          <Copy className="h-4 w-4" />
          {L("Salin daftar belanja", "Copy shopping list")}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={busy}
          className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-[11px] font-bold text-stone-600 shadow-soft ring-1 ring-stone-100 transition hover:bg-stone-50 disabled:opacity-60"
        >
          <RotateCcw className="h-4 w-4" />
          {L("Reset centang", "Reset checks")}
        </button>
      </div>

      {sections.length === 0 ? (
        <div className="mt-5 rounded-[1.5rem] border border-dashed border-stone-300 bg-white/60 p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-600">
            <ShoppingBasket className="h-6 w-6" />
          </span>
          <p className="mt-3 text-sm font-extrabold text-ink">
            {L("Daftar belanja masih kosong", "Shopping list is empty")}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {L(
              "Susun rencana makan dulu, daftar belanja akan terisi otomatis.",
              "Build a meal plan first; your list fills in automatically."
            )}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {sections.map((section) => (
            <section
              key={section.key}
              className="overflow-hidden rounded-[1.5rem] bg-white shadow-soft ring-1 ring-stone-100"
            >
              <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-brand">
                    {section.label}
                  </p>
                  <h2 className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug text-ink">
                    {section.title}
                  </h2>
                  <p className="mt-0.5 text-[10px] font-semibold text-stone-400">
                    {L(
                      `${section.servingsCount} porsi`,
                      `${section.servingsCount} servings`
                    )}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-bold text-stone-600">
                  ±{money(section.totalIdr)}
                </span>
              </div>
              <ul className="divide-y divide-stone-100 px-4">
                {section.lines.map((line) => (
                  <li
                    key={`${section.key}-${line.ingredientId}`}
                    className="flex gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onToggle(line.ingredientId, !line.checked)
                      }
                      aria-pressed={line.checked}
                      aria-label={
                        line.checked
                          ? L(
                              `Batalkan centang ${line.name}`,
                              `Uncheck ${line.name}`
                            )
                          : L(`Centang ${line.name}`, `Check ${line.name}`)
                      }
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                        line.checked
                          ? "border-leaf bg-leaf text-white"
                          : "border-stone-200 bg-white text-transparent hover:border-leaf-300"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-bold ${
                          line.checked
                            ? "text-stone-400 line-through"
                            : "text-ink"
                        }`}
                      >
                        {line.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-stone-500">
                        {L(
                          `Beli ${line.packsToBuy}× (${line.packLabel})`,
                          `Buy ${line.packsToBuy}× (${line.packLabel})`
                        )}
                      </p>
                      <p className="mt-0.5 text-[10px] text-stone-400">
                        {L(
                          `Butuh ${line.quantity} ${line.unit}`,
                          `Need ${line.quantity} ${line.unit}`
                        )}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-extrabold text-ink">
                        {money(line.estimatedTotalIdr)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="px-1 text-center text-[10px] leading-relaxed text-stone-400">
            {L(
              "Dihitung per menu, jadi bahan yang sama bisa muncul di menu berbeda. Centang berlaku untuk bahan tersebut di semua menu.",
              "Counted per menu, so the same ingredient can appear under different menus. Checking applies to that ingredient across all menus."
            )}
          </p>
        </div>
      )}
    </div>
  );
}
