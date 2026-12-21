"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChefHat,
  Copy,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShoppingBasket,
  Wallet,
} from "lucide-react";
import type { AppStateDTO } from "@/lib/app-types";
import type { PlannerSettingDTO } from "@/lib/planner";
import { weeklyBudgetEquivalentIdr } from "@/lib/planner";
import type { WeeklyShoppingLine } from "@/lib/weekly-shopping";
import { usePrefs } from "@/lib/prefs";
import { useMediaQuery } from "@/lib/use-media-query";

const SECTION_LABEL: Record<string, { id: string; en: string; essential?: boolean }> = {
  essential: { id: "Bahan essential", en: "Essentials", essential: true },
  protein: { id: "Protein", en: "Protein" },
  sayur: { id: "Sayur & Pelengkap", en: "Vegetables & sides" },
  bumbu: { id: "Bumbu & Rempah", en: "Spices & aromatics" },
  sembako: { id: "Sembako", en: "Pantry staples" },
};

export default function ShoppingTab({
  state,
  settings,
  busy,
  onToggle,
  onReset,
  onCopy,
  onOpenPantry,
  onComplete,
}: {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  busy: boolean;
  onToggle: (ingredientId: number, checked: boolean) => void;
  onReset: () => void;
  onCopy: () => void;
  onOpenPantry: () => void;
  onComplete: () => Promise<boolean>;
}) {
  const { L, lang, money, moneyFull } = usePrefs();
  const isMobile = useMediaQuery("(max-width: 1023px)");
  const [view, setView] = useState<"category" | "menu">("category");
  const [confirming, setConfirming] = useState(false);
  const [completing, setCompleting] = useState(false);

  const sections = state.shopping.sections;
  const allLines = sections.flatMap((section) => section.lines);
  const checkedLines = allLines.filter((line) => line.checked);
  const totalIdr = state.shopping.totalPackCostIdr;
  const minimumSpend = state.shopping.minimumSpendIdr;
  const budget = weeklyBudgetEquivalentIdr(settings);
  const budgetPct = Math.min(
    100,
    Math.round((totalIdr / Math.max(1, budget)) * 100)
  );
  const isOverBudget = totalIdr > budget;
  const isBelowMinimum = minimumSpend > 0 && budget < minimumSpend;
  const portions = state.mealPlan?.totalWeeklyPortions ?? 0;
  const hasPantry = state.pantry.items.length > 0;
  const pantryStale =
    Boolean(hasPantry) &&
    Boolean(state.mealPlan) &&
    Boolean(state.pantry.updatedAt) &&
    (state.mealPlan?.updatedAt ?? "") > (state.pantry.updatedAt ?? "");

  useEffect(() => {
    if (!state.mealPlan) return;
    const shouldAsk = !hasPantry || pantryStale;
    if (!shouldAsk) return;
    const key = `wc-pantry-ask-${state.user.id}-${state.mealPlan.id}-${state.mealPlan.updatedAt}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // ignore storage failures; still ask
    }
    onOpenPantry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mealPlan?.id, state.mealPlan?.updatedAt, hasPantry, pantryStale]);

  const menuSections = useMemo(() => {
    const groups = new Map<string, WeeklyShoppingLine[]>();
    const essential: WeeklyShoppingLine[] = [];
    for (const line of allLines) {
      if (line.isStaple || line.isRice) {
        essential.push(line);
        continue;
      }
      const key = line.usedInRecipes[0] ?? L("Lainnya", "Other");
      const list = groups.get(key) ?? [];
      list.push(line);
      groups.set(key, list);
    }
    const result = [
      {
        key: "essential",
        lines: essential.sort((a, b) => a.name.localeCompare(b.name, "id")),
        totalIdr: essential.reduce((sum, line) => sum + line.estimatedTotalIdr, 0),
      },
      ...Array.from(groups.entries()).map(([title, lines]) => ({
        key: `menu-${title}`,
        title,
        lines: lines.sort((a, b) => a.name.localeCompare(b.name, "id")),
        totalIdr: lines.reduce((sum, line) => sum + line.estimatedTotalIdr, 0),
      })),
    ];
    return result.filter((section) => section.lines.length > 0);
  }, [allLines, L]);

  const visibleSections =
    view === "category"
      ? sections.map((section) => ({ ...section, title: undefined }))
      : menuSections;

  function renderLine(line: WeeklyShoppingLine) {
    const menuHint =
      !line.isStaple && !line.isRice && line.usedInRecipes.length > 0
        ? line.usedInRecipes.slice(0, 2).join(" · ") +
          (line.usedInRecipes.length > 2
            ? ` +${line.usedInRecipes.length - 2}`
            : "")
        : L("Stok dapur mingguan", "Weekly kitchen stock");
    return (
      <li key={`${line.ingredientId}-${line.usedInRecipes[0] ?? "x"}`} className="flex gap-3 py-3">
        <button
          type="button"
          onClick={() => onToggle(line.ingredientId, !line.checked)}
          aria-pressed={line.checked}
          aria-label={
            line.checked
              ? L(`Batalkan centang ${line.name}`, `Uncheck ${line.name}`)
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
          <div className="flex items-start justify-between gap-2">
            <p
              className={`text-sm font-bold ${
                line.checked ? "text-stone-400 line-through" : "text-ink"
              }`}
            >
              {line.name}
            </p>
            <p className="shrink-0 text-xs font-extrabold text-ink">
              {money(line.estimatedTotalIdr)}
            </p>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-stone-500">
            {L(
              `Beli ${line.packsToBuy}× ${line.packLabel} · butuh ${line.quantityNeeded} ${line.unit}`,
              `Buy ${line.packsToBuy}× ${line.packLabel} · need ${line.quantityNeeded} ${line.unit}`
            )}
          </p>
          <p className="mt-0.5 line-clamp-1 text-[10px] text-stone-400">
            {menuHint}
          </p>
        </div>
      </li>
    );
  }

  return (
    <>
      <div className="animate-fade-up px-5 pb-28 pt-6 lg:mx-auto lg:max-w-6xl lg:px-8 lg:pb-10 lg:pt-9">
      <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
        {L("Belanja mingguan", "Weekly groceries")}
      </p>
      <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
        {L("Satu daftar untuk seminggu", "One list for the week")}
      </h1>
      <p className="mt-0.5 text-sm font-medium text-stone-500">
        {L(
          `${checkedLines.length}/${allLines.length} bahan sudah dibeli · dihitung sekali`,
          `${checkedLines.length}/${allLines.length} items bought · counted once`
        )}
      </p>

      <div className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="lg:sticky lg:top-6">
          <div className="mt-4 rounded-[1.75rem] bg-white p-4 shadow-soft ring-1 ring-stone-100 lg:mt-0 lg:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
              {L("Estimasi belanja", "Estimated groceries")}
            </p>
            <p className="text-[10px] font-semibold text-stone-400">
              {L(
                `Essential ${money(state.shopping.essentialTotalIdr)} · bahan menu ${money(
                  state.shopping.recipeTotalIdr
                )}`,
                `Essentials ${money(state.shopping.essentialTotalIdr)} · menu items ${money(
                  state.shopping.recipeTotalIdr
                )}`
              )}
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
              Budget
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

      <button
        type="button"
        onClick={onOpenPantry}
        className="mt-3 flex w-full items-start gap-3 rounded-2xl bg-white p-4 text-left shadow-soft ring-1 ring-stone-100 transition hover:bg-stone-50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
          <ChefHat className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold text-ink">
            {hasPantry
              ? L("Cek ulang stok dapur", "Re-check your kitchen")
              : L("Cek stok dapur dulu", "Check your kitchen first")}
          </span>
          <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-500">
            {hasPantry
              ? L(
                  `${state.pantry.items.filter((item) => item.status === "HAVE").length} bahan tercatat masih ada. Perbarui agar daftar belanja makin akurat.`,
                  `${state.pantry.items.filter((item) => item.status === "HAVE").length} items recorded at home. Update so the list stays accurate.`
                )
              : L(
                  "Beri tahu bahan yang masih ada di rumah. Essential ditanya dulu, lalu bahan menu minggu ini.",
                  "Tell us what you already have at home. Essentials come first, then this week's menu items."
                )}
          </span>
        </span>
      </button>

      {pantryStale && (
        <div className="mt-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
          <p className="text-xs font-extrabold text-amber-900">
            {L("Menu sudah berubah", "The menu has changed")}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-900/80">
            {L(
              "Masih ada bahan dari belanja sebelumnya? Cek ulang sebentar supaya bahan yang sudah di rumah tidak ikut dibeli lagi.",
              "Still have ingredients from your last shop? Re-check quickly so groceries at home aren't bought twice."
            )}
          </p>
          <button
            type="button"
            onClick={onOpenPantry}
            className="mt-2.5 rounded-xl bg-amber-600 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-amber-700"
          >
            {L("Perbarui stok dapur", "Update kitchen stock")}
          </button>
        </div>
      )}

      {!isMobile && checkedLines.length > 0 && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={busy}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3.5 text-left text-white shadow-soft transition hover:bg-stone-800 disabled:opacity-60"
        >
          <span className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4" />
            <span className="text-xs font-extrabold">
              {L("Selesaikan belanja", "Finish shopping")}
            </span>
          </span>
          <span className="text-[11px] font-bold text-white/80">
            {L(
              `${checkedLines.length} bahan · ${moneyFull(
                checkedLines.reduce((sum, line) => sum + line.estimatedTotalIdr, 0)
              )}`,
              `${checkedLines.length} items · ${moneyFull(
                checkedLines.reduce((sum, line) => sum + line.estimatedTotalIdr, 0)
              )}`
            )}
          </span>
        </button>
      )}

        </div>

        <div>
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
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
              {L("Urutkan", "Sort by")}
            </p>
            <div className="flex rounded-full bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setView("category")}
                className={`rounded-full px-3 py-1.5 text-[10px] font-bold transition ${
                  view === "category"
                    ? "bg-white text-ink shadow-sm"
                    : "text-stone-500"
                }`}
              >
                {L("Kategori", "Category")}
              </button>
              <button
                type="button"
                onClick={() => setView("menu")}
                className={`rounded-full px-3 py-1.5 text-[10px] font-bold transition ${
                  view === "menu" ? "bg-white text-ink shadow-sm" : "text-stone-500"
                }`}
              >
                {L("Menu", "Menu")}
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-3 xl:grid xl:grid-cols-2 xl:items-start xl:gap-3 xl:space-y-0">
            {visibleSections.map((section) => {
              const meta = SECTION_LABEL[section.key];
              const title =
                view === "menu" && "title" in section && section.title
                  ? section.title
                  : meta
                  ? L(meta.id, meta.en)
                  : L("Menu", "Menu");
              return (
                <section
                  key={section.key}
                  className="overflow-hidden rounded-[1.5rem] bg-white shadow-soft ring-1 ring-stone-100"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide text-brand">
                        {view === "menu" && "title" in section && section.title
                          ? L("Menu", "Menu")
                          : meta?.essential
                          ? L("Beli 1× per minggu", "Once a week")
                          : L("Bahan masakan", "Recipe items")}
                      </p>
                      <h2 className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug text-ink">
                        {title}
                      </h2>
                    </div>
                    <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-bold text-stone-600">
                      ±{money(section.totalIdr)}
                    </span>
                  </div>
                  <ul className="divide-y divide-stone-100 px-4">
                    {section.lines.map(renderLine)}
                  </ul>
                </section>
              );
            })}
          </div>

          <p className="mt-3 px-1 text-center text-[10px] leading-relaxed text-stone-400">
            {L(
              "Semua menu digabung: bahan yang sama dihitung sekali. Centang berlaku untuk bahan tersebut di seluruh menu.",
              "All menus combined: the same ingredient is counted once. Checking applies to that ingredient across every menu."
            )}
          </p>
        </div>
      )}

      {state.shopping.haveLines.length > 0 && (
        <div className="mt-4 rounded-[1.5rem] bg-white p-4 shadow-soft ring-1 ring-stone-100">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-stone-400">
              {L(
                `Sudah ada di dapur (${state.shopping.haveLines.length})`,
                `Already at home (${state.shopping.haveLines.length})`
              )}
            </p>
            <button
              type="button"
              onClick={onOpenPantry}
              className="text-[10px] font-bold text-brand"
            >
              {L("Ubah", "Change")}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {state.shopping.haveLines.map((line) => (
              <span
                key={line.ingredientId}
                className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold text-stone-600"
              >
                {line.name}
              </span>
            ))}
          </div>
        </div>
      )}

        </div>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/45 p-5 backdrop-blur-sm">
          <div className="animate-fade-up w-full max-w-sm rounded-[1.75rem] bg-cream p-5 shadow-hero ring-1 ring-stone-200">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-600 ring-1 ring-leaf-100">
              <PackageCheck className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-lg font-extrabold tracking-tight text-ink">
              {L("Selesaikan belanja?", "Finish shopping?")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
              {L(
                `${checkedLines.length} bahan (${moneyFull(
                  checkedLines.reduce(
                    (sum, line) => sum + line.estimatedTotalIdr,
                    0
                  )
                )}) dicatat sebagai sudah dibeli dan ditandai tersedia di dapur. Saat menu berubah, kami akan tanya lagi apakah stoknya masih ada.`,
                `${checkedLines.length} items (${moneyFull(
                  checkedLines.reduce(
                    (sum, line) => sum + line.estimatedTotalIdr,
                    0
                  )
                )}) are recorded as bought and marked available at home. When the menu changes, we'll ask whether they're still around.`
              )}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={completing}
                className="flex-1 rounded-xl bg-stone-100 py-3 text-xs font-bold text-stone-600 transition hover:bg-stone-200 disabled:opacity-50"
              >
                {L("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setCompleting(true);
                  await onComplete();
                  setCompleting(false);
                  setConfirming(false);
                }}
                disabled={completing || busy}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-leaf py-3 text-xs font-bold text-white transition hover:bg-leaf-600 disabled:opacity-50"
              >
                {completing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                {completing
                  ? L("Memproses...", "Processing...")
                  : L("Ya, selesai", "Yes, finish")}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Floating finish bar — portal ke document.body supaya benar-benar
          fixed relative viewport, tidak terclipped oleh overflow-hidden. */}
      {isMobile && checkedLines.length > 0 && (
        createPortal(
          <div
            className="fixed left-0 right-0 bottom-[90px] z-50 flex justify-center px-4 pointer-events-auto"
          >
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={busy}
              className="flex w-full items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3.5 text-left text-white shadow-card transition hover:bg-stone-800 disabled:opacity-60"
            >
              <span className="flex items-center gap-2">
                <PackageCheck className="h-4 w-4" />
                <span className="text-xs font-extrabold">
                  {L("Selesaikan belanja", "Finish shopping")}
                </span>
              </span>
              <span className="text-[11px] font-bold text-white/80">
                {L(
                  `${checkedLines.length} bahan · ${moneyFull(
                    checkedLines.reduce(
                      (sum, line) => sum + line.estimatedTotalIdr,
                      0
                    )
                  )}`,
                  `${checkedLines.length} items · ${moneyFull(
                    checkedLines.reduce(
                      (sum, line) => sum + line.estimatedTotalIdr,
                      0
                    )
                  )}`
                )}
              </span>
            </button>
          </div>,
          document.body
        )
      )}
    </>
  );
}
