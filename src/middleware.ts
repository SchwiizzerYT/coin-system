import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { APP_CONFIG } from "@/config/app";

// Ro'yxatdan o'tish sahifalari/API lari umuman yo'q — agar kimdir so'rasa 404 qaytariladi.
const BLOCKED_SIGNUP_PATHS = [
  "/register",
  "/signup",
  "/sign-up",
  "/api/register",
  "/api/signup",
  "/api/auth/register",
  "/api/auth/signup",
  "/api/auth/sign-up",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    BLOCKED_SIGNUP_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    )
  ) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Ro'yxatdan o'tish mavjud emas" },
        { status: 404 },
      );
    }
    return new NextResponse("Sahifa topilmadi", { status: 404 });
  }

  // Statik fayllar va API ni o'tkazib yuborish
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const hasSessionCookie = Boolean(
    request.cookies.get(APP_CONFIG.sessionCookieName)?.value,
  );

  if (pathname === "/login") {
    return NextResponse.next();
  }

  if (!hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
