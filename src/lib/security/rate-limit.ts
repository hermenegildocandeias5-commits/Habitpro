/**
 * Limitador de pedidos em memória (janela deslizante simples), por chave (ex.: "login:IP").
 * LIMITAÇÃO: em ambientes serverless cada instância tem a sua memória, por isso é uma defesa
 * adicional e não substitui os limites do próprio Supabase Auth (ver SECURITY.md).
 */
export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return function check(key: string): RateLimitResult {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((ts) => t - ts < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return { ok: false, remaining: 0, retryAfterSec: Math.ceil((windowMs - (t - recent[0])) / 1000) };
    }
    recent.push(t);
    hits.set(key, recent);
    if (hits.size > 10_000) {
      // Evita crescimento ilimitado da memória.
      for (const [k, v] of hits) if (v.every((ts) => t - ts >= windowMs)) hits.delete(k);
    }
    return { ok: true, remaining: limit - recent.length, retryAfterSec: 0 };
  };
}

/** 5 tentativas de autenticação por minuto por IP + email. */
export const authLimiter = createRateLimiter(5, 60_000);
/** 60 pedidos de API por minuto por utilizador. */
export const apiLimiter = createRateLimiter(60, 60_000);
