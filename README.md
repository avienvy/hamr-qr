# DISCLAIMER

~~THE ENTIRE CODE IS A VIBE-CODED FROM DEEPSEEK V4 FLASH WITH LITTLE REVIEW OVERALL~~
THIS EXTENSION IS VIBE CODED BY THE HELP OF MUSE EMBER 1.1 (PREVIOUSLY BY DEEPSEEK V4 FLASH), IT HAS GONE THROUGH SOME USER REVIEW, THOUGH USER INVENTION STILL REMAIN MINIMAL

# ha.mr QR Maker — Chrome MV3 Extension

A **minimal** Chromium extension that turns any link into a compact **ha.mr** compressed link and a QR code.  
Unlike the official ha.mr page, the **QR content and the displayed link are identical** — there is no separate "QR alphabet" payload.

## The One-String Principle

ha.mr normally offers two outputs:

| Output | Format | Alphabet |
| ------ | ------ | -------- |
| **Link** | `https://ha.mr#<payload>` | Full URL charset (`outputAlphabetASCII`) |
| **QR** | `HTTPS://HA.MR/<payload>` | QR-alphanumeric charset (`outputAlphabetQR`) |

The payloads differ because the two alphabets support different characters, so the QR encodes a **different string** than the link.  
ha.mr's [`standalone.js`](https://github.com/p2r3/ha.mr/blob/main/standalone.js) already shows both modes.

This extension uses **only the link (ASCII) alphabet**:

    original URL  →  compress(input, outputAlphabetASCII)
                  →  "https://ha.mr#<payload>"  ← shown in the UI
                  →  lean-qr encodes exactly that string

Scanning the QR → browser opens `https://ha.mr#<payload>` → ha.mr's client-side script decodes it → prompts you to redirect to the original link.

## Install

### Chromium (Chrome, Edge, …)

1. Extract hamr-qr-extension.crx
2. Open **chrome://extensions** (or any Chromium browser's extensions page).
3. Turn on **Developer mode** (toggle in the top-right).
4. Click **Load unpacked** and select the `hamr-qr-extension` folder.

The toolbar icon appears. Click it to open the popup.


### Firefox (`hamr-qr.xpi`)

The xpi file is already signed, you can install it directly to your browser
~~
The ready-built package is `hamr-qr.xpi` (a ZIP with `manifest.json` at the root).

- **Temporary install** (development): open **about:debugging → This Firefox → Load Temporary Add-on** and select the `.xpi`.
- **Permanent/signed install**: submit the `.xpi` to [addons.mozilla.org](https://addons.mozilla.org/developers/) — AMO signs it and it installs normally.
- Any ZIP/XPI with `manifest.json` at the root also installs via **Install Add-on From File** in about:addons (unsigned `.xpi` is rejected by release Firefox, so use about:debugging or AMO).

Rebuild the package from the project root with:

```bash
python build-xpi.py
```

Firefox-specific manifest keys (add-on `id`, `data_collection_permissions`) live under `browser_specific_settings.gecko`; Chromium ignores that block, so the same folder loads in both browser families.
~~

## Usage

1. **Click the toolbar icon** — the active tab's URL is prefilled automatically.
2. **Edit or paste** any link you want to compress.
3. The compressed link and QR appear instantly.
4. **Copy** the link, **Download PNG** of the QR, or **Open** the ha.mr link in a new tab.

### Options

- All compression runs **entirely in the popup** — no network requests, no analytics.

## Permissions

The only permission required is **`activeTab`**, which is automatically given when you click the toolbar icon.  
It allows the extension to read the current tab's URL so it can pre-fill the input.

No internet access, no background scripts, no data collection.

> **Persistence note:** the extension is popup-only — there is no background worker
> (Chrome) or background page (Firefox) that could be suspended, so it is always
> available from the toolbar in both browsers.

## File Structure

| Path | Role |
| ---- | ---- |
| `manifest.json` | MV3 manifest |
| `popup.html` / `.css` / `.js` | Popup UI |
| `core.js` | Pure logic (URL → link → QR) |
| `vendor/compress.js` | ha.mr link compressor (MIT) |
| `vendor/alphabets.js` | ha.mr output alphabets (MIT) |
| `vendor/lean-qr.js` | QR code generator, minified (MIT) |
| `vendor/*.LICENSE.txt` | License texts |

## Tests

From the extension directory, run:

```bash
node test/verify.mjs
```

This verifies:
- URL → compress → decompress round-trips correctly for 7 test cases
- Generated QR matrices have structurally valid finder patterns (3 × 3 position detection patterns)
- Edge cases (empty input, unsupported protocol, garbage) are caught

## License

- **ha.mr** — MIT © p2r3 (see `vendor/ha.mr-LICENSE.txt`)
- **lean-qr** — MIT © David Evans (see `vendor/lean-qr.LICENSE.txt`)