/**
 * Menyiapkan akun sebelum rilis publik.
 *
 * Contoh:
 *   npx tsx --env-file=.env prisma/secure-accounts.ts --delete-demo
 *   npx tsx --env-file=.env prisma/secure-accounts.ts --admin-password "sandi-panjang-baru"
 */
import crypto from "crypto";
import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.slice(2).find((item) => item.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.slice(2).includes(`--${name}`);
}

function connectionString(): string {
  let url = (process.env.DATABASE_URL ?? "").trim();
  if (/^DATABASE_URL\s*=/.test(url)) url = url.replace(/^DATABASE_URL\s*=\s*/, "");
  url = url.replace(/^["']|["']$/g, "").trim();
  if (!url) {
    console.error("DATABASE_URL belum diisi. Jalankan dengan --env-file=.env");
    process.exit(1);
  }
  return url;
}

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: connectionString() }),
  });

  try {
    if (hasFlag("delete-demo")) {
      const demoUsers = await prisma.user.findMany({
        where: { username: { in: ["winnie", "demo"] } },
        select: { username: true },
      });
      if (demoUsers.length === 0) {
        console.log("Tidak ada akun demo yang perlu dihapus.");
      }
      for (const user of demoUsers) {
        await prisma.user.delete({ where: { username: user.username } });
        console.log(`Akun demo "${user.username}" dihapus.`);
      }
    }

    const adminPassword = arg("admin-password");
    if (adminPassword !== undefined) {
      const adminUsername = arg("admin-user") ?? "admin";
      if (adminPassword.length < 8) {
        console.error("Sandi admin minimal 8 karakter.");
        process.exit(1);
      }
      await prisma.user.upsert({
        where: { username: adminUsername },
        update: {
          passwordHash: hashPassword(adminPassword),
          role: "ADMIN",
        },
        create: {
          username: adminUsername,
          displayName: "Admin WinnieCook",
          passwordHash: hashPassword(adminPassword),
          role: "ADMIN",
        },
      });
      console.log(`Sandi akun admin "${adminUsername}" diperbarui.`);
    }

    const users = await prisma.user.findMany({
      select: { username: true, role: true },
      orderBy: { id: "asc" },
    });
    console.log(`Total akun: ${users.length}`);
    for (const user of users) {
      console.log(`- ${user.username} (${user.role})`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
