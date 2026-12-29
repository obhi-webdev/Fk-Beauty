export function Field({
  label,
  value,
  onChange,
  type = "text",
  ...props
}) {
  return (
    <label className="ms-editor-field">
      <span>{label}</span>

      <input
        {...props}
        type={type}
        value={value ?? ""}
        onChange={event => onChange(
          type === "number"
            ? Number(event.target.value)
            : event.target.value
        )}
      />
    </label>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  rows = 5,
  maxLength = 10000,
}) {
  return (
    <label className="ms-editor-field">
      <span>{label}</span>

      <textarea
        rows={rows}
        maxLength={maxLength}
        value={value ?? ""}
        onChange={event => onChange(event.target.value)}
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}) {
  return (
    <label className="ms-editor-field">
      <span>{label}</span>

      <select
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        {options.map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}) {
  return (
    <label className="ms-editor-toggle">
      <span>{label}</span>

      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={event => onChange(event.target.checked)}
      />
    </label>
  );
}
