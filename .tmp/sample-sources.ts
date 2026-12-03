import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
async function main() {
  const rows = await p.recipe.findMany({ select: { slug: true, title: true, sourceInspiration: true }, orderBy: { id: "asc" } });
  for (const r of rows.filter((x) => !x.slug.startsWith("nusantara-") && !x.slug.startsWith("mealdb-")).slice(0, 8)) {
    console.log(r.slug, "|", r.sourceInspiration);
  }
  const mealdb = rows.filter((x) => x.slug.startsWith("mealdb-")).slice(0, 3);
  for (const r of mealdb) console.log(r.slug, "|", r.sourceInspiration);
  const nus = rows.filter((x) => x.slug.startsWith("nusantara-")).slice(0, 2);
  for (const r of nus) console.log(r.slug, "|", r.sourceInspiration);
  await p.$disconnect();
}
main();
