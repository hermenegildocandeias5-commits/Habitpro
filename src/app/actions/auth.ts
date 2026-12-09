"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { authLimiter } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/origin";
import { fieldErrors, newPasswordSchema, resetRequestSchema, signInSchema, signUpSchema } from "@/lib/validation/schemas";
import type { FormState } from "./types";

/** Aceita apenas caminhos internos (evita redireccionamentos abertos). */
function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/painel";
}

async function limited(scope: string, email: string): Promise<string | null> {
  const ip = clientIp(await headers());
  const a = authLimiter(`${scope}:ip:${ip}`);
  const b = authLimiter(`${scope}:email:${email}`);
  return a.ok && b.ok ? null : `Demasiadas tentativas. Aguarda ${Math.max(a.retryAfterSec, b.retryAfterSec)} segundos.`;
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const block = await limited("entrar", parsed.data.email);
  if (block) return { ok: false, message: block };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { ok: false, message: "Confirma primeiro o teu email através da ligação que te enviámos." };
    }
    // Mensagem genérica: não revelar se a conta existe.
    return { ok: false, message: "Email ou palavra-passe incorrectos." };
  }
  redirect(safeNext(formData.get("seguinte")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const block = await limited("registar", parsed.data.email);
  if (block) return { ok: false, message: block };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName }, emailRedirectTo: `${siteUrl()}/auth/confirmar` },
  });
  if (error && error.code === "weak_password") {
    return { ok: false, errors: { password: "Palavra-passe demasiado fraca ou conhecida em fugas de dados. Escolhe outra." } };
  }
  if (error && error.status !== 400 && error.status !== 422) {
    return { ok: false, message: "Não foi possível criar a conta agora. Tenta mais tarde." };
  }
  // Mesma resposta quer o email já exista ou não (evita enumeração de contas).
  return { ok: true, message: "Se o email for válido, enviámos uma ligação de confirmação. Abre-a para activar a conta." };
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const block = await limited("recuperar", parsed.data.email);
  if (block) return { ok: false, message: block };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirmar?seguinte=/redefinir`,
  });
  return { ok: true, message: "Se existir uma conta com este email, receberás uma ligação para definir nova palavra-passe." };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { ok: false, message: "A ligação expirou. Pede uma nova recuperação." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { ok: false, message: error.code === "same_password" ? "Escolhe uma palavra-passe diferente da anterior." : "Não foi possível actualizar a palavra-passe." };
  }
  // Termina as outras sessões depois de mudar a palavra-passe.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/painel?mensagem=palavra-passe-actualizada");
}

/** scope "global" termina a sessão em todos os dispositivos (revogação). */
export async function signOut(formData: FormData) {
  const scope = formData.get("todas") === "1" ? "global" : "local";
  const supabase = await createClient();
  await supabase.auth.signOut({ scope });
  redirect("/entrar?saiu=1");
}
