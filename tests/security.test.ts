import { test } from "node:test";
import assert from "node:assert/strict";
import { createAdminToken, getAdminPassword, SESSION_SECONDS, verifyAdminToken } from "../lib/admin-auth";
import { clearLimit, clientIp, isLimited, rateLimit } from "../lib/rate-limit";

// valores só de teste
const env = process.env as Record<string, string | undefined>;
const reset = () => { env.ADMIN_PASSWORD = "senha-apenas-de-teste"; env.NODE_ENV = "test"; };

test("a sessão criada é aceita e não guarda a senha", async () => {
  reset();
  const token = (await createAdminToken())!;
  assert.equal(await verifyAdminToken(token), true);
  assert.ok(!token.includes("senha-apenas-de-teste"));
});

test("rejeita token adulterado, vazio ou sem assinatura", async () => {
  reset();
  const [exp, sig] = (await createAdminToken())!.split(".") as [string, string];
  const other = sig.endsWith("0") ? "1" : "0";
  for (const bad of ["", exp, `${exp}.`, `${exp}.${sig.slice(0, -1)}${other}`, `${Number(exp) + 999}.${sig}`]) {
    assert.equal(await verifyAdminToken(bad), false, `deveria rejeitar "${bad.slice(0, 20)}"`);
  }
});

test("a sessão vence depois do prazo", async t => {
  reset();
  const token = (await createAdminToken())!;
  const later = Date.now() + (SESSION_SECONDS + 60) * 1000;
  t.mock.method(Date, "now", () => later);
  assert.equal(await verifyAdminToken(token), false);
});

test("trocar a senha derruba as sessões abertas", async () => {
  reset();
  const token = (await createAdminToken())!;
  env.ADMIN_PASSWORD = "outra-senha-de-teste";
  assert.equal(await verifyAdminToken(token), false);
});

test("em produção, sem senha (ou senha curta) o admin fica trancado", async () => {
  env.NODE_ENV = "production";
  for (const pw of [undefined, "curta"]) {
    if (pw === undefined) delete env.ADMIN_PASSWORD; else env.ADMIN_PASSWORD = pw;
    assert.equal(getAdminPassword(), null);
    assert.equal(await createAdminToken(), null);
  }
  reset();
});

test("o limite bloqueia depois do máximo e libera quando a janela passa", t => {
  let now = 1_000_000;
  t.mock.method(Date, "now", () => now);
  const k = "teste-janela";
  assert.equal(rateLimit(k, 2, 10_000).ok, true);
  assert.equal(rateLimit(k, 2, 10_000).ok, true);
  const blocked = rateLimit(k, 2, 10_000);
  assert.deepEqual(blocked, { ok: false, retryAfterSec: 10 });
  assert.ok(isLimited(k, 2, 10_000) > 0);
  now += 10_001;
  assert.equal(rateLimit(k, 2, 10_000).ok, true);
});

test("cada chave tem a própria contagem e pode ser zerada", () => {
  rateLimit("ip-a", 1, 60_000);
  assert.equal(rateLimit("ip-a", 1, 60_000).ok, false);
  assert.equal(rateLimit("ip-b", 1, 60_000).ok, true);
  clearLimit("ip-a");
  assert.equal(rateLimit("ip-a", 1, 60_000).ok, true);
});

test("o IP vem primeiro da Cloudflare", () => {
  assert.equal(clientIp(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" })), "1.1.1.1");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "2.2.2.2, 3.3.3.3" })), "2.2.2.2");
  assert.equal(clientIp(new Headers()), "unknown");
});
