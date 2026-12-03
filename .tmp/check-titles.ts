import { prisma } from "../src/lib/prisma";

async function main() {
  const recipes = await prisma.recipe.findMany({ select: { id: true, slug: true, title: true } });
  const ugly = recipes.filter(r => /\.\.\.|#|yummy|recook|\bmax\b/i.test(r.title));
  console.log("total", recipes.length, "ugly", ugly.length);
  for (const r of ugly.slice(0, 40)) console.log(r.id, "|", r.slug, "|", r.title);
}
main().finally(() => prisma.$disconnect());
