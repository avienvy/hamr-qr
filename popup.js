/**
 * ha.mr QR Maker — popup UI logic
 *
 * Thin DOM layer over the pure logic in core.js.
 */
import { buildQrFor, HAMR_BASE } from "./core.js";

/* ───── DOM refs ───── */
const $id = (id) => document.getElementById(id);

const U = {
  url:    $id("url"),
  link:   $id("link"),
  canvas: $id("qr"),
  result: $id("result"),
  status: $id("status"),
  error:  $id("error"),
  copy:   $id("copy"),
  dl:     $id("download"),
  open:   $id("open"),
  tab:    $id("use-tab"),
};

/* ───── state ───── */
let current = { link: "", qr: null };
let debTimer;

/* Firefox exposes `browser.*` (promise-based); Chrome exposes `chrome.*`
   (promise-based in MV3). Use whichever exists. */
const api =
  typeof browser !== "undefined" && browser.tabs
    ? browser
    : typeof chrome !== "undefined"
      ? chrome
      : null;

/* ───── helpers ───── */
function showError(msg) {
  U.error.textContent = msg;
  U.error.hidden = false;
  U.result.hidden = true;
}

function clearError() {
  U.error.hidden = true;
  U.error.textContent = "";
}

/* ───── main update ───── */
function update() {
  const raw = U.url.value.trim();
  if (!raw) {
    U.result.hidden = true;
    clearError();
    return;
  }

  let built;
  try {
    built = buildQrFor(raw);
  } catch (e) {
    showError(e.message || "Couldn't process this link.");
    return;
  }

  current = built;

  /* render QR on canvas */
  built.qr.toCanvas(U.canvas, {
    on:  [0x00, 0x00, 0x00, 0xFF],
    off: [0xFF, 0xFF, 0xFF, 0xFF],
    pad: 2,
  });

  /* display link text */
  U.link.value = built.link;
  U.link.title = built.link;

  /* compression-ratio status line */
  const s = built.saved;
  if (s > 0.005) {
    U.status.textContent = `Compressed — ${Math.round(s * 100)}% shorter than the original link`;
  } else if (s < -0.005) {
    U.status.textContent = `Compressed — ${Math.round(-s * 100)}% longer than the original link`;
  } else {
    U.status.textContent = "Compressed — same length as the original link";
  }

  U.result.hidden = false;
  clearError();
}

/* ───── listeners ───── */

U.url.addEventListener("input", () => {
  clearTimeout(debTimer);
  debTimer = setTimeout(update, 180);
});
U.url.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.code === "Enter" || e.keyCode === 13) {
    clearTimeout(debTimer);
    update();
  }
});

/* "Current tab" button */
U.tab.addEventListener("click", loadActiveTab);

function loadActiveTab() {
  if (!api || !api.tabs || !api.tabs.query) return;
  api.tabs
    .query({ active: true, currentWindow: true })
    .then((tabs) => {
      const tab = tabs && tabs[0];
      if (tab && tab.url && /^https?:\/\//i.test(tab.url)) {
        U.url.value = tab.url;
        clearTimeout(debTimer);
        update();
      }
    })
    .catch(() => { });
}

/* Copy link */
U.copy.addEventListener("click", async () => {
  if (!current.link) return;
  try {
    await navigator.clipboard.writeText(current.link);
    flash(U.copy, "Copied!");
  } catch {
    U.link.select();
    document.execCommand("copy");
    flash(U.copy, "Copied!");
  }
});

function flash(btn, text) {
  const orig = btn.textContent;
  btn.textContent = text;
  btn.disabled = true;
  setTimeout(() => {
    btn.textContent = orig;
    btn.disabled = false;
  }, 1200);
}

/* Download PNG via lean-qr's toDataURL */
U.dl.addEventListener("click", () => {
  if (!current.qr) return;
  try {
    const dataUrl = current.qr.toDataURL({
      type: "image/png",
      scale: 8,
      on:  [0x00, 0x00, 0x00, 0xFF],
      off: [0xFF, 0xFF, 0xFF, 0xFF],
      pad: 2,
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "hamr-qr.png";
    a.click();
  } catch (e) {
    console.error("download failed:", e);
    /* fallback: open the canvas data URL in a new tab */
    try {
      const dataUrl = current.qr.toDataURL({ scale: 4 });
      window.open(dataUrl, "_blank");
    } catch { /* give up */ }
  }
});

/* Open compressed link in a new tab */
U.open.addEventListener("click", () => {
  if (!current.link) return;
  if (api && api.tabs) {
    Promise.resolve(api.tabs.create({ url: current.link })).catch(() => {
      window.open(current.link, "_blank");
    });
  } else {
    window.open(current.link, "_blank");
  }
});

/* ───── on open ───── */
loadActiveTab();

/* If no tab URL was prefilled, hide the result */
if (!U.url.value) {
  U.result.hidden = true;
}