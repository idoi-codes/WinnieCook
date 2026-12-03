import { prisma } from "../src/lib/prisma";
async function main() {
  const recipes = await prisma.recipe.findMany({ select: { id: true, title: true, description: true } });
  let n = 0;
  for (const r of recipes) {
    if (/#|\.\.\./.test(r.description) && r.description.includes("khas Indonesia")) {
      const next = `${r.title} khas Indonesia, diolah dari resep pilihan Nusantara.`;
      if (next !== r.description) {
        await prisma.recipe.update({ where: { id: r.id }, data: { description: next } });
        n++;
      }
    }
  }
  console.log("fixed desc", n);
}
main().finally(() => prisma.$disconnect());
