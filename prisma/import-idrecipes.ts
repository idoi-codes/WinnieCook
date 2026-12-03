/**
 * Offline importer for the Indonesian recipe dataset (.tmp/idfood.json).
 *
 * Run: npx tsx prisma/import-idrecipes.ts [--target=300] [--write] [--verbose]
 *
 * Steps are used as-is (dataset claims CC0). No photos are downloaded:
 * recipes without a dish photo fall back to the WinnieCook brand logo.
 */
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DATA_PATH = ".tmp/idfood.json";
const SELECTED_PATH = ".tmp/idrecipes-selected.json";
const WRITE = process.argv.includes("--write");
const VERBOSE = process.argv.includes("--verbose");
const DEBUG = process.argv.includes("--debug");
const TARGET = Number(
  (process.argv.find((a) => a.startsWith("--target=")) ?? "--target=300").split("=")[1]
);

interface Row {
  Title: string;
  Ingredients: string;
  Steps: string;
  Loves?: number | string;
  URL?: string;
  Category?: string;
}

interface ParsedEntry {
  quantity: number;
  unit: string;
  name: string;
}

interface IngredientMeta {
  slug: string;
  unit: string;
  packSize: number;
  priceIdr: number;
}

interface AutoIngredient {
  slug: string;
  name: string;
  category: string;
  unit: string;
  packSize: number;
  packLabel: string;
  priceIdr: number;
  priceSourceName: string;
  priceSourceUrl: string;
}

interface MappedIngredient {
  slug: string;
  quantity: number;
  unitNote: string;
}

interface Candidate {
  title: string;
  slug: string;
  description: string;
  sourceUrl: string;
  cuisine: string;
  proteinType: string;
  baseServings: number;
  prepMinutes: number;
  cookMinutes: number;
  steps: string[];
  ingredients: MappedIngredient[];
  loves: number;
  category: string;
  estimatedCost: number;
}

type ProteinType = "Ayam" | "Sapi" | "Kambing" | "Ikan" | "Udang" | "Telur" | "Tahu" | "Tempe";

const CATEGORY_PROTEIN: Record<string, ProteinType> = {
  ayam: "Ayam",
  sapi: "Sapi",
  kambing: "Kambing",
  ikan: "Ikan",
  udang: "Udang",
  telur: "Telur",
  tahu: "Tahu",
  tempe: "Tempe",
};

const CATEGORY_SLUGS: Record<string, string[]> = {
  ayam: ["daging-ayam-ras", "ati-ampela"],
  sapi: ["daging-sapi-slice", "daging-sapi-giling", "tetelan-sapi", "iga-sapi", "bakso-sapi", "kornet-sapi"],
  kambing: ["daging-kambing", "iga-kambing"],
  ikan: [
    "ikan-nila",
    "ikan-kembung",
    "ikan-lele-segar",
    "ikan-bandeng",
    "ikan-mujair",
    "ikan-gurame",
    "ikan-patin",
    "ikan-tuna-segar",
    "ikan-kakap",
    "ikan-dori",
    "ikan-tongkol-pindang",
    "teri-medan",
    "sarden-kaleng",
    "tuna-kaleng",
  ],
  udang: ["udang-segar", "cumi-cumi", "kerang"],
  telur: ["telur-ayam-ras", "telur-puyuh"],
  tahu: ["tahu-putih"],
  tempe: ["tempe-papan"],
};

const SHOP_INGREDIENTS: Array<{
  slug: string;
  name: string;
  category: string;
  unit: string;
  packSize: number;
  packLabel: string;
  priceIdr: number;
  priceSourceName: string;
  priceSourceUrl: string;
}> = [
  { slug: "cengkeh", name: "Cengkeh", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 15000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=cengkeh" },
  { slug: "pala-bubuk", name: "Pala bubuk", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 9000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=pala+bubuk" },
  { slug: "jinten", name: "Jinten", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=jinten" },
  { slug: "kayu-manis", name: "Kayu manis", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kayu+manis" },
  { slug: "kapulaga", name: "Kapulaga", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 12000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kapulaga" },
  { slug: "kencur", name: "Kencur", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kencur" },
  { slug: "bunga-lawang", name: "Bunga lawang", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=bunga+lawang" },
  { slug: "kemiri", name: "Kemiri", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kemiri" },
  { slug: "daun-pandan", name: "Daun pandan", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+pandan" },
  { slug: "daun-kunyit", name: "Daun kunyit", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+kunyit" },
  { slug: "daun-kemangi", name: "Daun kemangi", category: "Sayur", unit: "gram", packSize: 100, packLabel: "1 ikat", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+kemangi" },
  { slug: "daun-bawang", name: "Daun bawang", category: "Sayur", unit: "gram", packSize: 100, packLabel: "1 ikat", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+bawang" },
  { slug: "seledri", name: "Seledri", category: "Sayur", unit: "gram", packSize: 100, packLabel: "1 ikat", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=seledri" },
  { slug: "daun-singkong", name: "Daun singkong", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 3000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+singkong" },
  { slug: "kangkung", name: "Kangkung", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 4000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kangkung" },
  { slug: "bayam", name: "Bayam", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 4000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=bayam" },
  { slug: "jagung-manis", name: "Jagung manis", category: "Sayur", unit: "gram", packSize: 500, packLabel: "2 buah", priceIdr: 8000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=jagung+manis" },
  { slug: "nangka-muda", name: "Nangka muda", category: "Sayur", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=nangka+muda" },
  { slug: "labu-siam", name: "Labu siam", category: "Sayur", unit: "gram", packSize: 500, packLabel: "1 buah", priceIdr: 6000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=labu+siam" },
  { slug: "kembang-kol", name: "Kembang kol", category: "Sayur", unit: "gram", packSize: 500, packLabel: "1 buah", priceIdr: 10000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kembang+kol" },
  { slug: "brokoli", name: "Brokoli", category: "Sayur", unit: "gram", packSize: 500, packLabel: "1 buah", priceIdr: 12000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=brokoli" },
  { slug: "pakcoy", name: "Pakcoy", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 5000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=pakcoy" },
  { slug: "sawi-hijau", name: "Sawi hijau", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 4000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=sawi+hijau" },
  { slug: "taoge", name: "Taoge", category: "Sayur", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 4000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=taoge" },
  { slug: "terong", name: "Terong", category: "Sayur", unit: "gram", packSize: 500, packLabel: "2 buah", priceIdr: 7000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=terong" },
  { slug: "buncis", name: "Buncis", category: "Sayur", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=buncis" },
  { slug: "kacang-panjang", name: "Kacang panjang", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 5000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+panjang" },
  { slug: "kacang-hijau", name: "Kacang hijau", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+hijau" },
  { slug: "tauco", name: "Tauco", category: "Bumbu", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tauco" },
  { slug: "pare", name: "Pare", category: "Sayur", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=pare" },
  { slug: "belimbing-wuluh", name: "Belimbing wuluh", category: "Sayur", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=belimbing+wuluh" },
  { slug: "kikil-sapi", name: "Kikil sapi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kikil+sapi" },
  { slug: "ikan-tenggiri", name: "Ikan tenggiri", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 45000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+tenggiri" },
  { slug: "timun-segar", name: "Timun", category: "Sayur", unit: "gram", packSize: 500, packLabel: "3 buah", priceIdr: 6000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=timun" },
  { slug: "jengkol", name: "Jengkol", category: "Sayur", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 12000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=jengkol" },
  { slug: "petai", name: "Petai", category: "Sayur", unit: "gram", packSize: 250, packLabel: "1 ikat", priceIdr: 8000, priceSourceName: "Estimasi pasar tradisional", priceSourceUrl: "https://www.tokopedia.com/search?q=petai" },
  { slug: "margarin", name: "Margarin", category: "Bahan Pokok", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 9000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=margarin" },
  { slug: "mentega", name: "Mentega", category: "Bahan Pokok", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=mentega" },
  { slug: "saus-tomat-botol", name: "Saus tomat botol", category: "Bumbu", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 9000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saus+tomat" },
  { slug: "saus-sambal-botol", name: "Saus sambal botol", category: "Bumbu", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saus+sambal" },
  { slug: "terasi-udang-sachet", name: "Terasi udang sachet", category: "Bumbu", unit: "sachet", packSize: 1, packLabel: "1 sachet", priceIdr: 2000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=terasi+sachet" },
  { slug: "kecap-asing", name: "Kecap asin", category: "Bumbu", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kecap+asin" },
  { slug: "ikan-kembung", name: "Ikan kembung", category: "Protein", unit: "ekor", packSize: 4, packLabel: "1 kg (4 ekor)", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+kembung" },
  { slug: "ikan-lele-segar", name: "Ikan lele", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 3000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+lele" },
  { slug: "ikan-bandeng", name: "Ikan bandeng", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+bandeng" },
  { slug: "ikan-mujair", name: "Ikan mujair", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+mujair" },
  { slug: "ikan-gurame", name: "Ikan gurame", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+gurame" },
  { slug: "ikan-patin", name: "Ikan patin", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+patin" },
  { slug: "ikan-tuna-segar", name: "Ikan tuna segar", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 40000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+tuna" },
  { slug: "ikan-kakap", name: "Ikan kakap", category: "Protein", unit: "ekor", packSize: 1, packLabel: "1 ekor", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+kakap" },
  { slug: "ikan-dori", name: "Ikan dori", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 35000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+dori" },
  { slug: "ikan-tongkol-pindang", name: "Ikan tongkol pindang", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+tongkol" },
  { slug: "teri-medan", name: "Teri medan", category: "Protein", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=teri+medan" },
  { slug: "sarden-kaleng", name: "Sarden kaleng", category: "Protein", unit: "kaleng", packSize: 1, packLabel: "1 kaleng", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=sarden+kaleng" },
  { slug: "tuna-kaleng", name: "Tuna kaleng", category: "Protein", unit: "kaleng", packSize: 1, packLabel: "1 kaleng", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tuna+kaleng" },
  { slug: "daging-kambing", name: "Daging kambing", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 65000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=daging+kambing" },
  { slug: "iga-kambing", name: "Iga kambing", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 75000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=iga+kambing" },
  { slug: "tetelan-sapi", name: "Tetelan sapi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 45000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tetelan+sapi" },
  { slug: "iga-sapi", name: "Iga sapi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 65000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=iga+sapi" },
  { slug: "telur-puyuh", name: "Telur puyuh", category: "Protein", unit: "butir", packSize: 1, packLabel: "1 butir", priceIdr: 1000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=telur+puyuh" },
  { slug: "cumi-cumi", name: "Cumi-cumi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 40000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=cumi-cumi" },
  { slug: "kerang", name: "Kerang", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kerang" },
  { slug: "ati-ampela", name: "Ati ampela", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ati+ampela" },
  { slug: "bakso-sapi", name: "Bakso sapi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 35000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bakso+sapi" },
  { slug: "kornet-sapi", name: "Kornet sapi", category: "Protein", unit: "gram", packSize: 340, packLabel: "1 kaleng", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kornet+sapi" },
  { slug: "madu", name: "Madu", category: "Bahan Pokok", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=madu" },
  { slug: "kelapa-parut", name: "Kelapa parut", category: "Bahan Pokok", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kelapa+parut" },
  { slug: "tepung-beras", name: "Tepung beras", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tepung+beras" },
  { slug: "tepung-ketan", name: "Tepung ketan", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tepung+ketan" },
  { slug: "tepung-tapioka", name: "Tepung tapioka", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 7000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=tepung+tapioka" },
  { slug: "maizena", name: "Maizena", category: "Bahan Pokok", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=maizena" },
  { slug: "kacang-merah-kaleng", name: "Kacang merah kaleng", category: "Bahan Pokok", unit: "kaleng", packSize: 1, packLabel: "1 kaleng", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+merah+kaleng" },
  { slug: "roti-tawar", name: "Roti tawar", category: "Bahan Pokok", unit: "lembar", packSize: 1, packLabel: "1 lembar", priceIdr: 2000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=roti+tawar" },
  { slug: "pasta-spaghetti", name: "Pasta spaghetti", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=spaghetti" },
  { slug: "makaroni", name: "Makaroni", category: "Bahan Pokok", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 6000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=makaroni" },
  { slug: "keju-cheddar", name: "Keju cheddar", category: "Bahan Pokok", unit: "gram", packSize: 170, packLabel: "170 gram", priceIdr: 18000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=keju+cheddar" },
  { slug: "keju-mozzarella", name: "Keju mozzarella", category: "Bahan Pokok", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=keju+mozzarella" },
  { slug: "susu-kental-manis", name: "Susu kental manis", category: "Bahan Pokok", unit: "ml", packSize: 370, packLabel: "370 ml", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=susu+kental+manis" },
  { slug: "jagung-bakal", name: "Jagung", category: "Sayur", unit: "gram", packSize: 500, packLabel: "2 buah", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=jagung" },
  { slug: "kaldu-bubuk", name: "Kaldu bubuk", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kaldu+bubuk" },
  { slug: "bawang-goreng", name: "Bawang goreng", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bawang+goreng" },
  { slug: "minyak-samin", name: "Minyak samin", category: "Bahan Pokok", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 35000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=minyak+samin" },
  { slug: "sambal-siap-pakai", name: "Sambal siap pakai", category: "Bumbu", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=sambal" },
  { slug: "emping-melinjo", name: "Emping melinjo", category: "Bahan Pokok", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=emping+melinjo" },
  { slug: "kismis", name: "Kismis", category: "Bahan Pokok", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kismis" },
  { slug: "adas-manis", name: "Adas manis", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 6000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=adas+manis" },
  { slug: "kerupuk", name: "Kerupuk", category: "Bahan Pokok", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kerupuk" },
  { slug: "kacang-mete", name: "Kacang mete", category: "Bahan Pokok", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+mete" },
  { slug: "kluwek", name: "Kluwek", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kluwek" },
  { slug: "ebi-kering", name: "Ebi kering", category: "Protein", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ebi+kering" },
  { slug: "bengkuang", name: "Bengkuang", category: "Sayur", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bengkuang" },
  { slug: "kulit-pangsit", name: "Kulit pangsit", category: "Bahan Pokok", unit: "pack", packSize: 1, packLabel: "1 pack (25 lembar)", priceIdr: 6000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kulit+pangsit" },
  { slug: "puff-pastry", name: "Kulit puff pastry", category: "Bahan Pokok", unit: "pack", packSize: 1, packLabel: "1 pack (500 gram)", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=puff+pastry" },
  { slug: "ragi-instan", name: "Ragi instan", category: "Bahan Pokok", unit: "sachet", packSize: 1, packLabel: "1 sachet (11 gram)", priceIdr: 3000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ragi+instan" },
  { slug: "oregano-kering", name: "Oregano kering", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=oregano" },
  { slug: "parsley-kering", name: "Parsley kering", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=parsley" },
  { slug: "daun-mint", name: "Daun mint", category: "Sayur", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+mint" },
  { slug: "saffron", name: "Saffron", category: "Bumbu", unit: "gram", packSize: 1, packLabel: "1 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saffron" },
  { slug: "saus-bolognese", name: "Saus bolognese", category: "Bumbu", unit: "ml", packSize: 300, packLabel: "300 ml", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saus+bolognese" },
  { slug: "saus-barbeque", name: "Saus barbeque", category: "Bumbu", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 18000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saus+barbeque" },
  { slug: "saus-keju", name: "Saus keju", category: "Bumbu", unit: "ml", packSize: 275, packLabel: "275 ml", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=saus+keju" },
  { slug: "minyak-zaitun", name: "Minyak zaitun", category: "Bahan Pokok", unit: "ml", packSize: 250, packLabel: "250 ml", priceIdr: 40000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=minyak+zaitun" },
  { slug: "bumbu-pecel", name: "Bumbu pecel", category: "Bumbu", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 12000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bumbu+pecel" },
  { slug: "bumbu-rendang-instan", name: "Bumbu rendang instan", category: "Bumbu", unit: "sachet", packSize: 1, packLabel: "1 sachet", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bumbu+rendang" },
  { slug: "bumbu-nasi-goreng-instan", name: "Bumbu nasi goreng instan", category: "Bumbu", unit: "sachet", packSize: 1, packLabel: "1 sachet", priceIdr: 4000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bumbu+nasi+goreng" },
  { slug: "bumbu-gulai-instan", name: "Bumbu gulai instan", category: "Bumbu", unit: "sachet", packSize: 1, packLabel: "1 sachet", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bumbu+gulai" },
  { slug: "baking-powder", name: "Baking powder", category: "Bahan Pokok", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=baking+powder" },
  { slug: "soda-kue", name: "Soda kue", category: "Bahan Pokok", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=soda+kue" },
  { slug: "bawang-putih-bubuk", name: "Bawang putih bubuk", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=bawang+putih+bubuk" },
  { slug: "minyak-kelapa", name: "Minyak kelapa", category: "Bahan Pokok", unit: "ml", packSize: 250, packLabel: "250 ml", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=minyak+kelapa" },
  { slug: "gula-diabetasol", name: "Gula diabetasol", category: "Bahan Pokok", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=gula+diabetasol" },
  { slug: "ikan-salmon", name: "Ikan salmon", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 90000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+salmon" },
  { slug: "ikan-mahi-mahi", name: "Ikan mahi-mahi", category: "Protein", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 70000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=mahi+mahi" },
  { slug: "ikan-asin-gabus", name: "Ikan asin gabus", category: "Protein", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=ikan+asin+gabus" },
  { slug: "smoked-beef", name: "Smoked beef", category: "Protein", unit: "gram", packSize: 250, packLabel: "250 gram", priceIdr: 30000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=smoked+beef" },
  { slug: "kacang-almond", name: "Kacang almond", category: "Bahan Pokok", unit: "gram", packSize: 200, packLabel: "200 gram", priceIdr: 35000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+almond" },
  { slug: "kacang-kedelai", name: "Kacang kedelai", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kacang+kedelai" },
  { slug: "kulit-lumpia", name: "Kulit lumpia", category: "Bahan Pokok", unit: "pack", packSize: 1, packLabel: "1 pack (25 lembar)", priceIdr: 6000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=kulit+lumpia" },
  { slug: "mi-instan", name: "Mi instan", category: "Bahan Pokok", unit: "bungkus", packSize: 1, packLabel: "1 bungkus", priceIdr: 3500, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=mi+instan" },
  { slug: "yogurt-plain", name: "Yogurt plain", category: "Bahan Pokok", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 15000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=yogurt+plain" },
  { slug: "lokio", name: "Lokio", category: "Sayur", unit: "gram", packSize: 100, packLabel: "1 ikat", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=lokio" },
  { slug: "temu-kunci", name: "Temu kunci", category: "Bumbu", unit: "gram", packSize: 100, packLabel: "100 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=temu+kunci" },
  { slug: "daun-basil", name: "Daun basil", category: "Sayur", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=daun+basil" },
  { slug: "krim-masak", name: "Krim masak", category: "Bahan Pokok", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=cooking+cream" },
  { slug: "cabai-bubuk", name: "Cabai bubuk", category: "Bumbu", unit: "gram", packSize: 50, packLabel: "50 gram", priceIdr: 10000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=cabai+bubuk" },
  { slug: "pasta-lasagna", name: "Pasta lasagna", category: "Bahan Pokok", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 20000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=pasta+lasagna" },
  { slug: "vanili", name: "Vanili", category: "Bumbu", unit: "gram", packSize: 30, packLabel: "30 gram", priceIdr: 5000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=vanili" },
  { slug: "lobak", name: "Lobak", category: "Sayur", unit: "gram", packSize: 500, packLabel: "500 gram", priceIdr: 8000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=lobak" },
  { slug: "mirin", name: "Mirin", category: "Bumbu", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 25000, priceSourceName: "Estimasi pasar", priceSourceUrl: "https://www.tokopedia.com/search?q=mirin" },
];

const PIECE_GRAMS: Record<string, number> = {
  "daging-ayam-ras": 1000,
  "daging-sapi-slice": 100,
  "daging-sapi-giling": 100,
  "daging-kambing": 1000,
  "iga-kambing": 100,
  "iga-sapi": 100,
  "tetelan-sapi": 100,
  "telur-ayam-ras": 55,
  "telur-puyuh": 10,
  "tahu-putih": 100,
  "tempe-papan": 300,
  "bakso-sapi": 10,
  "sosis-ayam-siap-masak": 50,
  "ati-ampela": 100,
  "udang-segar": 10,
  "cumi-cumi": 50,
  "kerang": 10,
  "ikan-nila": 400,
  "ikan-kembung": 100,
  "ikan-lele-segar": 150,
  "ikan-bandeng": 350,
  "ikan-mujair": 300,
  "ikan-gurame": 500,
  "ikan-patin": 1000,
  "ikan-tuna-segar": 1000,
  "ikan-kakap": 500,
  "ikan-dori": 300,
  "ikan-tongkol-pindang": 200,
  "kentang": 100,
  "wortel": 60,
  "tomat-merah": 80,
  "timun-segar": 200,
  "terong": 200,
  "labu-siam": 300,
  "kol": 500,
  "sawi-hijau": 250,
  "sawi-putih": 500,
  "bayam": 200,
  "kangkung": 200,
  "buncis": 5,
  "kacang-polong": 10,
  "kacang-tanah-kupas": 2,
  "jagung-manis": 250,
  "jagung-bakal": 250,
  "kembang-kol": 500,
  "brokoli": 500,
  "pakcoy": 100,
  "pare": 300,
  "belimbing-wuluh": 10,
  "taoge": 1,
  "jamur-tiram": 10,
  "daun-singkong": 200,
  "nangka-muda": 500,
  "pepaya-muda": 500,
  "melinjo": 5,
  "petai": 5,
  "jengkol": 50,
  "kelapa-parut": 200,
  "paprika-merah": 150,
  "paprika-hijau": 150,
  "selada": 200,
  "wijen-sangrai": 1,
  "bawang-merah": 8,
  "bawang-putih": 5,
  "bawang-bombay": 150,
  "cabai-merah-keriting": 5,
  "cabai-rawit-merah": 3,
  "cabai-hijau": 5,
  "jahe": 15,
  "kunyit": 10,
  "lengkuas": 20,
  "kencur": 10,
  "kemiri": 5,
  "daun-jeruk-salam": 2,
  "serai": 15,
  "daun-bawang": 15,
  "seledri": 10,
  "daun-kemangi": 5,
  "daun-kunyit": 5,
  "daun-pandan": 5,
  "jeruk-nipis": 60,
  "asam-jawa": 10,
  "alpukat": 200,
  "nanas": 1000,
  "gula-jawa": 200,
  "roti-tawar": 30,
  "kayu-manis": 5,
};

const TO_SERVE_GRAMS: Record<string, number> = {
  "minyak-goreng-minyakita": 30,
  "minyak-wijen": 15,
  "santan-uht": 200,
  "santan-instan": 65,
  "air-kelapa": 200,
  "kecap-manis": 15,
  "kecap-asing": 15,
  "saus-tiram-sachet": 20,
  "saus-tomat-botol": 30,
  "saus-sambal-botol": 30,
  "saus-teriyaki-sachet": 20,
  "saus-ikan": 15,
  "cuka-masak": 15,
  "terasi-udang-sachet": 10,
  "gula-pasir": 15,
  "gula-jawa": 20,
  "tepung-terigu": 100,
  "tepung-beras": 100,
  "tepung-ketan": 100,
  "tepung-tapioka": 50,
  maizena: 20,
  "telur-ayam-ras": 55,
  "telur-puyuh": 10,
  "bawang-merah": 16,
  "bawang-putih": 10,
  "cabai-merah-keriting": 10,
  "cabai-rawit-merah": 6,
  "cabai-hijau": 10,
  ketumbar: 3,
  "lada-hitam-bubuk": 2,
  kemiri: 10,
  cengkeh: 2,
  "pala-bubuk": 1,
  jinten: 1,
  "kayu-manis": 3,
  kapulaga: 2,
  "bunga-lawang": 2,
  "daun-jeruk-salam": 5,
  "daun-pandan": 3,
  "daun-kunyit": 5,
  "susu-kental-manis": 20,
  margarin: 15,
  "kelapa-parut": 50,
  tauco: 15,
  pare: 100,
  "belimbing-wuluh": 20,
  "kikil-sapi": 100,
  "ikan-tenggiri": 300,
  "kacang-hijau": 50,
  "wijen-sangrai": 10,
  "paprika-merah": 100,
  "paprika-hijau": 100,
  selada: 50,
  "kembang-kol": 200,
  pakcoy: 100,
  "nangka-muda": 200,
  jengkol: 100,
  petai: 20,
};

const UNIT_GRAMS: Record<string, number> = {
  butir: 50,
  siung: 6,
  buah: 100,
  ekor: 400,
  ikat: 150,
  lembar: 1.5,
  batang: 15,
  ruas: 10,
  cm: 5,
  papan: 300,
  bungkus: 100,
  pack: 300,
  sachet: 20,
  kaleng: 155,
  potong: 100,
  biji: 10,
  keping: 10,
  tangkai: 10,
  kuntum: 5,
  helai: 1.5,
  bonggol: 50,
  blok: 20,
  jari: 5,
  gelas: 240,
  cup: 240,
  piring: 200,
  kotak: 100,
  pcs: 100,
};

const UNIT_GRAMS_BY_SLUG: Record<string, Record<string, number>> = {
  "telur-ayam-ras": { butir: 55 },
  "telur-puyuh": { butir: 10 },
  "bawang-putih": { siung: 5, butir: 5, buah: 5, bonggol: 30 },
  "bawang-merah": { siung: 8, butir: 8, buah: 8, bonggol: 50 },
  "bawang-bombay": { buah: 150, butir: 150 },
  "cabai-merah-keriting": { buah: 5, butir: 5 },
  "cabai-rawit-merah": { buah: 3, butir: 3 },
  "cabai-hijau": { buah: 5, butir: 5 },
  "kacang-polong": { buah: 10, batang: 10 },
  "kacang-tanah-kupas": { butir: 1 },
  kemiri: { butir: 5, buah: 5 },
  cengkeh: { butir: 1, buah: 1 },
  kapulaga: { butir: 1, buah: 1 },
  "bunga-lawang": { butir: 3, buah: 3 },
  "kayu-manis": { batang: 5, cm: 1 },
  "lada-hitam-bubuk": { butir: 0.4, buah: 0.4 },
  jahe: { ruas: 15, cm: 5 },
  kunyit: { ruas: 10, cm: 5 },
  lengkuas: { ruas: 20, cm: 8 },
  kencur: { ruas: 10, cm: 5 },
  "daun-jeruk-salam": { lembar: 2, bungkus: 10, ikat: 50 },
  "daun-pandan": { lembar: 2 },
  "daun-kunyit": { lembar: 2, ikat: 50 },
  "belimbing-wuluh": { buah: 20 },
  pare: { buah: 300 },
  "tomat-merah": { buah: 80, butir: 80 },
  "timun-segar": { buah: 200 },
  terong: { buah: 200 },
  "labu-siam": { buah: 300 },
  kentang: { buah: 100 },
  wortel: { buah: 60, batang: 60 },
  kol: { buah: 500 },
  "sawi-putih": { buah: 500 },
  "jagung-manis": { buah: 250 },
  "jagung-bakal": { buah: 250 },
  alpukat: { buah: 200 },
  "jeruk-nipis": { buah: 60 },
  nanas: { buah: 1000 },
  "kelapa-parut": { butir: 200, buah: 200 },
  petai: { buah: 5, butir: 5 },
  jengkol: { buah: 50 },
  "ikan-nila": { ekor: 400 },
  "ikan-kembung": { ekor: 100 },
  "ikan-lele-segar": { ekor: 150, pack: 500 },
  "ikan-bandeng": { ekor: 350 },
  "ikan-mujair": { ekor: 300 },
  "ikan-gurame": { ekor: 500 },
  "ikan-patin": { ekor: 1000 },
  "ikan-tuna-segar": { ekor: 1000 },
  "ikan-kakap": { ekor: 500 },
  "ikan-dori": { ekor: 300 },
  "ikan-tongkol-pindang": { ekor: 200 },
  "udang-segar": { ekor: 10 },
  "daging-ayam-ras": { ekor: 1000, potong: 150 },
  "daging-sapi-slice": { potong: 100 },
  "daging-sapi-giling": { potong: 100 },
  "daging-kambing": { ekor: 1000, potong: 100 },
  "tahu-putih": { bungkus: 500, buah: 100 },
  "tempe-papan": { papan: 300, buah: 100 },
  "bakso-sapi": { butir: 10 },
  "sosis-ayam-siap-masak": { buah: 50, batang: 50 },
  "ati-ampela": { buah: 100 },
  serai: { batang: 15, ruas: 15 },
  "daun-kemangi": { ikat: 50, bungkus: 50 },
  "daun-bawang": { batang: 15, ikat: 100 },
  seledri: { ikat: 50, batang: 10 },
  bayam: { ikat: 200 },
  kangkung: { ikat: 200 },
  "sawi-hijau": { ikat: 250 },
  "daun-singkong": { ikat: 200 },
  "gula-jawa": { bungkus: 200 },
  "santan-instan": { bungkus: 65, sachet: 65 },
  "santan-uht": { bungkus: 200 },
  "kecap-manis": { bungkus: 135 },
  "kecap-asing": { bungkus: 135 },
  "saus-tiram-sachet": { sachet: 20, bungkus: 20 },
  "saus-teriyaki-sachet": { sachet: 20, bungkus: 20 },
  "saus-ikan": { bungkus: 200 },
  "terasi-udang-sachet": { sachet: 10, bungkus: 10 },
  "bumbu-kari-instan": { sachet: 20 },
  "bumbu-instan-ungkep": { sachet: 25 },
  "susu-kental-manis": { sachet: 37 },
  maizena: { bungkus: 250 },
  "tepung-tapioka": { bungkus: 500 },
  "roti-tawar": { lembar: 30 },
  "kacang-merah-kaleng": { kaleng: 200 },
  "sarden-kaleng": { kaleng: 155 },
  "tuna-kaleng": { kaleng: 155 },
  "jamur-tiram": { pack: 200 },
  "tortilla-wrap": { pack: 320 },
  margarin: { bungkus: 200 },
  mentega: { bungkus: 200 },
};

const DENSITY: Record<string, number> = {
  "tepung-terigu": 0.53,
  "tepung-beras": 0.6,
  "tepung-ketan": 0.6,
  "tepung-tapioka": 0.55,
  maizena: 0.5,
  "gula-pasir": 0.83,
  "gula-jawa": 0.8,
  beras: 0.78,
  "beras-medium": 0.78,
  "kacang-tanah": 0.6,
  "kacang-tanah-kupas": 0.6,
  "kacang-merah": 0.7,
  "kacang-hijau": 0.7,
  "susu-kental-manis": 1.3,
  santan: 1,
  "santan-uht": 1,
  "santan-instan": 1,
  kecap: 1.2,
  "kecap-manis": 1.2,
  "kecap-asing": 1.2,
  saus: 1.1,
  "saus-tomat-botol": 1.1,
  "saus-sambal-botol": 1.1,
  "saus-teriyaki-sachet": 1.1,
  "saus-ikan": 1.1,
  "cuka-masak": 1,
  tauco: 1.1,
  madu: 1.4,
  "minyak-goreng-minyakita": 0.92,
  "minyak-wijen": 0.92,
  margarin: 0.9,
  mentega: 0.9,
  mayones: 0.9,
  gochujang: 1.2,
  "krim-masak": 1,
  "yogurt-plain": 1,
  "kelapa-parut": 0.35,
  kemiri: 0.6,
  ketumbar: 0.5,
  "lada-hitam-bubuk": 0.5,
  jinten: 0.5,
  kapulaga: 0.5,
  cengkeh: 0.5,
  "pala-bubuk": 0.5,
  "kayu-manis": 0.5,
  "bunga-lawang": 0.4,
  wijen: 0.6,
  terasi: 1,
  "terasi-udang-sachet": 1,
  "tepung-bumbu": 0.5,
  "tepung-panir": 0.5,
};

const ALIAS_ENTRIES: Array<[string, string]> = [
  ["bawang putih bubuk", "bawang-putih-bubuk"],
  ["garlic powder", "bawang-putih-bubuk"],
  ["garlic bubuk", "bawang-putih-bubuk"],
  ["bw merang", "bawang-merah"],
  ["bw merah", "bawang-merah"],
  ["bw.merah", "bawang-merah"],
  ["bwmerah", "bawang-merah"],
  ["bwmerang", "bawang-merah"],
  ["bawang merang", "bawang-merah"],
  ["bawang merah besar", "bawang-merah"],
  ["bw putih", "bawang-putih"],
  ["bw. putih", "bawang-putih"],
  ["bwputih", "bawang-putih"],
  ["bawah putih", "bawang-putih"],
  ["bawang putih kupas", "bawang-putih"],
  ["serei", "serai"],
  ["serre", "serai"],
  ["sere", "serai"],
  ["sereh", "serai"],
  ["kemir", "kemiri"],
  ["ketimun", "timun-segar"],
  ["wijeng", "wijen-sangrai"],
  ["wijen", "wijen-sangrai"],
  ["wijen sangrai", "wijen-sangrai"],
  ["toauge", "taoge"],
  ["toge", "taoge"],
  ["tauge", "taoge"],
  ["sawi ijo", "sawi-hijau"],
  ["sawi sayur", "sawi-hijau"],
  ["daun sawi", "sawi-hijau"],
  ["sawi", "sawi-hijau"],
  ["lombok besar", "cabai-merah-keriting"],
  ["lombok", "cabai-merah-keriting"],
  ["cengek domba", "cabai-rawit-merah"],
  ["cengek", "cabai-rawit-merah"],
  ["madu", "madu"],
  ["mayo", "mayones"],
  ["mayonaise", "mayones"],
  ["mayonnaise", "mayones"],
  ["butter unsalted", "mentega"],
  ["butter", "mentega"],
  ["mentega tawar", "mentega"],
  ["baking powder", "baking-powder"],
  ["baking soda", "soda-kue"],
  ["beking powder", "baking-powder"],
  ["visin", "baking-powder"],
  ["tepung bumbu serbaguna", "tepung-bumbu"],
  ["tepung bumbu", "tepung-bumbu"],
  ["tepung serbaguna", "tepung-bumbu"],
  ["tepung mendoan", "tepung-bumbu"],
  ["tepung trigu", "tepung-terigu"],
  ["trigu", "tepung-terigu"],
  ["bumbu kare", "bumbu-kari-instan"],
  ["kare instan", "bumbu-kari-instan"],
  ["bumbu kari", "bumbu-kari-instan"],
  ["bumbu gulai", "bumbu-gulai-instan"],
  ["gulai instan", "bumbu-gulai-instan"],
  ["royko", "kaldu-bubuk"],
  ["penyadap", "kaldu-bubuk"],
  ["sambel", "sambal-siap-pakai"],
  ["spageti", "pasta-spaghetti"],
  ["spaghetti", "pasta-spaghetti"],
  ["pasta spaghetti", "pasta-spaghetti"],
  ["mie sedap", "mi-instan"],
  ["mi sedap", "mi-instan"],
  ["mie instan", "mi-instan"],
  ["mi instan", "mi-instan"],
  ["indomie", "mi-instan"],
  ["sarimi", "mi-instan"],
  ["mie basah", "mie-telur"],
  ["mi basah", "mie-telur"],
  ["mie", "mie-telur"],
  ["mi", "mie-telur"],
  ["kulit lumpia", "kulit-lumpia"],
  ["lumpia", "kulit-lumpia"],
  ["putren", "jagung-manis"],
  ["baby corn", "jagung-manis"],
  ["bunga pekak", "bunga-lawang"],
  ["pekak", "bunga-lawang"],
  ["safron", "saffron"],
  ["za'faron", "saffron"],
  ["zafaron", "saffron"],
  ["raisins", "kismis"],
  ["raisin", "kismis"],
  ["cinnamon bubuk", "kayu-manis"],
  ["kayu manis bubuk", "kayu-manis"],
  ["cinnamon", "kayu-manis"],
  ["italian herbs", "oregano-kering"],
  ["italian herb", "oregano-kering"],
  ["mixed herbs", "oregano-kering"],
  ["himalayan salt", "garam"],
  ["sea salt", "garam"],
  ["garam himalaya", "garam"],
  ["vco", "minyak-kelapa"],
  ["virgin coconut oil", "minyak-kelapa"],
  ["diabetasol", "gula-diabetasol"],
  ["gula diabetasol", "gula-diabetasol"],
  ["salmon fillet", "ikan-salmon"],
  ["ikan salmon", "ikan-salmon"],
  ["salmon", "ikan-salmon"],
  ["ikan mahi mahi", "ikan-mahi-mahi"],
  ["mahi mahi", "ikan-mahi-mahi"],
  ["mahi-mahi", "ikan-mahi-mahi"],
  ["ikan asin gabus", "ikan-asin-gabus"],
  ["asin gabus", "ikan-asin-gabus"],
  ["gabus", "ikan-asin-gabus"],
  ["smoked beef", "smoked-beef"],
  ["smooked beef", "smoked-beef"],
  ["smoke beef", "smoked-beef"],
  ["daging cincang", "daging-sapi-giling"],
  ["daging giling", "daging-sapi-giling"],
  ["bawang mereh", "bawang-merah"],
  ["daging sapu giling", "daging-sapi-giling"],
  ["urat sapi", "daging-sapi-slice"],
  ["urat", "daging-sapi-slice"],
  ["buah nanas", "nanas"],
  ["nanas parut", "nanas"],
  ["irisan almond", "kacang-almond"],
  ["kacang almond", "kacang-almond"],
  ["almond", "kacang-almond"],
  ["kacang goreng", "kacang-tanah-kupas"],
  ["kacang kedelai", "kacang-kedelai"],
  ["kedelai", "kacang-kedelai"],
  ["salad sayur", "selada"],
  ["sayur salad", "selada"],
  ["yogurt plain", "yogurt-plain"],
  ["kefir", "yogurt-plain"],
  ["yogurt", "yogurt-plain"],
  ["lokio", "lokio"],
  ["temu kunci", "temu-kunci"],
  ["daun basil", "daun-basil"],
  ["basil", "daun-basil"],
  ["kaldu bubuk", "kaldu-bubuk"],
  ["kaldu ayam", "kaldu-bubuk"],
  ["kaldu sapi", "kaldu-bubuk"],
  ["kaldu jamur", "kaldu-bubuk"],
  ["kaldu", "kaldu-bubuk"],
  ["royco", "kaldu-bubuk"],
  ["masako", "kaldu-bubuk"],
  ["penyedap rasa", "kaldu-bubuk"],
  ["penyedap", "kaldu-bubuk"],
  ["bawang goreng", "bawang-goreng"],
  ["bawang merah goreng", "bawang-goreng"],
  ["bawang putih goreng", "bawang-goreng"],
  ["minyak samin", "minyak-samin"],
  ["saori", "saus-teriyaki-sachet"],
  ["sambal", "sambal-siap-pakai"],
  ["emping melinjo", "emping-melinjo"],
  ["emping", "emping-melinjo"],
  ["kismis", "kismis"],
  ["adas manis", "adas-manis"],
  ["adas", "adas-manis"],
  ["kerupuk", "kerupuk"],
  ["krupuk", "kerupuk"],
  ["kacang mede", "kacang-mete"],
  ["kacang mete", "kacang-mete"],
  ["kluwek", "kluwek"],
  ["keluak", "kluwek"],
  ["ebi", "ebi-kering"],
  ["rebon", "ebi-kering"],
  ["bengkuang", "bengkuang"],
  ["bangkuang", "bengkuang"],
  ["kulit pangsit", "kulit-pangsit"],
  ["pangsit", "kulit-pangsit"],
  ["puff pastry", "puff-pastry"],
  ["kulit puff", "puff-pastry"],
  ["ragi instan", "ragi-instan"],
  ["ragi", "ragi-instan"],
  ["fermipan", "ragi-instan"],
  ["st fermipan", "ragi-instan"],
  ["tepung aci", "tepung-tapioka"],
  ["aci", "tepung-tapioka"],
  ["tepung sajiku", "tepung-bumbu"],
  ["tepung kobe", "tepung-bumbu"],
  ["tepung sasa", "tepung-bumbu"],
  ["tepung kriuk", "tepung-bumbu"],
  ["tepung kentaki", "tepung-bumbu"],
  ["kentucky", "tepung-bumbu"],
  ["tepung cakra", "tepung-terigu"],
  ["tepung segitiga", "tepung-terigu"],
  ["daun krmangi", "daun-kemangi"],
  ["bawang prey", "daun-bawang"],
  ["bawang prei", "daun-bawang"],
  ["tepung protein tinggi", "tepung-terigu"],
  ["oregano", "oregano-kering"],
  ["parsley", "parsley-kering"],
  ["peterseli", "parsley-kering"],
  ["daun mint", "daun-mint"],
  ["mint", "daun-mint"],
  ["saffron", "saffron"],
  ["saus bolognese", "saus-bolognese"],
  ["saos bolognese", "saus-bolognese"],
  ["bolognese", "saus-bolognese"],
  ["saus barbeque", "saus-barbeque"],
  ["saus bbq", "saus-barbeque"],
  ["barbeque", "saus-barbeque"],
  ["saus keju", "saus-keju"],
  ["cheese sauce", "saus-keju"],
  ["olive oil", "minyak-zaitun"],
  ["minyak zaitun", "minyak-zaitun"],
  ["bumbu pecel", "bumbu-pecel"],
  ["bumbu rendang", "bumbu-rendang-instan"],
  ["bumbu nasi goreng", "bumbu-nasi-goreng-instan"],
  ["tepung sagu", "tepung-tapioka"],
  ["sagu tani", "tepung-tapioka"],
  ["sagu", "tepung-tapioka"],
  ["maisena", "maizena"],
  ["bread crumb", "tepung-panir"],
  ["tepung roti", "tepung-panir"],
  ["tepung panir", "tepung-panir"],
  ["ladaku", "lada-hitam-bubuk"],
  ["tumbar", "ketumbar-bubuk"],
  ["sledri", "seledri"],
  ["sledry", "seledri"],
  ["bombay", "bawang-bombay"],
  ["bw putih", "bawang-putih"],
  ["bw merah", "bawang-merah"],
  ["cebe", "cabai-merah-keriting"],
  ["klapa", "kelapa-parut"],
  ["trasi", "terasi-udang-sachet"],
  ["asem", "asam-jawa"],
  ["salam", "daun-jeruk-salam"],
  ["lengkoas", "lengkuas"],
  ["gula aren", "gula-jawa"],
  ["gula kelapa", "gula-jawa"],
  ["gula halus", "gula-pasir"],
  ["saus", "saus-tomat-botol"],
  ["saos", "saus-tomat-botol"],
  ["bawang merah", "bawang-merah"],
  ["bawang putih", "bawang-putih"],
  ["bawang bombay", "bawang-bombay"],
  ["bawang bombai", "bawang-bombay"],
  ["bawang prei", "daun-bawang"],
  ["bawang daun", "daun-bawang"],
  ["daun bawang", "daun-bawang"],
  ["daun jeruk", "daun-jeruk-salam"],
  ["daun salam", "daun-jeruk-salam"],
  ["daun kunyit", "daun-kunyit"],
  ["daun pandan", "daun-pandan"],
  ["daun kemangi", "daun-kemangi"],
  ["daun singkong", "daun-singkong"],
  ["kemangi", "daun-kemangi"],
  ["seledri", "seledri"],
  ["sereh", "serai"],
  ["serai", "serai"],
  ["jahe", "jahe"],
  ["kunyit", "kunyit"],
  ["lengkuas", "lengkuas"],
  ["laos", "lengkuas"],
  ["kencur", "kencur"],
  ["kemiri", "kemiri"],
  ["cengkeh", "cengkeh"],
  ["pala", "pala-bubuk"],
  ["jinten", "jinten"],
  ["jintan", "jinten"],
  ["kayu manis", "kayu-manis"],
  ["kayumanis", "kayu-manis"],
  ["kapulaga", "kapulaga"],
  ["bunga lawang", "bunga-lawang"],
  ["lawang", "bunga-lawang"],
  ["asam jawa", "asam-jawa"],
  ["asam", "asam-jawa"],
  ["ketumbar", "ketumbar-bubuk"],
  ["lada hitam", "lada-hitam-bubuk"],
  ["lada", "lada-hitam-bubuk"],
  ["merica", "lada-hitam-bubuk"],
  ["cabai rawit", "cabai-rawit-merah"],
  ["cabe rawit", "cabai-rawit-merah"],
  ["cabe kecil", "cabai-rawit-merah"],
  ["cabai kecil", "cabai-rawit-merah"],
  ["cabe kriting", "cabai-merah-keriting"],
  ["cabai kriting", "cabai-merah-keriting"],
  ["rawit", "cabai-rawit-merah"],
  ["cabai hijau", "cabai-hijau"],
  ["cabe hijau", "cabai-hijau"],
  ["cabe ijo", "cabai-hijau"],
  ["cabai merah", "cabai-merah-keriting"],
  ["cabe merah", "cabai-merah-keriting"],
  ["cabai", "cabai-merah-keriting"],
  ["cabe", "cabai-merah-keriting"],
  ["gado gado", "kacang-tanah-kupas"],
  ["kacang tanah", "kacang-tanah-kupas"],
  ["kacang panjang", "kacang-panjang"],
  ["kacang pangjang", "kacang-panjang"],
  ["kacang merah", "kacang-merah-kaleng"],
  ["kacang hijau", "kacang-hijau"],
  ["udang", "udang-segar"],
  ["cumi", "cumi-cumi"],
  ["sotong", "cumi-cumi"],
  ["kerang", "kerang"],
  ["ikan nila", "ikan-nila"],
  ["ikan kembung", "ikan-kembung"],
  ["ikan lele", "ikan-lele-segar"],
  ["lele", "ikan-lele-segar"],
  ["ikan bandeng", "ikan-bandeng"],
  ["bandeng", "ikan-bandeng"],
  ["ikan mujair", "ikan-mujair"],
  ["mujair", "ikan-mujair"],
  ["ikan gurame", "ikan-gurame"],
  ["gurame", "ikan-gurame"],
  ["ikan patin", "ikan-patin"],
  ["patin", "ikan-patin"],
  ["ikan tuna", "ikan-tuna-segar"],
  ["tuna", "ikan-tuna-segar"],
  ["ikan kakap", "ikan-kakap"],
  ["kakap", "ikan-kakap"],
  ["ikan dori", "ikan-dori"],
  ["dori", "ikan-dori"],
  ["ikan tongkol", "ikan-tongkol-pindang"],
  ["tongkol", "ikan-tongkol-pindang"],
  ["pindang", "ikan-tongkol-pindang"],
  ["ikan tenggiri", "ikan-tenggiri"],
  ["tenggiri", "ikan-tenggiri"],
  ["teri", "teri-medan"],
  ["sarden", "sarden-kaleng"],
  ["daging sapi giling", "daging-sapi-giling"],
  ["daging sapi cincang", "daging-sapi-giling"],
  ["sapi giling", "daging-sapi-giling"],
  ["daging sapi", "daging-sapi-slice"],
  ["sapi slice", "daging-sapi-slice"],
  ["sapi", "daging-sapi-slice"],
  ["daging kambing", "daging-kambing"],
  ["kambing", "daging-kambing"],
  ["kikil sapi", "kikil-sapi"],
  ["kikil", "kikil-sapi"],
  ["iga sapi", "iga-sapi"],
  ["tetelan", "tetelan-sapi"],
  ["iga kambing", "iga-kambing"],
  ["ati ampela", "ati-ampela"],
  ["ati", "ati-ampela"],
  ["bakso", "bakso-sapi"],
  ["kornet", "kornet-sapi"],
  ["sosis", "sosis-ayam-siap-masak"],
  ["daging ayam", "daging-ayam-ras"],
  ["ayam", "daging-ayam-ras"],
  ["telur puyuh", "telur-puyuh"],
  ["telur ayam", "telur-ayam-ras"],
  ["telur", "telur-ayam-ras"],
  ["telor", "telur-ayam-ras"],
  ["tahu putih", "tahu-putih"],
  ["tahu", "tahu-putih"],
  ["tempe", "tempe-papan"],
  ["kentang", "kentang"],
  ["wortel", "wortel"],
  ["tomat", "tomat-merah"],
  ["timun", "timun-segar"],
  ["mentimun", "timun-segar"],
  ["terong", "terong"],
  ["terung", "terong"],
  ["labu siam", "labu-siam"],
  ["jipang", "labu-siam"],
  ["kol", "kol"],
  ["kubis", "kol"],
  ["sawi hijau", "sawi-hijau"],
  ["caisim", "sawi-hijau"],
  ["sawi putih", "sawi-putih"],
  ["pakcoy", "pakcoy"],
  ["pak coy", "pakcoy"],
  ["pokcoy", "pakcoy"],
  ["bayam", "bayam"],
  ["kangkung", "kangkung"],
  ["buncis", "buncis"],
  ["taoge", "taoge"],
  ["toge", "taoge"],
  ["jagung", "jagung-manis"],
  ["kembang kol", "kembang-kol"],
  ["bunga kol", "kembang-kol"],
  ["brokoli", "brokoli"],
  ["nangka muda", "nangka-muda"],
  ["gori", "nangka-muda"],
  ["jengkol", "jengkol"],
  ["petai", "petai"],
  ["pete", "petai"],
  ["jamur kuping", "jamur-kuping"],
  ["jamur tiram", "jamur-tiram"],
  ["jamur", "jamur-tiram"],
  ["petis udang", "petis-udang"],
  ["petis", "petis-udang"],
  ["pare", "pare"],
  ["belimbing wuluh", "belimbing-wuluh"],
  ["belimbing", "belimbing-wuluh"],
  ["tauco", "tauco"],
  ["jeruk nipis", "jeruk-nipis"],
  ["jeruk limau", "jeruk-nipis"],
  ["jeruk limo", "jeruk-nipis"],
  ["jeruk", "jeruk-nipis"],
  ["air kelapa", "air-kelapa"],
  ["kelapa parut", "kelapa-parut"],
  ["kelapa", "kelapa-parut"],
  ["margarin", "margarin"],
  ["margarine", "margarin"],
  ["mentega", "mentega"],
  ["santan kara", "santan-instan"],
  ["santan instan", "santan-instan"],
  ["santan", "santan-uht"],
  ["saus tiram", "saus-tiram-sachet"],
  ["saos tiram", "saus-tiram-sachet"],
  ["saus teriyaki", "saus-teriyaki-sachet"],
  ["saos teriyaki", "saus-teriyaki-sachet"],
  ["teriyaki", "saus-teriyaki-sachet"],
  ["saus tomat", "saus-tomat-botol"],
  ["saos tomat", "saus-tomat-botol"],
  ["saus sambal", "saus-sambal-botol"],
  ["saos sambal", "saus-sambal-botol"],
  ["terasi", "terasi-udang-sachet"],
  ["kecap inggris", "saus-worcester"],
  ["kecap ikan", "saus-ikan"],
  ["saus inggris", "saus-worcester"],
  ["saus worcester", "saus-worcester"],
  ["kecap manis", "kecap-manis"],
  ["kecap asin", "kecap-asing"],
  ["kecap", "kecap-manis"],
  ["bumbu kari", "bumbu-kari-instan"],
  ["bubuk kari", "bumbu-kari-instan"],
  ["bumbu ungkep", "bumbu-instan-ungkep"],
  ["minyak wijen", "minyak-wijen"],
  ["minyak goreng", "minyak-goreng-minyakita"],
  ["minyak sayur", "minyak-goreng-minyakita"],
  ["minyak", "minyak-goreng-minyakita"],
  ["gula merah", "gula-jawa"],
  ["gula jawa", "gula-jawa"],
  ["gula pasir", "gula-pasir"],
  ["gula", "gula-pasir"],
  ["tepung terigu", "tepung-terigu"],
  ["terigu", "tepung-terigu"],
  ["tepung beras", "tepung-beras"],
  ["tepung ketan", "tepung-ketan"],
  ["tepung tapioka", "tepung-tapioka"],
  ["tapioka", "tepung-tapioka"],
  ["kanji", "tepung-tapioka"],
  ["maizena", "maizena"],
  ["meizena", "maizena"],
  ["tepung roti", "tepung-panir"],
  ["tepung panir", "tepung-panir"],
  ["cuka", "cuka-masak"],
  ["susu kental manis", "susu-kental-manis"],
  ["susu kental", "susu-kental-manis"],
  ["susu bubuk", "susu-bubuk"],
  ["milk powder", "susu-bubuk"],
  ["susu uht", "susu-uht"],
  ["susu", "susu-uht"],
  ["keju cheddar", "keju-cheddar"],
  ["keju mozzarella", "keju-mozzarella"],
  ["keju", "keju-cheddar"],
  ["paprika merah", "paprika-merah"],
  ["paprika hijau", "paprika-hijau"],
  ["paprika", "paprika-merah"],
  ["selada", "selada"],
  ["wijen", "wijen-sangrai"],
  ["roti tawar", "roti-tawar"],
  ["roti", "roti-tawar"],
  ["spaghetti", "pasta-spaghetti"],
  ["pasta", "pasta-spaghetti"],
  ["makaroni", "makaroni"],
  ["cooking cream", "krim-masak"],
  ["cream", "krim-masak"],
  ["chili flakes", "cabai-bubuk"],
  ["boncabe", "cabai-bubuk"],
  ["cabai bubuk", "cabai-bubuk"],
  ["cabe bubuk", "cabai-bubuk"],
  ["lasagna", "pasta-lasagna"],
  ["lasagne", "pasta-lasagna"],
  ["tortilla wrap", "tortilla-wrap"],
  ["tortilla", "tortilla-wrap"],
  ["vanila", "vanili"],
  ["vanilla", "vanili"],
  ["tepung instan serbaguna", "tepung-bumbu"],
  ["tepung instan", "tepung-bumbu"],
  ["tepung goreng ayam serbaguna", "tepung-bumbu"],
  ["tepung goreng", "tepung-bumbu"],
  ["tepung kanji", "tepung-tapioka"],
  ["bawal laut hitam", "ikan-bawal-laut"],
  ["bawal laut putih", "ikan-bawal-laut"],
  ["bawal laut", "ikan-bawal-laut"],
  ["bawal", "ikan-bawal-laut"],
  ["kacang", "kacang-tanah-kupas"],
  ["tepung", "tepung-terigu"],
  ["minyak kelapa", "minyak-kelapa"],
  ["ikan gabus", "ikan-asin-gabus"],
  ["ikan gurami", "ikan-gurame"],
  ["gurami", "ikan-gurame"],
  ["sayur slada", "selada"],
  ["slada", "selada"],
  ["himalayan salt dan merica", "lada-hitam-bubuk"],
  ["himalayan salt and pepper", "lada-hitam-bubuk"],
  ["salt and pepper", "lada-hitam-bubuk"],
  ["jus apel", "jus-apel"],
  ["apple juice", "jus-apel"],
  ["ground cumin", "jinten"],
  ["cumin", "jinten"],
  ["jintan bubuk", "jinten"],
  ["sweet paprika", "paprika-merah"],
  ["paprika bubuk", "paprika-merah"],
  ["dried oregano", "oregano-kering"],
  ["oregano kering", "oregano-kering"],
  ["sour cream", "krim-masak"],
  ["heavy cream", "krim-masak"],
  ["double cream", "krim-masak"],
  ["corn tortillas", "tortilla-wrap"],
  ["corn tortilla", "tortilla-wrap"],
  ["flour tortillas", "tortilla-wrap"],
  ["tortillas", "tortilla-wrap"],
  ["black pepper", "lada-hitam-bubuk"],
  ["white pepper", "lada-hitam-bubuk"],
  ["pepper", "lada-hitam-bubuk"],
  ["cheddar cheese", "keju-cheddar"],
  ["parmesan cheese", "keju-cheddar"],
  ["parmesan", "keju-cheddar"],
  ["mozzarella cheese", "keju-mozzarella"],
  ["mozzarella", "keju-mozzarella"],
  ["soy sauce", "kecap-asing"],
  ["oyster sauce", "saus-tiram-sachet"],
  ["sesame oil", "minyak-wijen"],
  ["honey", "madu"],
  ["cornstarch", "maizena"],
  ["corn starch", "maizena"],
  ["brown sugar", "gula-jawa"],
  ["granulated sugar", "gula-pasir"],
  ["sugar", "gula-pasir"],
  ["salt", "garam"],
  ["water", "air"],
  ["garlic", "bawang-putih"],
  ["ginger", "jahe"],
  ["red onion", "bawang-merah"],
  ["onion", "bawang-bombay"],
  ["scallion", "daun-bawang"],
  ["spring onion", "daun-bawang"],
  ["cilantro", "daun-kemangi"],
  ["lime", "jeruk-nipis"],
  ["lemon", "jeruk-nipis"],
  ["tomato", "tomat-merah"],
  ["potato", "kentang"],
  ["carrot", "wortel"],
  ["chicken", "daging-ayam-ras"],
  ["beef", "daging-sapi-slice"],
  ["shrimp", "udang-segar"],
  ["egg", "telur-ayam-ras"],
  ["rice", "beras-medium"],
  ["noodles", "mie-telur"],
  ["flour", "tepung-terigu"],
  ["milk", "susu-uht"],
  ["cheese", "keju-cheddar"],
  ["yogurt", "yogurt-plain"],
  ["mayonnaise", "mayones"],
  ["tomato sauce", "saus-tomat-botol"],
  ["worcestershire sauce", "saus-worcester"],
  ["vinegar", "cuka-masak"],
  ["bell pepper", "paprika-merah"],
  ["mushroom", "jamur-tiram"],
  ["spinach", "bayam"],
  ["cabbage", "kol"],
  ["bean sprouts", "taoge"],
  ["peanut", "kacang-tanah-kupas"],
  ["cashew", "kacang-mete"],
  ["bwg merah", "bawang-merah"],
  ["bwg putih", "bawang-putih"],
  ["bawang merah iris", "bawang-merah"],
  ["bawang putih iris", "bawang-putih"],
  ["lobak putih", "lobak"],
  ["lobak", "lobak"],
  ["arak masak", "mirin"],
  ["mirin", "mirin"],
  ["kecap bango", "kecap-manis"],
  ["kecap abc", "kecap-manis"],
  ["mie telur", "mie-telur"],
  ["mi telur", "mie-telur"],
  ["bihun", "bihun"],
  ["soun", "bihun"],
  ["soon", "bihun"],
  ["beras", "beras-medium"],
  ["nasi", "beras-medium"],
];

const ALIASES = ALIAS_ENTRIES.map(([pattern, slug]) => ({
  pattern: normalizeName(pattern),
  slug,
})).sort((a, b) => b.pattern.length - a.pattern.length);

const STRONG_MINOR = [
  "garam",
  "air",
  "micin",
  "msg",
  "bumbu halus",
  "bumbu pelengkap",
  "bumbu racik",
  "bumbu instan",
  "bumbu dasar",
  "bahan",
  "pelengkap",
  "daun pisang",
  "buang tulang",
  "buang biji",
  "untuk menumis",
  "pewarna makanan",
  "pewarna",
  "mix spicy",
  "areng",
  "arang",
  "aluminium foil",
  "alumunium foil",
  "plastik",
  "tusuk",
  "lidi",
  "es batu",
  "cakwe",
  "perkedel",
  "lontong",
  "ketupat",
  "acar",
  "marinasi",
  "bumbu utuh",
  "bumbu tumis",
  "bumbu perendam",
  "bumbu tepung",
  "bumbu yang dihaluskan",
  "potong bumbu",
  "campur jd satu",
  "campur jadi satu",
  "cinta dan sayang",
  "ice box",
  "napkin",
  "alumunium foil",
  "aluminium foil",
  "kantong teh",
  "teh celup",
  "garnish",
  "batu es",
];

const DESCRIPTOR_RE =
  /^(potong|geprek|geprek|iris|cincang|halus|haluskan|kupas|bersih|matang|sangrai|memarkan|serong|tipis|dadu|kocok|lepas|pelengkap|bumbu|secukupnya|sesuai|optional|toping|topping|hiasan|larutan|fillet|daging bagian|bagian|potongan|utuh|siap|rebus|goreng|kukus|tumis)\b/;

const TITLE_STOP = new Set([
  "resep",
  "masakan",
  "khas",
  "dan",
  "with",
  "the",
  "kos",
  "ala",
  "rumahan",
  "sederhana",
  "praktis",
  "simple",
  "spesial",
  "enak",
  "gurih",
  "dapur",
  "ibu",
  "mama",
  "bunda",
  "untuk",
  "buat",
  "sehari",
  "hari",
  "hidangan",
  "menu",
  "oleh",
  "by",
]);

const TITLE_SYNONYMS: Record<string, string> = {
  sapi: "daging",
  daging: "daging",
  ayam: "ayam",
  telor: "telur",
  cabe: "cabai",
  saos: "saus",
  mie: "mi",
  bakmi: "mi",
  gorèng: "goreng",
};

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u00e0-\u00e5]/g, "a")
    .replace(/[\u00e8-\u00eb]/g, "e")
    .replace(/[\u00ec-\u00ef]/g, "i")
    .replace(/[\u00f2-\u00f6]/g, "o")
    .replace(/[\u00f9-\u00fc]/g, "u")
    .replace(/&/g, " dan ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^fresh\s+/, "");
}

function titleKey(raw: string): string {
  const tokens = normalizeName(raw)
    .split(" ")
    .filter((w) => w && !TITLE_STOP.has(w))
    .map((w) => TITLE_SYNONYMS[w] ?? w);
  return Array.from(new Set(tokens)).sort().join(" ");
}

function slugify(raw: string): string {
  return normalizeName(raw)
    .replace(/\s+/g, "-")
    .slice(0, 55)
    .replace(/-+$/g, "");
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ")
    .replace(/\s*#.*$/, "")
    .replace(/\([^)]*(?:\bPR[_\s-]|recook|ketopad)[^)]*\)/gi, " ")
    .replace(/[-–]\s*recook\b.*$/i, " ")
    .replace(/\s*[-–]\s*keto\s*$/i, "")
    .replace(/\.{2,}/g, " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\(\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*[-|:,.]\s*$/, "")
    .trim();
}

function sourceUrl(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("http")) return value;
  if (value.startsWith("/")) return `https://cookpad.com${value}`;
  return "";
}

function normalizeUrl(url: string): string {
  return url
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/+$/, "");
}

function parseNumber(raw: string): number {
  const cleaned = raw
    .replace(/[\u00b9\u00bd\u00bc\u00be\u2153\u2154\u215b]/g, (c) => {
      const map: Record<string, string> = {
        "\u00b9": "1",
        "\u00bd": "1/2",
        "\u00bc": "1/4",
        "\u00be": "3/4",
        "\u2153": "1/3",
        "\u2154": "2/3",
        "\u215b": "1/8",
      };
      return map[c] ?? c;
    })
    .replace(/,/g, ".");
  if (cleaned.includes("/")) {
    const [a, b] = cleaned.split("/");
    const num = Number(a);
    const den = Number(b);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }
  if (/^\d{1,3}(?:\.\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, ""));
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function parseEntry(raw: string): ParsedEntry | null {
  let text = raw
    .replace(/\u00a0/g, " ")
    .replace(/[\u2022\u25cf\u2023\u00b7]/g, " ")
    .replace(/^\s*[-*+]\s*/, "")
    .replace(/^\s*\u00b1\s*/, "")
    .trim();
  if (!text || text.endsWith(":")) return null;

  text = text
    .replace(/(^|\s)\u00b9\s*\/\s*(\d+)/g, (_, pre, den) => `${pre}1/${den}`)
    .replace(/(^|\s)(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (_, pre, whole, a, b) => {
      const value = Number(whole) + Number(a) / Number(b);
      return `${pre}${value}`;
    })
    .replace(/(^|\s)(\d+)\s*\/\s*(\d+)(?=\s|$)/g, (_, pre, a, b) => {
      const value = Number(a) / Number(b);
      return `${pre}${value}`;
    });

  if (/^(secukupnya|sesuai selera|sckpnya|cukup|kurang lebih|kira kira|sk)\b/i.test(text)) {
    const name = text
      .replace(
        /^(secukupnya|sesuai selera|sckpnya|cukup|kurang lebih|kira kira|sk)\s*(dari|untuk|akan|bahan)?\s*/i,
        ""
      )
      .replace(/^(dari|untuk)\s+/i, "")
      .trim();
    return { quantity: 0, unit: "", name };
  }

  const match = text.match(
    /^(\u00bd|\u00bc|\u00be|\u2153|\u2154|\u215b|\d+(?:[.,]\d+)?)\s*(?:(?:-|s\/d|sampai)\s*(\d+(?:[.,]\d+)?))?\s*(.*)$/
  );
  if (!match) {
    return { quantity: 0, unit: "", name: text };
  }

  let quantity = parseNumber(match[1]);
  const upper = match[2] ? parseNumber(match[2]) : NaN;
  if (Number.isFinite(upper)) quantity = (quantity + upper) / 2;
  if (!Number.isFinite(quantity)) quantity = 0;

  let tail = match[3].trim();
  tail = tail
    .replace(/^sendok\s+makan\b/i, "sdm")
    .replace(/^sendok\s+teh\b/i, "sdt");
  if (!tail) return null;

  const tokens = tail.split(/\s+/);
  const first = tokens[0].replace(/\./g, "").toLowerCase();
  const knownUnit = normalizeUnit(first);
  if (knownUnit) {
    const name = tokens.slice(1).join(" ").trim();
    if (!name) return { quantity: 0, unit: "", name: tail };
    return { quantity, unit: knownUnit, name };
  }
  return { quantity, unit: "", name: tail };
}

function normalizeUnit(token: string): string {
  const map: Record<string, string> = {
    sdm: "sdm",
    sendok: "sdm",
    tbsp: "sdm",
    tablespoon: "sdm",
    tablespoons: "sdm",
    tsp: "sdt",
    teaspoon: "sdt",
    teaspoons: "sdt",
    clove: "siung",
    cloves: "siung",
    cups: "cup",
    c: "cup",
    "sendokmakan": "sdm",
    sdt: "sdt",
    "sendokteh": "sdt",
    gelas: "gelas",
    cup: "cup",
    ml: "ml",
    mili: "ml",
    mililiter: "ml",
    cc: "ml",
    liter: "liter",
    ltr: "liter",
    l: "liter",
    kg: "kg",
    kilogram: "kg",
    ons: "ons",
    gr: "gram",
    grm: "gram",
    g: "gram",
    gram: "gram",
    butir: "butir",
    btr: "butir",
    btrnya: "butir",
    siung: "siung",
    buah: "buah",
    bh: "buah",
    bj: "biji",
    biji: "biji",
    ekor: "ekor",
    ikat: "ikat",
    lembar: "lembar",
    lbr: "lembar",
    lmbr: "lembar",
    helai: "lembar",
    batang: "batang",
    btg: "batang",
    ruas: "ruas",
    cm: "cm",
    papan: "papan",
    bungkus: "bungkus",
    bks: "bungkus",
    pack: "pack",
    pak: "pack",
    pcs: "pcs",
    sachet: "sachet",
    sac: "sachet",
    kaleng: "kaleng",
    potong: "potong",
    potongan: "potong",
    keping: "keping",
    tangkai: "tangkai",
    kuntum: "kuntum",
    bonggol: "bonggol",
    blok: "blok",
    jari: "jari",
    piring: "piring",
    kotak: "kotak",
    gelasnya: "gelas",
  };
  return map[token] ?? "";
}

function resolveSlug(name: string, category: string): string | null {
  const n = normalizeName(name);
  if (!n) return null;

  if (/\bdaging\b/.test(n) && !/sapi|kambing|ayam|giling|slice|cincang/.test(n)) {
    if (category === "ayam") return "daging-ayam-ras";
    if (category === "kambing") return "daging-kambing";
    return "daging-sapi-slice";
  }
  if (/^ikan( segar| fillet| filet)?$/.test(n)) {
    return "ikan-nila";
  }
  if (/\bsantan\b/.test(n)) {
    return /instan|kara|bubuk/.test(n) ? "santan-instan" : "santan-uht";
  }

  const padded = ` ${n} `;
  for (const alias of ALIASES) {
    if (padded.includes(` ${alias.pattern} `)) {
      return alias.slug;
    }
  }
  return null;
}

function isStrongMinor(name: string): boolean {
  const n = normalizeName(name);
  if (!n) return true;
  if (/(^|\s)(saus|saos) sambal/.test(n)) return false;
  if (/^air\b/.test(n)) {
    return !/^air\s+(asam|asem|jeruk|kelapa|kaldu|perasan)\b/.test(n);
  }
  return STRONG_MINOR.some((phrase) => n.includes(normalizeName(phrase)));
}

function isWeakMinor(name: string): boolean {
  const n = normalizeName(name);
  if (!n) return true;
  return (
    n === "bumbu" ||
    n === "bahan" ||
    n === "pelengkap" ||
    n.startsWith("bumbu halus") ||
    n.startsWith("bumbu pelengkap") ||
    n.startsWith("bahan pelengkap") ||
    DESCRIPTOR_RE.test(n)
  );
}

const NOTE_RE =
  /\b(untuk|sebagai|bisa|jika|kalau|atau|sesuai|secukupnya|optional|opsional|toping|topping|hiasan|isian|olesan|taburan|campuran|pengganti|merk|merek|aku|saya|biar|jangan|sampai|secukup|kira|kurang|lebih|sisa|bekas|kemasan|plastik|tusuk|lidi|alat|bahan|pelengkap|baca|caption|blubend|disesuaikan|beli|jadi)\b/;

const FOOD_RE =
  /ikan|daging|ayam|sapi|kambing|udang|cumi|kerang|telur|tahu|tempe|tepung|beras|nasi|mie|mi|bihun|pasta|makaroni|roti|gula|garam|kaldu|saus|saos|sambal|kecap|minyak|santan|susu|keju|mentega|margarin|madu|kacang|bawang|cabai|cabe|daun|bunga|buah|biji|sayur|kol|sawi|wortel|kentang|tomat|terong|timun|labu|jagung|buncis|taoge|pare|jamur|puff|pastry|pangsit|kerupuk|emping|kismis|ragi|oregano|parsley|mint|saffron|kluwek|ebi|rebon|bangkuang|bengkuang|adas|jinten|pala|cengkeh|kayu|kapulaga|kemiri|ketumbar|lada|merica|jahe|kunyit|lengkuas|serai|jeruk|asam|tauco|terasi|sirup|cuka|yogurt|krim|wijen|kelapa|nangka|singkong|ubi|pisang|nanas|alpukat|mangga|melon|semangka|apel|anggur|jengkol|petai|sagu|maizena|tapioka|terigu|beras|ketan|bawang|seledri|pandan|kemangi|timun|brokoli|bayam|kangkung|sawi|oyong|gambas|bit|kacang|kedelai|tempe|oncom|miso|nori|rumput laut|salmon|almond|lokio|temu kunci|basil|gabus|gurami|mahi|putren|baking|soda|vanili|kayu manis|yogurt|kefir|smoked|sosis|daging|makaroni|lasagna|tortilla|kentang|lobak|mirin/;

function looksLikeFood(name: string): boolean {
  return FOOD_RE.test(normalizeName(name));
}

function directSlugName(name: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, " ")
    .replace(/,.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return normalizeName(cleaned).replace(/\s+/g, "-");
}

const AUTO_STRIP_RE =
  /\b(potong|potongan|iris|irisan|cincang|parut|geprek|memarkan|kupas|rebus|kukus|goreng|sangrai|halus|haluskan|utuh|matang|mentah|beku|fillet|filet|kering|ukuran|sedang|besar|kecil|siap|pakai|beli|jadi|peres|sisir|serut|beberapa)\b/gi;
const AUTO_UNIT_PREFIX_RE =
  /^(segenggam|genggam|sejumput|sckupnya|secukupnya|sedikit|sdikit|secukup|sdt|sdm|gram|gr|ml|liter|buah|butir|siung|lembar|batang|ruas|bungkus|pack|sachet|ekor|ikat)\s+/i;
const AUTO_VERB_RE =
  /\b(makan|campur|aduk|masak|sajikan|baca|caption|senang|cinta|sayang|hias|tabur|oles|isi|isian|balur|lumuri|rendam|marinasi|simpan|bahan|pelengkap|toping|topping|garnish|foil|napkin|plastik|tusuk|lidi|kotak|box|kantong|teh|celup)\b/;

export function cleanAutoName(name: string): string {
  let cleaned = name
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(beli jadi|siap pakai|optional|opsional|sesuai selera|secukupnya)\b/gi, " ")
    .replace(/,.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  cleaned = cleaned.replace(AUTO_UNIT_PREFIX_RE, "").replace(/\s+/g, " ").trim();
  return cleaned
    .replace(AUTO_STRIP_RE, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(AUTO_UNIT_PREFIX_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

function autoIngredientDraft(
  name: string,
  recipeCategory: string,
  metaMap: Map<string, IngredientMeta>
): AutoIngredient | null {
  const cleaned = cleanAutoName(name);
  if (!cleaned) return null;
  const n = normalizeName(cleaned);
  if (!n || n.length < 3 || n.length > 48) return null;
  if (n.split(" ").length > 4) return null;
  if (/\d/.test(n)) return null;
  if (NOTE_RE.test(n) || AUTO_VERB_RE.test(n)) return null;
  if (!FOOD_RE.test(n)) return null;

  const slug = n.replace(/\s+/g, "-");
  if (metaMap.has(slug)) return null;

  let category = inferAutoCategory(n);
  if (/^(jus|juice)\b|\b(jus|juice)\b/.test(n)) category = "Bahan Pokok";
  let unit = "gram";
  let packSize = 500;
  let packLabel = "500 gram";
  let priceIdr = 15000;

  if (/^(jus|juice)\b|\b(jus|juice)\b/.test(n)) {
    unit = "ml";
    packSize = 250;
    packLabel = "250 ml";
    priceIdr = 15000;
  } else if (/(saus|saos|kecap|minyak|cuka|sirup|madu|susu|krim|yogurt|santan)/.test(n)) {
    unit = "ml";
    packSize = 250;
    packLabel = "250 ml";
    priceIdr = 18000;
    if (/minyak zaitun|minyak samin/.test(n)) priceIdr = 40000;
    if (/saus|saos|kecap/.test(n)) priceIdr = 18000;
  } else if (category === "Protein") {
    packSize = 500;
    packLabel = "500 gram";
    priceIdr = 40000;
    if (/ebi|rebon|teri/.test(n)) {
      packSize = 100;
      packLabel = "100 gram";
      priceIdr = 20000;
    }
  } else if (category === "Bumbu") {
    packSize = 100;
    packLabel = "100 gram";
    priceIdr = 10000;
    if (/saffron/.test(n)) {
      packSize = 1;
      packLabel = "1 gram";
      priceIdr = 30000;
    }
    if (/kluwek|adas/.test(n)) priceIdr = 6000;
  } else if (category === "Sayur") {
    packSize = 500;
    packLabel = "500 gram";
    priceIdr = 8000;
  } else if (/puff|pangsit|pastry/.test(n)) {
    unit = "pack";
    packSize = 1;
    packLabel = "1 pack";
    priceIdr = 20000;
  } else {
    packSize = 500;
    packLabel = "500 gram";
    priceIdr = 15000;
  }

  if (recipeCategory === "udang" && /udang|cumi|kerang/.test(n)) priceIdr = 30000;

  return {
    slug,
    name: titleCase(cleaned),
    category,
    unit,
    packSize,
    packLabel,
    priceIdr,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    priceSourceUrl: `https://www.tokopedia.com/search?q=${encodeURIComponent(cleaned)}`,
  };
}

function inferAutoCategory(n: string): string {
  if (/daging|ayam|sapi|kambing|ikan|udang|cumi|kerang|telur|tahu|tempe|bakso|sosis|kornet|ebi|rebon|teri|kikil|ati/.test(n)) {
    return "Protein";
  }
  if (/bumbu|saus|saos|kecap|kaldu|terasi|kemiri|ketumbar|lada|merica|pala|cengkeh|kayu|kapulaga|jinten|adas|daun jeruk|daun salam|serai|jahe|kunyit|lengkuas|kencur|saffron|oregano|parsley|mint|kluwek|tauco|wijen/.test(n)) {
    return "Bumbu";
  }
  if (/tepung|beras|nasi|mie|mi|bihun|pasta|makaroni|roti|gula|ragi|kismis|emping|kerupuk|puff|pastry|pangsit|madu|susu|keju|mentega|margarin/.test(n)) {
    return "Bahan Pokok";
  }
  if (/daun|sayur|kol|sawi|wortel|kentang|tomat|terong|timun|labu|jagung|buncis|taoge|pare|jamur|bawang|cabai|cabe|kelapa|nangka|singkong|ubi|pisang|nanas|alpukat|mangga|melon|semangka|apel|anggur|jeruk|asam|belimbing|bengkuang|petai|jengkol/.test(n)) {
    return "Sayur";
  }
  if (/minyak|cuka|sirup|yogurt|krim/.test(n)) return "Bahan Pokok";
  return "Bahan Pokok";
}

function titleCase(raw: string): string {
  return raw
    .split(" ")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function toGrams(slug: string, parsed: ParsedEntry, meta: IngredientMeta): number {
  const { quantity, unit } = parsed;
  if (quantity < 0) return 0;
  if (quantity === 0) {
    return TO_SERVE_GRAMS[slug] ?? PIECE_GRAMS[slug] ?? 25;
  }

  if (!unit) {
    if (quantity >= 25) return quantity;
    if (/^(iris|potong|belah|suwir|rajang|cincang)\b/i.test(parsed.name)) {
      return quantity * 25;
    }
  }
  if (unit === "pcs") {
    return quantity * (PIECE_GRAMS[slug] ?? 50);
  }
  if (slug === "kaldu-bubuk" && unit === "ml" && /air kaldu/i.test(parsed.name)) {
    return 10;
  }

  if (unit === "gram") return quantity;
  if (unit === "kg") return quantity * 1000;
  if (unit === "ons") return quantity * 100;
  if (unit === "ml") return quantity;
  if (unit === "liter") return quantity * 1000;
  if (unit === "gelas" || unit === "cup") return quantity * 240;
  if (unit === "sdm") return quantity * 15;
  if (unit === "sdt") return quantity * 5;

  if (unit && UNIT_GRAMS_BY_SLUG[slug]?.[unit]) {
    return quantity * (UNIT_GRAMS_BY_SLUG[slug]?.[unit] ?? 0);
  }
  if (unit && UNIT_GRAMS[unit]) {
    return quantity * UNIT_GRAMS[unit];
  }

  const pieces = PIECE_GRAMS[slug] ?? 50;
  return quantity * pieces;
}

function convertQuantity(slug: string, grams: number, meta: IngredientMeta): number {
  const unit = meta.unit;
  if (unit === "gram" || unit === "ml") return round(grams, 1);
  if (grams <= 0) return 0;

  const divisor =
    UNIT_GRAMS_BY_SLUG[slug]?.[unit] ??
    UNIT_GRAMS[unit] ??
    (unit === "kg" ? 1000 : unit === "liter" ? 1000 : unit === "ons" ? 100 : 1);
  return round(grams / divisor, 2);
}

function gramsToTarget(slug: string, grams: number, meta: IngredientMeta): number {
  if (meta.unit === "ml") {
    const density = DENSITY[slug] ?? 1;
    return grams / density;
  }
  return grams;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function splitSteps(raw: string): string[] {
  const normalized = String(raw ?? "").replace(/\r/g, "");
  let parts = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    parts = normalized.split(/--+/).map((s) => s.trim());
  }
  return parts
    .map((step) =>
      step
        .replace(/^\s*(langkah\s*)?\d+\s*[).:\-]\s*/i, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((step) => step.length >= 3)
    .slice(0, 30);
}

function categoryConsistent(category: string, slugs: string[]): boolean {
  const allowed = CATEGORY_SLUGS[category];
  if (!allowed) return false;
  const set = new Set(allowed);
  const proteinHits = slugs.filter((slug) =>
    Object.values(CATEGORY_SLUGS).some((list) => list.includes(slug))
  );
  if (proteinHits.length === 0) return true;
  return proteinHits.some((slug) => set.has(slug));
}

function proteinTypeFor(category: string): ProteinType {
  return CATEGORY_PROTEIN[category] ?? "Ayam";
}

function inferTools(steps: string[]): string[] {
  const text = steps.join(" ").toLowerCase();
  const tools = ["Kompor & Wajan"];
  if (/kukus|dandang|steamer/.test(text)) tools.push("Kukusan");
  if (/blender|chopper|food processor/.test(text)) tools.push("Blender / Chopper");
  if (/rice cooker|magic com/.test(text)) tools.push("Rice Cooker");
  if (/oven|panggang/.test(text)) tools.push("Oven");
  if (/air fryer/.test(text)) tools.push("Air Fryer");
  if (/microwave/.test(text)) tools.push("Microwave");
  return tools;
}

function inferEatingStyles(protein: ProteinType): string[] {
  if (protein === "Tahu" || protein === "Tempe") return ["Meat-based", "Vegetarian"];
  return ["Meat-based"];
}

const NON_HALAL_TERMS = [
  "babi",
  "pork",
  "bacon",
  "ham",
  "lard",
  "char-siu",
  "chorizo",
  "pepperoni",
  "prosciutto",
  "kaldu-babi",
  "minyak-babi",
  "sosis-babi",
  "gelatin-babi",
  "mirin",
  "sake",
  "arak",
  "wine",
  "anggur-merah",
  "beer",
];

function detectNonHalal(title: string, slugs: string[]): boolean {
  const haystack = ` ${title.toLowerCase()} ${slugs.join(" ").replace(/-/g, " ")} `;
  return NON_HALAL_TERMS.some((term) => {
    const phrase = term.replace(/-/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${phrase}([^a-z]|$)`).test(haystack);
  });
}

function detectAllergens(slugs: string[]): string[] {
  const tags = new Set<string>();
  for (const slug of slugs) {
    if (["telur-ayam-ras", "telur-puyuh"].includes(slug)) tags.add("Telur");
    if (["udang-segar", "cumi-cumi", "kerang", "terasi-udang-sachet"].includes(slug)) tags.add("Udang");
    if (
      [
        "ikan-nila",
        "ikan-kembung",
        "ikan-lele-segar",
        "ikan-bandeng",
        "ikan-mujair",
        "ikan-gurame",
        "ikan-patin",
        "ikan-tuna-segar",
        "ikan-kakap",
        "ikan-dori",
        "ikan-tongkol-pindang",
        "ikan-tenggiri",
        "teri-medan",
        "sarden-kaleng",
        "tuna-kaleng",
      ].includes(slug)
    ) {
      tags.add("Ikan");
    }
    if (slug === "kacang-tanah") tags.add("Kacang");
    if (["susu-uht", "susu-kental-manis", "keju-cheddar", "keju-mozzarella", "mentega"].includes(slug)) {
      tags.add("Susu");
    }
    if (
      [
        "tepung-terigu",
        "tepung-bumbu",
        "tepung-panir",
        "roti-tawar",
        "mie-telur",
        "pasta-spaghetti",
        "makaroni",
        "tortilla-wrap",
      ].includes(slug)
    ) {
      tags.add("Gluten");
    }
  }
  return Array.from(tags);
}

function estimateServings(protein: ProteinType, proteinGrams: number): number {
  if (protein === "Telur") return 4;
  if (proteinGrams <= 0) return 4;
  return Math.min(8, Math.max(4, Math.round(proteinGrams / 200)));
}

function estimateCost(ingredients: MappedIngredient[], meta: Map<string, IngredientMeta>): number {
  let total = 0;
  for (const item of ingredients) {
    const m = meta.get(item.slug);
    if (!m || m.packSize <= 0) continue;
    total += (item.quantity / m.packSize) * m.priceIdr;
  }
  return total;
}

async function main() {
  if (!fs.existsSync(DATA_PATH)) {
    throw new Error(`Dataset not found: ${DATA_PATH}`);
  }
  const rows = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) as Row[];
  console.log(`Loaded ${rows.length} rows from ${DATA_PATH}`);

  const existing = await prisma.recipe.findMany({
    select: { title: true, slug: true, sourceInspiration: true },
  });
  const existingTitleKeys = new Set(existing.map((r) => titleKey(r.title)).filter(Boolean));
  const existingSlugs = new Set(existing.map((r) => r.slug));
  const existingUrls = new Set(
    existing.map((r) => normalizeUrl(r.sourceInspiration)).filter((u) => u.startsWith("cookpad.com"))
  );

  let meta = new Map<string, IngredientMeta>();
  const loadMeta = async () => {
    const all = await prisma.ingredient.findMany({
      select: { slug: true, unit: true, packSize: true, priceIdr: true },
    });
    meta = new Map(all.map((i) => [i.slug, i]));
  };
  await loadMeta();

  const missingShop = SHOP_INGREDIENTS.filter((i) => !meta.has(i.slug));
  for (const ing of missingShop) {
    if (!meta.has(ing.slug)) {
      meta.set(ing.slug, {
        slug: ing.slug,
        unit: ing.unit,
        packSize: ing.packSize,
        priceIdr: ing.priceIdr,
      });
    }
  }
  console.log(`Master ingredients: ${meta.size}; new ingredients to add: ${missingShop.length}`);
  if (WRITE && missingShop.length > 0) {
    for (const ing of missingShop) {
      const isShrimp = ing.slug === "udang-segar" || ing.slug === "terasi-udang-sachet";
      await prisma.ingredient.upsert({
        where: { slug: ing.slug },
        update: {},
        create: {
          slug: ing.slug,
          name: ing.name,
          category: ing.category,
          unit: ing.unit,
          packSize: ing.packSize,
          packLabel: ing.packLabel,
          priceIdr: ing.priceIdr,
          priceSourceName: ing.priceSourceName,
          priceSourceUrl: ing.priceSourceUrl,
          isVerifiedPrice: false,
          isShrimpMeat: ing.slug === "udang-segar",
          isShrimpDerivative: ing.slug === "terasi-udang-sachet",
          notes: isShrimp ? "Bahan udang" : null,
        },
      });
    }
    await loadMeta();
    console.log(`Master ingredients after upsert: ${meta.size}`);
  }

  const usedKeys = new Set(existingTitleKeys);
  const usedUrls = new Set(existingUrls);
  const usedSlugs = new Set(existingSlugs);
  const selected: Candidate[] = [];
  const reasons = {
    titleDup: 0,
    urlDup: 0,
    tooFewSteps: 0,
    tooFewMapped: 0,
    tooManyUnmapped: 0,
    categoryMismatch: 0,
    empty: 0,
  };
  const unmappedFreq = new Map<string, number>();
  const skippedFreq = new Map<string, number>();
  const debugFails: string[] = [];
  const autoIngredients = new Map<string, AutoIngredient>();

  const sorted = [...rows].sort(
    (a, b) => Number(b.Loves ?? 0) - Number(a.Loves ?? 0)
  );

  for (const row of sorted) {
    if (selected.length >= TARGET) break;
    const category = String(row.Category ?? "").toLowerCase();
    if (!CATEGORY_PROTEIN[category]) {
      reasons.empty++;
      continue;
    }

    const title = cleanTitle(String(row.Title ?? ""));
    if (!title) {
      reasons.empty++;
      continue;
    }
    const key = titleKey(title);
    if (!key || usedKeys.has(key)) {
      reasons.titleDup++;
      continue;
    }

    const url = sourceUrl(row.URL);
    if (url && usedUrls.has(normalizeUrl(url))) {
      reasons.urlDup++;
      continue;
    }

    const steps = splitSteps(String(row.Steps ?? ""));
    if (steps.length < 3) {
      reasons.tooFewSteps++;
      continue;
    }

    const rawItems = String(row.Ingredients ?? "")
      .split("--")
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawItems.length === 0) {
      reasons.tooFewMapped++;
      continue;
    }

    const merged = new Map<string, { grams: number; notes: string[] }>();
    const unmapped: string[] = [];
    let parsedCount = 0;

    for (const item of rawItems) {
      const parsed = parseEntry(item);
      if (!parsed) continue;
      const name = parsed.name.trim();
      if (!name) continue;
      if (isStrongMinor(name)) continue;
      parsedCount++;

      let slug = resolveSlug(name, category);
      if (!slug) {
        const direct = directSlugName(name);
        if (direct && meta.has(direct)) slug = direct;
      }
      if (slug && !meta.has(slug)) slug = null;
      if (!slug) {
        if (isWeakMinor(name)) {
          const key = `weak: ${normalizeName(name)}`;
          skippedFreq.set(key, (skippedFreq.get(key) ?? 0) + 1);
          continue;
        }
        const draft = autoIngredientDraft(name, category, meta);
        if (draft) {
          autoIngredients.set(draft.slug, draft);
          meta.set(draft.slug, {
            slug: draft.slug,
            unit: draft.unit,
            packSize: draft.packSize,
            priceIdr: draft.priceIdr,
          });
          slug = draft.slug;
        } else {
          const cleanedSlug = directSlugName(cleanAutoName(name));
          if (cleanedSlug && meta.has(cleanedSlug)) slug = cleanedSlug;
        }
      }
      if (!slug) {
        if (!looksLikeFood(name)) {
          const key = `nonfood: ${normalizeName(name)}`;
          skippedFreq.set(key, (skippedFreq.get(key) ?? 0) + 1);
          continue;
        }
        unmapped.push(name);
        const key = normalizeName(name);
        unmappedFreq.set(key, (unmappedFreq.get(key) ?? 0) + 1);
        continue;
      }
      const m = meta.get(slug)!;

      let grams = toGrams(slug, parsed, m);
      if (grams <= 0) continue;
      grams = gramsToTarget(slug, grams, m);
      if (!Number.isFinite(grams) || grams <= 0) continue;

      const existingItem = merged.get(slug);
      if (existingItem) {
        existingItem.grams += grams;
      } else {
        merged.set(slug, { grams, notes: [] });
      }
    }

    if (merged.size < 5) {
      reasons.tooFewMapped++;
      continue;
    }
    if (unmapped.length > 0) {
      reasons.tooManyUnmapped++;
      if (debugFails.length < 50 && Number(row.Loves ?? 0) >= 20) {
        debugFails.push(
          `${title} (${row.Loves} loves, ${merged.size} mapped): ${unmapped.join(" | ")}`
        );
      }
      continue;
    }

    const slugs = Array.from(merged.keys());
    if (!categoryConsistent(category, slugs)) {
      reasons.categoryMismatch++;
      continue;
    }

    const ingredients: MappedIngredient[] = [];
    for (const [slug, item] of merged) {
      const m = meta.get(slug)!;
      const quantity = convertQuantity(slug, item.grams, m);
      if (quantity <= 0) continue;
      ingredients.push({
        slug,
        quantity,
        unitNote: item.notes.join("; "),
      });
    }
    if (ingredients.length < 5) {
      reasons.tooFewMapped++;
      continue;
    }

    const protein = proteinTypeFor(category);
    const proteinGrams = ingredients
      .filter((i) => {
        const m = meta.get(i.slug);
        if (!m) return false;
        return /daging|ikan|udang|cumi|kerang|telur|tahu|tempe|kambing|sapi/.test(i.slug) && m.unit === "gram";
      })
      .reduce((sum, i) => sum + i.quantity, 0);

    const baseServings = estimateServings(protein, proteinGrams);
    const cost = estimateCost(ingredients, meta);
    const perServing = Math.round(cost / baseServings);

    const slugBase = slugify(title) || `resep-nusantara-${selected.length + 1}`;
    let slug = `nusantara-${slugBase}`;
    let counter = 2;
    while (usedSlugs.has(slug)) {
      slug = `nusantara-${slugBase}-${counter}`;
      counter++;
    }

    const dietTags = ["Seimbang"];
    if (perServing <= 12000) dietTags.push("Hemat Anak Kos");
    if (proteinGrams >= 800 && baseServings <= 6) dietTags.push("Tinggi Protein");

    selected.push({
      title,
      slug,
      description: `${title} khas Indonesia, diolah dari resep pilihan Nusantara.`,
      sourceUrl:
        url ||
        `https://github.com/terarush/api-resepMakananIndonesia`,
      cuisine: "Indonesia",
      proteinType: protein,
      baseServings,
      prepMinutes: 15,
      cookMinutes: Math.min(90, Math.max(20, steps.length * 6)),
      steps,
      ingredients,
      loves: Number(row.Loves ?? 0),
      category,
      estimatedCost: perServing,
    });

    usedKeys.add(key);
    usedSlugs.add(slug);
    if (url) usedUrls.add(normalizeUrl(url));
  }

  fs.writeFileSync(
    SELECTED_PATH,
    JSON.stringify(selected, null, 2),
    "utf8"
  );

  console.log(`\nSelected ${selected.length}/${TARGET}`);
  console.log(`Auto-added ingredients: ${autoIngredients.size}`);
  if (DEBUG && autoIngredients.size > 0) {
    console.log(
      autoIngredients.size <= 80
        ? [...autoIngredients.values()]
            .map((i) => `${i.slug} (${i.category}, ${i.packLabel} Rp${i.priceIdr})`)
            .join("\n")
        : [...autoIngredients.keys()].join(", ")
    );
  }
  console.log("Skipped:", reasons);
  if (DEBUG) {
    console.log("\nMost common unmapped ingredients:");
    console.log(
      [...unmappedFreq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 60)
        .map(([name, count]) => `${count}x ${name}`)
        .join("\n")
    );
    console.log("\nSkipped names (not counted as ingredients):");
    console.log(
      [...skippedFreq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 120)
        .map(([name, count]) => `${count}x ${name}`)
        .join("\n")
    );
    console.log("\nSample high-love failures:");
    console.log(debugFails.join("\n"));
  }
  console.log(
    "Average loves:",
    Math.round(selected.reduce((s, c) => s + c.loves, 0) / Math.max(1, selected.length))
  );
  console.log(
    "Average mapped ingredients:",
    round(selected.reduce((s, c) => s + c.ingredients.length, 0) / Math.max(1, selected.length), 1)
  );

  const preview = VERBOSE ? selected : selected.slice(0, 15);
  for (const c of preview) {
    console.log(
      `- ${c.title} [${c.category}] ${c.loves} loves | ${c.ingredients.length} bahan | ${c.baseServings} porsi | Rp${c.estimatedCost}/porsi`
    );
    if (VERBOSE) {
      console.log(
        "  " +
          c.ingredients
            .map((i) => `${i.slug} ${i.quantity}${meta.get(i.slug)?.unit ?? ""}`)
            .join(", ")
      );
    }
  }

  if (!WRITE) {
    console.log("\nDry run. Add --write to import.");
    return;
  }

  for (const ing of autoIngredients.values()) {
    await prisma.ingredient.upsert({
      where: { slug: ing.slug },
      update: {},
      create: {
        slug: ing.slug,
        name: ing.name,
        category: ing.category,
        unit: ing.unit,
        packSize: ing.packSize,
        packLabel: ing.packLabel,
        priceIdr: ing.priceIdr,
        priceSourceName: ing.priceSourceName,
        priceSourceUrl: ing.priceSourceUrl,
        isVerifiedPrice: false,
        isShrimpMeat: /udang/.test(ing.slug),
        isShrimpDerivative: /terasi/.test(ing.slug),
        notes: "Ditambahkan otomatis dari resep sumber; harga masih estimasi.",
      },
    });
  }

  const ingredientRows = await prisma.ingredient.findMany({
    select: { id: true, slug: true },
  });
  const idBySlug = new Map(ingredientRows.map((i) => [i.slug, i.id]));

  let written = 0;
  for (const c of selected) {
    const data = {
      slug: c.slug,
      title: c.title,
      description: c.description,
      sourceInspiration: c.sourceUrl,
      cuisine: c.cuisine,
      isPublished: true,
      proteinType: c.proteinType,
      baseServings: c.baseServings,
      prepMinutes: c.prepMinutes,
      cookMinutes: c.cookMinutes,
      shelfLifeHoursAc: 24,
      noFridgeSafe: true,
      storageMethod:
        "Simpan di wadah tertutup, masukkan kulkas setelah 2 jam. Hangatkan kembali sebelum disajikan.",
      reheatGuide:
        "Panaskan di wajan dengan sedikit air atau microwave 1-2 menit sampai panas merata.",
      freshSideSuggestion:
        "Tambahkan lalapan segar atau irisan timun agar makan lebih seimbang.",
      stepsJson: JSON.stringify(c.steps),
      hasShrimpMeat: c.ingredients.some((i) => i.slug === "udang-segar"),
      hasShrimpDerivative: c.ingredients.some((i) => i.slug === "terasi-udang-sachet"),
      isNonHalal: detectNonHalal(c.title, c.ingredients.map((i) => i.slug)),
      eatingStylesJson: JSON.stringify(inferEatingStyles(c.proteinType as ProteinType)),
      dietTagsJson: JSON.stringify(
        Array.from(
          new Set([
            "Seimbang",
            c.estimatedCost <= 12000 ? "Hemat Anak Kos" : "Seimbang",
          ])
        )
      ),
      requiredToolsJson: JSON.stringify(inferTools(c.steps)),
      allergenTagsJson: JSON.stringify(
        detectAllergens(c.ingredients.map((i) => i.slug))
      ),
      ingredients: {
        create: c.ingredients.flatMap((i) => {
          const ingredientId = idBySlug.get(i.slug);
          if (typeof ingredientId !== "number") return [];
          return [
            {
              ingredientId,
              quantity: i.quantity,
              unitNote: i.unitNote,
              isOptional: false,
            },
          ];
        }),
      },
    };

    await prisma.recipe.upsert({
      where: { slug: c.slug },
      update: {
        title: c.title,
        description: c.description,
        sourceInspiration: c.sourceUrl,
        cuisine: c.cuisine,
        isPublished: true,
        proteinType: c.proteinType,
        baseServings: c.baseServings,
        prepMinutes: c.prepMinutes,
        cookMinutes: c.cookMinutes,
        shelfLifeHoursAc: 24,
        noFridgeSafe: true,
        storageMethod:
          "Simpan di wadah tertutup, masukkan kulkas setelah 2 jam. Hangatkan kembali sebelum disajikan.",
        reheatGuide:
          "Panaskan di wajan dengan sedikit air atau microwave 1-2 menit sampai panas merata.",
        freshSideSuggestion:
          "Tambahkan lalapan segar atau irisan timun agar makan lebih seimbang.",
        stepsJson: JSON.stringify(c.steps),
        hasShrimpMeat: c.ingredients.some((i) => i.slug === "udang-segar"),
        hasShrimpDerivative: c.ingredients.some((i) => i.slug === "terasi-udang-sachet"),
        isNonHalal: detectNonHalal(c.title, c.ingredients.map((i) => i.slug)),
        eatingStylesJson: JSON.stringify(inferEatingStyles(c.proteinType as ProteinType)),
        dietTagsJson: JSON.stringify(
          Array.from(
            new Set([
              "Seimbang",
              c.estimatedCost <= 12000 ? "Hemat Anak Kos" : "Seimbang",
            ])
          )
        ),
        requiredToolsJson: JSON.stringify(inferTools(c.steps)),
        allergenTagsJson: JSON.stringify(
          detectAllergens(c.ingredients.map((i) => i.slug))
        ),
        ingredients: { deleteMany: {}, create: data.ingredients.create },
      },
      create: data,
    });
    written++;
    if (written % 25 === 0) console.log(`  ... ${written} recipes written`);
  }

  console.log(`\nImported ${written} recipes. Total recipes now: ${await prisma.recipe.count()}`);
}

export {
  normalizeName,
  parseEntry,
  resolveSlug,
  isStrongMinor,
  isWeakMinor,
  looksLikeFood,
  directSlugName,
  autoIngredientDraft,
  toGrams,
  gramsToTarget,
  convertQuantity,
};
export type { IngredientMeta, ParsedEntry, AutoIngredient };

if (process.env.IMPORT_SKIP_MAIN !== "1") {
  main()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
