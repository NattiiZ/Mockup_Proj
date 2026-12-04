import { useEffect, useMemo, useRef, useState } from "react";
import { X, Trash2 } from "lucide-react";
import { loadOrderRows, isDone, isCancelled } from "../data/packingSource";
import { exportPackingExcel } from "../data/packingExport";
import PackingReport from "./PackingReport";
import { getPackingLists, createPackingList, updatePackingList, sendPackingList, unsendPackingList, deletePackingList } from "../services/api";

const fmt = (n, d = 2) => (n ? Number(n).toLocaleString("en-US", { maximumFractionDigits: d }) : "");
const num = (v) => parseFloat(v) || 0;

const STATUS = { working: "กำลังแพ็ค", done: "แพ็คเสร็จ" };
const TABS = [
  ["todo", "รอแพ็ค"],
  ["all", "Packing List ทั้งหมด"],
  ["working", STATUS.working],
  ["done", STATUS.done],
];

// จำนวนที่ต้องแพ็คของแต่ละรายการ (Pending ในไฟล์ planning = จำนวนสั่ง)
const orderQty = (l) => num(l.pending) || num(l.qty) || num(l.finished);
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const boxesOf = (pl) => pl.boxes || [];
const volumeOf = (b) => (num(b.w) * num(b.l) * num(b.h)) / 1e6;

// จำนวนที่แพ็คแล้วต่อรายการ (index ตาม pl.lines)
function packedQty(pl) {
  const packed = pl.lines.map(() => 0);
  boxesOf(pl).forEach((b) => b.items.forEach((it) => (packed[it.line] += num(it.qty))));
  return packed;
}

function summary(pl) {
  const packed = packedQty(pl);
  const boxes = boxesOf(pl);
  return {
    order: pl.lines.reduce((s, l) => s + orderQty(l), 0),
    packed: packed.reduce((s, q) => s + q, 0),
    boxes: boxes.length,
    net: boxes.reduce((s, b) => s + num(b.net), 0),
    gross: boxes.reduce((s, b) => s + num(b.gross), 0),
    volume: boxes.reduce((s, b) => s + volumeOf(b), 0),
  };
}

function StatusBadge({ status }) {
  const done = status === "done";
  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${
        done ? "bg-green-100 text-green-700 border-green-200" : "bg-amber-100 text-amber-700 border-amber-200"
      }`}
    >
      {STATUS[status]}
    </span>
  );
}

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB").replace(/\//g, ".") : "");

function SentBadge({ pl }) {
  return (
    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border bg-blue-100 text-[#0C5CA8] border-blue-200" title={pl.sent_by ? `โดย ${pl.sent_by}` : ""}>
      ส่งฝ่ายขายแล้ว {fmtDate(pl.sent_at)}
    </span>
  );
}

// ---------------- หน้าแพ็คของ + เอกสาร Packing List ----------------
function PackingDoc({ pl, onBack, onChange, readOnly, onSend, onUnsend }) {
  const [view, setView] = useState(readOnly || pl.status === "done" ? "doc" : "pack"); // pack = ใส่ของลงกล่อง, doc = รายงาน
  const boxes = boxesOf(pl);
  const [activeBox, setActiveBox] = useState(() => boxes[boxes.length - 1]?.id ?? null);
  const done = pl.status === "done";
  const sent = Boolean(pl.sent_at);
  const locked = done || sent || readOnly;
  const packed = packedQty(pl);
  const sum = summary(pl);

  const setBoxes = (next) => onChange({ ...pl, boxes: next });
  const updateBox = (id, patch) => setBoxes(boxes.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const addBox = () => {
    const last = boxes[boxes.length - 1];
    const box = {
      id: newId(),
      cartonNo: String(boxes.length + 1),
      // ใช้ขนาดกล่องเดิมเป็นค่าเริ่มต้น จะได้ไม่ต้องกรอกซ้ำ
      w: last?.w ?? "",
      l: last?.l ?? "",
      h: last?.h ?? "",
      net: "",
      gross: "",
      items: [],
    };
    setBoxes([...boxes, box]);
    setActiveBox(box.id);
    return box;
  };

  // ใส่รายการลงกล่องที่เลือกอยู่ ด้วยจำนวนที่ยังเหลือ
  const putInBox = (lineIdx) => {
    const remain = orderQty(pl.lines[lineIdx]) - packed[lineIdx];
    let target = boxes.find((b) => b.id === activeBox);
    let list = boxes;
    if (!target) {
      target = { id: newId(), cartonNo: String(boxes.length + 1), w: "", l: "", h: "", net: "", gross: "", items: [] };
      list = [...boxes, target];
      setActiveBox(target.id);
    }
    const exists = target.items.find((it) => it.line === lineIdx);
    const items = exists
      ? target.items.map((it) => (it.line === lineIdx ? { ...it, qty: num(it.qty) + Math.max(remain, 0) } : it))
      : [...target.items, { line: lineIdx, qty: Math.max(remain, 0) }];
    setBoxes(list.map((b) => (b.id === target.id ? { ...b, items } : b)));
  };

  const setItemQty = (boxId, lineIdx, qty) =>
    updateBox(boxId, { items: boxes.find((b) => b.id === boxId).items.map((it) => (it.line === lineIdx ? { ...it, qty } : it)) });
  const removeItem = (boxId, lineIdx) =>
    updateBox(boxId, { items: boxes.find((b) => b.id === boxId).items.filter((it) => it.line !== lineIdx) });
  const removeBox = (id) => setBoxes(boxes.filter((b) => b.id !== id));

  const finish = () => {
    if (done) {
      onChange({ ...pl, status: "working" });
      return setView("pack");
    }
    const left = pl.lines.filter((l, i) => orderQty(l) - packed[i] > 0).length;
    if (left && !confirm(`ยังแพ็คไม่ครบ ${left} รายการ ต้องการปิดงานเลยหรือไม่?`)) return;
    onChange({ ...pl, status: "done" });
    setView("doc");
  };

  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    setExporting(true);
    try {
      await exportPackingExcel(pl, orderQty);
    } catch (err) {
      alert(`Export ไม่สำเร็จ: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  const btn = "px-4 py-2 font-bold rounded-xl cursor-pointer text-sm";
  const field = "px-2 py-1 border border-slate-300 rounded-md text-sm text-right bg-white disabled:bg-slate-100";

  return (
    <div className="p-6 space-y-4">
      <div className="space-y-3">
        <button type="button" onClick={onBack} className="text-sm text-slate-500 hover:text-[#0C5CA8] cursor-pointer">
          ← กลับไปหน้า Packing
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-800">{pl.no}</h1>
              <StatusBadge status={pl.status} />
              {sent && !readOnly && <SentBadge pl={pl} />}
            </div>
            <p className="text-sm font-semibold text-slate-700 mt-1">{pl.customer}</p>
            <p className="text-xs text-slate-500">
              PO {pl.po} · SO {pl.so} · วันที่ {pl.date}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={exporting} onClick={exportExcel} className={`${btn} bg-white border border-slate-300 text-slate-700 disabled:opacity-40`}>
              {exporting ? "กำลังสร้างไฟล์..." : "Export Excel"}
            </button>
            {!readOnly && !sent && (
              <button
                type="button"
                onClick={finish}
                className={`${btn} text-white ${done ? "bg-slate-700 hover:bg-slate-800" : "bg-green-600 hover:bg-green-700"}`}
              >
                {done ? "กลับไปแก้ไข" : "แพ็คเสร็จแล้ว"}
              </button>
            )}
            {!readOnly && done && !sent && (
              <button type="button" onClick={onSend} className={`${btn} bg-[#0C5CA8] hover:bg-[#0a4d8c] text-white`}>
                ส่งให้ฝ่ายขาย
              </button>
            )}
            {!readOnly && sent && (
              <button type="button" onClick={onUnsend} className={`${btn} bg-white border border-slate-300 text-slate-700`}>
                ยกเลิกการส่ง
              </button>
            )}
          </div>
        </div>
        {/* แพ็คเสร็จแล้วแสดงแค่รายงาน */}
        {!readOnly && !done && (
          <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
            {[
              ["pack", "แพ็คของ"],
              ["doc", "ดูรายงาน"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold cursor-pointer ${view === id ? "bg-white text-[#0C5CA8] shadow-sm" : "text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* สรุป */}
      {view === "pack" && <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 print:hidden">
        {[
          ["แพ็คแล้ว", `${sum.packed.toLocaleString()} / ${sum.order.toLocaleString()} ชิ้น`, sum.packed >= sum.order && sum.order > 0],
          ["จำนวนกล่อง", `${sum.boxes} กล่อง`],
          ["น้ำหนักสุทธิ (N.W.)", `${fmt(sum.net) || 0} kg`],
          ["น้ำหนักรวม (G.W.)", `${fmt(sum.gross) || 0} kg`],
          ["ปริมาตร", `${fmt(sum.volume, 4) || 0} m³`],
        ].map(([label, value, ok]) => (
          <div key={label} className="bg-white rounded-xl shadow-sm px-4 py-3">
            <p className="text-xs text-slate-500">{label}</p>
            <p className={`text-lg font-bold ${ok ? "text-green-700" : "text-slate-800"}`}>{value}</p>
          </div>
        ))}
      </div>}

      {view === "pack" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-4 items-start">
          {/* รายการที่ต้องหาของ */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800">รายการที่ต้องแพ็ค</h3>
              <p className="text-xs text-slate-500">หาของแล้วกด "ใส่กล่อง" เพื่อใส่ลงกล่องที่เลือกอยู่ (กรอบสีน้ำเงิน)</p>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-left text-xs">
                <tr>
                  <th className="px-3 py-2">Material Code</th>
                  <th>รายละเอียด</th>
                  <th className="text-right">สั่ง</th>
                  <th className="text-right">แพ็คแล้ว</th>
                  <th className="text-right">เหลือ</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {pl.lines.map((l, i) => {
                  const remain = orderQty(l) - packed[i];
                  return (
                    <tr key={i} className={`border-t border-slate-100 ${remain <= 0 ? "bg-green-50/60" : ""}`}>
                      <td className="px-3 py-2 whitespace-nowrap font-semibold">{l.partNo}</td>
                      <td className="text-xs text-slate-600 max-w-[220px] truncate" title={l.description}>{l.description}</td>
                      <td className="text-right">{orderQty(l)}</td>
                      <td className="text-right">{packed[i]}</td>
                      <td className={`text-right font-bold ${remain > 0 ? "text-amber-700" : remain < 0 ? "text-red-600" : "text-green-700"}`}>
                        {remain > 0 ? remain : remain < 0 ? `เกิน ${-remain}` : "ครบ"}
                      </td>
                      <td className="text-right pr-3">
                        {!locked && remain > 0 && (
                          <button
                            type="button"
                            onClick={() => putInBox(i)}
                            className="px-2.5 py-1 rounded-lg bg-[#0C5CA8] hover:bg-[#0a4d8c] text-white text-xs font-bold cursor-pointer"
                          >
                            ใส่กล่อง
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* กล่อง */}
          <div className="space-y-3 min-w-0">
            {boxes.map((b) => {
              const active = b.id === activeBox;
              return (
                <div
                  key={b.id}
                  onClick={() => setActiveBox(b.id)}
                  className={`bg-white rounded-2xl shadow-sm p-4 border-2 cursor-pointer ${active ? "border-[#0C5CA8]" : "border-transparent"}`}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className="font-bold text-slate-800">กล่อง C/NO.</span>
                    <input
                      value={b.cartonNo}
                      disabled={locked}
                      onChange={(e) => updateBox(b.id, { cartonNo: e.target.value })}
                      className={`${field} w-16 text-center`}
                    />
                    {active && !locked && <span className="text-xs font-semibold text-[#0C5CA8]">กำลังใส่กล่องนี้</span>}
                    {!locked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!b.items.length || confirm(`ลบกล่อง ${b.cartonNo}?`)) removeBox(b.id);
                        }}
                        className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                        title="ลบกล่อง"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-3">
                    <span>ขนาด (cm)</span>
                    {["w", "l", "h"].map((k, i) => (
                      <span key={k} className="flex items-center gap-1">
                        {i > 0 && "x"}
                        <input
                          value={b[k]}
                          disabled={locked}
                          placeholder={k.toUpperCase()}
                          inputMode="decimal"
                          onChange={(e) => updateBox(b.id, { [k]: e.target.value })}
                          className={`${field} w-14`}
                        />
                      </span>
                    ))}
                    <span className="ml-2">N.W.</span>
                    <input value={b.net} disabled={locked} inputMode="decimal" onChange={(e) => updateBox(b.id, { net: e.target.value })} className={`${field} w-16`} />
                    <span>G.W.</span>
                    <input value={b.gross} disabled={locked} inputMode="decimal" onChange={(e) => updateBox(b.id, { gross: e.target.value })} className={`${field} w-16`} />
                    <span>kg</span>
                  </div>

                  {!b.items.length ? (
                    <p className="text-xs text-slate-400 py-2 text-center border border-dashed border-slate-200 rounded-lg">กล่องว่าง — กด "ใส่กล่อง" จากรายการด้านซ้าย</p>
                  ) : (
                    <table className="w-full text-sm">
                      <tbody>
                        {b.items.map((it) => {
                          const l = pl.lines[it.line];
                          return (
                            <tr key={it.line} className="border-t border-slate-100">
                              <td className="py-1.5 font-semibold whitespace-nowrap">{l?.partNo}</td>
                              <td className="text-xs text-slate-500 max-w-[160px] truncate">{l?.description}</td>
                              <td className="text-right w-24">
                                <input
                                  value={it.qty}
                                  disabled={locked}
                                  inputMode="numeric"
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => setItemQty(b.id, it.line, e.target.value)}
                                  className={`${field} w-16`}
                                />{" "}
                                <span className="text-xs text-slate-500">ชิ้น</span>
                              </td>
                              <td className="w-8 text-right">
                                {!locked && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeItem(b.id, it.line);
                                    }}
                                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                    title="เอาออกจากกล่อง"
                                  >
                                    <X size={14} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
            {!locked && (
              <button
                type="button"
                onClick={addBox}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-[#0C5CA8] text-[#0C5CA8] font-bold text-sm cursor-pointer"
              >
                + เพิ่มกล่องใหม่
              </button>
            )}
          </div>
        </div>
      ) : (
        <PackingReport pl={pl} sum={sum} />
      )}
    </div>
  );
}

// ---------------- หน้า Packing หลัก ----------------
export default function PackingPage({ currentUser }) {
  // ฝ่ายขาย: ดูได้อย่างเดียว เห็นเฉพาะใบที่ฝ่ายแพ็คส่งมาแล้ว
  const isSales = currentUser?.role === "saler";
  const [rows, setRows] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(!isSales);
  const [lists, setLists] = useState([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [tab, setTab] = useState(isSales ? "all" : "todo");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const saveTimers = useRef({});

  const errText = (err) => err.response?.data?.detail || err.message;
  const withDate = (pl) => ({ ...pl, date: fmtDate(pl.created_at) });

  useEffect(() => {
    getPackingLists()
      .then((data) => setLists(data.map(withDate)))
      .catch((err) => setLoadError(`โหลด Packing List ไม่สำเร็จ: ${errText(err)}`))
      .finally(() => setListsLoading(false));
  }, []);

  useEffect(() => {
    if (isSales) return;
    let cancelled = false;
    loadOrderRows()
      .then(({ rows }) => {
        if (cancelled) return;
        if (!rows.length) setLoadError("ไม่พบไฟล์ที่มีคอลัมน์ Status Packed — ให้ฝ่ายขายอัปโหลดไฟล์ planning ใน File Manager ก่อน");
        setRows(
          rows
            .map((r, id) => ({
              ...r,
              id,
              week: r.week ?? r.planDate ?? "",
              pending: r.pending ?? r.qty,
              finished: r.finished ?? r.qty,
              balance: r.balance ?? 0,
            }))
            .filter((r) => !isCancelled(r.statusPacked) && orderQty(r) > 0)
        );
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(`โหลดข้อมูลจากไฟล์ไม่สำเร็จ: ${errText(err)}`);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isSales]);

  const replaceList = (pl) => setLists((prev) => prev.map((l) => (l.id === pl.id ? withDate(pl) : l)));

  const startPacking = async (g) => {
    try {
      const pl = await createPackingList({
        po: g.po,
        so: g.so,
        customer: g.customer || "",
        lines: g.lines.map(({ id, ...l }) => ({ ...l, _row: id })),
      });
      setLists((prev) => [withDate(pl), ...prev]);
      setOpenId(pl.id);
    } catch (err) {
      alert(`สร้าง Packing List ไม่สำเร็จ: ${errText(err)}`);
    }
  };

  // แก้ไขบนหน้าจอทันที แล้วค่อยบันทึกลงระบบ (หน่วงเวลาเล็กน้อยระหว่างพิมพ์)
  const updateList = (pl) => {
    setLists((prev) => prev.map((l) => (l.id === pl.id ? pl : l)));
    clearTimeout(saveTimers.current[pl.id]);
    saveTimers.current[pl.id] = setTimeout(() => {
      updatePackingList(pl.id, { boxes: pl.boxes, status: pl.status }).catch((err) => alert(`บันทึกไม่สำเร็จ: ${errText(err)}`));
    }, 600);
  };
  const flushSave = async (pl) => {
    clearTimeout(saveTimers.current[pl.id]);
    await updatePackingList(pl.id, { boxes: pl.boxes, status: pl.status });
  };

  const sendList = async (pl) => {
    if (!confirm(`ส่ง ${pl.no} (PO ${pl.po} / SO ${pl.so}) ให้ฝ่ายขาย?`)) return;
    try {
      await flushSave(pl);
      replaceList(await sendPackingList(pl.id));
    } catch (err) {
      alert(`ส่งไม่สำเร็จ: ${errText(err)}`);
    }
  };
  const unsendList = async (pl) => {
    if (!confirm(`ยกเลิกการส่ง ${pl.no} ? ฝ่ายขายจะไม่เห็นใบนี้จนกว่าจะส่งใหม่`)) return;
    try {
      replaceList(await unsendPackingList(pl.id));
    } catch (err) {
      alert(`ยกเลิกไม่สำเร็จ: ${errText(err)}`);
    }
  };
  const removeList = async (pl) => {
    if (!confirm(`ลบ ${pl.no} (PO ${pl.po} / SO ${pl.so}) ?`)) return;
    try {
      await deletePackingList(pl.id);
      setLists((prev) => prev.filter((l) => l.id !== pl.id));
    } catch (err) {
      alert(`ลบไม่สำเร็จ: ${errText(err)}`);
    }
  };

  // งานรอแพ็ค = SO ในไฟล์ planning ที่ยังไม่มี Packing List
  const todo = useMemo(() => {
    const used = new Set(lists.map((l) => `${l.po}|${l.so}`));
    const map = new Map();
    rows.forEach((r) => {
      const key = `${r.po}|${r.so || "-"}`;
      if (used.has(key)) return;
      const g = map.get(key) || { key, po: r.po, so: r.so || "-", customer: r.customer, lines: [], reqDate: r.reqDate || "" };
      g.lines.push(r);
      if (r.reqDate && (!g.reqDate || r.reqDate < g.reqDate)) g.reqDate = r.reqDate;
      map.set(key, g);
    });
    return [...map.values()]
      .map((g) => ({ ...g, qty: g.lines.reduce((s, l) => s + orderQty(l), 0), prepared: g.lines.filter((l) => isDone(l.statusPacked)).length }))
      .sort((a, b) => String(a.reqDate).localeCompare(String(b.reqDate)));
  }, [rows, lists]);

  const q = search.trim().toLowerCase();
  const visibleTodo = useMemo(
    () => todo.filter((g) => !q || `${g.po} ${g.so} ${g.customer} ${g.lines.map((l) => l.partNo).join(" ")}`.toLowerCase().includes(q)),
    [todo, q]
  );
  const visible = useMemo(
    () => lists.filter((l) => (tab === "all" || l.status === tab) && (!q || `${l.no} ${l.po} ${l.so} ${l.customer}`.toLowerCase().includes(q))),
    [lists, tab, q]
  );

  const opened = lists.find((l) => l.id === openId);
  if (opened)
    return (
      <PackingDoc
        pl={opened}
        readOnly={isSales}
        onBack={() => setOpenId(null)}
        onChange={updateList}
        onSend={() => sendList(opened)}
        onUnsend={() => unsendList(opened)}
      />
    );

  const count = (k) => (k === "todo" ? todo.length : k === "all" ? lists.length : lists.filter((l) => l.status === k).length);
  const shown = tab === "todo" ? visibleTodo.slice(0, 300) : null;

  return (
    <div className="p-6 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Packing</h1>
          <p className="text-sm text-slate-500">{isSales ? "Packing List ที่ฝ่ายแพ็คส่งมาแล้ว" : "งานจากไฟล์ planning ที่ฝ่ายขายอัปโหลด → หาของ ใส่กล่อง บันทึกน้ำหนัก → ออก Packing List"}</p>
        </div>
        {loading && <span className="text-xs text-slate-500">กำลังโหลดข้อมูลจากไฟล์...</span>}
      </div>

      {loadError && <p className="px-4 py-3 rounded-xl bg-red-100 text-red-700 text-sm">{loadError}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
          {TABS.filter(([id]) => !isSales || id === "all").map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${tab === id ? "bg-[#0C5CA8] text-white shadow" : "text-slate-600"}`}
            >
              {label} <span className="opacity-70">({count(id)})</span>
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหา PO / SO / ลูกค้า / Part"
          className="ml-auto px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm w-72"
        />
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        {tab === "todo" ? (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2.5">PO</th>
                <th>SO</th>
                <th>ลูกค้า</th>
                <th className="text-right">รายการ</th>
                <th className="text-right">จำนวน</th>
                <th className="text-center">Req. Delivery</th>
                <th className="text-center">Prepared</th>
                <th className="w-28" />
              </tr>
            </thead>
            <tbody>
              {!shown.length ? (
                <tr><td colSpan="8" className="p-10 text-center text-slate-500">{loading ? "กำลังโหลด..." : "ไม่มีงานรอแพ็ค"}</td></tr>
              ) : (
                shown.map((g) => (
                  <tr key={g.key} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{g.po}</td>
                    <td>{g.so}</td>
                    <td className="max-w-[260px] truncate">{g.customer}</td>
                    <td className="text-right">{g.lines.length}</td>
                    <td className="text-right">{g.qty.toLocaleString()}</td>
                    <td className="text-center text-xs text-slate-500">{g.reqDate || "-"}</td>
                    <td className={`text-center text-xs font-bold ${g.prepared === g.lines.length ? "text-green-700" : "text-slate-500"}`}>
                      {g.prepared}/{g.lines.length}
                    </td>
                    <td className="text-right pr-4">
                      <button
                        type="button"
                        onClick={() => startPacking(g)}
                        className="px-3 py-1.5 rounded-lg bg-[#0C5CA8] hover:bg-[#0a4d8c] text-white text-xs font-bold cursor-pointer"
                      >
                        เริ่มแพ็ค
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2.5">เลขที่</th>
                <th>PO</th>
                <th>SO</th>
                <th>ลูกค้า</th>
                <th className="text-right">แพ็คแล้ว</th>
                <th className="text-right">กล่อง</th>
                <th className="text-right">G.W. (kg)</th>
                <th className="text-center">วันที่</th>
                <th className="text-center">สถานะ</th>
                <th className="w-16" />
              </tr>
            </thead>
            <tbody>
              {!visible.length ? (
                <tr>
                  <td colSpan="10" className="p-10 text-center text-slate-500">
                    {listsLoading ? "กำลังโหลด..." : lists.length ? "ไม่พบรายการ" : isSales ? "ยังไม่มี Packing List ที่ฝ่ายแพ็คส่งมา" : "ยังไม่มี Packing List — เลือกงานจากแท็บ \"รอแพ็ค\""}
                  </td>
                </tr>
              ) : (
                visible.map((pl) => {
                  const s = summary(pl);
                  return (
                    <tr key={pl.id} onClick={() => setOpenId(pl.id)} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer">
                      <td className="px-4 py-2.5 font-bold text-[#0C5CA8]">{pl.no}</td>
                      <td className="font-semibold text-slate-800">{pl.po}</td>
                      <td>{pl.so}</td>
                      <td className="max-w-[240px] truncate">{pl.customer}</td>
                      <td className={`text-right ${s.packed >= s.order ? "text-green-700 font-bold" : ""}`}>
                        {s.packed.toLocaleString()}/{s.order.toLocaleString()}
                      </td>
                      <td className="text-right">{s.boxes || "-"}</td>
                      <td className="text-right">{fmt(s.gross) || "-"}</td>
                      <td className="text-center text-xs text-slate-500">{pl.date}</td>
                      <td className="text-center">
                        <div className="flex flex-col items-center gap-1">
                          <StatusBadge status={pl.status} />
                          {pl.sent_at && !isSales && <SentBadge pl={pl} />}
                        </div>
                      </td>
                      <td className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                        {!isSales && !pl.sent_at && (
                          <button type="button" onClick={() => removeList(pl)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer" title="ลบ">
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
        {tab === "todo" && visibleTodo.length > 300 && (
          <p className="px-4 py-2 text-xs text-slate-500 border-t border-slate-100">แสดง 300 จาก {visibleTodo.length} งาน — ใช้ช่องค้นหาเพื่อหางานที่ต้องการ</p>
        )}
      </div>

    </div>
  );
}
