import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/env";
import { hardenCookie } from "./cookies";

/** Cliente Supabase com a sessão do utilizador (chave anon + JWT do utilizador → RLS aplica-se). */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, hardenCookie(options));
        } catch {
          // Chamado a partir de um Server Component: o proxy trata da renovação da sessão.
        }
      },
    },
  });
}
