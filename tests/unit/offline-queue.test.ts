import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { _resetDbForTests } from "@/lib/offline/db";
import { enqueue, failedOps, flush, pendingOps } from "@/lib/offline/queue";
import { clearSnapshots, loadSnapshot, saveSnapshot } from "@/lib/offline/snapshot";
import type { SyncOp } from "@/lib/validation/schemas";

const U = "user-1";
let n = 0;
function upsert(habitId: string, date: string, status: "concluido" | "parcial" = "concluido"): SyncOp {
  n++;
  return { opId: `op-${n}`, type: "completion.upsert", payload: { id: `c-${n}`, habitId, date, status, value: 1, note: "", clientUpdatedAt: new Date(2026, 0, 1, 0, 0, n).toISOString() } };
}
function okResponse(statusFor: (opId: string) => string = () => "aplicado") {
  return vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { ops: SyncOp[] };
    return new Response(JSON.stringify({ results: body.ops.map((o) => ({ opId: o.opId, status: statusFor(o.opId), error: statusFor(o.opId) === "rejeitado" ? "Data futura" : undefined })) }), { status: 200 });
  });
}

beforeEach(async () => {
  await _resetDbForTests();
});

describe("fila offline", () => {
  it("guarda operações e a mais recente substitui a anterior do mesmo hábito/dia", async () => {
    await enqueue(U, upsert("h1", "2026-12-09", "parcial"));
    await enqueue(U, upsert("h1", "2026-12-09", "concluido"));
    await enqueue(U, upsert("h2", "2026-12-09"));
    const ops = await pendingOps(U);
    expect(ops).toHaveLength(2);
    expect(ops.find((o) => o.op.payload.habitId === "h1")?.op.type === "completion.upsert" && (ops.find((o) => o.op.payload.habitId === "h1")!.op.payload as { status: string }).status).toBe("concluido");
  });
  it("isola filas por utilizador", async () => {
    await enqueue(U, upsert("h1", "2026-12-09"));
    await enqueue("user-2", upsert("h1", "2026-12-09"));
    expect(await pendingOps(U)).toHaveLength(1);
    expect(await pendingOps("user-2")).toHaveLength(1);
  });
  it("sem rede: nada é apagado", async () => {
    await enqueue(U, upsert("h1", "2026-12-09"));
    const r = await flush(U, vi.fn(async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch);
    expect(r.kind).toBe("offline");
    expect(await pendingOps(U)).toHaveLength(1);
  });
  it("erro do servidor ou sessão expirada: nada é apagado", async () => {
    await enqueue(U, upsert("h1", "2026-12-09"));
    expect((await flush(U, vi.fn(async () => new Response("", { status: 500 })) as unknown as typeof fetch)).kind).toBe("erro");
    expect((await flush(U, vi.fn(async () => new Response("", { status: 401 })) as unknown as typeof fetch)).kind).toBe("nao_autenticado");
    expect(await pendingOps(U)).toHaveLength(1);
  });
  it("só remove após confirmação do servidor; rejeitadas vão para a lista de falhas", async () => {
    await enqueue(U, upsert("h1", "2026-12-08"));
    const bad = upsert("h1", "2026-12-31");
    await enqueue(U, bad);
    const fetchMock = okResponse((id) => (id === bad.opId ? "rejeitado" : "aplicado"));
    const r = await flush(U, fetchMock as unknown as typeof fetch);
    expect(r).toEqual({ kind: "ok", applied: 1, rejected: 1 });
    expect(await pendingOps(U)).toHaveLength(0);
    const failed = await failedOps(U);
    expect(failed).toHaveLength(1);
    expect(failed[0].error).toBe("Data futura");
  });
  it("respostas em falta mantêm a operação pendente", async () => {
    await enqueue(U, upsert("h1", "2026-12-08"));
    const r = await flush(U, vi.fn(async () => new Response(JSON.stringify({ results: [] }), { status: 200 })) as unknown as typeof fetch);
    expect(r.kind).toBe("ok");
    expect(await pendingOps(U)).toHaveLength(1);
  });
  it("uma acção feita durante o envio não é perdida", async () => {
    await enqueue(U, upsert("h1", "2026-12-09", "parcial"));
    const newer = upsert("h1", "2026-12-09", "concluido");
    const fetchMock = vi.fn(async (_u: string, init: RequestInit) => {
      await enqueue(U, newer); // utilizador altera enquanto o pedido está em curso
      const body = JSON.parse(String(init.body)) as { ops: SyncOp[] };
      return new Response(JSON.stringify({ results: body.ops.map((o) => ({ opId: o.opId, status: "aplicado" })) }), { status: 200 });
    });
    await flush(U, fetchMock as unknown as typeof fetch);
    const ops = await pendingOps(U);
    expect(ops).toHaveLength(1);
    expect(ops[0].op.opId).toBe(newer.opId);
  });
  it("envia em lotes de 50", async () => {
    for (let i = 0; i < 120; i++) await enqueue(U, upsert(`h${i}`, "2026-12-09"));
    const fetchMock = okResponse();
    await flush(U, fetchMock as unknown as typeof fetch);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await pendingOps(U)).toHaveLength(0);
  });
  it("snapshot é apagado no fim de sessão mas a fila não", async () => {
    await saveSnapshot({ userId: U, displayName: "A", savedAt: new Date().toISOString(), today: "2026-12-09", habits: [], completions: [] });
    await enqueue(U, upsert("h1", "2026-12-09"));
    expect(await loadSnapshot(U)).toBeDefined();
    await clearSnapshots();
    expect(await loadSnapshot(U)).toBeUndefined();
    expect(await pendingOps(U)).toHaveLength(1);
  });
});
