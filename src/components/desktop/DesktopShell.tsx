"use client";

import { useState, type ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  House,
  LogOut,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import type { AppStateDTO, TabKey } from "@/lib/app-types";
import type { PlannerSettingDTO } from "@/lib/planner";
import { weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { BRAND_LOGO, todayLabel } from "@/lib/preferences";
import { usePrefs } from "@/lib/prefs";

const NAV_ITEMS: {
  key: TabKey;
  label: string;
  labelEn: string;
  icon: typeof House;
}[] = [
  { key: "home", label: "Beranda", labelEn: "Home", icon: House },
  { key: "plan", label: "Rencana", labelEn: "Plan", icon: CalendarDays },
  {
    key: "shopping",
    label: "Belanja",
    labelEn: "Shopping",
    icon: ShoppingBasket,
  },
  { key: "recipes", label: "Resep", labelEn: "Recipes", icon: BookOpen },
  { key: "profile", label: "Profil", labelEn: "Profile", icon: UserRound },
];

export default function DesktopShell({
  tab,
  onChangeTab,
  state,
  settings,
  busy,
  onAutoPlan,
  onLogout,
  children,
}: {
  tab: TabKey;
  onChangeTab: (tab: TabKey) => void;
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  busy: boolean;
  onAutoPlan: () => void;
  onLogout: () => Promise<void>;
  children: ReactNode;
}) {
  const { L, lang, moneyFull, blockLabel } = usePrefs();
  const [logoutBusy, setLogoutBusy] = useState(false);

  const totalIdr = state.shopping.totalPackCostIdr;
  const budget = weeklyBudgetEquivalentIdr(settings);
  const pct = Math.min(100, Math.round((totalIdr / Math.max(1, budget)) * 100));
  const isOverBudget = totalIdr > budget;
  const checkedCount = state.shopping.sections
    .flatMap((section) => section.lines)
    .filter((line) => line.checked).length;
  const initial = state.user.displayName.charAt(0).toUpperCase();
  const nextBlock = state.mealPlan?.blocks[0];

  async function handleLogout() {
    setLogoutBusy(true);
    await onLogout();
  }

  return (
    <div className="flex h-full w-full gap-4 p-4">
      <aside className="hidden w-[264px] shrink-0 flex-col rounded-[2rem] bg-cream p-4 shadow-card ring-1 ring-stone-200/60 lg:flex">
        <div className="flex items-center gap-2.5 px-1.5 pt-1">
          <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={BRAND_LOGO}
              alt="Logo WinnieCook"
              className="h-full w-full object-contain p-1"
            />
          </span>
          <div className="min-w-0">
            <p className="text-base font-extrabold leading-tight tracking-tight text-ink">
              WinnieCook
            </p>
            <p className="text-[10px] font-semibold text-stone-400">
              {todayLabel(lang)}
            </p>
          </div>
        </div>

        <nav className="mt-6 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangeTab(item.key)}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
                  active
                    ? "bg-brand text-white shadow-hero"
                    : "text-stone-500 hover:bg-white hover:text-ink"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                <span className="flex-1 text-[13px] font-bold tracking-tight">
                  {L(item.label, item.labelEn)}
                </span>
                {item.key === "shopping" && checkedCount > 0 && !active && (
                  <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[10px] font-extrabold text-leaf-700">
                    {checkedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 pt-6">
          <div className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-100">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-stone-400">
                <Wallet className="h-3.5 w-3.5" />
                {L(`Budget ${settings.budgetPeriodDays} hari`, `${settings.budgetPeriodDays}-day budget`)}
              </p>
              <span
                className={`text-[10px] font-extrabold ${
                  isOverBudget ? "text-rose-600" : "text-leaf-600"
                }`}
              >
                {pct}%
              </span>
            </div>
            <p className="mt-1.5 text-xl font-extrabold tracking-tight text-ink">
              {moneyFull(settings.weeklyBudgetIdr)}
            </p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full ${
                  isOverBudget ? "bg-rose-400" : "bg-leaf"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[10px] font-medium leading-relaxed text-stone-400">
              {L(
                `Belanja ±${moneyFull(totalIdr)} · sisa ${moneyFull(
                  Math.max(0, budget - totalIdr)
                )}`,
                `Groceries ≈${moneyFull(totalIdr)} · ${moneyFull(
                  Math.max(0, budget - totalIdr)
                )} left`
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onAutoPlan}
            disabled={busy}
            className="flex w-full items-center gap-2.5 rounded-2xl bg-ink px-3.5 py-3 text-left text-white shadow-soft transition hover:bg-stone-800 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-extrabold">
                {busy
                  ? L("Menyusun menu...", "Building menu...")
                  : L("Acak menu baru", "Shuffle menu")}
              </span>
              {nextBlock && (
                <span className="mt-0.5 block truncate text-[10px] font-medium text-white/55">
                  {blockLabel(nextBlock.label)} · {nextBlock.recipe.title}
                </span>
              )}
            </span>
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 text-white/50 ${
                busy ? "animate-spin" : ""
              }`}
            />
          </button>

          <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-soft ring-1 ring-stone-100">
            <button
              type="button"
              onClick={() => onChangeTab("profile")}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-0.5 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-extrabold text-white">
                {initial}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-extrabold text-ink">
                  {state.user.displayName}
                </span>
                <span className="block truncate text-[10px] font-semibold text-stone-400">
                  @{state.user.username}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              disabled={logoutBusy}
              aria-label={L("Keluar", "Sign out")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-stone-100 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[2rem] bg-cream shadow-card ring-1 ring-stone-200/60">
        {children}
      </div>
    </div>
  );
}
