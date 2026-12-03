import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

function urlKey(raw: string): string {
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://cookpad.com${raw}`);
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "").toLowerCase()}`;
  } catch {
    return raw.toLowerCase().replace(/\/+$/, "");
  }
}

async function main() {
  const prisma = new PrismaClient();
  const dataset = JSON.parse(fs.readFileSync(".tmp/idfood.json", "utf8")) as any[];
  const byUrl = new Map(dataset.map((r) => [urlKey(String(r.URL)), r]));
  const db = await prisma.recipe.findMany({
    where: { slug: { startsWith: "nusantara-" } },
    select: { slug: true, title: true, sourceInspiration: true },
  });
  const selected = JSON.parse(fs.readFileSync(".tmp/idrecipes-selected.json", "utf8")) as { slug: string; title: string; loves: number }[];
  const selLoves = selected.map((r) => r.loves);
  console.log("selection loves: min", Math.min(...selLoves), "max", Math.max(...selLoves), "avg", selLoves.reduce((a, b) => a + b, 0) / selLoves.length);
  const dbLoves = db.map((r) => Number(byUrl.get(urlKey(r.sourceInspiration))?.Loves ?? -1));
  console.log("db loves: min", Math.min(...dbLoves), "max", Math.max(...dbLoves), "avg", dbLoves.reduce((a, b) => a + b, 0) / dbLoves.length);
  const inDataset = db.filter((r) => byUrl.has(urlKey(r.sourceInspiration))).length;
  console.log(`db recipes found in current dataset by url: ${inDataset}/${db.length}`);
  const skippedField = db.slice(0, 5).map((r) => byUrl.get(urlKey(r.sourceInspiration)));
  console.log(JSON.stringify(skippedField[0] ? { Title: skippedField[0].Title, Loves: skippedField[0].Loves, Category: skippedField[0].Category } : null));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
