import { needsReview, type Item } from '../../src/collection';
import { CSV_COLUMNS } from '../../src/exporters/csv.exporter';
import type { RecordKind } from '../../src/types/records';
import { FIELD_LABELS, KIND_LABELS } from './strings';

interface Props {
  kind: RecordKind;
  items: Item[];
  onSelect: (ids: number[], selected: boolean) => void;
}

export function RecordsTable({ kind, items, onSelect }: Props) {
  const fields = CSV_COLUMNS[kind].map(([, field]) => field as string);
  const allSelected = items.every((item) => item.selected);

  return (
    <>
      <button
        className="link"
        onClick={() =>
          onSelect(
            items.map((item) => item.id),
            !allSelected,
          )
        }
      >
        {allSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
      </button>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={`معاينة ${KIND_LABELS[kind]}`}>
        <table>
          <thead>
            <tr>
              <th>تصدير</th>
              <th>المراجعة</th>
              {fields.map((field) => (
                <th key={field}>{FIELD_LABELS[field]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const values = item.record as unknown as Record<string, string | null>;
              return (
                <tr key={item.id} className={needsReview(item) ? 'review' : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`تصدير السجل ${index + 1}`}
                      checked={item.selected}
                      onChange={(event) => onSelect([item.id], event.target.checked)}
                    />
                  </td>
                  <td>
                    {item.missing.length > 0 && (
                      <div>ناقص: {item.missing.map((field) => FIELD_LABELS[field]).join('، ')}</div>
                    )}
                    {item.possibleDuplicate && <div>تكرار محتمل</div>}
                    {!needsReview(item) && 'سليم'}
                  </td>
                  {fields.map((field) => (
                    <td key={field} className={item.missing.includes(field) ? 'missing' : undefined}>
                      {values[field] === null ? (
                        <span className="muted">غير متوفر</span>
                      ) : (
                        <div className="value" dir="auto" title={values[field]}>
                          {values[field]}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
