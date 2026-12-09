import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/security/csp";
import { hardenCookie } from "@/lib/supabase/cookies";

const PROTECTED = ["/painel", "/habitos", "/calendario", "/estatisticas", "/objectivos", "/diario", "/foco", "/revisao", "/conquistas", "/definicoes", "/notificacoes"];
const AUTH_PAGES = ["/entrar", "/registar"];

const startsWithAny = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Corre antes de cada pedido:
 * 1. Gera um nonce e a CSP.
 * 2. Renova a sessão Supabase (cookies httpOnly).
 * 3. Verificação optimista de acesso às páginas privadas. A autorização real é feita no servidor (DAL) e pela RLS.
 */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");
  const isApi = request.nextUrl.pathname.startsWith("/api/");

  const next = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers } });
    if (!isApi) res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  let response = next();
  let userId: string | null = null;

  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = next();
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, hardenCookie(options));
        },
      },
    });
    try {
      const { data } = await supabase.auth.getClaims();
      userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
    } catch {
      userId = null; // Supabase indisponível → tratado como sem sessão
    }
  }

  const path = request.nextUrl.pathname;
  const redirectTo = (target: URL) => {
    const r = NextResponse.redirect(target);
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };

  if (!userId && startsWithAny(path, PROTECTED)) {
    const target = new URL("/entrar", request.url);
    target.searchParams.set("seguinte", path);
    return redirectTo(target);
  }
  if (userId && startsWithAny(path, AUTH_PAGES)) {
    return redirectTo(new URL("/painel", request.url));
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|manifest.webmanifest|robots.txt).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
