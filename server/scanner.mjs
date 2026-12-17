/**
 * TypeScript runtime type-soundness & escape-hatch scanner (zero external dependencies).
 */
import path from "node:path";

const TS_EXTS = new Set([".ts", ".tsx", ".mts", ".cts"]);

export function isEligibleTsFile(filePath) {
  const norm = String(filePath || "").toLowerCase();
  if (norm.endsWith(".d.ts")) return false;
  return TS_EXTS.has(path.extname(norm));
}

function stripCommentsPreserveDirectives(code) {
  // Strip block/line comments except preserve @ts-ignore / @ts-nocheck directives on separate scan
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, "");
}

export function scanTsSoundnessText(rawText, fileLabel = "src/service.ts") {
  const rawLines = String(rawText || "").split(/\r?\n/);
  const codeOnly = stripCommentsPreserveDirectives(rawText);
  const lines = codeOnly.split(/\r?\n/);
  const findings = [];

  const push = ({ ruleId, severity, line, column, snippet, message, fixHint }) => {
    findings.push({ ruleId, severity, file: fileLabel, line, column, snippet: String(snippet || "").trim().slice(0, 140), message, fixHint });
  };

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNum = i + 1;
    const raw = rawLines[i];
    const code = lines[i] || "";

    // 3. @ts-ignore or @ts-nocheck
    const tsIgnoreM = /\/\/\s*(@ts-ignore|@ts-nocheck)\b/.exec(raw);
    if (tsIgnoreM) {
      push({
        ruleId: "TS_IGNORE_WITHOUT_EXPECT_ERROR",
        severity: "MEDIUM",
        line: lineNum,
        column: tsIgnoreM.index + 1,
        snippet: raw,
        message: `${tsIgnoreM[1]} permanently suppresses TypeScript errors even after the root cause changes.`,
        fixHint: "Use `@ts-expect-error -- <reason>` (automatically fails build when error is resolved) or fix the underlying type.",
      });
    }

    if (!code.trim()) continue;

    // 1. Double escape cast: as unknown as T / as any as T
    const doubleCastM = /\bas\s+(?:unknown|any)\s+as\s+[A-Za-z_$]/.exec(code);
    if (doubleCastM) {
      push({
        ruleId: "DOUBLE_ESCAPE_CAST_UNKNOWN_ANY",
        severity: "HIGH",
        line: lineNum,
        column: doubleCastM.index + 1,
        snippet: code,
        message: "Double type assertion (`as unknown as T`) bypasses all TypeScript structural assignability checks.",
        fixHint: "Write a runtime type guard (`val is T`) or validate fields before narrowing.",
      });
    }

    // 2. Unvalidated external IO casts: JSON.parse(...) as T / (await res.json()) as T / req.json() as T
    const ioCastM = /(?:JSON\.parse\s*\([^)]+\)|(?:res|response|req|request)\.json\s*\(\s*\))\s*\)?\s+as\s+(?!unknown\b)[A-Za-z_$]/.exec(code);
    if (ioCastM) {
      push({
        ruleId: "UNVALIDATED_JSON_OR_IO_CAST",
        severity: "CRITICAL",
        line: lineNum,
        column: ioCastM.index + 1,
        snippet: code,
        message: "Untrusted JSON/network payload asserted directly `as T` with zero runtime shape validation.",
        fixHint: "Parse into `unknown` and validate with a generated `isTarget(data)` type guard (or schema validator).",
      });
    }

    // 4. Chained or indexing non-null assertion `!.foo` or `![` or `a!.b!.c`
    const chainBangM = /[A-Za-z0-9_$\])]\!\s*(?:\.|\?\.|\[)[^\n]*?\!/.exec(code) || /\[\s*[^\]]+\s*\]\!\./.exec(code);
    if (chainBangM) {
      push({
        ruleId: "CHAINED_NON_NULL_ASSERTION",
        severity: "HIGH",
        line: lineNum,
        column: chainBangM.index + 1,
        snippet: code,
        message: "Chained or indexed non-null assertion (`!.`) causes unhandled runtime TypeError if element/property is nullish.",
        fixHint: "Replace `!` with optional chaining `?.` and explicit nullish fallback/guard.",
      });
    }

    // 5. Unsafe `catch (err: any)` + direct property access
    const catchAnyM = /\bcatch\s*\(\s*([A-Za-z0-9_$]+)\s*:\s*any\s*\)/.exec(code);
    if (catchAnyM) {
      push({
        ruleId: "UNSAFE_CATCH_ANY_PROPERTY",
        severity: "MEDIUM",
        line: lineNum,
        column: catchAnyM.index + 1,
        snippet: code,
        message: `Catching '${catchAnyM[1]}: any' hides non-Error throws (strings, undefined, custom rejections).`,
        fixHint: `Use \`catch (${catchAnyM[1]}: unknown)\` and narrow with \`${catchAnyM[1]} instanceof Error\`.`,
      });
    } else {
      // 6. Explicit ': any' or '<any>' or 'as any' (avoid double counting if doubleCast/catchAny already matched line)
      const explicitAnyM = /(?::\s*any\b|<\s*any\s*>|\bas\s+any\b)/.exec(code);
      if (explicitAnyM && !doubleCastM) {
        push({
          ruleId: "EXPLICIT_ANY_ESCAPE",
          severity: "MEDIUM",
          line: lineNum,
          column: explicitAnyM.index + 1,
          snippet: code,
          message: "Explicit `any` disables type checking across downstream callers and property accesses.",
          fixHint: "Replace `any` with `unknown` + narrowing or a generic parameter `<T>`.",
        });
      }
    }
  }

  return findings;
}
