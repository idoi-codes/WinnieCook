import { prisma } from "../src/lib/prisma";
async function main() {
  const r = await prisma.user.deleteMany({ where: { username: "qatest" } });
  console.log("deleted qatest users:", r.count);
  console.log("remaining users:", await prisma.user.count());
}
main().finally(() => prisma.$disconnect());
