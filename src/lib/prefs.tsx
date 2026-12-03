"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "id" | "en";
export type ThemeMode = "light" | "dark" | "system";

export interface AppPrefs {
  lang: Lang;
  theme: ThemeMode;
  compactPrices: boolean;
  showPerServing: boolean;
  confirmRandomize: boolean;
}

export const PREFS_STORAGE_KEY = "winnie.prefs.v1";

export const DEFAULT_PREFS: AppPrefs = {
  lang: "id",
  theme: "light",
  compactPrices: true,
  showPerServing: true,
  confirmRandomize: true,
};

function sanitize(raw: unknown): Partial<AppPrefs> {
  if (!raw || typeof raw !== "object") return {};
  const value = raw as Record<string, unknown>;
  const out: Partial<AppPrefs> = {};
  if (value.lang === "id" || value.lang === "en") out.lang = value.lang;
  if (
    value.theme === "light" ||
    value.theme === "dark" ||
    value.theme === "system"
  ) {
    out.theme = value.theme;
  }
  for (const key of [
    "compactPrices",
    "showPerServing",
    "confirmRandomize",
  ] as const) {
    if (typeof value[key] === "boolean") out[key] = value[key];
  }
  return out;
}

export function formatMoney(
  value: number,
  lang: Lang,
  compact: boolean
): string {
  const rounded = Math.round(value);
  if (compact) {
    const abs = Math.abs(rounded);
    const locale = lang === "en" ? "en-US" : "id-ID";
    if (abs >= 1_000_000) {
      const millions = rounded / 1_000_000;
      const text = millions.toLocaleString(locale, {
        maximumFractionDigits: 1,
      });
      return `Rp${text}${lang === "en" ? "M" : "jt"}`;
    }
    if (abs >= 1000) {
      return `Rp${Math.round(rounded / 1000).toLocaleString(locale)}${
        lang === "en" ? "k" : "rb"
      }`;
    }
  }
  return new Intl.NumberFormat(lang === "en" ? "en-US" : "id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(rounded);
}

const DAYS_EN: Record<string, string> = {
  senin: "Mon",
  selasa: "Tue",
  rabu: "Wed",
  kamis: "Thu",
  jumat: "Fri",
  sabtu: "Sat",
  minggu: "Sun",
};

export function translateBlockLabel(label: string, lang: Lang): string {
  if (lang !== "en") return label;
  return label.replace(
    /(senin|selasa|rabu|kamis|jumat|sabtu|minggu)/gi,
    (day) => DAYS_EN[day.toLowerCase()] ?? day
  );
}

const EN_TEXT: Record<string, string> = {
  "1× sehari": "1× a day",
  "2× sehari": "2× a day",
  "3× sehari": "3× a day",
  "Sekali makan besar": "One big meal",
  "Makan siang & malam": "Lunch & dinner",
  "Sarapan, siang, malam": "Breakfast, lunch & dinner",
  "Semua makanan": "Everything",
  "Daging, ayam, ikan, telur, tempe & tahu":
    "Meat, chicken, fish, eggs, tempeh & tofu",
  Vegetarian: "Vegetarian",
  "Tanpa daging & ikan, masih boleh telur": "No meat or fish; eggs are fine",
  Vegan: "Vegan",
  "100% nabati, tanpa produk hewani": "100% plant-based, no animal products",
  Seimbang: "Balanced",
  "Gizi lengkap untuk makan sehari-hari":
    "Complete nutrition for everyday meals",
  "Tinggi Protein": "High Protein",
  "Tinggi protein": "High protein",
  "Lebih banyak protein untuk tenaga": "More protein for energy",
  "Hemat Anak Kos": "Budget Student",
  "Hemat anak kos": "Budget student",
  "Prioritas bahan murah & mengenyangkan": "Cheap, filling ingredients first",
  "Rendah Kalori": "Low Calorie",
  "Rendah kalori": "Low calorie",
  "Porsi ringan, banyak sayur": "Lighter portions, more veggies",
  "Rendah Minyak": "Low Oil",
  "Rendah minyak": "Low oil",
  "Masakan tidak berminyak berlebih": "Not overly greasy",
  "Kompor & Wajan": "Stove & Pan",
  "Kompor & wajan": "Stove & pan",
  "Rice Cooker": "Rice cooker",
  "Blender / Chopper": "Blender / chopper",
  Kukusan: "Steamer",
  "Air Fryer": "Air fryer",
  Oven: "Oven",
  Microwave: "Microwave",
  "Khusus Indonesia": "Indonesia only",
  "Hanya menu & harga pangan Indonesia":
    "Indonesian dishes & food prices only",
  Terbuka: "Open",
  "Terbuka (internasional)": "Open (international)",
  "Boleh menu internasional populer di Indonesia":
    "Popular international dishes available in Indonesia",
  Halal: "Halal",
  "Halal saja": "Halal only",
  "Hanya resep halal yang masuk rencana": "Only halal recipes are planned",
  "Non-halal": "Non-halal",
  "Non-halal saja": "Non-halal only",
  "Hanya resep yang mengandung bahan non-halal":
    "Only recipes with non-halal ingredients",
  Keduanya: "Either",
  "Keduanya tidak masalah": "Either is fine",
  "Halal maupun non-halal boleh keduanya":
    "Halal and non-halal are both allowed",
  "Susu & laktosa": "Milk & lactose",
  Telur: "Egg",
  "Seafood & kerang": "Seafood & shellfish",
  Ikan: "Fish",
  "Kacang tanah": "Peanut",
  "Kacang pohon": "Tree nuts",
  "Gluten & gandum": "Gluten & wheat",
  Kedelai: "Soy",
  Wijen: "Sesame",
  "Ada kulkas": "Has fridge",
  "Boleh menu yang perlu disimpan dingin":
    "Allows dishes that need chilling",
  "Tanpa kulkas": "No fridge",
  "Hanya menu tahan suhu ruang 2 hari":
    "Only dishes that keep 2 days at room temp",
  "Nasi putih": "White rice",
};

export function translateLabel(text: string, lang: Lang): string {
  if (lang !== "en") return text;
  return EN_TEXT[text] ?? text;
}

interface PrefsContextValue {
  prefs: AppPrefs;
  lang: Lang;
  update: (patch: Partial<AppPrefs>) => void;
  L: (id: string, en: string) => string;
  T: (id: string) => string;
  blockLabel: (label: string) => string;
  money: (amount: number) => string;
  moneyFull: (amount: number) => string;
  showPerServing: boolean;
}

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<AppPrefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) setPrefs((prev) => ({ ...prev, ...sanitize(JSON.parse(raw)) }));
    } catch {
      // abaikan penyimpanan rusak, pakai default
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // localStorage bisa diblokir; pengaturan tetap berlaku selama sesi
    }
  }, [prefs, loaded]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark =
        prefs.theme === "dark" || (prefs.theme === "system" && media.matches);
      const root = document.documentElement;
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", dark ? "#131110" : "#fbfaf7");
    };
    apply();
    if (prefs.theme !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [prefs.theme]);

  useEffect(() => {
    document.documentElement.lang = prefs.lang;
  }, [prefs.lang]);

  const update = useCallback((patch: Partial<AppPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<PrefsContextValue>(() => {
    const lang = prefs.lang;
    return {
      prefs,
      lang,
      update,
      L: (id, en) => (lang === "en" ? en : id),
      T: (id) => translateLabel(id, lang),
      blockLabel: (label) => translateBlockLabel(label, lang),
      money: (amount) => formatMoney(amount, lang, prefs.compactPrices),
      moneyFull: (amount) => formatMoney(amount, lang, false),
      showPerServing: prefs.showPerServing,
    };
  }, [prefs, update]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) {
    throw new Error("usePrefs harus dipakai di dalam PrefsProvider.");
  }
  return ctx;
}
