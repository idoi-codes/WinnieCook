"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChefHat,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe2,
  Heart,
  Languages,
  LogOut,
  MessageCircle,
  Monitor,
  Moon,
  Pencil,
  Refrigerator,
  Search,
  Settings2,
  ShieldCheck,
  Sun,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import type { AppStateDTO } from "@/lib/app-types";
import type { IngredientDTO, PlannerSettingDTO } from "@/lib/planner";
import { dailyBudgetIdr, weeklyBudgetEquivalentIdr } from "@/lib/planner";
import { FEEDBACK_IS_FORM, FEEDBACK_URL } from "@/lib/launch";
import {
  BUDGET_PERIODS,
  allergenLabel,
  dietLabel,
  eatingLabel,
  halalLabel,
} from "@/lib/preferences";
import { usePrefs, type ThemeMode } from "@/lib/prefs";

interface ProfileTabProps {
  state: AppStateDTO;
  settings: PlannerSettingDTO;
  onEditPreferences: () => void;
  onPatchSettings: (patch: Record<string, unknown>) => Promise<boolean>;
  onSaveIngredient: (
    id: number,
    payload: { priceIdr: number; packSize: number; packLabel: string }
  ) => Promise<boolean>;
  onLogout: () => Promise<void>;
}

export default function ProfileTab({
  state,
  settings,
  onEditPreferences,
  onPatchSettings,
  onSaveIngredient,
  onLogout,
}: ProfileTabProps) {
  const { L, T, prefs, update, moneyFull } = usePrefs();
  const isAdmin = state.user.role === "ADMIN";
  const [budgetEditing, setBudgetEditing] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(settings.weeklyBudgetIdr));
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [budgetConfirm, setBudgetConfirm] = useState<number | null>(null);
  const [periodConfirm, setPeriodConfirm] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<IngredientDTO | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [packSizeDraft, setPackSizeDraft] = useState("");
  const [packLabelDraft, setPackLabelDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const filteredIngredients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.ingredients;
    return state.ingredients.filter((item) =>
      `${item.name} ${item.category}`.toLowerCase().includes(q)
    );
  }, [state.ingredients, query]);

  const initial = state.user.displayName.charAt(0).toUpperCase();

  function saveBudget() {
    const value = Number(budgetDraft.replace(/\D/g, ""));
    if (!value || value < 50000) {
      setBudgetError(
        L("Budget minimal Rp50.000.", "Minimum budget is Rp50,000.")
      );
      return;
    }
    if (value === settings.weeklyBudgetIdr) {
      setBudgetError(null);
      setBudgetEditing(false);
      return;
    }
    setBudgetError(null);
    setBudgetConfirm(value);
  }

  async function confirmBudgetChange() {
    if (budgetConfirm === null) return;
    setBusy(true);
    const ok = await onPatchSettings({
      weeklyBudgetIdr: budgetConfirm,
      regenerate: true,
    });
    setBusy(false);
    if (ok) {
      setBudgetConfirm(null);
      setBudgetEditing(false);
    }
  }

  async function confirmPeriodChange() {
    if (periodConfirm === null) return;
    setBusy(true);
    const ok = await onPatchSettings({
      budgetPeriodDays: periodConfirm,
      regenerate: true,
    });
    setBusy(false);
    if (ok) setPeriodConfirm(null);
  }

  function startEditIngredient(item: IngredientDTO) {
    setEditing(item);
    setPriceDraft(String(item.priceIdr));
    setPackSizeDraft(String(item.packSize));
    setPackLabelDraft(item.packLabel);
  }

  async function submitIngredient() {
    if (!editing) return;
    const price = Number(priceDraft.replace(/\D/g, ""));
    const packSize = Number(packSizeDraft);
    if (!price || !packSize || !packLabelDraft.trim()) return;
    setBusy(true);
    const ok = await onSaveIngredient(editing.id, {
      priceIdr: price,
      packSize,
      packLabel: packLabelDraft.trim(),
    });
    setBusy(false);
    if (ok) setEditing(null);
  }

  async function handleLogout() {
    setLogoutBusy(true);
    await onLogout();
  }

  return (
    <div className="animate-fade-up px-5 pb-6 pt-6 lg:mx-auto lg:max-w-4xl lg:px-8 lg:pb-10 lg:pt-9">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
            {L("Akun kamu", "Your account")}
          </p>
          <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight text-ink">
            {L("Profil", "Profile")}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={logoutBusy}
          aria-label={L("Keluar", "Sign out")}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-500 shadow-soft ring-1 ring-stone-100 transition hover:text-rose-600 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <div className="profile-hero mt-5 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand via-brand-600 to-brand-700 p-5 text-white shadow-hero lg:mt-6 lg:p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-2xl font-extrabold ring-1 ring-white/30">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold leading-tight">
              {state.user.displayName}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white/75">
              @{state.user.username}
            </p>
            {isAdmin && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-white/30">
                <ShieldCheck className="h-3 w-3" />
                Admin
              </span>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/15 px-3.5 py-2.5 text-[11px] font-semibold text-white/90 ring-1 ring-white/20">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          {L(
            "Data & preferensimu tersimpan aman di akun ini.",
            "Your data & preferences are safely stored on this account."
          )}
        </div>
      </div>

      <SectionTitle
        title={L("Preferensi dapur", "Kitchen preferences")}
        action={L("Ubah", "Edit")}
        onAction={onEditPreferences}
      />
      <div className="divide-y divide-stone-100 overflow-hidden rounded-[1.5rem] bg-white shadow-soft ring-1 ring-stone-100">
        <InfoRow
          icon={<Users className="h-4 w-4" />}
          label={L("Jumlah makan", "Diners")}
          value={L(
            `${settings.peopleCount} orang`,
            `${settings.peopleCount} people`
          )}
        />
        <InfoRow
          icon={<Utensils className="h-4 w-4" />}
          label={L("Frekuensi", "Meal frequency")}
          value={L(
            `${settings.mealsPerDay}× sehari`,
            `${settings.mealsPerDay}× a day`
          )}
        />
        <InfoRow
          icon={<ChefHat className="h-4 w-4" />}
          label={L("Jenis menu", "Menu type")}
          value={
            settings.mainMealsOnly
              ? L("Makan besar berprotein", "Protein main meals only")
              : L("Boleh camilan & sayur", "Snacks & sides allowed")
          }
        />
        <InfoRow
          icon={<Heart className="h-4 w-4" />}
          label={L("Gaya makan", "Eating style")}
          value={T(eatingLabel(settings.eatingPreference))}
        />
        <InfoRow
          icon={<Settings2 className="h-4 w-4" />}
          label={L("Jenis diet", "Diet type")}
          value={T(dietLabel(settings.dietType))}
        />
        <InfoRow
          icon={<Globe2 className="h-4 w-4" />}
          label={L("Cakupan menu", "Menu scope")}
          value={
            settings.countryScope === "Terbuka"
              ? L("Terbuka (internasional)", "Open (international)")
              : L("Khusus Indonesia", "Indonesia only")
          }
        />
        <InfoRow
          icon={<Wrench className="h-4 w-4" />}
          label={L("Alat dapur", "Kitchen tools")}
          value={
            settings.kitchenTools.length
              ? L(
                  `${settings.kitchenTools.length} alat`,
                  `${settings.kitchenTools.length} tools`
                )
              : L("Belum dipilih", "Not selected")
          }
        />
        <InfoRow
          icon={<Refrigerator className="h-4 w-4" />}
          label={L("Kulkas", "Fridge")}
          value={
            settings.noFridgeMode
              ? L("Tanpa kulkas", "No fridge")
              : L("Ada kulkas", "Has fridge")
          }
        />
        <InfoRow
          icon={<Wallet className="h-4 w-4" />}
          label={L("Beras di budget", "Rice in budget")}
          value={
            settings.includeRiceInBudget
              ? L("Termasuk beras", "Rice included")
              : L("Tanpa beras (stok sendiri)", "No rice (own stock)")
          }
        />
        <InfoRow
          icon={<ShieldCheck className="h-4 w-4" />}
          label={L("Kehalalan", "Halal preference")}
          value={T(halalLabel(settings.halalPreference))}
        />
        <InfoRow
          icon={<AlertTriangle className="h-4 w-4" />}
          label={L("Alergi bahan", "Allergies")}
          value={
            settings.avoidAllergens.length
              ? settings.avoidAllergens.map((v) => T(allergenLabel(v))).join(", ")
              : L("Tidak ada", "None")
          }
        />
      </div>

      <SectionTitle title={L("Budget belanja", "Grocery budget")} />
      <div className="rounded-[1.5rem] bg-white p-4 shadow-soft ring-1 ring-stone-100">
        {budgetEditing ? (
          <div>
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5">
                <span className="text-sm font-bold text-stone-400">Rp</span>
                <input
                  inputMode="numeric"
                  value={budgetDraft}
                  onChange={(event) => {
                    setBudgetError(null);
                    setBudgetDraft(event.target.value.replace(/[^\d]/g, ""));
                  }}
                  className="w-full bg-transparent text-sm font-extrabold text-ink focus:outline-none"
                  aria-label={L("Budget belanja", "Grocery budget")}
                />
              </div>
              <button
                type="button"
                onClick={saveBudget}
                disabled={busy}
                aria-label={L("Simpan budget", "Save budget")}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf text-white transition hover:bg-leaf-600 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setBudgetEditing(false);
                  setBudgetError(null);
                  setBudgetDraft(String(settings.weeklyBudgetIdr));
                }}
                aria-label={L("Batal", "Cancel")}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-500 transition hover:bg-stone-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {budgetError && (
              <p className="mt-2 text-[11px] font-semibold text-rose-600">
                {budgetError}
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf-50 text-leaf-600">
              <Wallet className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wide text-stone-400">
                {L(
                  `Budget belanja / ${settings.budgetPeriodDays} hari`,
                  `Grocery budget / ${settings.budgetPeriodDays} days`
                )}
              </p>
              <p className="text-lg font-extrabold tracking-tight text-ink">
                {moneyFull(settings.weeklyBudgetIdr)}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-stone-400">
                {L(
                  `≈ ${moneyFull(
                    dailyBudgetIdr(settings)
                  )}/hari · setara ${moneyFull(
                    weeklyBudgetEquivalentIdr(settings)
                  )}/minggu`,
                  `≈ ${moneyFull(
                    dailyBudgetIdr(settings)
                  )}/day · ≈ ${moneyFull(
                    weeklyBudgetEquivalentIdr(settings)
                  )}/week`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBudgetDraft(String(settings.weeklyBudgetIdr));
                setBudgetEditing(true);
              }}
              className="rounded-full bg-stone-100 px-3.5 py-2 text-[11px] font-bold text-stone-600 transition hover:bg-stone-200"
            >
              {L("Ubah", "Edit")}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 rounded-[1.5rem] bg-white p-4 shadow-soft ring-1 ring-stone-100">
        <p className="text-[10px] font-bold uppercase tracking-wide text-stone-400">
          {L(
            "Budget ini untuk berapa hari?",
            "How many days is this budget for?"
          )}
        </p>
        <div className="mt-2.5 grid grid-cols-4 gap-2">
          {BUDGET_PERIODS.map((period) => {
            const active = settings.budgetPeriodDays === period.days;
            return (
              <button
                key={period.days}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (active) return;
                  setPeriodConfirm(period.days);
                }}
                aria-pressed={active}
                className={`rounded-xl border py-2.5 text-xs font-bold transition disabled:opacity-60 ${
                  active
                    ? "border-leaf bg-leaf text-white"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                }`}
              >
                {L(`${period.days} hari`, `${period.days} days`)}
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[10px] font-medium leading-relaxed text-stone-400">
          {L(
            "Menu mingguan disesuaikan otomatis dengan budget harian dari durasi ini. Ganti durasi akan menyusun ulang menu.",
            "The weekly menu adjusts to the daily budget from this duration. Changing it rebuilds the menu."
          )}
        </p>
      </div>

      <SectionTitle title={L("Pengaturan", "Settings")} />
      <div className="rounded-2xl bg-white p-4 text-xs font-medium leading-relaxed text-stone-500 shadow-soft ring-1 ring-stone-100">
        {L(
          "Kulkas, kehalalan, alergi, dan alat dapur diatur lewat “Ubah” pada Preferensi dapur agar menu langsung disusun ulang.",
          "Fridge, halal, allergies, and tools are set via “Edit” in Kitchen preferences so the menu rebuilds right away."
        )}
      </div>

      <SectionTitle title={L("Aplikasi", "App")} />
      <div className="rounded-[1.5rem] bg-white p-4 shadow-soft ring-1 ring-stone-100">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-stone-400">
          <Languages className="h-3.5 w-3.5" />
          {L("Bahasa", "Language")}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(
            [
              { value: "id", label: "Bahasa Indonesia", short: "Indonesia" },
              { value: "en", label: "English", short: "English" },
            ] as const
          ).map((option) => {
            const active = prefs.lang === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => update({ lang: option.value })}
                aria-pressed={active}
                className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                  active
                    ? "border-leaf bg-leaf text-white"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-[10px] font-bold uppercase tracking-wide text-stone-400">
          {L("Tema", "Theme")}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(
            [
              { value: "light", label: L("Terang", "Light"), Icon: Sun },
              { value: "dark", label: L("Gelap", "Dark"), Icon: Moon },
              {
                value: "system",
                label: L("Sistem", "System"),
                Icon: Monitor,
              },
            ] as { value: ThemeMode; label: string; Icon: typeof Sun }[]
          ).map((option) => {
            const active = prefs.theme === option.value;
            const Icon = option.Icon;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => update({ theme: option.value })}
                aria-pressed={active}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-[11px] font-bold transition ${
                  active
                    ? "border-leaf bg-leaf text-white"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 divide-y divide-stone-100">
          <PrefToggle
            label={L("Format harga ringkas", "Compact prices")}
            description={L(
              "Tampilkan Rp340rb di kartu menu",
              "Show Rp340k on menu cards"
            )}
            checked={prefs.compactPrices}
            onChange={(value) => update({ compactPrices: value })}
          />
          <PrefToggle
            label={L("Estimasi per porsi", "Per-serving estimates")}
            description={L(
              "Tampilkan harga per porsi di daftar menu",
              "Show price per serving on menu lists"
            )}
            checked={prefs.showPerServing}
            onChange={(value) => update({ showPerServing: value })}
          />
          <PrefToggle
            label={L("Konfirmasi sebelum acak", "Confirm before shuffling")}
            description={L(
              "Tanya dulu sebelum menu diganti otomatis",
              "Ask before replacing the menu automatically"
            )}
            checked={prefs.confirmRandomize}
            onChange={(value) => update({ confirmRandomize: value })}
          />
        </div>

        <p className="mt-3 text-[10px] font-medium leading-relaxed text-stone-400">
          {L(
            "Pengaturan ini tersimpan di perangkat ini saja.",
            "These settings are stored on this device only."
          )}
        </p>
      </div>

      <SectionTitle title={L("Bantuan & masukan", "Help & feedback")} />
      <div className="divide-y divide-stone-100 overflow-hidden rounded-[1.5rem] bg-white shadow-soft ring-1 ring-stone-100">
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-stone-50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand">
            <MessageCircle className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-extrabold text-ink">
              {L("Lapor bug / kirim masukan", "Report a bug / send feedback")}
            </span>
            <span className="block text-[10px] font-medium text-stone-400">
              {FEEDBACK_IS_FORM
                ? L(
                    "Buka formulir Google di tab baru",
                    "Opens a Google Form in a new tab"
                  )
                : L(
                    "Kirim email ke tim WinnieCook",
                    "Sends an email to the WinnieCook team"
                  )}
            </span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-stone-400" />
        </a>
        <Link
          href="/privacy"
          className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-stone-50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-leaf-50 text-leaf-600">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 text-xs font-extrabold text-ink">
            {L("Kebijakan Privasi", "Privacy Policy")}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
        </Link>
        <Link
          href="/terms"
          className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-stone-50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-50 text-stone-500">
            <FileText className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 text-xs font-extrabold text-ink">
            {L("Syarat & Ketentuan", "Terms of Service")}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
        </Link>
      </div>

      {isAdmin ? (
        <>
          <SectionTitle title={L("Harga bahan", "Ingredient prices")} />
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={L(
                "Cari bahan untuk ubah harga...",
                "Search ingredients to edit prices..."
              )}
              className="w-full rounded-2xl border border-stone-200 bg-white py-3 pl-11 pr-4 text-xs font-medium text-ink placeholder:text-stone-400 shadow-soft focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
          </div>

          <div className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-2 lg:space-y-0">
            {filteredIngredients.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white p-3.5 shadow-soft ring-1 ring-stone-100"
              >
                {editing?.id === item.id ? (
                  <div>
                    <p className="text-sm font-extrabold text-ink">{item.name}</p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2">
                      <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                        <span className="text-[10px] font-bold uppercase text-stone-400">
                          {L("Harga", "Price")}
                        </span>
                        <span className="text-xs font-bold text-stone-400">Rp</span>
                        <input
                          inputMode="numeric"
                          value={priceDraft}
                          onChange={(event) =>
                            setPriceDraft(
                              event.target.value.replace(/[^\d]/g, "")
                            )
                          }
                          className="w-full bg-transparent text-right text-sm font-extrabold text-ink focus:outline-none"
                          aria-label={L(
                            `Harga ${item.name}`,
                            `Price of ${item.name}`
                          )}
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                          <span className="text-[10px] font-bold uppercase text-stone-400">
                            {L("Isi", "Pack")}
                          </span>
                          <input
                            inputMode="decimal"
                            value={packSizeDraft}
                            onChange={(event) =>
                              setPackSizeDraft(
                                event.target.value.replace(/[^\d.]/g, "")
                              )
                            }
                            className="w-full bg-transparent text-right text-sm font-extrabold text-ink focus:outline-none"
                            aria-label={L(
                              `Isi kemasan ${item.name}`,
                              `Pack size of ${item.name}`
                            )}
                          />
                        </label>
                        <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
                          <span className="text-[10px] font-bold uppercase text-stone-400">
                            {L("Satuan", "Unit")}
                          </span>
                          <input
                            value={packLabelDraft}
                            onChange={(event) =>
                              setPackLabelDraft(event.target.value)
                            }
                            className="w-full bg-transparent text-right text-sm font-extrabold text-ink focus:outline-none"
                            aria-label={L(
                              `Label kemasan ${item.name}`,
                              `Pack label of ${item.name}`
                            )}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={submitIngredient}
                        disabled={busy}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-leaf py-2.5 text-xs font-bold text-white transition hover:bg-leaf-600 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {L("Simpan harga", "Save price")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-bold text-stone-600 transition hover:bg-stone-200"
                      >
                        {L("Batal", "Cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditIngredient(item)}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-stone-400">
                        {moneyFull(item.priceIdr)} / {item.packLabel}
                      </p>
                    </div>
                    <span className="flex items-center gap-1 rounded-full bg-stone-50 px-2.5 py-1 text-[10px] font-bold text-stone-500 ring-1 ring-stone-100">
                      <Pencil className="h-3 w-3" />
                      {L("Ubah", "Edit")}
                    </span>
                  </button>
                )}
              </div>
            ))}
            {filteredIngredients.length === 0 && (
              <p className="rounded-2xl border border-dashed border-stone-300 bg-white/60 px-4 py-5 text-center text-xs font-semibold text-stone-400">
                {L("Bahan tidak ditemukan.", "No ingredients found.")}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <SectionTitle title={L("Harga bahan", "Ingredient prices")} />
          <div className="rounded-2xl bg-white p-4 text-xs font-medium leading-relaxed text-stone-500 shadow-soft ring-1 ring-stone-100">
            {L(
              "Harga & daftar bahan dikelola admin. Perubahan harga otomatis memperbarui estimasi belanja dan perencanaan menu.",
              "Prices & ingredients are managed by the admin. Price changes update estimates and menu planning automatically."
            )}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={handleLogout}
        disabled={logoutBusy}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 py-3.5 text-sm font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" />
        {logoutBusy
          ? L("Keluar...", "Signing out...")
          : L("Keluar dari akun", "Sign out")}
      </button>
      <p className="mt-4 text-center text-[10px] font-semibold text-stone-400">
        {L(
          "WinnieCook · Meal planner hemat untuk anak kos",
          "WinnieCook · Budget meal planner for students"
        )}
      </p>

      {(budgetConfirm !== null || periodConfirm !== null) && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-5 backdrop-blur-sm">
          <div className="animate-fade-up w-full max-w-sm rounded-[1.75rem] bg-cream p-5 shadow-hero ring-1 ring-stone-200">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-lg font-extrabold tracking-tight text-ink">
              {L("Menu akan berubah otomatis", "Your menu will change automatically")}
            </h3>
            {budgetConfirm !== null ? (
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                {L(
                  `Budget belanja diubah dari ${moneyFull(
                    settings.weeklyBudgetIdr
                  )} menjadi ${moneyFull(
                    budgetConfirm
                  )} untuk ${settings.budgetPeriodDays} hari. Rencana menu dan daftar belanja akan langsung disusun ulang mengikuti budget baru.`,
                  `Grocery budget changes from ${moneyFull(
                    settings.weeklyBudgetIdr
                  )} to ${moneyFull(
                    budgetConfirm
                  )} for ${settings.budgetPeriodDays} days. Your meal plan and shopping list rebuild to match the new budget.`
                )}
              </p>
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                {L(
                  `Durasi budget diubah dari ${settings.budgetPeriodDays} hari menjadi ${periodConfirm} hari. Budget ${moneyFull(
                    settings.weeklyBudgetIdr
                  )} kini setara ${moneyFull(
                    dailyBudgetIdr({
                      weeklyBudgetIdr: settings.weeklyBudgetIdr,
                      budgetPeriodDays: periodConfirm ?? 7,
                    })
                  )}/hari, jadi menu mingguan ikut disusun ulang otomatis.`,
                  `Budget duration changes from ${settings.budgetPeriodDays} days to ${periodConfirm} days. ${moneyFull(
                    settings.weeklyBudgetIdr
                  )} now equals ${moneyFull(
                    dailyBudgetIdr({
                      weeklyBudgetIdr: settings.weeklyBudgetIdr,
                      budgetPeriodDays: periodConfirm ?? 7,
                    })
                  )}/day, so the weekly menu rebuilds automatically.`
                )}
              </p>
            )}
            <div className="mt-3 rounded-2xl bg-white p-3 text-[11px] font-semibold leading-relaxed text-stone-500 ring-1 ring-stone-100">
              {L(
                "Menu dengan harga lama bisa terganti otomatis. Kamu bisa mengganti menu satu per satu lewat tombol “Ganti menu”.",
                "Menus may be replaced automatically. You can still swap one by one with the “Swap menu” button."
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setBudgetConfirm(null);
                  setPeriodConfirm(null);
                }}
                disabled={busy}
                className="flex-1 rounded-xl bg-stone-100 py-3 text-xs font-bold text-stone-600 transition hover:bg-stone-200 disabled:opacity-50"
              >
                {L("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={
                  budgetConfirm !== null
                    ? confirmBudgetChange
                    : confirmPeriodChange
                }
                disabled={busy}
                className="flex-1 rounded-xl bg-brand py-3 text-xs font-bold text-white transition hover:bg-brand-600 disabled:opacity-50"
              >
                {busy
                  ? L("Menyusun menu...", "Building menu...")
                  : L("Ya, ubah menu", "Yes, change menu")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-sm font-extrabold tracking-tight text-ink">{title}</h2>
      {action && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="flex items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-bold text-brand"
        >
          {action}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-50 text-stone-500">
        {icon}
      </span>
      <span className="flex-1 text-xs font-semibold text-stone-500">{label}</span>
      <span className="max-w-[45%] text-right text-xs font-extrabold text-ink">
        {value}
      </span>
    </div>
  );
}

function PrefToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold text-ink">{label}</p>
        <p className="mt-0.5 text-[10px] font-medium leading-snug text-stone-400">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked ? "bg-leaf" : "bg-stone-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-soft transition-all ${
            checked ? "left-[1.375rem]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}
