/**
 * Deterministic zero-dependency runtime TypeScript Type Guard generator from `interface` definitions.
 */

export function generateTypeGuardFromInterface({ interfaceCode = "" } = {}) {
  const src = String(interfaceCode || "").trim();
  const headerM = src.match(/(?:export\s+)?interface\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\{([\s\S]*)\}/);
  if (!headerM) {
    return { ok: false, error: "Provide a valid TypeScript `interface Name { field: type; }` snippet." };
  }

  const ifaceName = headerM[1];
  const body = headerM[2];
  const checks = [];

  for (const rawLine of body.split(/[;\r\n]+/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//")) continue;
    const fieldM = line.match(/^([A-Za-z_$][A-Za-z0-9_$]*)(\?)?\s*:\s*(.+)$/);
    if (!fieldM) continue;
    const [, prop, optionalMark, rawType] = fieldM;
    const baseType = rawType.trim();

    let pred;
    if (baseType === "string") pred = `typeof rec.${prop} === "string"`;
    else if (baseType === "number") pred = `typeof rec.${prop} === "number" && Number.isFinite(rec.${prop})`;
    else if (baseType === "boolean") pred = `typeof rec.${prop} === "boolean"`;
    else if (baseType.endsWith("[]") || /^Array<.+>$/.test(baseType)) pred = `Array.isArray(rec.${prop})`;
    else pred = `rec.${prop} !== undefined`;

    checks.push(optionalMark ? `(rec.${prop} === undefined || (${pred}))` : pred);
  }

  const guardCode = `export function is${ifaceName}(val: unknown): val is ${ifaceName} {
  if (val === null || typeof val !== "object" || Array.isArray(val)) return false;
  const rec = val as Record<string, unknown>;
  return (
    ${checks.length > 0 ? checks.join(" &&\n    ") : "true"}
  );
}
`;

  return { ok: true, interfaceName: ifaceName, guardCode };
}
