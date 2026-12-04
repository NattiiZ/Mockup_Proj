import "../styles/PackingReport.css";

const num = (v) => parseFloat(v) || 0;
const fmt = (n, d = 2) => (n ? Number(n).toLocaleString("en-US", { maximumFractionDigits: d }) : "-");
const volumeOf = (b) => (num(b.w) * num(b.l) * num(b.h)) / 1e6;
const hasSize = (b) => [b.w, b.l, b.h].some((v) => v !== "" && v != null);

// กล่องที่ติดกันและเหมือนกันทุกอย่างรวมเป็นใบเดียว เช่น C/NO. 4-18 (แบบในไฟล์ Packing List)
function groupBoxes(boxes) {
  const sig = (b) => JSON.stringify([b.w, b.l, b.h, b.net, b.gross, b.items.map((it) => [it.line, num(it.qty)])]);
  const groups = [];
  boxes.forEach((b) => {
    const g = groups[groups.length - 1];
    const prevNo = g && parseInt(g.last.cartonNo, 10);
    if (g && !Number.isNaN(prevNo) && String(prevNo + 1) === String(b.cartonNo).trim() && sig(g.last) === sig(b)) {
      g.boxes.push(b);
      g.last = b;
    } else groups.push({ boxes: [b], last: b });
  });
  return groups;
}

/** รายงาน Packing List — ข้อมูลเท่าที่ไฟล์ Packing List มี แสดงเป็นการ์ดต่อกล่อง */
export default function PackingReport({ pl, sum }) {
  const groups = groupBoxes(pl.boxes || []);

  const totals = [
    ["จำนวนรวม", fmt(sum.packed, 0), "ชิ้น"],
    ["กล่อง", sum.boxes, "กล่อง"],
    ["Net", fmt(sum.net), "kg"],
    ["Gross", fmt(sum.gross), "kg"],
    ["Volume", fmt(sum.volume, 3), "m³"],
  ];

  return (
    <div className="plr-report">
      <div className="plr-totals">
        {totals.map(([k, v, unit]) => (
          <div key={k}>
            <p className="plr-label">{k}</p>
            <p className="plr-total-value">
              {v} <span>{unit}</span>
            </p>
          </div>
        ))}
      </div>

      {!groups.length ? (
        <p className="plr-empty">ยังไม่มีกล่อง</p>
      ) : (
        <div className="plr-boxes">
          {groups.map((g) => {
            const b = g.boxes[0];
            const n = g.boxes.length;
            return (
              <div key={b.id} className="plr-box">
                <div className="plr-box-head">
                  <div className="flex items-center gap-2">
                    <span className="plr-cno">C/NO. {n > 1 ? `${b.cartonNo}-${g.last.cartonNo}` : b.cartonNo}</span>
                    {n > 1 && <span className="text-xs text-slate-500">{n} กล่อง</span>}
                  </div>
                  <div className="plr-box-spec">
                    <span>{hasSize(b) ? `${b.w || "-"} × ${b.l || "-"} × ${b.h || "-"} cm` : "ไม่ระบุขนาด"}</span>
                    <span>Net {fmt(num(b.net))} kg</span>
                    <span>Gross {fmt(num(b.gross))} kg</span>
                    {n > 1 && <span className="text-slate-400">/กล่อง</span>}
                  </div>
                </div>
                <ul>
                  {b.items.map((it) => {
                    const l = pl.lines[it.line] || {};
                    return (
                      <li key={it.line} className="plr-item">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800">{l.partNo}</p>
                          <p className="text-xs text-slate-500 truncate">{l.description}</p>
                          <p className="text-[11px] text-slate-400">
                            {l.customerPartNo && l.customerPartNo !== "-" ? `P/O ${l.customerPartNo} · ` : ""}PO {l.po}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-slate-800">{fmt(num(it.qty) * n, 0)}</p>
                          {n > 1 && <p className="text-[11px] text-slate-400">{fmt(num(it.qty), 0)} × {n}</p>}
                        </div>
                      </li>
                    );
                  })}
                  {!b.items.length && <li className="plr-item text-xs text-slate-400">กล่องว่าง</li>}
                </ul>
                {n > 1 && (
                  <p className="plr-box-foot">
                    รวม Net {fmt(num(b.net) * n)} · Gross {fmt(num(b.gross) * n)} kg · {fmt(volumeOf(b) * n, 4)} m³
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
