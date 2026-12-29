import { useEffect, useRef, useState } from 'react';
import { mergeRecords, needsReview, type Item } from '../../src/collection';
import { downloadCsv } from '../../src/exporters/download';
import { normalize } from '../../src/normalize';
import type { Detection } from '../../src/types/messages';
import { RECORD_KINDS, type RecordKind, type RecordMap } from '../../src/types/records';
import { askPage } from './page-client';
import { RecordsTable } from './RecordsTable';
import { FAILURES, KIND_LABELS, PAGE_LABELS, UNKNOWN_PAGE } from './strings';

type Items = { [K in RecordKind]: Item<K>[] };

const NO_ITEMS: Items = { cases: [], sessions: [], documents: [] };

export function App() {
  const [detection, setDetection] = useState<Detection | 'NO_CONNECTION' | null>(null);
  const [wanted, setWanted] = useState<RecordKind[]>(RECORD_KINDS);
  const [items, setItems] = useState<Items>(NO_ITEMS);
  const [errors, setErrors] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [preview, setPreview] = useState<RecordKind | null>(null);
  const [busy, setBusy] = useState(false);
  // Lets a slow detection notice that the user has moved to another page meanwhile.
  const pageVersion = useRef(0);

  // A detection result only describes the page it was made on.
  useEffect(() => {
    const reset = () => {
      pageVersion.current++;
      setDetection(null);
    };
    const onUpdated = (_id: number, change: { status?: string }, tab: { active: boolean }) => {
      if (tab.active && change.status === 'loading') reset();
    };
    browser.tabs.onActivated.addListener(reset);
    browser.tabs.onUpdated.addListener(onUpdated);
    return () => {
      browser.tabs.onActivated.removeListener(reset);
      browser.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);

  const supported = detection && detection !== 'NO_CONNECTION' ? detection.supported : [];
  const chosen = supported.filter((kind) => wanted.includes(kind));
  const all: Item[] = RECORD_KINDS.flatMap((kind): Item[] => items[kind]);
  const reviewCount = all.filter(needsReview).length;

  async function detect() {
    setBusy(true);
    setNotes([]);
    const version = pageVersion.current;
    const result = (await askPage({ type: 'page:detect' })) ?? 'NO_CONNECTION';
    if (version === pageVersion.current) setDetection(result);
    setBusy(false);
  }

  async function extract(kinds: RecordKind[]) {
    setBusy(true);
    const newNotes: string[] = [];
    const newErrors: string[] = [];
    let current = items;

    for (const kind of kinds) {
      const label = KIND_LABELS[kind];
      const result = await askPage({ type: 'page:extract', kind });
      if (!result?.ok) {
        const detail = result?.detail ? ` (${result.detail})` : '';
        newErrors.push(`${label}: ${FAILURES[result?.code ?? 'NO_CONNECTION']}${detail}`);
        continue;
      }
      const context = { sourceUrl: result.sourceUrl, extractedAt: new Date().toISOString() };
      const { items: next, added, merged } = addRecords(kind, current[kind], result.records, context);
      current = { ...current, [kind]: next };

      const empty = result.records.length === 0 && result.rowErrors.length === 0;
      newNotes.push(
        empty
          ? `${label}: لا توجد نتائج في هذه الصفحة.`
          : `${label}: أضيف ${added}، ودُمج ${merged} مع سجلات مستخرجة سابقًا.`,
      );
      if (result.total !== null && result.total > result.records.length) {
        newNotes.push(`${label}: تذكر الصفحة ${result.total} سجلًا، والمعروض منها الآن ${result.records.length} فقط.`);
      }
      if (result.hasNextPage) {
        newNotes.push(`${label}: استُخرجت الصفحة المعروضة فقط. انتقل إلى الصفحة التالية وكرّر الاستخراج.`);
      }
      if (result.unmappedLabels.length > 0) {
        newNotes.push(`${label}: بيانات معروضة لا يشملها ملف CSV: ${result.unmappedLabels.join('، ')}.`);
      }
      newErrors.push(...result.rowErrors.map(({ row, message }) => `${label}: تعذرت قراءة الصف ${row} (${message})`));
    }

    setItems(current);
    setNotes(newNotes);
    setErrors((previous) => [...previous, ...newErrors]);
    const first = kinds.find((kind) => current[kind].length > 0);
    if (first && preview === null) setPreview(first);
    setBusy(false);
  }

  function select(kind: RecordKind, ids: number[], selected: boolean) {
    setItems((previous) => ({
      ...previous,
      [kind]: previous[kind].map((item) => (ids.includes(item.id) ? { ...item, selected } : item)),
    }));
  }

  async function exportKind(kind: RecordKind) {
    const records = items[kind].filter((item) => item.selected).map((item) => item.record);
    try {
      await downloadCsv(kind, records as RecordMap[typeof kind][]);
      setNotes([`${KIND_LABELS[kind]}: بدأ تنزيل ملف يحتوي على ${records.length} سجل.`]);
    } catch (error) {
      setErrors((previous) => [...previous, `${KIND_LABELS[kind]}: تعذر تنزيل الملف (${String(error)})`]);
    }
  }

  async function copyStructure() {
    const report = await askPage({ type: 'page:describe' });
    if (report === null) return setNotes([FAILURES.NO_CONNECTION]);
    try {
      await navigator.clipboard.writeText(report);
      setNotes(['نُسخ وصف بنية الصفحة مع إخفاء القيم. راجعه قبل مشاركته مع فريق الدعم.']);
    } catch {
      setNotes(['تعذر النسخ إلى الحافظة.']);
    }
  }

  function clear() {
    setItems(NO_ITEMS);
    setErrors([]);
    setNotes([]);
    setPreview(null);
  }

  return (
    <main aria-busy={busy}>
      <header>
        <img src="/icon/48.png" alt="" width="32" height="32" />
        <h1 dir="ltr">Najiz Exporter</h1>
      </header>

      <section>
        <div className="row">
          <h2>الصفحة الحالية</h2>
          <button onClick={detect} disabled={busy}>
            فحص الصفحة
          </button>
        </div>
        <PageStatus detection={detection} />
        {detection !== null && detection !== 'NO_CONNECTION' && (
          <button className="link" onClick={copyStructure} disabled={busy}>
            نسخ وصف بنية الصفحة (دون القيم)
          </button>
        )}
      </section>

      <section>
        <h2>الاستخراج</h2>
        {RECORD_KINDS.map((kind) => (
          <div className="row" key={kind}>
            <label>
              <input
                type="checkbox"
                checked={wanted.includes(kind)}
                disabled={!supported.includes(kind)}
                onChange={(event) =>
                  setWanted((previous) =>
                    event.target.checked ? [...previous, kind] : previous.filter((other) => other !== kind),
                  )
                }
              />
              {KIND_LABELS[kind]}
            </label>
            <button disabled={busy || !supported.includes(kind)} onClick={() => extract([kind])}>
              استخراج {KIND_LABELS[kind]}
            </button>
          </div>
        ))}
        <button className="primary" disabled={busy || chosen.length === 0} onClick={() => extract(chosen)}>
          {busy ? 'جارٍ العمل…' : 'استخراج المحدد'}
        </button>
        <div role="status">
          {notes.map((note, index) => (
            <p className="note" key={index}>
              {note}
            </p>
          ))}
        </div>
      </section>

      <section>
        <div className="row">
          <h2>النتائج</h2>
          <button className="link" onClick={clear} disabled={busy || (all.length === 0 && errors.length === 0)}>
            مسح النتائج
          </button>
        </div>
        <dl className="stats">
          <Stat label="القضايا" value={items.cases.length} />
          <Stat label="الجلسات" value={items.sessions.length} />
          <Stat label="المستندات" value={items.documents.length} />
          <Stat label="سجلات سليمة" value={all.length - reviewCount} />
          <Stat label="تحتاج مراجعة" value={reviewCount} />
          <Stat label="أخطاء" value={errors.length} />
        </dl>
        {errors.length > 0 && (
          <ul className="errors" role="alert">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>المعاينة والتصدير</h2>
        <div className="tabs">
          {RECORD_KINDS.map((kind) => (
            <button
              key={kind}
              aria-pressed={preview === kind}
              disabled={items[kind].length === 0}
              onClick={() => setPreview(preview === kind ? null : kind)}
            >
              معاينة {KIND_LABELS[kind]}
            </button>
          ))}
        </div>
        {preview && items[preview].length > 0 && (
          <RecordsTable
            kind={preview}
            items={items[preview]}
            onSelect={(ids, selected) => select(preview, ids, selected)}
          />
        )}
        {RECORD_KINDS.map((kind) => {
          const selected = (items[kind] as Item[]).filter((item) => item.selected);
          const flagged = selected.filter(needsReview).length;
          return (
            <div className="export" key={kind}>
              <button disabled={busy || selected.length === 0} onClick={() => exportKind(kind)}>
                تصدير {KIND_LABELS[kind]} CSV ({selected.length})
              </button>
              {flagged > 0 && <p className="note">منها {flagged} تحتاج مراجعة</p>}
            </div>
          );
        })}
        <p className="muted">تُصدَّر بيانات المستندات فقط (الاسم والنوع والرابط)، ولا تُنزَّل الملفات نفسها.</p>
      </section>

      <footer>
        <p>
          تبقى البيانات على جهازك ولا تُرسل إلى أي خادم، وتُمسح عند إغلاق هذه اللوحة. تأكد من أن لديك صلاحية تصدير بيانات
          القضايا التي تختارها، واحفظ الملفات في مكان آمن.
        </p>
      </footer>
    </main>
  );
}

function addRecords<K extends RecordKind>(
  kind: K,
  existing: Item<K>[],
  raw: Parameters<typeof normalize>[1][],
  context: Parameters<typeof normalize>[2],
) {
  return mergeRecords(
    kind,
    existing,
    raw.map((record) => normalize(kind, record, context)),
  );
}

function PageStatus({ detection }: { detection: Detection | 'NO_CONNECTION' | null }) {
  if (detection === null) return <p className="muted">افتح الصفحة المطلوبة في ناجز ثم اضغط «فحص الصفحة».</p>;
  if (detection === 'NO_CONNECTION') return <p className="status bad">{FAILURES.NO_CONNECTION}</p>;
  const hint = detection.unread.length > 0 && (
    <p>
      تذكر الصفحة وجود {detection.unread.map((kind) => KIND_LABELS[kind]).join(' و')} لكنها غير معروضة هنا. افتح القسم
      أو الصفحة الخاصة بها ثم أعد الفحص.
    </p>
  );
  if (detection.pageType === 'UNKNOWN') {
    return (
      <div className="status bad">
        <strong>{PAGE_LABELS.UNKNOWN}</strong>
        {hint || <p>{UNKNOWN_PAGE}</p>}
      </div>
    );
  }
  return (
    <div className="status good">
      تم التعرف على الصفحة: <strong>{PAGE_LABELS[detection.pageType]}</strong>
      {hint}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
