import { test } from "node:test";
import assert from "node:assert/strict";
import { geoFromHeaders, isBot, isLocalHost, VISITOR_ID_RE } from "../lib/visitors";

// só as regras puras: nada aqui consulta o banco
const env = process.env as Record<string, string | undefined>;

test("robôs e pedidos sem identificação não contam", () => {
  for (const ua of [null, "", "Googlebot/2.1", "curl/8.4.0", "HeadlessChrome/120"]) assert.equal(isBot(ua), true, String(ua));
  assert.equal(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36"), false);
});

test("acessos locais não contam", () => {
  for (const h of ["localhost:3000", "127.0.0.1", "192.168.0.10"]) assert.equal(isLocalHost(h), true, h);
  assert.equal(isLocalHost("smashcompendium.com"), false);
});

test("aceita apenas identificador no formato UUID v4", () => {
  assert.ok(VISITOR_ID_RE.test("3f2b8c1a-9d4e-4f6a-8b2c-1d3e5f7a9b0c"));
  assert.ok(!VISITOR_ID_RE.test("abc"));
  assert.ok(!VISITOR_ID_RE.test("3f2b8c1a-9d4e-1f6a-8b2c-1d3e5f7a9b0c"));
});

test("no PC usa só os cabeçalhos da Cloudflare (os da Vercel podem ser forjados)", () => {
  delete env.VERCEL;
  const geo = geoFromHeaders(new Headers({ "cf-ipcountry": "br", "x-vercel-ip-country": "US", "x-vercel-ip-city": "Falsa" }));
  assert.deepEqual(geo, { country: "BR", region: null, city: null });
});

test("na Vercel usa os cabeçalhos dela e decodifica a cidade", () => {
  env.VERCEL = "1";
  const geo = geoFromHeaders(new Headers({ "x-vercel-ip-country": "BR", "x-vercel-ip-country-region": "CE", "x-vercel-ip-city": "S%C3%A3o%20Paulo", "cf-ipcountry": "US" }));
  assert.deepEqual(geo, { country: "BR", region: "CE", city: "São Paulo" });
  delete env.VERCEL;
});

test("país inválido ou desconhecido fica vazio", () => {
  delete env.VERCEL;
  for (const c of ["XX", "T1", "BRASIL"]) assert.equal(geoFromHeaders(new Headers({ "cf-ipcountry": c })).country, null, c);
});
