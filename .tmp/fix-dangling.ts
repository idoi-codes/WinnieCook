import { prisma } from "../src/lib/prisma";
async function main() {
  for (const [id, title] of [
    [317, "Semur daging sapi cincang dan kentang"],
    [415, "Tahu fantasi"],
  ] as const) {
    await prisma.recipe.update({ where: { id }, data: { title } });
    console.log("fixed", id, title);
  }
}
main().finally(() => prisma.$disconnect());
