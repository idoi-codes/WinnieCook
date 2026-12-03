import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  parseEntry,
  resolveSlug,
  isStrongMinor,
  isWeakMinor,
  looksLikeFood,
  autoIngredientDraft,
  directSlugName,
  cleanAutoName,
  type IngredientMeta,
} from "../prisma/import-idrecipes";
import {
  MINOR_SKIP,
  resolveMealdbSlug,
  normalizeName as mbNormalize,
} from "../prisma/import-mealdb";

const prisma = new PrismaClient();
const CACHE_DIR = ".tmp/source-cache";
const REPORT_PATH = ".tmp/verify-report.json";

type Group = "nusantara" | "mealdb" | "seed";

interface StoredItem {
  slug: string;
  name: string;
  quantity: number;
  unit: string;
}

interface SourceItem {
  raw: string;
  measure?: string;
}

interface MissingItem {
  raw: string;
  slug: string | null;
  reason: "not-stored" | "unmapped" | "new-ingredient";
}

interface RecipeReport {
  slug: string;
  title: string;
  group: Group;
  sourceUrl: string | null;
  sourceStatus: "ok" | "no-source" | "fetch-failed" | "no-ingredients";
  sourceCount: number;
  storedCount: number;
  matched: number;
  minorSkipped: number;
  optionalSkipped: number;
  missing: MissingItem[];
  extras: string[];
  error?: string;
}

function urlKey(raw: string): string {
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://cookpad.com${raw}`);
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "").toLowerCase()}`;
  } catch {
    return raw.toLowerCase().replace(/\/+$/, "");
  }
}

function extractJsonLdItems(html: string): string[] {
  const found: string[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    const raw = match[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
    try {
      const data = JSON.parse(raw);
      walkJsonLd(data, found);
    } catch {
      // ignore malformed blocks
    }
  }
  return found;
}

function walkJsonLd(node: unknown, out: string[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) walkJsonLd(item, out);
    return;
  }
  if (typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  const ingredients = obj.recipeIngredient;
  if (Array.isArray(ingredients)) {
    for (const item of ingredients) {
      if (typeof item === "string" && item.trim()) out.push(item.trim());
    }
  }
  for (const value of Object.values(obj)) walkJsonLd(value, out);
}

function splitFlattenedItems(raw: string): string[] {
  const text = raw.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < 30) return [text];
  const unit =
    "butir|buah|siung|batang|sendok|sdt|sdm|liter|ml|mili|cc|ekor|blok|lembar|ruas|cm|gram|gr|kg|ons|cups?|tbsp|tsp|ikat|bungkus|sachet|kaleng|papan|gelas|potong|keping|biji";
  const itemStart = new RegExp(
    `^(\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+)?(?:\\s+\\d+\\s*\\/\\s*\\d+)?|se(?:cukup|jumput|genggam)|setengah)\\s+(${unit})\\b`,
    "i"
  );
  const minorStart = /^(garam|gula|air|merica|lada|kaldu|penyedap(?:\s+rasa)?|minyak|tepung)\s+secukupnya\b/i;
  const out: string[] = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    if (ch === ")" && depth > 0) depth--;
    if (depth === 0 && i > 0 && /\s/.test(text[i - 1])) {
      const rest = text.slice(i);
      const prev = text.slice(Math.max(0, i - 14), i).toLowerCase();
      const startsItem =
        itemStart.test(rest) &&
        !/ukuran\s*$/.test(prev) &&
        !/(dalam|potong|iris|bagian|ukuran|kurang lebih|sekitar)\s*$/.test(prev);
      if (startsItem || minorStart.test(rest)) {
        if (buf.trim()) out.push(cleanSegment(buf));
        buf = "";
      }
    }
    buf += ch;
  }
  if (buf.trim()) out.push(cleanSegment(buf));
  return out.length > 1 ? out : [text];
}

function cleanSegment(raw: string): string {
  return raw
    .replace(/[\s,;]+(dan|serta|atau|dengan)$/i, "")
    .replace(/[\s,;]+$/, "")
    .trim();
}

function expandFlattened(items: string[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    for (const piece of splitFlattenedItems(item)) {
      const cleaned = cleanSegment(piece);
      if (cleaned) out.push(cleaned);
    }
  }
  return out;
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractHtmlBahan(html: string): string[] {
  const text = htmlToText(html);
  const start = text.match(/Bahan-bahan|Bahan:/i);
  if (!start || start.index === undefined) return [];
  let section = text.slice(start.index + start[0].length);
  const end = section.search(/Cara membuat|Cara masak/i);
  if (end > 0) section = section.slice(0, end);
  section = section.replace(/Baca juga:.*?(?=\d|Bumbu halus|Bahan)/gi, " ").trim();
  if (!section) return [];
  return splitFlattenedItems(section);
}

function cacheFile(url: string): string {
  const hash = crypto.createHash("sha1").update(url).digest("hex");
  return path.join(CACHE_DIR, `${hash}.json`);
}

async function fetchSourceItems(url: string): Promise<{ items: string[] | null; error?: string }> {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const file = cacheFile(url);
  if (fs.existsSync(file)) {
    try {
      const cached = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(cached.items)) {
        return { items: expandFlattened(cached.items) };
      }
    } catch {
      // refetch
    }
  }
  try {
    const res = await fetch(url, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "accept-language": "id,en;q=0.8",
      },
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    let items = expandFlattened(extractJsonLdItems(html));
    if (!items.length) {
      items = expandFlattened(extractHtmlBahan(html));
    }
    const payload = items.length ? { url, items } : { url, items: null, error: "JSON-LD bahan tidak ditemukan" };
    fs.writeFileSync(file, JSON.stringify(payload), "utf8");
    return { items: items.length ? items : null, error: payload.error };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fs.writeFileSync(file, JSON.stringify({ url, items: null, error: message }), "utf8");
    return { items: null, error: message };
  }
}

const CATEGORY_BY_PROTEIN: Record<string, string> = {
  Ayam: "ayam",
  Sapi: "sapi",
  Kambing: "kambing",
  Ikan: "ikan",
  Udang: "udang",
  Telur: "telur",
  Tahu: "tahu",
  Tempe: "tempe",
};

const MINOR_SLUGS = new Set(["garam", "air"]);
const SANTAN_SLUGS = new Set(["santan-uht", "santan-instan"]);

function isStoredSlug(slug: string, stored: Set<string>): boolean {
  if (stored.has(slug)) return true;
  if (SANTAN_SLUGS.has(slug)) {
    for (const other of SANTAN_SLUGS) if (stored.has(other)) return true;
  }
  return false;
}
const OPTIONAL_RE =
  /\b(optional|opsional|bisa di skip|bisa skip|jika selera|sesuai selera|kalau suka|bisa pakai|bisa menggunakan|boleh pakai)\b/i;

const RECIPE_URL_RE =
  /cookpad\.com\/id\/resep|kompas\.com\/food\/read|delish\.com\/cooking|foodieandwine\.com\/.*recipe|allrecipes\.com\/recipe|seriouseats\.com\/recipes|justonecookbook\.com\/|maangchi\.com\/recipe|thewoksoflife\.com\/|recipetineats\.com\/|gimmesomeoven\.com\//i;

function loadCredits(): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of fs.readdirSync(".tmp")) {
    if (!file.startsWith("credits-agent")) continue;
    for (const line of fs.readFileSync(path.join(".tmp", file), "utf8").split(/\r?\n/)) {
      const match = line.match(/^([a-z0-9-]+)\s*\|\s*(https?:\/\/\S+)/);
      if (match) map.set(match[1], match[2]);
    }
  }
  return map;
}

async function main() {
  const metaRows = await prisma.ingredient.findMany({
    select: { slug: true, unit: true, packSize: true, priceIdr: true },
  });
  const meta = new Map<string, IngredientMeta>(metaRows.map((i) => [i.slug, i]));

  const recipes = await prisma.recipe.findMany({
    include: { ingredients: { include: { ingredient: true } } },
    orderBy: { id: "asc" },
  });

  const dataset = JSON.parse(fs.readFileSync(".tmp/idfood.json", "utf8")) as any[];
  const datasetByUrl = new Map<string, any>();
  for (const row of dataset) {
    if (row.URL) datasetByUrl.set(urlKey(String(row.URL)), row);
  }

  const cache = JSON.parse(fs.readFileSync(".tmp/mealdb-cache.json", "utf8")) as Record<string, any>;
  const mealdbById = new Map<string, any>();
  for (const value of Object.values(cache)) {
    const meals = value?.meals;
    if (Array.isArray(meals)) {
      for (const meal of meals) {
        if (meal?.idMeal) mealdbById.set(String(meal.idMeal), meal);
      }
    }
  }

  const credits = loadCredits();
  const reports: RecipeReport[] = [];

  for (const recipe of recipes) {
    const group: Group = recipe.slug.startsWith("nusantara-")
      ? "nusantara"
      : recipe.slug.startsWith("mealdb-")
        ? "mealdb"
        : "seed";
    const stored: StoredItem[] = recipe.ingredients.map((row) => ({
      slug: row.ingredient.slug,
      name: row.ingredient.name,
      quantity: row.quantity,
      unit: row.ingredient.unit,
    }));
    const storedSet = new Set(stored.map((s) => s.slug));

    let sourceUrl: string | null = null;
    let sourceRaw: SourceItem[] = [];
    let sourceStatus: RecipeReport["sourceStatus"] = "no-source";
    let error: string | undefined;
    let category = CATEGORY_BY_PROTEIN[recipe.proteinType] ?? "ayam";

    if (group === "nusantara") {
      const row = datasetByUrl.get(urlKey(recipe.sourceInspiration));
      sourceUrl = recipe.sourceInspiration;
      if (row) {
        category = String(row.Category ?? category).toLowerCase();
        const raw = String(row.Ingredients ?? "")
          .split("--")
          .map((s) => s.trim())
          .filter(Boolean);
        sourceRaw = raw.map((item) => ({ raw: item }));
        sourceStatus = "ok";
      } else {
        sourceStatus = "no-source";
      }
    } else if (group === "mealdb") {
      const id = recipe.slug.match(/^mealdb-(\d+)/)?.[1];
      const meal = id ? mealdbById.get(id) : undefined;
      sourceUrl = recipe.sourceInspiration;
      if (meal) {
        for (let i = 1; i <= 20; i++) {
          const name = String(meal[`strIngredient${i}`] ?? "").trim();
          const measure = String(meal[`strMeasure${i}`] ?? "").trim();
          if (name) sourceRaw.push({ raw: name, measure });
        }
        sourceStatus = "ok";
      }
    } else {
      const url = credits.get(recipe.slug);
      const inspirationUrl = recipe.sourceInspiration.match(/https?:\/\/\S+/)?.[0];
      const candidate = [url, inspirationUrl].find((u): u is string => Boolean(u && RECIPE_URL_RE.test(u)));
      sourceUrl = candidate ?? null;
      if (candidate) {
        const fetched = await fetchSourceItems(candidate);
        if (fetched.items && fetched.items.length) {
          sourceRaw = fetched.items.map((item) => ({ raw: item }));
          sourceStatus = "ok";
        } else {
          sourceStatus = fetched.error ? "fetch-failed" : "no-ingredients";
          error = fetched.error;
        }
      }
    }

    const report: RecipeReport = {
      slug: recipe.slug,
      title: recipe.title,
      group,
      sourceUrl,
      sourceStatus,
      sourceCount: sourceRaw.length,
      storedCount: stored.length,
      matched: 0,
      minorSkipped: 0,
      optionalSkipped: 0,
      missing: [],
      extras: [],
      error,
    };

    if (sourceStatus !== "ok") {
      reports.push(report);
      continue;
    }

    const matchedSlugs = new Set<string>();
    const missingBySlug = new Map<string, MissingItem>();

    for (const item of sourceRaw) {
      if (group === "mealdb") {
        const norm = mbNormalize(item.raw);
        const slug = resolveMealdbSlug(norm, item.measure ?? "");
        if (!slug) {
          if (MINOR_SKIP.has(norm)) {
            report.minorSkipped++;
          } else {
            report.missing.push({ raw: item.raw, slug: null, reason: "unmapped" });
          }
          continue;
        }
        if (!meta.has(slug)) {
          if (MINOR_SLUGS.has(slug)) {
            report.minorSkipped++;
          } else {
            report.missing.push({ raw: item.raw, slug, reason: "new-ingredient" });
          }
          continue;
        }
        if (isStoredSlug(slug, storedSet)) {
          report.matched++;
          matchedSlugs.add(slug);
        } else if (!missingBySlug.has(slug)) {
          missingBySlug.set(slug, { raw: item.raw, slug, reason: "not-stored" });
        }
        continue;
      }

      const parsed = parseEntry(item.raw);
      if (!parsed) {
        report.minorSkipped++;
        continue;
      }
      const name = parsed.name.trim();
      if (!name) continue;
      if (isStrongMinor(name)) {
        report.minorSkipped++;
        continue;
      }
      let slug = resolveSlug(name, category);
      if (!slug) {
        const direct = directSlugName(name);
        if (direct && meta.has(direct)) slug = direct;
      }
      if (!slug) {
        if (isWeakMinor(name)) {
          report.minorSkipped++;
          continue;
        }
        const draft = autoIngredientDraft(name, category, meta);
        if (draft) {
          report.missing.push({ raw: item.raw, slug: draft.slug, reason: "new-ingredient" });
          continue;
        }
        const cleanedSlug = directSlugName(cleanAutoName(name));
        if (cleanedSlug && meta.has(cleanedSlug)) {
          slug = cleanedSlug;
        } else {
          if (looksLikeFood(name)) {
            report.missing.push({ raw: item.raw, slug: null, reason: "unmapped" });
          } else {
            report.minorSkipped++;
          }
          continue;
        }
      }
      if (!meta.has(slug)) {
        if (MINOR_SLUGS.has(slug)) {
          report.minorSkipped++;
        } else {
          report.missing.push({ raw: item.raw, slug, reason: "new-ingredient" });
        }
        continue;
      }
      if (isStoredSlug(slug, storedSet)) {
        report.matched++;
        matchedSlugs.add(slug);
      } else if (OPTIONAL_RE.test(item.raw)) {
        report.optionalSkipped++;
      } else if (!missingBySlug.has(slug)) {
        missingBySlug.set(slug, { raw: item.raw, slug, reason: "not-stored" });
      }
    }

    report.missing.push(...missingBySlug.values());
    report.extras = stored.filter((s) => !matchedSlugs.has(s.slug)).map((s) => s.slug);
    reports.push(report);
  }

  fs.writeFileSync(REPORT_PATH, JSON.stringify(reports, null, 2), "utf8");

  const byGroup: Record<string, { total: number; ok: number; noSource: number; failed: number; withMissing: number; missingItems: number }> = {};
  for (const r of reports) {
    const g = (byGroup[r.group] ??= { total: 0, ok: 0, noSource: 0, failed: 0, withMissing: 0, missingItems: 0 });
    g.total++;
    if (r.sourceStatus === "ok") g.ok++;
    if (r.sourceStatus === "no-source") g.noSource++;
    if (r.sourceStatus === "fetch-failed" || r.sourceStatus === "no-ingredients") g.failed++;
    if (r.missing.length) {
      g.withMissing++;
      g.missingItems += r.missing.length;
    }
  }

  console.log("AUDIT BAHAN vs SUMBER");
  console.log(byGroup);
  const problems = reports.filter((r) => r.missing.length > 0);
  console.log(`\nResep dengan bahan sumber belum masuk: ${problems.length}`);
  for (const r of problems.slice(0, 80)) {
    console.log(
      `\n[${r.group}] ${r.title} (${r.slug}) stored=${r.storedCount} source=${r.sourceCount} matched=${r.matched}`
    );
    for (const m of r.missing.slice(0, 12)) {
      console.log(`   - ${m.reason}: ${m.raw} -> ${m.slug ?? "?"}`);
    }
    if (r.missing.length > 12) console.log(`   ... ${r.missing.length - 12} lagi`);
  }
  const noSource = reports.filter((r) => r.sourceStatus === "no-source");
  console.log(`\nResep tanpa daftar bahan sumber: ${noSource.length}`);
  for (const r of noSource.slice(0, 100)) console.log(`   - ${r.slug} | ${r.title}`);
  const failed = reports.filter((r) => r.sourceStatus === "fetch-failed" || r.sourceStatus === "no-ingredients");
  console.log(`\nGagal ambil sumber: ${failed.length}`);
  for (const r of failed.slice(0, 40)) console.log(`   - ${r.slug} | ${r.sourceUrl} | ${r.error}`);

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
