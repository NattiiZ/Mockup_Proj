// dropdown แบบเรียบ ๆ ใช้ <select> ของเบราว์เซอร์
// options: [{ value, label }]
export default function Dropdown({
  options,
  value,
  onChange,
  placeholder = "เลือก",
  disabled = false,
  title,
  className = "",
  highlight = false,
}) {
  const hasValue = options.some((o) => o.value === value);

  return (
    <select
      value={hasValue ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      title={title}
      className={`border border-gray-300 rounded px-2 py-1 text-xs bg-white disabled:opacity-60 ${highlight ? "bg-yellow-50 border-yellow-400" : ""} ${className}`}
    >
      {!hasValue && <option value="" disabled>{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
