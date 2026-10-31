/**
 * ha.mr QR Maker — pure logic, no DOM dependency.
 *
 * Exports functions to normalize a URL, validate it, compress with ha.mr,
 * and generate a QR object (from lean-qr) encoding the exact compressed link.
 *
 * The QR and the displayed link are the identical string:
 *   https://ha.mr#<payload>
 * where <payload> = compress(input, outputAlphabetASCII).
 *
 * Importing this module in Node or the browser works.
 *
 * @module core
 */
import { compress } from "./vendor/compress.js";
import { outputAlphabetASCII } from "./vendor/alphabets.js";
import { generate, mode, correction } from "./vendor/lean-qr.js";

/* ───── public constants ───── */
export const HAMR_BASE = "https://ha.mr#";
export const QR_OPTIONS = {
  minVersion: 1,
  maxVersion: 40,
  minCorrectionLevel: correction.L,
  maxCorrectionLevel: correction.H,
};
export const QR_MODES = [mode.numeric, mode.alphaNumeric, mode.ascii];

/* ───── normalization & validation ───── */

/**
 * Normalize raw input: trim, prepend https:// if no scheme.
 * Returns "" for blank input.
 */
export function normalizeInput(raw) {
  const s = raw.trim();
  if (!s) return "";
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : "https://" + s;
}

/**
 * Validate a normalized HTTP(S) URL.
 * @returns {string|null} Error message or null if valid.
 */
export function validateInput(input) {
  let url;
  try { url = new URL(input); } catch {
    return "That doesn't look like a valid link.";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "Only http:// and https:// links can be compressed.";
  }
  if (url.username || url.password) {
    return "Links containing a username or password aren't supported.";
  }
  return null;
}

/* ───── compression & QR ───── */

/**
 * Compress a raw user-typed URL string and produce the display link + QR object.
 *
 * @param {string} rawInput - The user's input (may lack scheme).
 * @returns {{ input: string, payload: string, link: string, qr: object, saved: number }}
 *   - input   normalized URL
 *   - payload ha.mr ASCII payload
 *   - link    "https://ha.mr#<payload>"
 *   - qr      lean-qr QR matrix (has .toCanvas, .toDataURL, .toString, .get(x,y))
 *   - saved   relative size change (positive = shorter)
 * @throws {Error} with a user-friendly .message on any problem
 */
export function buildQrFor(rawInput) {
  const input = normalizeInput(rawInput);
  if (!input) throw new Error("Enter a link to compress.");

  const problem = validateInput(input);
  if (problem) throw new Error(problem);

  let payload;
  try {
    payload = compress(input, outputAlphabetASCII);
  } catch (e) {
    console.error("compress() failed:", e);
    throw new Error("This link couldn't be compressed.");
  }
  if (!payload || payload.length === 0) {
    throw new Error("This link couldn't be compressed.");
  }

  const link = HAMR_BASE + payload;

  /* auto QR mode restricted to ASCII-safe encodings (no ECI) */
  let qr;
  try {
    qr = generate(
      mode.auto(link, { modes: QR_MODES }),
      QR_OPTIONS,
    );
  } catch (e) {
    console.error("QR generation failed:", e);
    if (e && e.code === 4) {
      throw new Error("The compressed link is too long to fit in a QR code.");
    }
    throw e; // let caller handle unexpected errors
  }

  const saved = 1 - link.length / input.length;
  return { input, payload, link, qr, saved };
}