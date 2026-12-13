"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChefHat,
  PackageCheck,
  Search,
  X,
} from "lucide-react";
import type { MealPlanBlockDTO, PantryItemDTO } from "@/lib/app-types";
import type { IngredientDTO } from "@/lib/planner";
import {
  collectShoppingCandidates,
  type WeeklyShoppingLine,
} from "@/lib/weekly-shopping";
import { usePrefs } from "@/lib/prefs";

type StepKey = "essential" | "menu" | "review";
type Status = "HAVE" | "NEED";

export default function PantryCheckSheet({
  blocks,
  staples,
  riceIngredient,
  totalWeeklyPortions,
  pantryItems,
  onSave,
  onClose,
}: {
  blocks: MealPlanBlockDTO[];
  staples: IngredientDTO[];
  riceIngredient?: IngredientDTO;
  totalWeeklyPortions: number;
  pantryItems: PantryItemDTO[];
  onSave: (items: Array<{ ingredientId: number; status: Status }>) => Promise<boolean>;
  onClose: () => void;
}) {
  const { L, money } = usePrefs();


  const candidates = useMemo(
    () =>
      collectShoppingCandidates(
        blocks,
        riceIngredient,
        totalWeeklyPortions,
        staples
      ),
    [blocks, riceIngredient, totalWeeklyPortions, staples]
  );
  const essentialCandidates = candidates.filter(
    (line) => line.isStaple || line.isRice
  );
  const menuCandidates = candidates.filter(
    (line) => !line.isStaple && !line.isRice
  );

  const steps = useMemo(() => {
    const list: StepKey[] = [];
    if (essentialCandidates.length > 0) list.push("essential");
    if (menuCandidates.length > 0) list.push("menu");
    list.push("review");
    return list;
  }, [essentialCandidates.length, menuCandidates.length]);

  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex];

  const [statuses, setStatuses] = useState<Map<number, Status>>(() => {
    const map = new Map<number, Status>();
    for (const line of candidates) map.set(line.ingredientId, "NEED");
    for (const item of pantryItems) {
      if (candidates.some((line) => line.ingredientId === item.ingredientId)) {
        map.set(item.ingredientId, item.status);
      }
    }
    return map;
  });
  const [query, setQuery] = useState("");

  const haveCount = candidates.filter(
    (line) => statuses.get(line.ingredientId) === "HAVE"
  ).length;

  function toggle(ingredientId: number) {
    setStatuses((prev) => {
      const next = new Map(prev);
      next.set(
        ingredientId,
        prev.get(ingredientId) === "HAVE" ? "NEED" : "HAVE"
      );
      return next;
    });
  }

  const toBuy = candidates.filter(
    (line) => statuses.get(line.ingredientId) !== "HAVE"
  );
  const toBuyTotal = toBuy.reduce(
    (sum, line) => sum + line.estimatedTotalIdr,
    0
  );

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return menuCandidates;
    return menuCandidates.filter((line) =>
      `${line.name} ${line.category}`.toLowerCase().includes(q)
    );
  }, [menuCandidates, query]);

  function save() {
    const items = candidates.map((line) => ({
      ingredientId: line.ingredientId,
      status: statuses.get(line.ingredientId) ?? "NEED",
    }));
    onClose();
    void onSave(items);
  }

  function toggleRow(line: WeeklyShoppingLine) {
    const have = statuses.get(line.ingredientId) === "HAVE";
    return (
      <button
        key={line.ingredientId}
        type="button"
        onClick={() => toggle(line.ingredientId)}
        className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 transition ${
          have
            ? "bg-leaf-50 ring-leaf-100"
            : "bg-white ring-stone-100 hover:bg-stone-50"
        }`}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
            have
              ? "border-leaf bg-leaf text-white"
              : "border-stone-200 bg-white text-transparent"
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">{line.name}</span>
          <span className="mt-0.5 block text-[10px] font-medium text-stone-400">
            {line.packsToBuy}× {line.packLabel} · ±{money(line.estimatedTotalIdr)}
            {line.isRice ? ` · ${L("beras mingguan", "weekly rice")}` : ""}
          </span>
        </span>
        <span
          className={`shrink-0 text-[10px] font-extrabold ${
            have ? "text-leaf-600" : "text-stone-400"
          }`}
        >
          {have ? L("Masih ada", "At home") : L("Perlu beli", "Need")}
        </span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[75] overflow-hidden bg-canvas lg:flex lg:items-center lg:justify-center lg:bg-black/45 lg:p-6 lg:backdrop-blur-sm">
      <div className="mx-auto flex h-full w-full max-w-md flex-col bg-cream lg:h-auto lg:max-h-[85dvh] lg:max-w-xl lg:rounded-[2rem] lg:shadow-hero">
        <header className="flex items-center gap-3 px-5 pb-3 pt-5">
          <button
            type="button"
            onClick={() => (stepIndex === 0 ? onClose() : setStepIndex(stepIndex - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-stone-600 shadow-soft ring-1 ring-stone-100"
            aria-label={L("Kembali", "Back")}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-brand">
              {L("Cek stok dapur", "Kitchen check")}
            </p>
            <h1 className="truncate text-lg font-extrabold tracking-tight text-ink">
              {step === "essential"
                ? L("Bahan essential", "Essentials")
                : step === "menu"
                ? L("Bahan menu minggu ini", "This week's menu items")
                : L("Tinggal beli sisanya", "Just buy the rest")}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-stone-500 shadow-soft ring-1 ring-stone-100"
            aria-label={L("Tutup", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex items-center gap-1.5 px-5 pb-4">
          {steps.map((key, index) => (
            <span
              key={key}
              className={`h-1.5 flex-1 rounded-full transition ${
                index <= stepIndex ? "bg-leaf" : "bg-stone-200"
              }`}
            />
          ))}
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-6">
          {step === "essential" && (
            <div>
              <div className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-100">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <ChefHat className="h-5 w-5" />
                </span>
                <p className="mt-2 text-sm font-extrabold text-ink">
                  {L(
                    "Yang mana masih ada di dapur?",
                    "Which of these do you still have?"
                  )}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                  {L(
                    "Minyak, gula, garam, kecap, dan bumbu dasar cukup dibeli sekali per minggu. Tandai yang masih tersedia supaya tidak masuk daftar belanja.",
                    "Oil, sugar, salt, soy sauce, and basic spices only need one purchase a week. Mark what's still available so it stays off your list."
                  )}
                </p>
              </div>
              <div className="mt-3 space-y-2">
                {essentialCandidates.map(toggleRow)}
              </div>
            </div>
          )}

          {step === "menu" && (
            <div>
              <div className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-100">
                <p className="text-sm font-extrabold text-ink">
                  {L(
                    "Ada bahan menu yang masih sisa?",
                    "Any menu ingredients still left?"
                  )}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                  {L(
                    "Bahan di bawah sudah digabung dari semua menu minggu ini. Centang yang masih ada di rumah.",
                    "These are combined across all menus this week. Check the ones you still have at home."
                  )}
                </p>
              </div>

              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={L("Cari bahan...", "Search ingredients...")}
                  className="w-full rounded-2xl border border-stone-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-ink placeholder:text-stone-400 shadow-soft focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
              </div>

              <p className="mt-2 px-1 text-[10px] font-semibold text-stone-400">
                {L(
                  `${menuCandidates.length - menuCandidates.filter(
                    (line) => statuses.get(line.ingredientId) === "HAVE"
                  ).length} dari ${menuCandidates.length} bahan perlu dibeli`,
                  `${menuCandidates.length - menuCandidates.filter(
                    (line) => statuses.get(line.ingredientId) === "HAVE"
                  ).length} of ${menuCandidates.length} items to buy`
                )}
              </p>

              <div className="mt-2 space-y-2">
                {filteredMenu.map(toggleRow)}
                {filteredMenu.length === 0 && (
                  <p className="rounded-2xl bg-white p-4 text-center text-xs text-stone-500 ring-1 ring-stone-100">
                    {L("Bahan tidak ditemukan.", "No ingredients found.")}
                  </p>
                )}
              </div>
            </div>
          )}

          {step === "review" && (
            <div>
              <div className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-stone-100">
                <p className="text-sm font-extrabold text-ink">
                  {L(
                    `${toBuy.length} bahan perlu dibeli`,
                    `${toBuy.length} items to buy`
                  )}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  {L(
                    `${haveCount} bahan tercatat masih ada di rumah.`,
                    `${haveCount} items recorded as already at home.`
                  )}
                </p>
                <p className="mt-2 text-2xl font-extrabold tracking-tight text-leaf-600">
                  {money(toBuyTotal)}
                </p>
              </div>

              <div className="mt-3 space-y-2">
                {toBuy.map((line) => (
                  <div
                    key={line.ingredientId}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-stone-100"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {line.name}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {L(
                          `${line.packsToBuy}× ${line.packLabel}`,
                          `${line.packsToBuy}× ${line.packLabel}`
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-bold text-stone-600">
                        {money(line.estimatedTotalIdr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggle(line.ingredientId)}
                        className="rounded-lg bg-stone-100 px-2 py-1 text-[9px] font-bold text-stone-600"
                      >
                        {L("Ternyata ada", "Have it")}
                      </button>
                    </div>
                  </div>
                ))}
                {toBuy.length === 0 && (
                  <div className="rounded-2xl bg-leaf-50 p-4 text-center ring-1 ring-leaf-100">
                    <PackageCheck className="mx-auto h-6 w-6 text-leaf-600" />
                    <p className="mt-2 text-xs font-extrabold text-leaf-700">
                      {L(
                        "Semua bahan masih ada. Tidak perlu belanja!",
                        "Everything is at home. No shopping needed!"
                      )}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-stone-100 bg-cream px-5 pb-6 pt-3">
          {step !== "review" ? (
            <button
              type="button"
              onClick={() => setStepIndex(stepIndex + 1)}
              className="w-full rounded-2xl bg-brand py-3.5 text-sm font-extrabold text-white transition hover:bg-brand-600"
            >
              {L("Lanjut", "Continue")}
            </button>
          ) : (
            <button
              type="button"
              onClick={save}
              className="w-full rounded-2xl bg-leaf py-3.5 text-sm font-extrabold text-white transition hover:bg-leaf-600"
            >
              {L("Simpan & lihat daftar belanja", "Save & view shopping list")}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="mt-2 w-full rounded-2xl py-2 text-[11px] font-bold text-stone-400"
          >
            {L("Lewati dulu", "Skip for now")}
          </button>
        </div>
      </div>
    </div>
  );
}
