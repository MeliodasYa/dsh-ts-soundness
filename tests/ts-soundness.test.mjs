import assert from "node:assert/strict";
import test from "node:test";
import { apply as applyPlugin } from "../index.mjs";
import { generateTypeGuardFromInterface } from "../server/guards.mjs";
import { scanTsSoundnessText } from "../server/scanner.mjs";

test("Catches all 6 TypeScript unsoundness escape hatches", () => {
  const brokenTs = `
// @ts-ignore quick bypass
export async function parseCfg(raw: string, res: Response) {
  const obj = JSON.parse(raw) as UserConfig;
  const api = (await res.json()) as ApiPayload;
  const forced = obj as unknown as StrictCfg;
  const val = forced!.nested!.id;
  try {
    return val;
  } catch (err: any) {
    return err.message;
  }
}
export function helper(x: any) { return x; }
`;
  const rules = new Set(scanTsSoundnessText(brokenTs, "src/cfg.ts").map((f) => f.ruleId));
  assert.ok(rules.has("TS_IGNORE_WITHOUT_EXPECT_ERROR"));
  assert.ok(rules.has("UNVALIDATED_JSON_OR_IO_CAST"));
  assert.ok(rules.has("DOUBLE_ESCAPE_CAST_UNKNOWN_ANY"));
  assert.ok(rules.has("CHAINED_NON_NULL_ASSERTION"));
  assert.ok(rules.has("UNSAFE_CATCH_ANY_PROPERTY"));
  assert.ok(rules.has("EXPLICIT_ANY_ESCAPE"));
});

test("Generates zero-dependency runtime Type Guard passing self-audit cleanly", () => {
  const res = generateTypeGuardFromInterface({
    interfaceCode: "export interface Order {\n  id: string;\n  total: number;\n  paid?: boolean;\n}",
  });
  assert.equal(res.ok, true);
  assert.ok(res.guardCode.includes("export function isOrder(val: unknown): val is Order"));
  assert.ok(res.guardCode.includes("Number.isFinite(rec.total)"));
  assert.equal(scanTsSoundnessText(res.guardCode, "guards.ts").length, 0);
});

test("Cordis plugin registration enforces ownerAdmission 403/200", async () => {
  const routes = []; const tools = [];
  applyPlugin({
    inject(deps, fn) {
      if (deps.includes("tools")) fn({ tools: { register: (t) => tools.push(t) } });
      if (deps.includes("webServer")) fn({ connection: { admit: () => ({ peer: { principal: { kind: "owner" } } }) }, webServer: { register: (r) => routes.push(r) } });
    },
  });
  assert.equal(tools.length, 2);
  let status = 0;
  const res = { headersSent: false, writeHead(s) { status = s; }, end() {} };
  await routes[0].handler({ url: "/dsh-ts-soundness/api/state", method: "GET" }, res, { principal: { kind: "guest" } });
  assert.equal(status, 403);
  await routes[0].handler({ url: "/dsh-ts-soundness/api/state", method: "GET" }, res, { principal: { kind: "owner" } });
  assert.equal(status, 200);
});
