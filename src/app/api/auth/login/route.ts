import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: en ? "Username and password are required." : "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: en ? "Wrong username or password." : "Username atau password salah." },
        { status: 401 }
      );
    }

    const remember = body.remember !== false;
    const { token, maxAgeSeconds } = await createSession(user.id, remember);
    await setSessionCookie(token, maxAgeSeconds);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json(
      { error: en ? "Could not sign in. Try again." : "Gagal masuk. Coba lagi." },
      { status: 500 }
    );
  }
}
