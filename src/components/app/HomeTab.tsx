"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChefHat,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
} from "lucide-react";
import type { AppStateDTO } from "@/lib/app-types";
import type { PlannerSettingDTO, RecipeDTO } from "@/lib/planner";
import { dailyBudgetIdr, weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { BRAND_LOGO, todayLabel } from "@/lib/preferences";
import { usePrefs } from "@/lib/prefs";
import RecipeCover from "@/components/app/RecipeCover";

export default function HomeTab({
  state,
  settings,
  eligibleRecipes,
  busy,
  onOpenProfile,
  onOpenPlan,
  onOpenShopping,
  onOpenRecipes,
  onOpenRecipe,
  onAutoPlan,
}: {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  eligibleRecipes: RecipeDTO[];
  busy: boolean;
  onOpenProfile: () => void;
  onOpenPlan: () => void;
  onOpenShopping: () => void;
  onOpenRecipes: () => void;
  onOpenRecipe: (recipe: RecipeDTO, servings?: number) => void;
  onAutoPlan: () => void;
}) {
  const { L, lang, money, moneyFull, showPerServing, blockLabel } =
    usePrefs();
  const blocks = state.mealPlan?.blocks ?? [];
  const today = blocks[0];
  const totalServings = state.mealPlan?.totalWeeklyPortions ?? 0;
  const totalCost = state.shopping.totalPackCostIdr;
  const budget = settings.weeklyBudgetIdr;
  const weeklyBudget = weeklyBudgetEquivalentIdr(settings);
  const rawBudgetPct = Math.round(
    (totalCost / Math.max(1, weeklyBudget)) * 100
  );
  const budgetPct = Math.min(100, rawBudgetPct);
  const isOverBudget = totalCost > weeklyBudget;
  const buyLines = state.shopping.sections.flatMap((section) => section.lines);
  const checkedCount = buyLines.filter((line) => line.checked).length;
  const minimumSpend = state.shopping.minimumSpendIdr;
  const isBelowMinimum = minimumSpend > 0 && weeklyBudget < minimumSpend;
  const firstName = state.user.displayName.split(" ")[0];
  const explore = eligibleRecipes.slice(0, 8);
  const riceNote = settings.includeRiceInBudget
    ? ""
    : L(" (tanpa beras)", " (rice excluded)");

  return (
    <div className="animate-fade-up px-5 pb-6 pt-6 lg:mx-auto lg:max-w-5xl lg:px-8 lg:pb-10 lg:pt-9">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-soft ring-1 ring-stone-100 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={BRAND_LOGO}
              alt="Logo WinnieCook"
              className="h-full w-full object-contain p-1"
            />
          </div>
          <div className="min-w-0">
            <p
              className="text-[11px] font-bold uppercase tracking-wider text-stone-400"
              suppressHydrationWarning
            >
              {todayLabel(lang)}
            </p>
            <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink lg:text-3xl">
              {L(`Halo, ${firstName} 👋`, `Hi, ${firstName} 👋`)}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-stone-500">
              {L(
                "Siap masak hemat minggu ini?",
                "Ready to cook smart this week?"
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={L("Buka profil", "Open profile")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-base font-extrabold text-white shadow-hero lg:hidden"
        >
          {firstName.charAt(0).toUpperCase()}
        </button>
      </header>

      <section className="relative mt-5 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-[#1F3D2B] via-[#265833] to-[#2E6F40] p-5 text-white shadow-card lg:mt-6 lg:p-7">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10 lg:h-56 lg:w-56" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/10 lg:h-60 lg:w-60" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                {L(
                  `Budget ${settings.budgetPeriodDays} hari`,
                  `${settings.budgetPeriodDays}-day budget`
                )}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight lg:text-4xl">
                {money(budget)}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-white/60">
                ≈ {money(dailyBudgetIdr(settings))}
                {L("/hari", "/day")}
                {settings.budgetPeriodDays !== 7
                  ? ` · ${L(
                      `setara ${money(weeklyBudget)}/minggu`,
                      `≈ ${money(weeklyBudget)}/week`
                    )}`
                  : ""}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
                isOverBudget
                  ? "bg-rose-400/25 text-rose-100"
                  : "bg-white/15 text-white"
              }`}
            >
              {isOverBudget ? rawBudgetPct : budgetPct}%
              {L(" terpakai", " used")}
            </span>
          </div>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-all ${
                isOverBudget ? "bg-rose-300" : "bg-white"
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-white/75">
            <span>
              {L(`Belanja ±${money(totalCost)}`, `Groceries ≈${money(totalCost)}`)}
              {riceNote}
            </span>
            <span>
              {L(`${totalServings} porsi makan`, `${totalServings} servings`)}
            </span>
          </div>
        </div>
      </section>

      {(isBelowMinimum || isOverBudget) && (
        <div
          className={`mt-3 flex items-start gap-2.5 rounded-2xl p-4 ring-1 ${
            isBelowMinimum
              ? "bg-rose-50 ring-rose-100"
              : "bg-amber-50 ring-amber-100"
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isBelowMinimum ? "text-rose-600" : "text-amber-600"
            }`}
          />
          <div>
            <p
              className={`text-xs font-extrabold ${
                isBelowMinimum ? "text-rose-900" : "text-amber-900"
              }`}
            >
              {isBelowMinimum
                ? L("Budget di bawah biaya minimum", "Budget is below the minimum cost")
                : L("Menu sedikit di atas budget", "Menu is slightly over budget")}
            </p>
            <p
              className={`mt-1 text-[11px] leading-relaxed ${
                isBelowMinimum ? "text-rose-900/80" : "text-amber-900/80"
              }`}
            >
              {isBelowMinimum
                ? L(
                    `Untuk ${totalServings} porsi, bahan termurah yang memungkinkan ±${moneyFull(
                      minimumSpend
                    )} (sudah termasuk beras). Budget kamu ${moneyFull(
                      weeklyBudget
                    )}, jadi menu tetap bisa melebihi budget.`,
                    `For ${totalServings} servings, the cheapest possible ingredients cost ≈${moneyFull(
                      minimumSpend
                    )} (rice included). Your budget is ${moneyFull(
                      weeklyBudget
                    )}, so the menu may still exceed it.`
                  )
                : L(
                    `Belanja menu ini ±${moneyFull(
                      totalCost
                    )} untuk ${totalServings} porsi, sekitar ${moneyFull(
                      totalCost - weeklyBudget
                    )} di atas budget ${moneyFull(
                      weeklyBudget
                    )}. Coba "Acak menu" untuk kombinasi lain.`,
                    `This menu costs ≈${moneyFull(
                      totalCost
                    )} for ${totalServings} servings, about ${moneyFull(
                      totalCost - weeklyBudget
                    )} over your ${moneyFull(
                      weeklyBudget
                    )} budget. Try "Shuffle menu" for another combo.`
                  )}
            </p>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2">
        <QuickAction
          icon={<ShoppingBasket className="h-5 w-5" />}
          label={L("Belanja", "Shopping")}
          value={`${checkedCount}/${buyLines.length}`}
          onClick={onOpenShopping}
          tone="brand"
        />
        <QuickAction
          icon={<ChefHat className="h-5 w-5" />}
          label={L("Resep", "Recipes")}
          value={L(
            `${eligibleRecipes.length} menu`,
            `${eligibleRecipes.length} menus`
          )}
          onClick={onOpenRecipes}
          tone="leaf"
        />
        <QuickAction
          icon={<RefreshCw className="h-5 w-5" />}
          label={L("Acak menu", "Shuffle")}
          value={
            busy ? L("Menyusun...", "Shuffling...") : L("Menu baru", "New menu")
          }
          onClick={onAutoPlan}
          tone="amber"
          disabled={busy}
        />
      </div>

      <div className="lg:mt-8 lg:grid lg:grid-cols-3 lg:items-start lg:gap-6">
        <div className="lg:col-span-2 lg:space-y-6">
          <section className="mt-6 lg:mt-0">
            <SectionHeader
              title={L("Menu andalan", "Featured menu")}
              actionLabel={L("Rencana", "Plan")}
              onAction={onOpenPlan}
            />
            {today ? (
              <button
                type="button"
                onClick={() => onOpenRecipe(today.recipe, today.servingsCount)}
                className="mt-3 flex w-full items-center gap-3 rounded-[1.5rem] bg-white p-3 text-left shadow-soft ring-1 ring-stone-100 transition hover:ring-brand-200 lg:p-4"
              >
                <RecipeCover
                  recipe={today.recipe}
                  className="h-20 w-20 shrink-0 lg:h-24 lg:w-24"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-brand">
                    {blockLabel(today.label)}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-extrabold leading-snug text-ink lg:text-base">
                    {today.recipe.title}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-stone-500">
                    {L(
                      `${today.servingsCount} porsi`,
                      `${today.servingsCount} servings`
                    )}
                    {showPerServing
                      ? ` · ±${money(today.estimatedPerServingIdr)}${L(
                          "/porsi",
                          "/serving"
                        )}`
                      : ""}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-stone-300" />
              </button>
            ) : (
              <div className="mt-3 rounded-[1.5rem] border border-dashed border-stone-300 bg-white/60 p-5 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand">
                  <Sparkles className="h-6 w-6" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-ink">
                  {L("Rencana makan belum dibuat", "No meal plan yet")}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {L(
                    "Susun menu mingguan yang sesuai budget & seleramu.",
                    "Build a weekly menu that fits your budget and taste."
                  )}
                </p>
                <button
                  type="button"
                  onClick={onAutoPlan}
                  disabled={busy}
                  className="mt-3 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {L("Susun sekarang", "Build now")}
                </button>
              </div>
            )}
          </section>

          {blocks.length > 0 && (
            <section className="mt-6 lg:mt-0">
              <SectionHeader
                title={L("Rencana minggu ini", "This week's plan")}
                actionLabel={L("Lihat semua", "See all")}
                onAction={onOpenPlan}
              />
              <div className="no-scrollbar -mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0">
                {blocks.map((block) => (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => onOpenPlan()}
                    className="w-[9.5rem] shrink-0 rounded-2xl bg-white p-2.5 text-left shadow-soft ring-1 ring-stone-100 transition hover:ring-brand-200 lg:w-auto"
                  >
                    <RecipeCover
                      recipe={block.recipe}
                      className="h-20 w-full lg:h-24"
                      rounded="rounded-xl"
                    />
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-brand">
                      {blockLabel(block.label)}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs font-extrabold leading-snug text-ink">
                      {block.recipe.title}
                    </p>
                    <p className="mt-1 text-[10px] font-medium text-stone-400">
                      {L(
                        `${block.servingsCount} porsi`,
                        `${block.servingsCount} servings`
                      )}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <section className="mt-6 lg:mt-0">
          <SectionHeader
            title={L("Ide masakan", "Meal ideas")}
            actionLabel={L("Semua resep", "All recipes")}
            onAction={onOpenRecipes}
          />
          <div className="no-scrollbar -mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:px-0">
            {explore.map((recipe) => (
              <button
                key={recipe.id}
                type="button"
                onClick={() => onOpenRecipe(recipe)}
                className="w-40 shrink-0 overflow-hidden rounded-2xl bg-white text-left shadow-soft ring-1 ring-stone-100 transition hover:ring-brand-200 lg:w-auto"
              >
                <RecipeCover
                  recipe={recipe}
                  className="h-24 w-full"
                  rounded="rounded-none"
                />
                <div className="p-2.5">
                  <p className="line-clamp-2 text-xs font-extrabold leading-snug text-ink">
                    {recipe.title}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-stone-400">
                    {recipe.prepMinutes + recipe.cookMinutes}
                    {L(" mnt", " min")}
                    {showPerServing
                      ? ` · ±${money(recipe.estimatedCostPerServingIdr)}${L(
                          "/porsi",
                          "/serving"
                        )}`
                      : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {settings.noFridgeMode && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="text-xs font-extrabold text-amber-900">
              {L("Tips simpan tanpa kulkas", "No-fridge storage tips")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-900/80">
              {L(
                "Dinginkan masakan sebelum ditutup, pakai wadah kedap udara, dan panaskan hingga panas merata di hari ke-2.",
                "Cool food before sealing, use airtight containers, and reheat thoroughly on day 2."
              )}
            </p>
          </div>
        </div>
      )}

      <p className="mt-6 flex items-center justify-center gap-1.5 text-[10px] font-medium text-stone-400">
        <CalendarDays className="h-3.5 w-3.5" />
        {L(
          `${settings.peopleCount} orang · ${settings.mealsPerDay}× makan/hari · batch ${settings.batchDays} hari`,
          `${settings.peopleCount} people · ${settings.mealsPerDay}× meals/day · ${settings.batchDays}-day batches`
        )}
      </p>
    </div>
  );
}

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-base font-extrabold tracking-tight text-ink">
        {title}
      </h2>
      <button
        type="button"
        onClick={onAction}
        className="text-[11px] font-bold text-brand hover:text-brand-600"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function QuickAction({
  icon,
  label,
  value,
  onClick,
  tone,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onClick: () => void;
  tone: "brand" | "leaf" | "amber";
  disabled?: boolean;
}) {
  const tones: Record<string, string> = {
    brand: "bg-brand-50 text-brand",
    leaf: "bg-leaf-50 text-leaf-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-start gap-2 rounded-2xl bg-white p-3 text-left shadow-soft ring-1 ring-stone-100 transition hover:ring-brand-200 disabled:opacity-60"
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}
      >
        {icon}
      </span>
      <span>
        <span className="block text-[11px] font-extrabold text-ink">
          {label}
        </span>
        <span className="block text-[10px] font-medium text-stone-400">
          {value}
        </span>
      </span>
    </button>
  );
}
