import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "email_change", "magiclink"];

/** Destino das ligações enviadas por email (confirmação de conta e recuperação de palavra-passe). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const nextRaw = params.get("seguinte") ?? "/painel";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") && !nextRaw.startsWith("/\\") ? nextRaw : "/painel";
  const supabase = await createClient();
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");

  let ok = false;
  if (tokenHash && type && TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  const target = ok ? (type === "recovery" ? "/redefinir" : next) : "/entrar?erro=ligacao";
  return NextResponse.redirect(new URL(target, request.url));
}
