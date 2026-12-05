import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppState } from "@/lib/server-data";

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const items = Array.isArray(body.items)
      ? (body.items as unknown[])
      : null;
    if (!items) {
      return NextResponse.json(
        { error: en ? "items is required." : "items wajib diisi." },
        { status: 400 }
      );
    }

    const valid = items
      .filter(
        (item: unknown): item is { ingredientId: number; status: "HAVE" | "NEED" } => {
          if (!item || typeof item !== "object") return false;
          const candidate = item as { ingredientId?: unknown; status?: unknown };
          return (
            Number.isInteger(candidate.ingredientId) &&
            (candidate.status === "HAVE" || candidate.status === "NEED")
          );
        }
      )
      .slice(0, 500);

    if (valid.length !== items.length) {
      return NextResponse.json(
        {
          error: en
            ? "Each item needs a valid ingredientId and status HAVE/NEED."
            : "Setiap item butuh ingredientId valid dan status HAVE/NEED.",
        },
        { status: 400 }
      );
    }

    if (valid.length > 0) {
      const haveIds = valid
        .filter((item) => item.status === "HAVE")
        .map((item) => item.ingredientId);
      const needIds = valid
        .filter((item) => item.status === "NEED")
        .map((item) => item.ingredientId);
      await prisma.$transaction([
        prisma.pantryItem.createMany({
          data: valid.map((item) => ({
            userId: user.id,
            ingredientId: item.ingredientId,
            status: item.status,
          })),
          skipDuplicates: true,
        }),
        ...(haveIds.length > 0
          ? [
              prisma.pantryItem.updateMany({
                where: {
                  userId: user.id,
                  ingredientId: { in: haveIds },
                },
                data: { status: "HAVE" },
              }),
            ]
          : []),
        ...(needIds.length > 0
          ? [
              prisma.pantryItem.updateMany({
                where: {
                  userId: user.id,
                  ingredientId: { in: needIds },
                },
                data: { status: "NEED" },
              }),
            ]
          : []),
      ]);
    }

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("PATCH /api/pantry error:", err);
    return NextResponse.json(
      {
        error: en
          ? "Failed to save the pantry check."
          : "Gagal menyimpan cek stok dapur.",
      },
      { status: 500 }
    );
  }
}
