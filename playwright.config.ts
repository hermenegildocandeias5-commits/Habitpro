import { defineConfig, devices } from "@playwright/test";

/**
 * Testes E2E sobre a build de produção.
 * Sem projecto Supabase configurado, SUPABASE_URL aponta para um endereço sem serviço:
 * os testes cobrem o que não depende de uma conta real (cabeçalhos, protecção de rotas, APIs, validação, PWA, offline).
 * Com E2E_SUPABASE_URL/E2E_SUPABASE_ANON_KEY definidos, usa-se um projecto real (ver docs/TESTES.md).
 */
const PORT = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "android", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/entrar`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      SUPABASE_URL: process.env.E2E_SUPABASE_URL ?? "http://127.0.0.1:54399",
      SUPABASE_ANON_KEY: process.env.E2E_SUPABASE_ANON_KEY ?? "chave-anon-de-teste",
      SITE_URL: `http://localhost:${PORT}`,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
