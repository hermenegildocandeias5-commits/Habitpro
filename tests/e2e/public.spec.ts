import { expect, test } from "@playwright/test";

test("página inicial apresenta a identidade @mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A tua disciplina constrói o teu futuro.");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-AO");
  await page.screenshot({ path: `test-results/inicio-${test.info().project.name}.png`, fullPage: true });
});

test("login valida os campos no servidor antes de contactar o Supabase", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Email").fill("isto-nao-e-email");
  await page.getByLabel("Palavra-passe").fill("x");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Email inválido")).toBeVisible();
});

test("registo exige palavra-passe forte e aceitação dos termos @mobile", async ({ page }) => {
  await page.goto("/registar");
  await page.getByLabel("Nome").fill("Teste");
  await page.getByLabel("Email").fill("teste@exemplo.ao");
  await page.getByLabel("Palavra-passe").fill("curta");
  await page.getByRole("button", { name: "Criar conta gratuita" }).click();
  await expect(page.getByText("A palavra-passe deve ter pelo menos 10 caracteres")).toBeVisible();
  await expect(page.getByText("É necessário aceitar os termos")).toBeVisible();
});

test("tema escuro é aplicado a partir do cookie (sem script inline)", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "habitpro-tema", value: "escuro", url: baseURL! }]);
  await page.goto("/entrar");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "escuro");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe("rgb(249, 250, 251)");
  await page.screenshot({ path: "test-results/entrar-escuro.png" });
});

test("valores inválidos de tema no cookie são ignorados", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "habitpro-tema", value: '"><script>alert(1)</script>', url: baseURL! }]);
  await page.goto("/entrar");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "sistema");
});

test("privacidade e termos acessíveis sem conta", async ({ page }) => {
  await page.goto("/privacidade");
  await expect(page.getByRole("heading", { name: "Política de privacidade" })).toBeVisible();
  await page.goto("/termos");
  await expect(page.getByRole("heading", { name: "Termos de utilização" })).toBeVisible();
});
