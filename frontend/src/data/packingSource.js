import { getFiles, getFilePreview } from "../services/api";
import { DONE_STATUS } from "./mockPackingData";

const clean = (v) => String(v ?? "").replace(/\r?\n/g, " ").trim().toLowerCase();
const findCol = (headers, re) => headers.findIndex((h) => re.test(clean(h)));
const toNum = (v) => (typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, "")) || 0);
// ไฟล์จริงใช้ "Prepared" ส่วนข้อมูลจำลองใช้ "เตรียมเสร็จแล้ว"
export const isDone = (v) => { const s = String(v ?? "").trim(); return s === DONE_STATUS || s.toLowerCase() === "prepared"; };
export const isCancelled = (v) => /^cancel/i.test(String(v ?? "").trim());

// ดึงแถว order จากไฟล์จริงที่มีคอลัมน์ Status Packed
async function loadRealRows() {
  const files = await getFiles();
  const rows = [];

  for (const file of files || []) {
    // อ่านทุกชีต (ชีตแรกของไฟล์มักเป็นหน้าสรุป ไม่มีคอลัมน์ Status Packed)
    const first = await getFilePreview(file.id, undefined, 0, 20000);
    for (const sheet of first.sheets || [first.active_sheet]) {
      const data = sheet === first.active_sheet ? first : await getFilePreview(file.id, sheet, 0, 20000);
      readSheetRows(data, rows);
    }
  }
  return rows;
}

function readSheetRows(data, rows) {
  {
    const headerIdx = (data.header_row || 1) - 1;
    const h = data.rows?.[headerIdx] || [];
    const statusCol = findCol(h, /status.*packed|status_packed/);
    if (statusCol < 0) return;

    const col = (re) => findCol(h, re);
    const c = {
      customer: col(/^name$|^customer( name)?$/),
      so: col(/sales\s*document|^so\s*no\.?$|^so$/),
      po: col(/customer.*purchase.*or|^po\.?\s*no|^po_number/),
      itemPlan: col(/^item$/),
      customerPartNo: col(/customer\s*part\s*no/),
      partNo: col(/material\s*code|haier\s*part\s*no|material\s*no/),
      description: col(/material\s*desc|part\s*desc|material\s*desp/),
      qty: col(/^finshed$|^finished$|^pending$|^q'?ty$/),
      product: col(/^product$/),
      week: col(/^week$/),
      reqDate: col(/req.*deliv/),
      pending: col(/^pending$/),
      finished: col(/^finshed$|^finished$/),
      balance: col(/^balance$/),
      loading: col(/^loading$/),
      orderType: col(/^order\s*type$/),
      job: col(/^job$/),
    };
    const get = (row, key) => (c[key] >= 0 ? row[c[key]] : "");

    data.rows.slice(headerIdx + 1).forEach((row) => {
      if (!row || !String(get(row, "partNo") || "").trim()) return;
      const qty = toNum(get(row, "qty"));
      rows.push({
        customer: get(row, "customer") || "-",
        so: String(get(row, "so") || ""),
        po: String(get(row, "po") || "-"),
        itemPlan: get(row, "itemPlan"),
        customerPartNo: get(row, "customerPartNo") || "",
        partNo: get(row, "partNo") || "",
        description: get(row, "description") || "",
        qty,
        qtyPerBox: qty,
        cartonNo: "",
        size: null,
        netWeight: null,
        grossWeight: null,
        boxes: 0,
        product: get(row, "product") || "",
        week: get(row, "week") || "",
        reqDate: String(get(row, "reqDate") || "").slice(0, 10),
        pending: c.pending >= 0 ? toNum(get(row, "pending")) : qty,
        finished: c.finished >= 0 ? toNum(get(row, "finished")) : qty,
        balance: c.balance >= 0 ? toNum(get(row, "balance")) : 0,
        loading: get(row, "loading") || "",
        orderType: get(row, "orderType") || "",
        job: get(row, "job") ?? "",
        statusPacked: String(row[statusCol] ?? "").trim() || "รอเตรียม",
      });
    });
  }
  return rows;
}

// ดึงข้อมูลจริงจากไฟล์ที่อัปโหลด (ไม่ใช้ข้อมูลจำลองแล้ว) — ถ้าเชื่อมต่อไม่ได้จะ throw ให้หน้าเว็บแสดงข้อผิดพลาด
export async function loadOrderRows() {
  return { rows: await loadRealRows(), isMock: false };
}
