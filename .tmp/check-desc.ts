import { prisma } from "../src/lib/prisma";
async function main() {
  const recipes = await prisma.recipe.findMany({ select: { id: true, title: true, description: true } });
  const bad = recipes.filter(r => /#|\.\.\./.test(r.description));
  console.log("bad desc", bad.length);
  console.log(bad.slice(0, 8).map(r => r.id + " | " + r.description.slice(0, 90)));
}
main().finally(() => prisma.$disconnect());
