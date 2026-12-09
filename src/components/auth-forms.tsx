"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, signIn, signUp, updatePassword } from "@/app/actions/auth";
import { initialState } from "@/app/actions/types";
import { FieldError, FormMessage } from "./ui";

export function SignInForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, initialState);
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage ok={state.ok} message={state.message} />
      {next && <input type="hidden" name="seguinte" value={next} />}
      <label><span className="label">Email</span><input name="email" type="email" className="input" autoComplete="email" required /><FieldError message={e.email} /></label>
      <label><span className="label">Palavra-passe</span><input name="password" type="password" className="input" autoComplete="current-password" required /><FieldError message={e.password} /></label>
      <button className="btn-primary" disabled={pending}>{pending ? "A entrar…" : "Entrar"}</button>
      <p className="muted text-center"><Link className="font-medium text-brand-700 dark:text-brand-300" href="/recuperar">Esqueci a palavra-passe</Link> · <Link className="font-medium text-brand-700 dark:text-brand-300" href="/registar">Criar conta</Link></p>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, initialState);
  const e = state.errors ?? {};
  if (state.ok) return <FormMessage ok message={state.message} />;
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage ok={state.ok} message={state.message} />
      <label><span className="label">Nome</span><input name="displayName" className="input" autoComplete="name" maxLength={60} required /><FieldError message={e.displayName} /></label>
      <label><span className="label">Email</span><input name="email" type="email" className="input" autoComplete="email" required /><FieldError message={e.email} /></label>
      <label><span className="label">Palavra-passe</span><input name="password" type="password" className="input" autoComplete="new-password" minLength={10} required aria-describedby="pw-ajuda" />
        <span id="pw-ajuda" className="muted mt-1 block text-xs">Pelo menos 10 caracteres, com letras e números.</span><FieldError message={e.password} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="acceptTerms" className="mt-1 accent-brand-700" required />
        <span>Li e aceito os <Link href="/termos" className="text-brand-700 underline dark:text-brand-300">termos de utilização</Link> e a <Link href="/privacidade" className="text-brand-700 underline dark:text-brand-300">política de privacidade</Link>.</span></label>
      <FieldError message={e.acceptTerms} />
      <button className="btn-primary" disabled={pending}>{pending ? "A criar…" : "Criar conta gratuita"}</button>
      <p className="muted text-center">Já tens conta? <Link className="font-medium text-brand-700 dark:text-brand-300" href="/entrar">Entrar</Link></p>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialState);
  const e = state.errors ?? {};
  if (state.ok) return <FormMessage ok message={state.message} />;
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage ok={state.ok} message={state.message} />
      <label><span className="label">Email da conta</span><input name="email" type="email" className="input" autoComplete="email" required /><FieldError message={e.email} /></label>
      <button className="btn-primary" disabled={pending}>Enviar ligação</button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initialState);
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      <FormMessage ok={state.ok} message={state.message} />
      <label><span className="label">Nova palavra-passe</span><input name="password" type="password" className="input" autoComplete="new-password" required /><FieldError message={e.password} /></label>
      <label><span className="label">Confirmar</span><input name="confirm" type="password" className="input" autoComplete="new-password" required /><FieldError message={e.confirm} /></label>
      <button className="btn-primary" disabled={pending}>Guardar nova palavra-passe</button>
    </form>
  );
}
