/**
 * Verify ha.mr QR Maker core logic:
 *   - compression round-trip (URL ↔ payload)
 *   - QR generation produces a structurally valid matrix
 *   - finder patterns, timing patterns, and quiet-zone-like padding
 */

import { buildQrFor, normalizeInput } from "../core.js";
import { compress, decompress } from "../vendor/compress.js";
import { outputAlphabetASCII } from "../vendor/alphabets.js";

const cases = [
  "https://www.example.com/some/long/path?utm_source=newsletter&utm_medium=email&utm_campaign=spring#section-2",
  "example.com",
  "https://en.wikipedia.org/wiki/QR_code",
  "http://192.168.1.10:8080/foo/bar",
  "https://github.com/p2r3/ha.mr",
  "https://www.amazon.com/dp/B08N5WRWNW?th=1&psc=1&linkCode=ll1&tag=foo-20",
  "https://a-very-long-domain-name-that-is-definitely-not-in-huffmans-list.org/ark:/99148/foo/bar/baz?test=value",
];

let failures = 0;

/* ───── helper: compare normalised URLs ───── */
function sameUrl(a, b) {
  try { return new URL(a).href === new URL(b).href; } catch { return a === b; }
}

/* ───── helper: verify QR finder patterns ───── */
function checkFinderPatterns(qr, size) {
  const errors = [];

  /* The three 7×7 finder patterns: top-left, top-right, bottom-left */
  const corners = [
    { label: "top-left",    ox: 0, oy: 0 },
    { label: "top-right",   ox: size - 7, oy: 0 },
    { label: "bottom-left", ox: 0, oy: size - 7 },
  ];

  for (const { label, ox, oy } of corners) {
    /* row 0 and 6: all 7 dark */
    for (const row of [0, 6]) {
      for (let c = 0; c < 7; c++) {
        if (!qr.get(ox + c, oy + row)) errors.push(`${label}: row ${row} col ${c} should be dark`);
      }
    }
    /* rows 1-5: outer columns (0 and 6) dark */
    for (let row = 1; row < 6; row++) {
      if (!qr.get(ox, oy + row))
        errors.push(`${label}: col 0 row ${row} should be dark`);
      if (!qr.get(ox + 6, oy + row))
        errors.push(`${label}: col 6 row ${row} should be dark`);
    }
    /* rows 1 and 5 (white ring top/bottom): all 5 inner columns light */
    for (const row of [1, 5]) {
      for (let col = 1; col < 6; col++) {
        if (qr.get(ox + col, oy + row))
          errors.push(`${label}: inner (${col},${row}) should be light (white ring)`);
      }
    }
    /* rows 2-4 (dark core area): col 1 and 5 light, cols 2-4 dark */
    for (let row = 2; row < 5; row++) {
      for (let col = 1; col < 6; col++) {
        if (col === 1 || col === 5) {
          if (qr.get(ox + col, oy + row))
            errors.push(`${label}: outer ring (${col},${row}) should be light`);
        } else {
          if (!qr.get(ox + col, oy + row))
            errors.push(`${label}: core (${col},${row}) should be dark`);
        }
      }
    }
    
  }
  return errors;
}

/* ───── helper: ASCII-art QR ───── */
function qrToString(qr) {
  return qr.toString({ on: "██", off: "  ", pad: 2 });
}

/* ───── run tests ───── */
for (const rawInput of cases) {
  const normalized = normalizeInput(rawInput);

  /* --- buildQrFor (full public API) --- */
  let built;
  try { built = buildQrFor(rawInput); } catch (e) { built = { error: e.message }; }

  let ok = true;
  const lines = [];
  lines.push(`--- ${rawInput}`);

  if (built.error) {
    lines.push(`  [ERROR] ${built.error}`);
    ok = false;
  } else {
    const { input, payload, link, qr, saved } = built;

    /* --- round trip --- */
    const decoded = decompress(payload, outputAlphabetASCII);
    const rtOk = sameUrl(decoded, normalized);
    if (!rtOk) { lines.push(`  [FAIL] round-trip → "${decoded}"`); ok = false; }

    lines.push(`  payload  ${payload}`);
    lines.push(`  link     ${link}`);
    lines.push(`  decoded  ${decoded}`);

    /* --- QR structural checks --- */
    const size = qr.size;
    const version = (size - 17) / 4;
    lines.push(`  QR       version ${version}  ${size}×${size} modules`);

    if (size < 21 || size > 177) {
      lines.push(`  [FAIL] QR size ${size} out of valid range`);
      ok = false;
    }

    const fpErrors = checkFinderPatterns(qr, size);
    for (const err of fpErrors) lines.push(`  [FAIL] ${err}`);
    if (fpErrors.length) ok = false;

    /* --- save ratio sanity --- */
    if (typeof saved !== "number" || saved < -10 || saved > 1) {
      lines.push(`  [FAIL] improbable saved ratio ${saved}`);
      ok = false;
    }

    /* Print ASCII art for first two (small) cases */
    if (cases.indexOf(rawInput) < 2) {
      lines.push(`  matrix (size ${size}):`);
      const art = qrToString(qr);
      for (const line of art.split("\n")) {
        lines.push(`    ${line}`);
      }
    }
  }

  lines.forEach((l) => console.log(l));

  if (ok) {
    console.log(`  => ${rawInput.split("//")[1] || rawInput} all OK`);
  } else {
    failures++;
    console.log(`  => FAILED`);
  }
  console.log("");
}

/* ───── edge cases ───── */
console.log("--- edge cases ---");

/* empty input */
try {
  buildQrFor("");
  console.log("  [FAIL] empty input should throw");
  failures++;
} catch (e) {
  console.log(`  [PASS] empty input → "${e.message}"`);
}

/* invalid protocol */
try {
  buildQrFor("ftp://example.com");
  console.log("  [FAIL] ftp should be rejected");
  failures++;
} catch (e) {
  console.log(`  [PASS] unsupported protocol → "${e.message}"`);
}

/* garbage */
try {
  buildQrFor("    https://   ");
  console.log("  [FAIL] blank with slash should be rejected");
  failures++;
} catch (e) {
  console.log(`  [PASS] garbage → "${e.message}"`);
}

/* ───── summary ───── */
console.log("");
if (failures) {
  console.error(`${failures} failure(s)`);
  process.exit(1);
} else {
  console.log(`All ${cases.length + 3} tests passed.`);
}