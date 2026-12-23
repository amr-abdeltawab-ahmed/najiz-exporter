# Najiz Exporter

A Chrome extension that lets a lawyer export the Najiz case data they can already see to CSV files on their own
computer. The interface is in Arabic.

## Status

Phase 1, export to CSV, is written. The automated tests pass, and the extension works in Chromium on mock pages.
The exported files open correctly in Excel. **It has not been tried on a live Najiz page.**

## What it does

It reads the cases, sessions and documents shown on an open Najiz page, lets the lawyer review them, and saves each
kind as a separate CSV file.

It reads only the page on screen, and only after a button press. It never logs in, clicks, changes page, calls the
Najiz API or sends data to a server. Records are held in the panel's memory and are lost when it closes.

## Install

Requires Node.js and Chrome 116 or later.

1. Build the extension:

   ```bash
   npm install
   npm run build
   ```

2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `.output/chrome-mv3` folder.
4. Reload any Najiz tab that was already open.

After rebuilding, press the reload icon on the extension's card, then reload the Najiz tab.

## How to use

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
| صفحة غير مدعومة | Open a supported page, wait for the data and check again. If it is one, press **نسخ وصف بنية الصفحة (دون القيم)**, review the copied outline and send it to the developer. |
| لم يكتمل تحميل الصفحة في الوقت المحدد | Wait for the data to appear, then extract again. |
| تعذرت قراءة الصف | That row was skipped because its layout is unusual. Copy it by hand. |

### Try it without Najiz

```bash
npm run build:fixtures
npm run fixtures
```

Load `.output/chrome-mv3-fixtures` instead, open `http://localhost:4173` and pick a mock page. This build works only on
that address, and all its data is invented.

## Development

```bash
npm test
npm run typecheck
```

Page reading relies on visible Arabic labels, never on CSS classes. If Najiz uses other wording, edit
`src/extractors/labels.ts`. The panel's "نسخ وصف بنية الصفحة (دون القيم)" button copies an outline of the page with
values masked. Review the outline before sharing it.

**Never commit real case data.** Fixtures in `tests/fixtures/` must contain invented data only.

## Known limitations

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
