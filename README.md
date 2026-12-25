# Kundan's Text Extractor

A Chrome extension that lets you select any region of a webpage, extract text using multilingual OCR, clean the extracted content, and translate it.

## Features

- **Screen Region Selection:** Select a specific area of a webpage using a drag-to-select interface.
- **Multilingual OCR:** Extract text using Tesseract.js with support for 10 languages.
- **Text Cleanup:** Remove unnecessary characters and whitespace from extracted text.
- **Copy Text:** Copy the original or cleaned text with one click.
- **Translation:** Use supported browser translation APIs or open Google Translate.
- **Keyboard Shortcut:** Press `Alt + Shift + S` to start selecting a screen region.
- **Local OCR Engine:** Tesseract.js and its language data are bundled with the extension.

## Supported OCR Languages

| Language | Code |
|---|---|
| English | eng |
| Spanish | spa |
| French | fra |
| German | deu |
| Hindi | hin |
| Marathi | mar |
| Arabic | ara |
| Russian | rus |
| Simplified Chinese | chi_sim |
| Japanese | jpn |

## Installation

1. Download or clone this repository.
2. Open Google Chrome.
3. Navigate to `chrome://extensions/`.
4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the extension's project folder.

## Usage

1. Open a webpage containing text.
2. Press `Alt + Shift + S` or click the extension icon.
3. Drag to select the screen region you want to capture.
4. Wait for OCR processing.
5. Copy the extracted text or use the cleanup and translation options.

## Technologies Used

- JavaScript
- Chrome Extensions Manifest V3
- Chrome Extension APIs
- Tesseract.js
- WebAssembly (WASM)
- HTML and CSS

## Permissions

The extension uses the following Chrome permissions:

- `activeTab` – Access the active tab when the extension is invoked.
- `scripting` – Inject the selection interface into the active webpage.
- `storage` – Temporarily store screenshot data during processing.
- `offscreen` – Run OCR processing in an offscreen document.

## Privacy

- OCR processing uses the Tesseract.js engine and language data bundled with the extension.
- The captured screenshot is temporarily stored in Chrome session storage for processing.
- The optional Google Translate action sends the extracted text to Google Translate.
- Browser-provided translation features depend on browser support and availability.

## Limitations

- Some restricted Chrome pages do not allow screen selection or script injection.
- Translation features may not be available in every browser.
- OCR accuracy depends on image quality, text clarity, and language.

## Author

**Kundan Atel**

---

If you find this project useful, consider giving the repository a ⭐.
