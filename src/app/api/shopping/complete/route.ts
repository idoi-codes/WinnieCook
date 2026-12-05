import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppState } from "@/lib/server-data";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const state = await getAppState(user.id);
    if (!state) {
      return NextResponse.json(
        { error: en ? "User not found." : "Pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const buyLines = state.shopping.sections.flatMap(
      (section) => section.lines
    );
    const bought = buyLines.filter((line) => line.checked);

    if (bought.length === 0) {
      return NextResponse.json(
        {
          error: en
            ? "Check at least one item you bought first."
            : "Centang dulu minimal satu bahan yang dibeli.",
        },
        { status: 400 }
      );
    }

    const totalIdr = bought.reduce(
      (sum, line) => sum + line.estimatedTotalIdr,
      0
    );

    const boughtIds = bought.map((line) => line.ingredientId);
    await prisma.$transaction([
      prisma.shoppingRun.create({
        data: {
          userId: user.id,
          totalIdr,
          itemCount: bought.length,
          itemsJson: JSON.stringify(
            buyLines.map((line) => ({
              ingredientId: line.ingredientId,
              name: line.name,
              quantityNeeded: line.quantityNeeded,
              unit: line.unit,
              packsToBuy: line.packsToBuy,
              packLabel: line.packLabel,
              estimatedTotalIdr: line.estimatedTotalIdr,
              bought: line.checked,
            }))
          ),
        },
      }),
      prisma.pantryItem.createMany({
        data: boughtIds.map((ingredientId) => ({
          userId: user.id,
          ingredientId,
          status: "HAVE",
        })),
        skipDuplicates: true,
      }),
      prisma.pantryItem.updateMany({
        where: { userId: user.id, ingredientId: { in: boughtIds } },
        data: { status: "HAVE" },
      }),
      prisma.shoppingCheck.deleteMany({ where: { userId: user.id } }),
    ]);

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("POST /api/shopping/complete error:", err);
    return NextResponse.json(
      {
        error: en
          ? "Failed to finish the shopping run."
          : "Gagal menyelesaikan belanja.",
      },
      { status: 500 }
    );
  }
}
