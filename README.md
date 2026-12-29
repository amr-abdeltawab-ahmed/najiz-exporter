# Najiz Exporter

[![CI](https://github.com/amr-abdeltawab-ahmed/najiz-exporter/actions/workflows/ci.yml/badge.svg)](https://github.com/amr-abdeltawab-ahmed/najiz-exporter/actions/workflows/ci.yml)
[![License: proprietary](https://img.shields.io/badge/license-proprietary-lightgrey)](LICENSE)

**An unofficial Chrome extension that exports the Najiz case data you can already see to CSV.** A lawyer opens a page, reviews what was read, and saves it on their own computer. The interface is in Arabic.

> [!IMPORTANT]
> This is an independent project. It is not affiliated with or endorsed by Najiz, the Saudi Ministry of Justice or any other government entity. Version 0.1.0 is a **pre-release**: it has been tested on mock pages only, and the live Najiz integration has **not been verified**. Before you use it, check the Najiz terms of use and your own duties of confidentiality.

<img src=".github/images/panel.png" alt="The side panel after reading a mock cases list: three cases found, one of them flagged because its number is missing" width="380">

[Features](#features) · [Quick start](#quick-start) · [Usage](#usage) · [CSV format](#csv-format) · [How it works](#how-it-works) · [Security](#security) · [Development](#development) · [License](#license)

## Features

- **Cases, sessions and documents**, each saved as its own CSV file. For documents, that is the name, type and link, not the file.
- **Review before export.** Records with missing data or a possible duplicate are highlighted and left out until you tick them.
- **Several pages into one file.** Records from each page are added to the ones you have, and repeated ones are merged.
- **Nothing is dropped silently.** Unreadable rows, labels without a column and further pages are reported.
- **Files that open in Excel**, with Arabic text intact and formulas neutralized.
- **Only on request.** It reads the open page after a button press. It never logs in, clicks, changes page, calls the Najiz API or sends data to a server.

## Quick start

You need [Node.js](https://nodejs.org/) 22 or later and Chrome 116 or later.

```sh
git clone https://github.com/amr-abdeltawab-ahmed/najiz-exporter.git
cd najiz-exporter
npm ci
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and pick the `.output/chrome-mv3` folder.
3. Reload any Najiz tab that was already open.

After rebuilding, press the reload icon on the extension's card, then reload the Najiz tab.

### Try it without Najiz

```sh
npm run build:fixtures
npm run fixtures
```

Load `.output/chrome-mv3-fixtures` instead, open <http://localhost:4173> and pick a mock page. This build works only on that address, and all its data is invented.

## Usage

1. **Open Najiz.** Log in as usual and open a cases list, a case, its sessions or its documents. Wait for the data to
   appear.
2. **Open the panel.** Click the Najiz Exporter icon in the Chrome toolbar. If it is hidden, look under the puzzle-piece icon.
3. **Check the page.** Press **فحص الصفحة**. The panel says which kind of page it found.
4. **Extract.** Tick what you want and press **استخراج المحدد**, or use the button for one kind, such as
   **استخراج القضايا**.
5. **Add more pages (optional).** Go to the next page or another case and repeat steps 3 and 4. Records are added to the
   ones you have, and repeated ones are merged.
6. **Review.** Press **معاينة القضايا**, **معاينة الجلسات** or **معاينة المستندات**. Records with missing data (**ناقص**)
   or a possible duplicate (**تكرار محتمل**) are highlighted and not ticked. Tick the ones you want to include.
7. **Export.** Press **تصدير القضايا CSV**, **تصدير الجلسات CSV** or **تصدير المستندات CSV**. The files go to Chrome's
   downloads folder.

Export before closing the panel: closing it, or pressing **مسح النتائج**, clears the records.

### If something goes wrong

| The panel says | What to do |
| --- | --- |
| لا يمكن الوصول إلى هذه الصفحة | Make sure the tab is on `najiz.sa` or `new.najiz.sa`, then reload it. |
| صفحة غير مدعومة | Open a supported page, wait for the data and check again. If it is one, press **نسخ وصف بنية الصفحة (دون القيم)**, review the copied outline and attach it to an issue. |
| لم يكتمل تحميل الصفحة في الوقت المحدد | Wait for the data to appear, then extract again. |
| تعذرت قراءة الصف | That row was skipped because its layout is unusual. Copy it by hand. |

### Known limitations

- Only the page on screen is read. For a list with several pages, move to the next page and extract again.
- A session's status is not read when the page shows it without a label.
- For documents, only the name, type and link are exported, not the files.
- Content inside iframes or shadow DOM is not read.

## CSV format

UTF-8 with BOM, comma separated, CRLF line endings, one file per kind: `najiz-<kind>-YYYY-MM-DD.csv`.
An empty cell means the page did not show the value.

| File | Columns, in order |
| --- | --- |
| `cases` | `case_number`, `case_title`, `case_type`, `case_date`, `plaintiff`, `defendant`, `client_name`, `client_role`, `capacity`, `court`, `court_degree`, `circuit_number`, `case_status`, `judgment_result`, `description`, `source_url`, `extracted_at` |
| `sessions` | `case_number`, `session_date`, `session_time`, `session_status`, `session_type`, `session_minutes`, `source_url`, `extracted_at` |
| `documents` | `case_number`, `document_name`, `document_type`, `document_url`, `download_status`, `extracted_at` |

Rules for anything that imports these files:

- `session_date` and `case_date` are `YYYY-MM-DD` only when clearly Gregorian. Hijri and ambiguous dates are kept as shown.
- `capacity` is the logged-in user's own `الصفة`, which may not be the client's role (`client_role`).
- Text starting with `=`, `+`, `-` or `@` has a leading `'`, so that Excel does not run it as a formula. Remove it on import.
- `case_number` may not be unique. Conflicting records are flagged in the panel and need an explicit choice to export.
- Digits are kept as the page shows them, so `٤٥٠١` and `4501` can be the same case. Convert them before matching files.
- Excel treats case numbers as numbers and may show `4.5E+09` until the column is widened. Saving the file from Excel can
  drop leading zeros, so import the original file, not a copy saved from Excel.
- `extracted_at` is an ISO 8601 UTC time. `download_status` is always `metadata_only`: files are not downloaded.
- Login tokens and similar parameters are removed from links, so some links may not open directly.

## How it works

```mermaid
flowchart LR
  Page[Open Najiz page] -->|visible text| Content[Content script]
  Panel[Side panel] -->|button press| Content
  Content -->|records| Panel
  Panel -->|CSV| Disk[Downloads folder]
```

1. The content script waits until the page has stopped changing, then looks for tables, cards and label/value pairs.
2. It recognizes them by their **visible Arabic labels**, never by CSS classes. An unknown label means a field is left empty, not filled with a guess.
3. The panel normalizes the records, merges them with earlier ones, and flags what needs review. Everything is held in memory.
4. The ticked records are written to a CSV file through Chrome's downloads.

There are no settings, environment variables or server. **Built with** TypeScript, React, [WXT](https://wxt.dev/) (Manifest V3) and Papa Parse.

## Security

- The extension runs on `najiz.sa` and `new.najiz.sa` only, with the permissions `downloads` and `sidePanel`.
- Closing the panel clears the records. The exported files are not encrypted, so keep them somewhere safe.
- Login tokens and similar parameters are removed from links.

To report a vulnerability, follow the [security policy](SECURITY.md).

## Development

```plaintext
entrypoints/
  sidepanel/      the panel: React components, Arabic texts and styles
  content.ts      answers the panel from the open page
  background.ts   opens the panel from the toolbar
src/
  extractors/     labels, page detection, tables, cards and label/value pairs
  exporters/      CSV columns and download
  collection.ts   required fields, duplicates and merging
  normalize.ts    page values to records
tests/            unit tests and mock pages
```

```sh
npm run dev            # development build with reloading
npm test               # unit tests
npm run typecheck
npm run lint
npm run format         # or format:check
```

If Najiz uses other wording, edit [`labels.ts`](src/extractors/labels.ts). The panel's **نسخ وصف بنية الصفحة (دون القيم)** button copies an outline of the page with the values masked. Review it before sharing it.

**Never commit real case data.** The mock pages in `tests/fixtures/` must contain invented data only.

GitHub Actions runs the linter, format check, type check, tests, both builds, a dependency audit and a secret scan on every pull request, and weekly.

## License

Copyright © 2026 Amr Abdeltawab. All rights reserved. The code is public for viewing and evaluation; this is not open-source software. Any other use, including building on it or using it in practice, needs written permission. See [LICENSE](LICENSE).

## Author

[Amr Abdeltawab](https://github.com/amr-abdeltawab-ahmed) · [amrabdeltawab.com](https://www.amrabdeltawab.com)
