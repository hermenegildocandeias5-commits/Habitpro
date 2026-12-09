import type { CookieOptions } from "@supabase/ssr";

/**
 * Os cookies de sessão são httpOnly: o JavaScript do browser não lhes consegue aceder (mitiga roubo por XSS).
 * Toda a comunicação com o Supabase é feita no servidor.
 */
export function hardenCookie(options: CookieOptions = {}): CookieOptions {
  return {
    ...options,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}
