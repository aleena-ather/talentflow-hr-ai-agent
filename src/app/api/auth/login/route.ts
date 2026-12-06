import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { email, password } = (await request.json()) as { email?: string; password?: string };

    const envEmail = process.env.AUTH_EMAIL?.trim();
    const envPassword = process.env.AUTH_PASSWORD;

    if (!envEmail || !envPassword) {
      return NextResponse.json(
        { success: false, message: "Admin authentication is not configured in environment variables." },
        { status: 500 },
      );
    }

    if (email?.trim().toLowerCase() === envEmail.toLowerCase() && password === envPassword) {
      const cookieStore = await cookies();
      cookieStore.set("auth_token", "authenticated_session_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7, // 7 days
        path: "/",
      });

      return NextResponse.json({ success: true, message: "Login successful" });
    }

    return NextResponse.json({ success: false, message: "Invalid email or password" }, { status: 401 });
  } catch {
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
