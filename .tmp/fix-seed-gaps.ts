import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import {
  parseEntry,
  toGrams,
  gramsToTarget,
  convertQuantity,
} from "../prisma/import-idrecipes";

const prisma = new PrismaClient();
const WRITE = process.argv.includes("--write");

interface MetaRow {
  id: number;
  slug: string;
  unit: string;
  packSize: number;
  priceIdr: number;
}

interface MissingItem {
  raw: string;
  slug: string | null;
  reason: string;
}

interface RecipeReport {
  slug: string;
  group: string;
  missing: MissingItem[];
}

const NEW_INGREDIENTS = [
  {
    slug: "jamur-kuping",
    name: "Jamur Kuping",
    category: "Sayur & Pelengkap",
    unit: "gram",
    packSize: 100,
    packLabel: "100 g",
    priceIdr: 15000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: false,
    notes: "Estimasi harga jamur kuping kering 100 g.",
  },
  {
    slug: "daun-melinjo",
    name: "Daun Melinjo",
    category: "Sayur & Pelengkap",
    unit: "gram",
    packSize: 100,
    packLabel: "100 g",
    priceIdr: 5000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: false,
    notes: "Estimasi harga daun melinjo 100 g.",
  },
  {
    slug: "petis-udang",
    name: "Petis Udang",
    category: "Bumbu & Rempah",
    unit: "gram",
    packSize: 100,
    packLabel: "100 g",
    priceIdr: 12000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: true,
    notes: "Estimasi harga petis udang 100 g.",
  },
];

const UNIT_RE =
  /(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)\s*(gram|gr|kg|ons|ml|liter|sdm|sdt|sendok(?:\s+makan|\s+teh)?|siung|butir|buah|batang|lembar|ruas|cm|ekor|blok|ikat|bungkus|sachet|kaleng|papan|gelas|potong|keping|biji|pack|cups?|tbsp|tsp|cloves?|c\.)\b/gi;

const HERB_SLUGS = new Set([
  "daun-kemangi",
  "daun-bawang",
  "daun-jeruk-salam",
  "daun-pandan",
  "daun-kunyit",
]);

function pickQuantitySegment(raw: string, slug: string): string | null {
  const words = slug.split("-").filter((w) => w.length >= 3);
  let best: { index: number; score: number } | null = null;
  UNIT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = UNIT_RE.exec(raw))) {
    const index = match.index;
    const window = raw.slice(index, index + 40).toLowerCase();
    let score = 0;
    for (const word of words) if (window.includes(word)) score++;
    if (!best || score > best.score || (score === best.score && index > best.index)) {
      best = { index, score };
    }
  }
  return best ? raw.slice(best.index) : null;
}

async function main() {
  const report = JSON.parse(
    fs.readFileSync(".tmp/verify-report.json", "utf8")
  ) as RecipeReport[];
  const seedReports = report.filter((r) => r.missing.length > 0);

  for (const item of NEW_INGREDIENTS) {
    if (!WRITE) continue;
    await prisma.ingredient.upsert({
      where: { slug: item.slug },
      update: item,
      create: item,
    });
  }

  const metaRows = await prisma.ingredient.findMany({
    select: { id: true, slug: true, unit: true, packSize: true, priceIdr: true },
  });
  const meta = new Map<string, MetaRow>(metaRows.map((i) => [i.slug, i]));

  const recipes = await prisma.recipe.findMany({
    where: { slug: { in: seedReports.map((r) => r.slug) } },
    include: { ingredients: { select: { ingredientId: true } } },
  });
  const recipeBySlug = new Map(recipes.map((r) => [r.slug, r]));

  let planned = 0;
  let skippedJunk = 0;
  const skippedSlugs = new Set<string>();

  for (const rec of seedReports) {
    const recipe = recipeBySlug.get(rec.slug);
    if (!recipe) continue;
    const stored = new Set(recipe.ingredients.map((i) => i.ingredientId));
    for (const m of rec.missing) {
      if (!m.slug || !meta.has(m.slug)) {
        skippedJunk++;
        if (m.slug) skippedSlugs.add(m.slug);
        continue;
      }
      const row = meta.get(m.slug)!;
      if (stored.has(row.id)) continue;

      const tiram = meta.get("jamur-tiram");
      const tiramRow = tiram ? recipe.ingredients.find((i) => i.ingredientId === tiram.id) : undefined;
      if (m.slug === "jamur-kuping" && tiramRow) {
        planned++;
        console.log(
          `${WRITE ? "REPLACE" : "DRY-REPLACE"} ${rec.slug.padEnd(38)} jamur-tiram -> jamur-kuping`
        );
        if (WRITE) {
          await prisma.recipeIngredient.update({
            where: {
              recipeId_ingredientId: { recipeId: recipe.id, ingredientId: tiram.id },
            },
            data: { ingredientId: row.id, unitNote: m.raw.slice(0, 120) },
          });
          stored.delete(tiram.id);
          stored.add(row.id);
        }
        continue;
      }

      const segment = pickQuantitySegment(m.raw, m.slug);
      let parsed = parseEntry(segment ?? m.raw);
      if (!parsed) parsed = { quantity: 0, unit: "", name: m.raw };

      if (parsed.quantity === 0 && segment) {
        const retry = parseEntry(segment);
        if (retry) parsed = retry;
      }

      const candidate = { quantity: parsed.quantity, unit: parsed.unit, name: parsed.name };
      if (candidate.quantity >= 25 && !candidate.unit) {
        candidate.unit = "gram";
      }

      let grams = Math.min(toGrams(m.slug, candidate, row), 5000);
      if (candidate.unit === "cup" && HERB_SLUGS.has(m.slug)) {
        grams = candidate.quantity * 30;
      }
      const target = gramsToTarget(m.slug, grams, row);
      const quantity = convertQuantity(m.slug, target, row);
      if (!(quantity > 0)) continue;

      planned++;
      console.log(
        `${WRITE ? "ADD" : "DRY"} ${rec.slug.padEnd(38)} ${m.slug.padEnd(22)} ${quantity}${row.unit}  <= ${m.raw.slice(0, 70)}`
      );

      if (WRITE) {
        await prisma.recipeIngredient.create({
          data: {
            recipeId: recipe.id,
            ingredientId: row.id,
            quantity,
            unitNote: m.raw.slice(0, 120),
            isOptional: false,
          },
        });
        stored.add(row.id);
      }
    }
  }

  console.log(
    `\n${WRITE ? "Ditambahkan" : "Rencana tambah"}: ${planned} item di ${seedReports.length} resep`
  );
  console.log(`Dilewati (junk/tidak ada di master): ${skippedJunk}`);
  if (skippedSlugs.size) {
    console.log(`Slug dilewati: ${[...skippedSlugs].join(", ")}`);
  }
  if (!WRITE) console.log("\nJalankan ulang dengan --write untuk menyimpan.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
