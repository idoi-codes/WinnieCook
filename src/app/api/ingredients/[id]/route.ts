import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppState, invalidateCatalogCache } from "@/lib/server-data";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: en ? "Only admins can change ingredient prices." : "Hanya admin yang dapat mengubah harga bahan." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const ingredientId = Number(id);
    if (!Number.isInteger(ingredientId)) {
      return NextResponse.json(
        { error: en ? "Invalid ingredient ID." : "ID bahan tidak valid." },
        { status: 400 }
      );
    }

    const updateData: {
      priceIdr?: number;
      packSize?: number;
      packLabel?: string;
      priceSourceName?: string;
      priceSourceUrl?: string | null;
      isVerifiedPrice?: boolean;
    } = {};

    if (typeof body.priceIdr === "number" && body.priceIdr >= 0) {
      updateData.priceIdr = Math.round(body.priceIdr);
    }
    if (typeof body.packSize === "number" && body.packSize > 0) {
      updateData.packSize = body.packSize;
    }
    if (typeof body.packLabel === "string" && body.packLabel.trim()) {
      updateData.packLabel = body.packLabel.trim();
    }
    if (
      typeof body.priceSourceName === "string" &&
      body.priceSourceName.trim()
    ) {
      updateData.priceSourceName = body.priceSourceName.trim();
    }
    if (body.priceSourceUrl === null || typeof body.priceSourceUrl === "string") {
      updateData.priceSourceUrl = body.priceSourceUrl;
    }
    if (typeof body.isVerifiedPrice === "boolean") {
      updateData.isVerifiedPrice = body.isVerifiedPrice;
    }

    await prisma.ingredient.update({
      where: { id: ingredientId },
      data: updateData,
    });
    invalidateCatalogCache("all");

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("PATCH /api/ingredients/[id] error:", err);
    return NextResponse.json(
      { error: en ? "Failed to update the ingredient price." : "Gagal memperbarui harga bahan." },
      { status: 500 }
    );
  }
}
