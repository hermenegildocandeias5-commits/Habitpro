import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { isSameOrigin } from "@/lib/security/origin";
import { buildCsp } from "@/lib/security/csp";
import { toCsv } from "@/lib/export";

describe("limitador de pedidos", () => {
  it("bloqueia acima do limite e liberta após a janela", () => {
    let t = 0;
    const check = createRateLimiter(3, 1000, () => t);
    expect([1, 2, 3].map(() => check("k").ok)).toEqual([true, true, true]);
    const blocked = check("k");
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(check("outra").ok).toBe(true);
    t = 1001;
    expect(check("k").ok).toBe(true);
  });
});

describe("protecção CSRF (mesma origem)", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it("aceita a mesma origem", () => {
    expect(isSameOrigin(h({ origin: "https://app.ao", host: "app.ao", "sec-fetch-site": "same-origin" }), "https://app.ao/api/sync")).toBe(true);
  });
  it("rejeita outra origem, site cruzado e pedidos sem origem", () => {
    expect(isSameOrigin(h({ origin: "https://mal.com", host: "app.ao" }), "https://app.ao/api/sync")).toBe(false);
    expect(isSameOrigin(h({ origin: "https://app.ao", host: "app.ao", "sec-fetch-site": "cross-site" }), "https://app.ao/api/sync")).toBe(false);
    expect(isSameOrigin(h({ host: "app.ao" }), "https://app.ao/api/sync")).toBe(false);
    expect(isSameOrigin(h({ origin: "null", host: "app.ao" }), "https://app.ao/api/sync")).toBe(false);
  });
});

describe("CSP", () => {
  it("usa nonce, sem unsafe-eval em produção e sem ligações externas", () => {
    const csp = buildCsp("abc", false);
    expect(csp).toContain("'nonce-abc'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});

describe("exportação CSV", () => {
  it("escapa aspas, vírgulas e quebras de linha", () => {
    const csv = toCsv([{ a: 'diz "olá", ok', b: "linha1\nlinha2" }], ["a", "b"]);
    expect(csv).toBe('﻿a,b\r\n"diz ""olá"", ok","linha1\nlinha2"\r\n');
  });
  it("neutraliza injecção de fórmulas", () => {
    expect(toCsv([{ a: "=HYPERLINK(\"x\")" }], ["a"])).toContain("'=HYPERLINK");
    expect(toCsv([{ a: "-1+1" }], ["a"])).toContain("'-1+1");
  });
});
