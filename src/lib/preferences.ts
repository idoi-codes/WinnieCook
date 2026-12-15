export interface PreferenceOption {
  value: string;
  label: string;
  emoji: string;
  description: string;
}

export const MEALS_PER_DAY_OPTIONS = [
  { value: 1, label: "1× sehari", emoji: "🍽️", description: "Sekali makan besar" },
  { value: 2, label: "2× sehari", emoji: "🍱", description: "Makan siang & malam" },
  { value: 3, label: "3× sehari", emoji: "🍳", description: "Sarapan, siang, malam" },
];

export const EATING_PREFERENCES: PreferenceOption[] = [
  {
    value: "Meat-based",
    label: "Semua makanan",
    emoji: "🍗",
    description: "Daging, ayam, ikan, telur, tempe & tahu",
  },
  {
    value: "Vegetarian",
    label: "Vegetarian",
    emoji: "🥕",
    description: "Tanpa daging & ikan, masih boleh telur",
  },
  {
    value: "Vegan",
    label: "Vegan",
    emoji: "🌱",
    description: "100% nabati, tanpa produk hewani",
  },
];

export const DIET_TYPES: PreferenceOption[] = [
  {
    value: "Seimbang",
    label: "Seimbang",
    emoji: "⚖️",
    description: "Gizi lengkap untuk makan sehari-hari",
  },
  {
    value: "Tinggi Protein",
    label: "Tinggi protein",
    emoji: "💪",
    description: "Lebih banyak protein untuk tenaga",
  },
  {
    value: "Hemat Anak Kos",
    label: "Hemat anak kos",
    emoji: "🪙",
    description: "Prioritas bahan murah & mengenyangkan",
  },
  {
    value: "Rendah Kalori",
    label: "Rendah kalori",
    emoji: "🥗",
    description: "Porsi ringan, banyak sayur",
  },
  {
    value: "Rendah Minyak",
    label: "Rendah minyak",
    emoji: "💧",
    description: "Masakan tidak berminyak berlebih",
  },
];

export const KITCHEN_TOOLS = [
  { value: "Kompor & Wajan", label: "Kompor & wajan", emoji: "🍳" },
  { value: "Rice Cooker", label: "Rice cooker", emoji: "🍚" },
  { value: "Blender / Chopper", label: "Blender / chopper", emoji: "🥤" },
  { value: "Kukusan", label: "Kukusan", emoji: "♨️" },
  { value: "Air Fryer", label: "Air fryer", emoji: "🌬️" },
  { value: "Oven", label: "Oven", emoji: "🔥" },
  { value: "Microwave", label: "Microwave", emoji: "⏲️" },
];

export const COUNTRY_SCOPES: PreferenceOption[] = [
  {
    value: "Indonesia",
    label: "Khusus Indonesia",
    emoji: "🇮🇩",
    description: "Hanya menu & harga pangan Indonesia",
  },
  {
    value: "Internasional",
    label: "Internasional saja",
    emoji: "🌏",
    description: "Hanya menu luar negeri (pasta, katsu, bulgogi, dll.)",
  },
  {
    value: "Terbuka",
    label: "Campuran",
    emoji: "🍽️",
    description: "Campuran Indonesia & internasional",
  },
];

export const BUDGET_PERIODS = [
  { days: 3, label: "3 hari" },
  { days: 7, label: "7 hari" },
  { days: 14, label: "14 hari" },
  { days: 30, label: "30 hari" },
] as const;

// Alergi makanan paling umum (mengacu big-9 alergen & prevalensi di Indonesia).
export const ALLERGEN_OPTIONS = [
  {
    value: "susu",
    label: "Susu & laktosa",
    emoji: "🥛",
    tagKeys: ["susu"],
    terms: ["susu", "keju", "mentega", "krim", "yoghurt", "yogurt", "margarin"],
  },
  {
    value: "telur",
    label: "Telur",
    emoji: "🥚",
    tagKeys: ["telur"],
    terms: ["telur", "mayones", "mayonnaise"],
  },
  {
    value: "seafood",
    label: "Seafood & kerang",
    emoji: "🦐",
    tagKeys: ["udang", "seafood", "kerang"],
    terms: [
      "udang",
      "kerang",
      "cumi",
      "sotong",
      "kepiting",
      "rajungan",
      "terasi",
      "petis",
      "lobster",
      "tiram",
      "seafood",
    ],
  },
  {
    value: "ikan",
    label: "Ikan",
    emoji: "🐟",
    tagKeys: ["ikan"],
    terms: [
      "ikan",
      "tongkol",
      "teri",
      "tuna",
      "salmon",
      "dori",
      "lele",
      "nila",
      "bawal",
      "kembung",
      "tenggiri",
      "cakalang",
      "sarden",
      "mackerel",
    ],
  },
  {
    value: "kacang-tanah",
    label: "Kacang tanah",
    emoji: "🥜",
    tagKeys: ["kacang"],
    terms: ["kacang tanah", "kacang goreng", "selai kacang", "peanut"],
  },
  {
    value: "kacang-pohon",
    label: "Kacang pohon",
    emoji: "🌰",
    tagKeys: ["kacang pohon"],
    terms: ["almond", "mete", "cashew", "pistachio", "hazelnut", "kenari", "walnut"],
  },
  {
    value: "gluten",
    label: "Gluten & gandum",
    emoji: "🌾",
    tagKeys: ["gluten"],
    terms: [
      "terigu",
      "gluten",
      "gandum",
      "mie",
      "pasta",
      "roti",
      "biskuit",
      "kwetiau",
      "spaghetti",
      "makaroni",
      "macaroni",
    ],
  },
  {
    value: "kedelai",
    label: "Kedelai",
    emoji: "🫘",
    tagKeys: ["kedelai"],
    terms: ["kedelai", "kecap", "tahu", "tempe", "tauco", "edamame", "miso", "soy"],
  },
  {
    value: "wijen",
    label: "Wijen",
    emoji: "✨",
    tagKeys: ["wijen"],
    terms: ["wijen", "sesame"],
  },
] as const;

export const HALAL_OPTIONS: PreferenceOption[] = [
  {
    value: "Halal",
    label: "Halal saja",
    emoji: "✅",
    description: "Hanya resep halal yang masuk rencana",
  },
  {
    value: "Non-halal",
    label: "Non-halal saja",
    emoji: "🍷",
    description: "Hanya resep yang mengandung bahan non-halal",
  },
  {
    value: "Keduanya",
    label: "Keduanya tidak masalah",
    emoji: "🤝",
    description: "Halal maupun non-halal boleh keduanya",
  },
];

export const HALAL_VALUES = HALAL_OPTIONS.map((o) => o.value);
export const ALLERGEN_VALUES = ALLERGEN_OPTIONS.map((o) => o.value);

export function isHalalPreference(value: string): boolean {
  return HALAL_VALUES.includes(value);
}

export function allergenOption(value: string) {
  return ALLERGEN_OPTIONS.find((o) => o.value === value) ?? null;
}

export function allergenLabel(value: string): string {
  return allergenOption(value)?.label ?? value;
}

export function halalLabel(value: string): string {
  return HALAL_OPTIONS.find((o) => o.value === value)?.label ?? value;
}


export const EXTRA_INGREDIENT_SUGGESTIONS = [
  "Ayam",
  "Telur",
  "Tempe",
  "Tahu",
  "Ikan",
  "Jamur",
  "Sosis",
  "Kentang",
  "Udang",
  "Jengkol",
  "Pete",
];

export const DEFAULT_LIKED_INGREDIENTS = ["Ayam", "Telur", "Tempe"];
export const DEFAULT_DISLIKED_INGREDIENTS = ["Udang", "Jengkol", "Pete"];

export const EATING_PREFERENCE_VALUES = EATING_PREFERENCES.map((o) => o.value);
export const DIET_TYPE_VALUES = DIET_TYPES.map((o) => o.value);
export const KITCHEN_TOOL_VALUES = KITCHEN_TOOLS.map((o) => o.value);
export const COUNTRY_SCOPE_VALUES = COUNTRY_SCOPES.map((o) => o.value);

export function isEatingPreference(value: string): boolean {
  return EATING_PREFERENCE_VALUES.includes(value);
}

export function isDietType(value: string): boolean {
  return DIET_TYPE_VALUES.includes(value);
}

export function isCountryScope(value: string): boolean {
  return COUNTRY_SCOPE_VALUES.includes(value);
}

export function ingredientChoices(ingredientNames: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of [...ingredientNames, ...EXTRA_INGREDIENT_SUGGESTIONS]) {
    const clean = name.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result.sort((a, b) => a.localeCompare(b, "id"));
}

export function dietLabel(value: string): string {
  return DIET_TYPES.find((o) => o.value === value)?.label ?? value;
}

export function eatingLabel(value: string): string {
  return EATING_PREFERENCES.find((o) => o.value === value)?.label ?? value;
}

export function mealsLabel(value: number): string {
  return `${value}× sehari`;
}

export interface RecipeArt {
  emoji: string;
  gradient: string;
  image: string;
  fallbackImage: string;
}

function getBaseArt(text: string): Omit<RecipeArt, "fallbackImage"> {

  if (text.includes("udang")) {
    return {
      emoji: "🍤",
      gradient: "from-rose-200 via-orange-100 to-amber-100",
      image: "/images/udang.jpg",
    };
  }
  if (text.includes("shawarma") || text.includes("tortilla") || text.includes("wrap")) {
    return {
      emoji: "🌯",
      gradient: "from-amber-200 via-orange-100 to-rose-100",
      image: "/images/shawarma.jpg",
    };
  }
  if (text.includes("spaghetti") || text.includes("pasta") || text.includes("bolognese")) {
    return {
      emoji: "🍝",
      gradient: "from-red-200 via-orange-100 to-amber-100",
      image: "/images/pasta.jpg",
    };
  }
  if (text.includes("makaroni") || text.includes("mac")) {
    return {
      emoji: "🧀",
      gradient: "from-yellow-200 via-amber-100 to-orange-100",
      image: "/images/makaroni.jpg",
    };
  }
  if (text.includes("bulgogi") || text.includes("sapi")) {
    return {
      emoji: "🥩",
      gradient: "from-stone-300 via-amber-100 to-orange-100",
      image: "/images/sapi.jpg",
    };
  }
  if (text.includes("mapo") || text.includes("tahu")) {
    return {
      emoji: "🍲",
      gradient: "from-orange-200 via-rose-100 to-amber-100",
      image: "/images/tahu.jpg",
    };
  }
  if (text.includes("nasi goreng")) {
    return {
      emoji: "🍛",
      gradient: "from-amber-200 via-yellow-100 to-orange-100",
      image: "/images/nasigoreng.jpg",
    };
  }
  if (text.includes("ayam") || text.includes("katsu")) {
    return {
      emoji: "🍗",
      gradient: "from-amber-200 via-orange-100 to-yellow-100",
      image: "/images/ayam.jpg",
    };
  }
  if (text.includes("telur")) {
    return {
      emoji: "🥚",
      gradient: "from-yellow-200 via-amber-100 to-orange-100",
      image: "/images/telur.jpg",
    };
  }
  if (text.includes("tempe") || text.includes("jengkol") || text.includes("pete")) {
    return {
      emoji: text.includes("pete") ? "🫘" : "🍘",
      gradient: "from-lime-200 via-emerald-100 to-amber-100",
      image: "/images/tempe.jpg",
    };
  }
  if (text.includes("ikan") || text.includes("tongkol") || text.includes("lele")) {
    return {
      emoji: "🐟",
      gradient: "from-sky-200 via-cyan-100 to-blue-100",
      image: "/images/ikan.jpg",
    };
  }
  if (text.includes("jamur")) {
    return {
      emoji: "🍄",
      gradient: "from-emerald-200 via-lime-100 to-teal-100",
      image: "/images/jamur.jpg",
    };
  }
  if (text.includes("sosis")) {
    return {
      emoji: "🌭",
      gradient: "from-red-200 via-orange-100 to-amber-100",
      image: "/images/sosis.jpg",
    };
  }
  return {
    emoji: "🍲",
    gradient: "from-orange-200 via-amber-100 to-rose-100",
    image: "/images/ayam.jpg",
  };
}

export const BRAND_LOGO = "/images/brand/winniecook-logo.png";

export function getRecipeArt(recipe: {
  title: string;
  proteinType: string;
  slug?: string;
}): RecipeArt {
  const base = getBaseArt(
    `${recipe.title} ${recipe.proteinType}`.toLowerCase()
  );
  const slug = recipe.slug?.trim();
  const dishImage =
    slug && /^[a-z0-9-]+$/.test(slug)
      ? `/images/recipes/${slug}.jpg`
      : null;
  return {
    ...base,
    image: dishImage ?? base.image,
    fallbackImage: base.image,
  };
}

export function todayLabel(lang: "id" | "en" = "id"): string {
  try {
    return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date());
  } catch {
    return lang === "en" ? "Today" : "Hari ini";
  }
}
