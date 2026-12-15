export interface RegistryRow {
  name: string;
  url: string;
}

export function RegistryEditor({
  rows,
  onChange,
}: {
  rows: RegistryRow[];
  onChange: (rows: RegistryRow[]) => void;
}) {
  return (
    <div className="form-group">
      <label>Gift Registry / Wishlist Links (optional)</label>
      <p className="form-hint" style={{ marginBottom: 12 }}>
        Add links to your gift registries. These will be shown to guests after they RSVP.
      </p>
      <div>
        {rows.map((row, index) => (
          <div className="registry-link-row" key={index}>
            <div className="registry-link-inputs">
              <input
                type="text"
                className="registry-name"
                aria-label={`Registry name ${index + 1}`}
                placeholder="Registry name (e.g., Amazon, Target)"
                maxLength={50}
                value={row.name}
                onChange={(event) => {
                  const next = rows.slice();
                  next[index] = { ...row, name: event.target.value };
                  onChange(next);
                }}
              />
              <input
                type="url"
                className="registry-url"
                aria-label={`Registry URL ${index + 1}`}
                placeholder="https://..."
                value={row.url}
                onChange={(event) => {
                  const next = rows.slice();
                  next[index] = { ...row, url: event.target.value };
                  onChange(next);
                }}
              />
            </div>
            <button
              type="button"
              className="btn btn-sm btn-danger remove-registry-btn"
              aria-label={`Remove registry link ${index + 1}`}
              onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        style={{ marginTop: 8 }}
        onClick={() => onChange([...rows, { name: '', url: '' }])}
      >
        + Add Registry Link
      </button>
    </div>
  );
}
