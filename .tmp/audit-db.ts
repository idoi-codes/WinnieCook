import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const total = await prisma.recipe.count();
  const recipes = await prisma.recipe.findMany({
    select: {
      slug: true,
      title: true,
      sourceInspiration: true,
      cuisine: true,
      _count: { select: { ingredients: true } },
    },
    orderBy: { id: "asc" },
  });
  const byPrefix: Record<string, number> = {};
  const byHost: Record<string, number> = {};
  for (const r of recipes) {
    const prefix = r.slug.split("-")[0];
    byPrefix[prefix] = (byPrefix[prefix] ?? 0) + 1;
    let host = "(none)";
    try {
      if (r.sourceInspiration) host = new URL(r.sourceInspiration).hostname;
    } catch {}
    byHost[host] = (byHost[host] ?? 0) + 1;
  }
  console.log("TOTAL", total);
  console.log("PREFIX", byPrefix);
  console.log("HOST", byHost);
  const noIng = recipes.filter((r) => r._count.ingredients === 0);
  console.log("TANPA BAHAN", noIng.length, noIng.map((r) => r.slug));
  const low = recipes.filter((r) => r._count.ingredients < 5);
  console.log("BAHAN <5", low.length);
  for (const r of low) {
    console.log(`  ${r._count.ingredients} | ${r.slug} | ${r.title} | ${r.sourceInspiration}`);
  }
  for (const r of recipes) {
    console.log(`${r._count.ingredients}\t${r.slug}\t${r.sourceInspiration}`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
