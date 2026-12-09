import "server-only";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/data/auth";
import { apiLimiter } from "./rate-limit";
import { isSameOrigin } from "./origin";

export function json(body: unknown, status = 200, extra?: HeadersInit) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

/**
 * Verificações comuns das rotas de API: mesma origem (CSRF), sessão válida e limite de pedidos.
 * Devolve o utilizador ou uma resposta de erro.
 */
export async function guardApi(request: Request, opts: { mutating: boolean }): Promise<SessionUser | Response> {
  if (opts.mutating && !isSameOrigin(request.headers, request.url)) {
    return json({ error: "Origem não permitida" }, 403);
  }
  const user = await getSessionUser().catch(() => null);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const rl = apiLimiter(`api:${user.id}`);
  if (!rl.ok) return json({ error: "Demasiados pedidos. Tenta novamente dentro de instantes." }, 429, { "Retry-After": String(rl.retryAfterSec) });
  return user;
}
