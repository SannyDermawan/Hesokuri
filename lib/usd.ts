export const USD = 1_000_000n;
/** Commas are only between thousands when they stand there. Else a comma is the decimal one: many phone keyboards have no point. */
export const parseUsd = (s: string): bigint | null => { const t = s.trim().replace("$", ""), m = /^[1-9]\d{0,2}(,\d{3})+(\.|$)/.test(t) ? t.replace(/,/g, "") : t.replace(",", "."); if (!/^\d+(\.\d{1,6})?$/.test(m)) return null; const [a, b = ""] = m.split("."); return BigInt(a) * USD + BigInt((b + "000000").slice(0, 6)); };
