import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function normTitle(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function main() {
  const rows = JSON.parse(fs.readFileSync(".tmp/idfood.json", "utf8")) as any[];
  const recipes = await prisma.recipe.findMany({
    select: { slug: true, title: true, sourceInspiration: true },
  });

  const byTitle = new Map<string, any[]>();
  for (const r of rows) {
    const k = normTitle(String(r.Title ?? ""));
    if (!byTitle.has(k)) byTitle.set(k, []);
    byTitle.get(k)!.push(r);
  }

  const creditLines: { slug: string; url: string }[] = [];
  for (const f of fs.readdirSync(".tmp")) {
    if (!f.startsWith("credits-agent")) continue;
    for (const line of fs.readFileSync(`.tmp/${f}`, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([a-z0-9-]+)\s*\|\s*(\S+)/);
      if (m) creditLines.push({ slug: m[1], url: m[2] });
    }
  }
  const creditBySlug = new Map(creditLines.map((c) => [c.slug, c.url]));

  let photoOnly = 0;
  let cookpadCredit = 0;
  let titleMatch = 0;
  let urlMatch = 0;
  let none = 0;
  const misses: string[] = [];

  for (const r of recipes) {
    if (r.slug.startsWith("mealdb-")) continue;
    const credit = creditBySlug.get(r.slug);
    const isCookpad = credit && credit.includes("cookpad.com/id/resep/");
    if (isCookpad) {
      cookpadCredit++;
      // dataset URLs look like /id/resep/123-slug
      const id = credit.match(/resep\/(\d+)/)?.[1];
      const hit = rows.find((x) => String(x.URL ?? "").includes(`/resep/${id}`));
      if (hit) {
        urlMatch++;
        continue;
      }
    } else if (credit) {
      photoOnly++;
    }
    const hit = byTitle.get(normTitle(r.title));
    if (hit && hit.length) {
      titleMatch++;
    } else {
      none++;
      misses.push(`${r.slug} | ${r.title} | ${credit ?? "(no credit)"}`);
    }
  }

  console.log({ total: recipes.length, cookpadCredit, photoOnly, urlMatch, titleMatch, none });
  console.log("\nTidak ketemu di dataset:");
  for (const m of misses) console.log("  " + m);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
