"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, RefreshCw } from "lucide-react";
import type { AppStateDTO, MealPlanBlockDTO, TabKey } from "@/lib/app-types";
import type { RecipeDTO } from "@/lib/planner";
import { buildShoppingList, isRecipeBlockedReason, weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { usePrefs } from "@/lib/prefs";
import { ingredientChoices } from "@/lib/preferences";
import { buildMenuShopping } from "@/lib/menu-shopping";
import BottomNav from "@/components/app/BottomNav";
import HomeTab from "@/components/app/HomeTab";
import PlanTab from "@/components/app/PlanTab";
import ShoppingTab from "@/components/app/ShoppingTab";
import RecipesTab from "@/components/app/RecipesTab";
import ProfileTab from "@/components/app/ProfileTab";
import RecipeDetailSheet from "@/components/app/RecipeDetailSheet";
import SwapSheet from "@/components/app/SwapSheet";
import OnboardingWizard from "@/components/OnboardingWizard";

type Toast = { kind: "ok" | "err"; message: string };

export default function WinnieCookApp({
  initialState,
}: {
  initialState: AppStateDTO;
}) {
  const router = useRouter();
  const { L, lang, prefs, moneyFull } = usePrefs();
  const [state, setState] = useState<AppStateDTO>(initialState);
  const [tab, setTab] = useState<TabKey>("home");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [viewing, setViewing] = useState<{
    recipe: RecipeDTO;
    servings?: number;
    blockedReason?: string | null;
  } | null>(null);
  const [picking, setPicking] = useState<MealPlanBlockDTO | null>(null);
  const [confirmPlan, setConfirmPlan] = useState(false);
  const [editingPrefs, setEditingPrefs] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);

  const settings = state.settings;
  const eligibleRecipes = useMemo(() => {
    if (!settings) return [];
    return state.recipes.filter(
      (recipe) => isRecipeBlockedReason(recipe, settings) === null
    );
  }, [state.recipes, settings]);

  const swapBudget = useMemo(() => {
    if (!picking || !settings) return null;
    const blocks = state.mealPlan?.blocks ?? [];
    const rice = settings.includeRiceInBudget
      ? state.ingredients.find((item) => item.slug === "beras-medium")
      : undefined;
    const totalPortions = blocks.reduce(
      (sum, block) => sum + block.servingsCount,
      0
    );
    // Jika rencana sekarang masih dalam budget, ganti menu wajib tetap di dalam budget.
    // Jika sudah lewat budget, hanya tampilkan menu yang tidak menambah total belanja.
    const budget = weeklyBudgetEquivalentIdr(settings);
    const ceiling = Math.max(budget, state.shopping.totalPackCostIdr);
    const candidates = eligibleRecipes
      .filter((recipe) => recipe.id !== picking.recipeId)
      .map((recipe) => {
        const hypothetical = blocks.map((block) => {
          const source = block.id === picking.id ? recipe : block.recipe;
          return {
            servingsCount: block.servingsCount,
            recipe: {
              title: source.title,
              baseServings: source.baseServings,
              ingredients: source.ingredients,
            },
          };
        });
        const { totalPackCostIdr } = buildShoppingList(
          hypothetical,
          new Map(),
          rice,
          totalPortions
        );
        return { recipe, total: totalPackCostIdr };
      })
      .filter(({ total }) => total <= ceiling)
      .sort((a, b) => a.total - b.total)
      .map(({ recipe }) => recipe);
    return {
      candidates,
      remaining:
        weeklyBudgetEquivalentIdr(settings) - state.shopping.totalPackCostIdr,
    };
  }, [
    eligibleRecipes,
    picking,
    settings,
    state.mealPlan,
    state.ingredients,
    state.shopping.totalPackCostIdr,
  ]);

  const swapRecipes = swapBudget?.candidates ?? [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  function notify(kind: Toast["kind"], message: string) {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ kind, message });
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }

  async function mutate(
    input: string,
    init?: RequestInit
  ): Promise<AppStateDTO | null> {
    setBusy(true);
    try {
      const res = await fetch(input, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          "err",
          (data as { error?: string }).error ??
            L("Terjadi kesalahan.", "Something went wrong.")
        );
        return null;
      }
      const next = data as AppStateDTO;
      setState(next);
      return next;
    } catch {
      notify(
        "err",
        L(
          "Tidak bisa terhubung. Periksa koneksi lalu coba lagi.",
          "Can't connect. Check your connection and try again."
        )
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  const jsonInit = (body: Record<string, unknown>, method = "POST") => ({
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, ...body }),
  });

  async function autoPlan() {
    const next = await mutate(
      "/api/plan",
      jsonInit({ action: "auto_plan" }, "PATCH")
    );
    if (next) {
      setTab("plan");
      notify("ok", L("Menu baru sudah disusun!", "New menu is ready!"));
    }
  }

  function requestAutoPlan() {
    if (prefs.confirmRandomize) {
      setConfirmPlan(true);
      return;
    }
    void autoPlan();
  }

  async function assignRecipe(recipeId: number) {
    if (!picking) return;
    const ok = await mutate(
      "/api/plan",
      jsonInit({ blockId: picking.id, recipeId }, "PATCH")
    );
    if (ok) {
      setPicking(null);
      notify("ok", L("Menu berhasil diganti.", "Menu swapped."));
    }
  }

  async function toggleDays(block: MealPlanBlockDTO) {
    const current = state.settings;
    if (!current) return;
    const daysCount = block.daysCount === 1 ? 2 : 1;
    await mutate(
      "/api/plan",
      jsonInit(
        {
          blockId: block.id,
          daysCount,
          servingsCount:
            current.peopleCount * current.mealsPerDay * daysCount,
        },
        "PATCH"
      )
    );
  }

  async function toggleShopping(ingredientId: number, checked: boolean) {
    await mutate(
      "/api/shopping/toggle",
      jsonInit({ ingredientId, checked })
    );
  }

  async function resetChecks() {
    const next = await mutate(
      "/api/shopping/toggle",
      jsonInit({ resetAll: true })
    );
    if (next) notify("ok", L("Semua centang direset.", "All checks reset."));
  }

  async function patchSettings(patch: Record<string, unknown>): Promise<boolean> {
    const next = await mutate("/api/settings", jsonInit(patch, "PATCH"));
    if (next) notify("ok", L("Pengaturan tersimpan.", "Settings saved."));
    return Boolean(next);
  }

  async function saveIngredient(
    id: number,
    payload: { priceIdr: number; packSize: number; packLabel: string }
  ): Promise<boolean> {
    const next = await mutate(
      `/api/ingredients/${id}`,
      jsonInit(payload, "PATCH")
    );
    if (next)
      notify("ok", L("Harga bahan diperbarui.", "Ingredient price updated."));
    return Boolean(next);
  }

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.refresh();
    }
  }

  async function copyShoppingList() {
    if (!settings) return;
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
    const lines = [
      L("*Daftar Belanja WinnieCook*", "*WinnieCook Shopping List*"),
      L(
        `Budget ${settings.budgetPeriodDays} hari: ${moneyFull(
          settings.weeklyBudgetIdr
        )}`,
        `Budget for ${settings.budgetPeriodDays} days: ${moneyFull(
          settings.weeklyBudgetIdr
        )}`
      ),
      "",
    ];
    for (const section of sections) {
      lines.push(
        `*${section.title}* (${L(
          `${section.servingsCount} porsi`,
          `${section.servingsCount} servings`
        )})`
      );
      for (const item of section.lines) {
        lines.push(
          `- [${item.checked ? "x" : " "}] ${item.name} — ${L(
            "beli",
            "buy"
          )} ${item.packsToBuy} × ${item.packLabel} — ${moneyFull(
            item.estimatedTotalIdr
          )}`
        );
      }
      lines.push("");
    }
    lines.push(
      L(
        `Total estimasi (bahan dihitung sekali): ${moneyFull(totalIdr)}`,
        `Estimated total (same ingredients counted once): ${moneyFull(
          totalIdr
        )}`
      )
    );
    const text = lines.join("\n");

    try {
      await navigator.clipboard.writeText(text);
      notify(
        "ok",
        L(
          "Daftar belanja disalin ke clipboard.",
          "Shopping list copied to clipboard."
        )
      );
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        notify(
          "ok",
          L(
            "Daftar belanja disalin ke clipboard.",
            "Shopping list copied to clipboard."
          )
        );
      } catch {
        notify(
          "err",
          L(
            "Gagal menyalin daftar belanja.",
            "Couldn't copy the shopping list."
          )
        );
      }
      document.body.removeChild(textarea);
    }
  }

  if (!settings) {
    return null;
  }

  return (
    <div className="app-canvas flex h-[100dvh] justify-center overflow-hidden sm:py-6">
      <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-cream shadow-card sm:h-[calc(100dvh-3rem)] sm:rounded-[2.5rem]">
        <main ref={scrollRef} className="no-scrollbar flex-1 overflow-y-auto">
          {tab === "home" && (
            <HomeTab
              state={state}
              settings={settings}
              eligibleRecipes={eligibleRecipes}
              busy={busy}
              onOpenProfile={() => setTab("profile")}
              onOpenPlan={() => setTab("plan")}
              onOpenShopping={() => setTab("shopping")}
              onOpenRecipes={() => setTab("recipes")}
              onOpenRecipe={(recipe, servings) =>
                setViewing({ recipe, servings })
              }
              onAutoPlan={requestAutoPlan}
            />
          )}
          {tab === "plan" && (
            <PlanTab
              state={state}
              settings={settings}
              busy={busy}
              onAutoPlan={requestAutoPlan}
              onSwap={setPicking}
              onOpenRecipe={(recipe, servings) =>
                setViewing({ recipe, servings })
              }
              onToggleDays={toggleDays}
            />
          )}
          {tab === "shopping" && (
            <ShoppingTab
              state={state}
              settings={settings}
              busy={busy}
              onToggle={toggleShopping}
              onReset={resetChecks}
              onCopy={copyShoppingList}
            />
          )}
          {tab === "recipes" && (
            <RecipesTab
              state={state}
              settings={settings}
              onOpenRecipe={(recipe, blockedReason) =>
                setViewing({ recipe, blockedReason })
              }
            />
          )}
          {tab === "profile" && (
            <ProfileTab
              state={state}
              settings={settings}
              onEditPreferences={() => setEditingPrefs(true)}
              onPatchSettings={patchSettings}
              onSaveIngredient={saveIngredient}
              onLogout={logout}
            />
          )}
        </main>
        <BottomNav active={tab} onChange={setTab} />
      </div>

      {viewing && (
        <RecipeDetailSheet
          recipe={viewing.recipe}
          servings={viewing.servings}
          blockedReason={viewing.blockedReason}
          onClose={() => setViewing(null)}
        />
      )}

      {picking && (
        <SwapSheet
          block={picking}
          recipes={swapRecipes}
          remainingBudgetIdr={swapBudget?.remaining ?? null}
          busy={busy}
          onSelect={assignRecipe}
          onClose={() => setPicking(null)}
        />
      )}

      {editingPrefs && (
        <div className="fixed inset-0 z-[70] overflow-hidden bg-canvas">
          <OnboardingWizard
            user={state.user}
            ingredientNames={ingredientChoices(
              state.ingredients.map((item) => item.name)
            )}
            initialSettings={settings}
            onClose={() => setEditingPrefs(false)}
            onDone={(next) => {
              setState(next);
              setEditingPrefs(false);
              setTab("plan");
              notify(
                "ok",
                L(
                  "Preferensi tersimpan & menu diperbarui.",
                  "Preferences saved & menu updated."
                )
              );
            }}
          />
        </div>
      )}

      {confirmPlan && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-5 backdrop-blur-sm">
          <div className="animate-fade-up w-full max-w-sm rounded-[1.75rem] bg-cream p-5 shadow-hero ring-1 ring-stone-200">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <RefreshCw className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-lg font-extrabold tracking-tight text-ink">
              {L("Acak menu baru?", "Shuffle the menu?")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
              {L(
                "Menu mingguan akan diganti otomatis dengan kombinasi lain. Kamu tetap bisa mengganti satu per satu lewat “Ganti menu”.",
                "Your weekly menu will be replaced automatically with another combo. You can still swap items one by one with “Swap menu”."
              )}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmPlan(false)}
                disabled={busy}
                className="flex-1 rounded-xl bg-stone-100 py-3 text-xs font-bold text-stone-600 transition hover:bg-stone-200 disabled:opacity-50"
              >
                {L("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmPlan(false);
                  void autoPlan();
                }}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-3 text-xs font-bold text-white transition hover:bg-brand-600 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {L("Ya, acak menu", "Yes, shuffle")}
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[90] flex justify-center px-4"
      >
        {toast && (
          <div
            className={`animate-pop-in flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-card ${
              toast.kind === "ok" ? "bg-leaf" : "bg-rose-600"
            }`}
          >
            {toast.kind === "ok" ? (
              <Check className="h-4 w-4" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}
