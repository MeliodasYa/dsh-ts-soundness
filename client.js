/**
 * dsh-ts-soundness — Browser UI (Apple HIG TypeScript Soundness Workbench, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-ts-soundness",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-ts-soundness-panel";
    const SIDE_ID = "dsh-ts-soundness-side";
    const API_BASE = "/dsh-ts-soundness/api";
    const STYLE_ID = "dsh-ts-soundness-style";

    const I18N = {
      en: {
        title: "TS Soundness",
        subtitle: "Double Casts · Unvalidated JSON Casts · @ts-ignore · Chained ! · catch(err: any)",
        auditTab: "Soundness Gaps",
        guardTab: "Type Guard Gen",
        filesScanned: "TS Files",
        hits: "Unsound Spots",
        critical: "Critical (IO Casts)",
        liveAlerts: "Live Alerts",
        scanBtn: "Audit TypeScript",
        scanning: "Auditing...",
        genBtn: "Generate Runtime Guard",
        noScan: "Click Audit TypeScript to catch 'as unknown as T', JSON.parse() as T, @ts-ignore, and catch(err: any).",
        cleanMsg: "Zero unsound casts, unvalidated IO boundaries, or non-null crash chains detected.",
      },
      zh: {
        title: "TS Soundness 类型真安全盾",
        subtitle: "双重 as 强转 · 裸接 JSON.parse as T · @ts-ignore · 链式 ! 断言与 catch(err: any)",
        auditTab: "伪安全隐患",
        guardTab: "生成运行时守卫",
        filesScanned: "已扫 TS 文件",
        hits: "类型真安全缺陷",
        critical: "高危 (IO 强转)",
        liveAlerts: "写入告警",
        scanBtn: "审计 TS 类型真实性",
        scanning: "正在审计...",
        genBtn: "由 Interface 生成 Type Guard",
        noScan: "点击「审计 TS 类型真实性」，抓出骗过 tsc 却会在运行时崩溃的双重强转与未经校验 JSON.parse as T。",
        cleanMsg: "TypeScript 边界类型干净严谨，无假安全强转或非空连环断言！",
      },
    };

    const CSS = `
.ts-root { --ts-bg:#f5f5f7; --ts-surface:#ffffff; --ts-glass:rgba(255,255,255,0.78); --ts-fill:rgba(118,118,128,0.12); --ts-border:rgba(60,60,67,0.12); --ts-text:#1d1d1f; --ts-text-2:rgba(29,29,31,0.68); --ts-blue:#0071e3; --ts-green:#248a3d; --ts-red:#d70015; --ts-red-tint:rgba(255,59,48,0.14); --ts-font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif; --ts-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-family:var(--ts-font); color:var(--ts-text); background:var(--ts-bg); height:100%; display:flex; flex-direction:column; overflow:hidden; -webkit-font-smoothing:antialiased; }
html.dark .ts-root,[data-theme="dark"] .ts-root,[data-color-mode="dark"] .ts-root { --ts-bg:#000000; --ts-surface:#1c1c1e; --ts-glass:rgba(28,28,30,0.78); --ts-fill:rgba(118,118,128,0.24); --ts-border:rgba(255,255,255,0.12); --ts-text:#f5f5f7; --ts-text-2:rgba(245,245,247,0.70); --ts-blue:#0a84ff; --ts-green:#30d158; --ts-red:#ff453a; --ts-red-tint:rgba(255,69,58,0.18); }
@media (prefers-color-scheme:dark) { .ts-root { --ts-bg:#000000; --ts-surface:#1c1c1e; --ts-glass:rgba(28,28,30,0.78); --ts-fill:rgba(118,118,128,0.24); --ts-border:rgba(255,255,255,0.12); --ts-text:#f5f5f7; --ts-text-2:rgba(245,245,247,0.70); --ts-blue:#0a84ff; --ts-green:#30d158; --ts-red:#ff453a; --ts-red-tint:rgba(255,69,58,0.18); } }
.ts-num { font-variant-numeric:tabular-nums; }
.ts-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 16px; background:var(--ts-glass); backdrop-filter:blur(20px) saturate(180%); border-bottom:1px solid var(--ts-border); flex-wrap:wrap; }
.ts-seg { display:inline-flex; padding:2px; gap:2px; background:var(--ts-fill); border-radius:10px; }
.ts-seg button { border:0; background:transparent; color:var(--ts-text-2); font-size:12px; font-weight:500; padding:4px 10px; border-radius:8px; cursor:pointer; }
.ts-seg button[aria-selected="true"] { background:var(--ts-surface); color:var(--ts-text); box-shadow:0 1px 3px rgba(0,0,0,0.12); }
.ts-btn { border:0; border-radius:9999px; font-size:12px; font-weight:500; padding:6px 13px; cursor:pointer; background:var(--ts-fill); color:var(--ts-text); }
.ts-btn-primary { background:var(--ts-blue); color:#fff; }
.ts-body { flex:1; overflow-y:auto; padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
.ts-bento { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:10px; }
.ts-card { background:var(--ts-surface); border:1px solid var(--ts-border); border-radius:14px; padding:13px 15px; }
.ts-kpi-label { font-size:11px; color:var(--ts-text-2); font-weight:500; }
.ts-kpi-val { font-size:21px; font-weight:600; letter-spacing:-0.025em; margin-top:3px; }
.ts-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:9999px; font-size:11px; font-weight:600; border:1px solid var(--ts-border); background:var(--ts-fill); cursor:pointer; }
.ts-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; }
.ts-area { width:100%; min-height:110px; box-sizing:border-box; background:var(--ts-fill); border:1px solid transparent; border-radius:10px; padding:9px 11px; color:var(--ts-text); font-family:var(--ts-mono); font-size:12px; outline:none; resize:vertical; }
`;

    function ensureStyle() { if (typeof document !== "undefined" && !document.getElementById(STYLE_ID)) { const el = document.createElement("style"); el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el); } }
    function BracketsCheckIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M7 4H4v16h3M17 4h3v16h-3" }), h("path", { d: "M9 12l2 2 4-4" })
      );
    }
    async function apiFetch(route, opts = {}) { const res = await fetch(`${API_BASE}${route}`, { headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts }); return res.json(); }
    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() { return this.state.error ? h("div", { className: "ts-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error)) : this.props.children; }
    }

    function TsSoundnessPanel({ defaultLang = "zh" }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("audit");
      const [state, setState] = useState(null);
      const [scan, setScan] = useState(null);
      const [ifaceIn, setIfaceIn] = useState("interface User {\n  id: string;\n  age: number;\n  admin?: boolean;\n}");
      const [gRes, setGRes] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => { ensureStyle(); }, []);
      const refresh = useCallback(async () => { try { const r = await apiFetch("/state"); if (r?.ok) { setState(r); if (r.lastScan) setScan(r.lastScan); } } catch {} }, []);
      useEffect(() => { refresh(); }, [refresh]);

      async function runScan() { setBusy(true); try { const r = await apiFetch("/scan", { method: "POST", body: JSON.stringify({}) }); if (r?.ok) setScan(r); } finally { setBusy(false); } }
      async function genGuard() { setBusy(true); try { setGRes(await apiFetch("/guard", { method: "POST", body: JSON.stringify({ interfaceCode: ifaceIn }) })); } finally { setBusy(false); } }

      return h("div", { className: "ts-root" },
        h("div", { className: "ts-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, h(BracketsCheckIcon, { size: 19 }),
            h("div", null, h("div", { style: { fontSize: 14, fontWeight: 600, letterSpacing: "-0.02em" } }, t.title), h("div", { style: { fontSize: 11, color: "var(--ts-text-2)" } }, t.subtitle))
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("div", { className: "ts-seg" },
              h("button", { "aria-selected": tab === "audit", onClick: () => setTab("audit") }, t.auditTab),
              h("button", { "aria-selected": tab === "guard", onClick: () => setTab("guard") }, t.guardTab)
            ),
            h("button", { className: "ts-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "ts-btn ts-btn-primary", disabled: busy, onClick: runScan }, busy ? t.scanning : t.scanBtn)
          )
        ),
        h("div", { className: "ts-body" },
          h("div", { className: "ts-bento ts-num" },
            h("div", { className: "ts-card" }, h("div", { className: "ts-kpi-label" }, t.filesScanned), h("div", { className: "ts-kpi-val" }, scan?.filesScanned ?? 0)),
            h("div", { className: "ts-card" }, h("div", { className: "ts-kpi-label" }, t.hits), h("div", { className: "ts-kpi-val", style: { color: (scan?.totalFindings || 0) > 0 ? "var(--ts-red)" : "var(--ts-green)" } }, scan?.totalFindings ?? 0)),
            h("div", { className: "ts-card" }, h("div", { className: "ts-kpi-label" }, t.critical), h("div", { className: "ts-kpi-val", style: { color: (scan?.criticalCount || 0) > 0 ? "var(--ts-red)" : "var(--ts-text)" } }, scan?.criticalCount ?? 0)),
            h("div", { className: "ts-card" }, h("div", { className: "ts-kpi-label" }, t.liveAlerts), h("div", { className: "ts-kpi-val" }, state?.liveAlerts?.length ?? 0))
          ),
          tab === "audit" && (!scan ? h("div", { className: "ts-card", style: { color: "var(--ts-text-2)", fontSize: 13 } }, t.noScan)
            : scan.totalFindings === 0 ? h("div", { className: "ts-card", style: { color: "var(--ts-green)", fontSize: 13, fontWeight: 500 } }, t.cleanMsg)
            : h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
                ...scan.findings.slice(0, 60).map((f, idx) => h("div", { key: idx, className: "ts-card" },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                    h("span", { style: { fontFamily: "var(--ts-mono)", fontWeight: 600, fontSize: 12.5 } }, `${f.file}:${f.line}:${f.column}`),
                    h("span", { className: "ts-badge", style: { background: "var(--ts-red-tint)", color: "var(--ts-red)" } }, `${f.severity} · ${f.ruleId}`)
                  ),
                  h("div", { style: { fontSize: 12, color: "var(--ts-text-2)", marginTop: 4 } }, f.message),
                  h("div", { style: { fontSize: 11.5, color: "var(--ts-green)", marginTop: 4 } }, f.fixHint)
                )))),
          tab === "guard" && h("div", { className: "ts-card", style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("textarea", { className: "ts-area", value: ifaceIn, onChange: (e) => setIfaceIn(e.target.value) }),
            h("div", null, h("button", { className: "ts-btn ts-btn-primary", disabled: busy, onClick: genGuard }, t.genBtn)),
            gRes && h("pre", { style: { fontFamily: "var(--ts-mono)", fontSize: 11.5, background: "var(--ts-fill)", padding: "8px 10px", borderRadius: 10, margin: 0, overflowX: "auto" } }, gRes.guardCode || JSON.stringify(gRes, null, 2))
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [scan, setScan] = useState(null);
      useEffect(() => { ensureStyle(); let a = true; const l = async () => { try { const r = await apiFetch("/state"); if (a && r?.ok) setScan(r.lastScan); } catch {} }; l(); const t = setInterval(l, 15000); return () => { a = false; clearInterval(t); }; }, []);
      const c = scan?.totalFindings ?? 0;
      return h("button", { className: "ts-pill ts-num", onClick, title: "Open TS Soundness" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: !scan ? "#8e8e93" : c > 0 ? "#ff3b30" : "#34c759", display: "inline-block" } }),
        h("span", null, scan ? `TS · ${c} unsound` : "TS · Ready")
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = () => () => h(ErrorBoundary, null, h(TsSoundnessPanel, { defaultLang: lang }));
      try {
        ctx.slots?.inject?.("main", function* () { yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap()); });
        ctx.slots?.inject?.("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 72, label: () => "TS Soundness" }, () => h(BracketsCheckIcon, { size: 18 })));
      } catch {}
      try {
        ctx.effect?.(() => ctx.sidebarRightTabs?.register?.({
          id: SIDE_ID, kind: SIDE_ID, priority: "extension", title: () => "TS Soundness",
          guide: [{ id: "tssoundness", order: 62, title: () => "TS Soundness", description: () => "TypeScript Escape-Hatch & Runtime Guard Auditor" }],
        }), "dsh-ts-soundness: side tab");
        ctx.slots?.inject?.("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap()));
        ctx.slots?.inject?.("conversation.session.header.utilities", () => ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-ts-soundness-hdr", order: 44 }, () =>
          h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
        ));
      } catch {}
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
