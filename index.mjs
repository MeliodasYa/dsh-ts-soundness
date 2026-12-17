/**
 * dsh-ts-soundness — Host Entry (Cordis plugin).
 */
import { ownerAdmission, sendJson } from "./server/auth.mjs";
import { createTsSoundnessService } from "./server/service.mjs";

export const name = "dsh-ts-soundness";
const API_PREFIX = "/dsh-ts-soundness/api";

export function apply(ctx) {
  const service = createTsSoundnessService({ ctx });

  ctx.on?.("fs/write-intent", (payload) => {
    try {
      const target = payload?.path || payload?.filePath || "";
      const content = payload?.content || payload?.new_content || "";
      if (target && content) service.observeWriteIntent(target, content);
    } catch {}
  });

  ctx.inject?.(["tools"], (toolCtx) => {
    const tools = toolCtx?.tools;
    if (!tools?.register) return;
    tools.register({
      name: "ts_soundness_scan",
      description: "Scan TypeScript files (.ts/.tsx) for unsound runtime escape hatches: 'as unknown as T', unvalidated JSON.parse()/res.json() 'as T', @ts-ignore suppressions, chained '!.prop!' assertions, 'catch (err: any)', and explicit ': any'.",
      parameters: { type: "object", properties: { files: { type: "array", items: { type: "string" } } } },
      output: { schema: { type: "string" }, render: (_args, value) => [{ type: "text", text: String(value) }] },
      async execute(args = {}) { return JSON.stringify(service.scanWorkspace(args), null, 2); },
    });
    tools.register({
      name: "ts_soundness_generate_guard",
      description: "Generate a zero-dependency runtime TypeScript type guard `isX(val: unknown): val is X` from an interface definition.",
      parameters: { type: "object", properties: { interfaceCode: { type: "string" } }, required: ["interfaceCode"] },
      output: { schema: { type: "string" }, render: (_args, value) => [{ type: "text", text: String(value) }] },
      async execute(args = {}) { return JSON.stringify(service.generateGuard(args), null, 2); },
    });
  });

  ctx.inject?.(["connection", "webServer"], (webCtx) => {
    const registerFn = () =>
      webCtx.webServer.register({
        kind: "prefix",
        path: API_PREFIX,
        auth: "required",
        handler: async (req, res, peer) => {
          const admission = ownerAdmission(webCtx.connection, req, peer);
          if (!admission.ok) { sendJson(res, admission.status, { ok: false, error: "unauthorized" }); return; }
          let url;
          try { url = new URL(req.url || "/", "http://localhost"); }
          catch { sendJson(res, 400, { ok: false, error: "invalid-url" }); return; }
          const route = url.pathname.slice(API_PREFIX.length) || "/";
          try { await service.handleHttp(req, res, { route, url, method: req.method || "GET" }); }
          catch (error) {
            ctx.logger?.warn?.(`[dsh-ts-soundness] API error: ${String(error?.message || error)}`);
            sendJson(res, 500, { ok: false, error: "internal", message: String(error?.message || error) });
          }
        },
      });
    if (typeof webCtx.effect === "function") webCtx.effect(registerFn, "dsh-ts-soundness: API routes");
    else registerFn();
  });
}

export default { name, apply };
