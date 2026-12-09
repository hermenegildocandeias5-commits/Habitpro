import "server-only";

/** Variáveis do servidor. A chave service_role NÃO é usada pela aplicação. */
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Configuração em falta: define SUPABASE_URL e SUPABASE_ANON_KEY (ver .env.example).");
  }
  return { url, anonKey };
}

export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
