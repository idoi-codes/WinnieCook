import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import {
  DEFAULT_DISLIKED_INGREDIENTS,
  DEFAULT_LIKED_INGREDIENTS,
} from "@/lib/preferences";

const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,20}$/;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const displayName =
      String(body.displayName ?? "").trim() || username;

    if (!USERNAME_PATTERN.test(username)) {
      return NextResponse.json(
        {
          error: en
            ? "Username must be 3–20 characters: letters, numbers, dots, or underscores."
            : "Username 3–20 karakter, hanya huruf, angka, titik, atau garis bawah.",
        },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: en ? "Password must be at least 6 characters." : "Password minimal 6 karakter." },
        { status: 400 }
      );
    }
    if (displayName.length > 40) {
      return NextResponse.json(
        { error: en ? "Display name can be at most 40 characters." : "Nama panggilan maksimal 40 karakter." },
        { status: 400 }
      );
    }

    const user = await prisma.user.create({
      data: {
        username,
        displayName,
        passwordHash: hashPassword(password),
        setting: {
          create: {
            onboardingDone: false,
            peopleCount: 2,
            mealsPerDay: 2,
            batchDays: 2,
            weeklyBudgetIdr: 350000,
            eatingPreference: "Meat-based",
            dietType: "Hemat Anak Kos",
            countryScope: "Indonesia",
            kitchenToolsJson: JSON.stringify(["Kompor & Wajan", "Rice Cooker"]),
            likedIngredientsJson: JSON.stringify(DEFAULT_LIKED_INGREDIENTS),
            dislikedIngredientsJson: JSON.stringify(
              DEFAULT_DISLIKED_INGREDIENTS
            ),
            noFridgeMode: true,
            locationLabel: "Condongcatur, Sleman, DIY",
            preferredStore: "Kedai Sesay 24 Jam (GrabMart)",
          },
        },
      },
      select: { id: true, username: true, displayName: true, role: true },
    });

    const remember = body.remember !== false;
    const { token, maxAgeSeconds } = await createSession(user.id, remember);
    await setSessionCookie(token, maxAgeSeconds);

    return NextResponse.json({ ok: true, user });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: en ? "That username is taken. Try another." : "Username sudah dipakai. Coba yang lain." },
        { status: 409 }
      );
    }
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json(
      { error: en ? "Could not create the account. Try again." : "Gagal membuat akun. Coba lagi." },
      { status: 500 }
    );
  }
}
