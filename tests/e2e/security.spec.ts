import { expect, test } from "@playwright/test";

const PROTECTED = ["/painel", "/habitos", "/habitos/novo", "/calendario", "/estatisticas", "/objectivos", "/diario", "/foco", "/revisao", "/conquistas", "/definicoes", "/notificacoes"];

test("cabeçalhos de segurança e CSP com nonce", async ({ page, request }) => {
  const res = await request.get("/entrar");
  const h = res.headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).not.toContain("unsafe-eval");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["x-powered-by"]).toBeUndefined();

  // Todos os scripts da página têm o nonce da CSP (nenhum é bloqueado).
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/entrar");
  const nonce = (await page.request.get("/entrar")).headers()["content-security-policy"];
  expect(nonce).toBeTruthy();
  const withoutNonce = await page.$$eval("script", (s) => s.filter((x) => !x.nonce && !x.src.includes("/_next/")).length);
  expect(withoutNonce).toBe(0);
  expect(errors.filter((e) => e.includes("Content Security Policy"))).toEqual([]);
});

test("páginas privadas redireccionam para o login sem sessão", async ({ request }) => {
  for (const path of PROTECTED) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers()["location"], path).toBe(`/entrar?seguinte=${encodeURIComponent(path)}`);
  }
});

test("cookie de sessão forjado não dá acesso", async ({ request, baseURL }) => {
  const res = await request.get("/painel", {
    maxRedirects: 0,
    headers: { cookie: "sb-127-auth-token=base64-eyJhY2Nlc3NfdG9rZW4iOiJmYWxzbyJ9" },
  });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toContain("/entrar");
  expect(baseURL).toBeTruthy();
});

test("API de sincronização: CSRF, autenticação e tipo de conteúdo", async ({ request, baseURL }) => {
  const body = { ops: [] };
  const cross = await request.post("/api/sync", { data: body, headers: { origin: "https://atacante.example", "sec-fetch-site": "cross-site" } });
  expect(cross.status()).toBe(403);
  const noOrigin = await request.post("/api/sync", { data: body });
  expect(noOrigin.status()).toBe(403);
  const unauth = await request.post("/api/sync", { data: body, headers: { origin: baseURL!, "sec-fetch-site": "same-origin" } });
  expect(unauth.status()).toBe(401);
  expect(await unauth.json()).toEqual({ error: "Não autenticado" });
  expect(unauth.headers()["cache-control"]).toContain("no-store");
  expect(unauth.headers()["access-control-allow-origin"]).toBeUndefined();
});

test("exportação exige sessão", async ({ request }) => {
  expect((await request.get("/api/export?formato=json")).status()).toBe(401);
  expect((await request.get("/api/export?formato=csv&dados=diario")).status()).toBe(401);
});

test("ligação de confirmação inválida não cria sessão", async ({ request }) => {
  const res = await request.get("/auth/confirmar?token_hash=falso&type=signup&seguinte=//malicioso.example", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/entrar\?erro=ligacao$/);
});
