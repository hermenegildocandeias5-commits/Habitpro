import { expect, test } from "@playwright/test";

test("manifesto PWA válido com ícones acessíveis", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ name: "HABITPRO", display: "standalone", start_url: "/painel", lang: "pt-AO" });
  expect(m.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const icon of m.icons) expect((await request.get(icon.src)).headers()["content-type"]).toBe("image/png");
});

async function waitForServiceWorker(page: import("@playwright/test").Page) {
  await page.goto("/entrar");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test("sem ligação, a navegação abre a página offline @mobile", async ({ page, context }) => {
  await waitForServiceWorker(page);
  await context.setOffline(true);
  await page.goto("/painel").catch(() => undefined);
  await expect(page).toHaveURL(/\/offline$/);
  await expect(page.getByText("Ainda não há hábitos guardados neste dispositivo")).toBeVisible();
  await context.setOffline(false);
});

test("registo offline fica na fila local e não é perdido se o envio falhar @mobile", async ({ page, context }) => {
  await waitForServiceWorker(page);
  // Cópia local equivalente à que o painel guarda depois de um acesso com ligação.
  await page.evaluate(async () => {
    const today = new Intl.DateTimeFormat("en-CA").format(new Date());
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("habitpro", 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore("ops", { keyPath: "key" }).createIndex("userId", "userId");
        db.createObjectStore("failed", { keyPath: "opId" }).createIndex("userId", "userId");
        db.createObjectStore("snapshot", { keyPath: "userId" });
      };
      r.onsuccess = () => {
        const tx = r.result.transaction("snapshot", "readwrite");
        tx.objectStore("snapshot").put({
          userId: "11111111-1111-4111-8111-111111111111", displayName: "Teste", savedAt: new Date().toISOString(), today,
          habits: [{ id: "22222222-2222-4222-8222-222222222222", name: "Beber água", targetValue: 8, unit: "copos", weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: "2026-01-01" }],
          completions: [],
        });
        tx.oncomplete = () => { r.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  await context.setOffline(true);
  await page.goto("/painel").catch(() => undefined);
  await expect(page).toHaveURL(/\/offline$/);
  await expect(page.getByText("Beber água")).toBeVisible();
  await page.getByRole("button", { name: "Marcar Beber água como concluído" }).click();
  await expect(page.getByRole("button", { name: "Desmarcar Beber água" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Offline · 1 por enviar/)).toBeVisible();
  await page.screenshot({ path: `test-results/offline-${test.info().project.name}.png` });

  // A ligação volta, mas sem sessão o servidor responde 401: o registo tem de continuar na fila.
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText(/1 por enviar/)).toBeVisible();
  const pending = await page.evaluate(() => new Promise<number>((resolve) => {
    const r = indexedDB.open("habitpro", 1);
    r.onsuccess = () => {
      const q = r.result.transaction("ops").objectStore("ops").count();
      q.onsuccess = () => resolve(q.result);
    };
  }));
  expect(pending).toBe(1);
  await expect(page.getByRole("button", { name: /por enviar/ })).toHaveAttribute("title", /sessão expirou/);
});
