import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

async function main() {
  const prisma = new PrismaClient();
  const selected = JSON.parse(fs.readFileSync(".tmp/idrecipes-selected.json", "utf8")) as { slug: string; title: string }[];
  const selectedByTitle = new Map(selected.map((r) => [norm(r.title), r]));
  const db = await prisma.recipe.findMany({
    where: { slug: { startsWith: "nusantara-" } },
    select: { slug: true, title: true },
  });
  const dbTitles = new Set(db.map((r) => norm(r.title)));
  const missingInDb = selected.filter((r) => !dbTitles.has(norm(r.title)));
  const staleInDb = db.filter((r) => !selectedByTitle.has(norm(r.title)));
  console.log(`selection=${selected.length} db=${db.length} titleMissingInDb=${missingInDb.length} titleStaleInDb=${staleInDb.length}`);
  for (const r of missingInDb.slice(0, 40)) console.log(`  + ${r.title} (${r.slug})`);
  if (missingInDb.length > 40) console.log(`  ... ${missingInDb.length - 40} more`);
  for (const r of staleInDb.slice(0, 40)) console.log(`  - ${r.title} (${r.slug})`);
  if (staleInDb.length > 40) console.log(`  ... ${staleInDb.length - 40} more`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
