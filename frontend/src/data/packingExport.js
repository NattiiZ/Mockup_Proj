// ส่งออก Packing List เป็น Excel โดยเติมข้อมูลลงไฟล์ต้นแบบ (public/templates/packing-list-template.xlsx)
// ไฟล์ต้นแบบแปลงมาจากไฟล์จริงของฝ่ายแพ็ค จึงคงฟอนต์ เส้นตาราง สี ความกว้างคอลัมน์ และสูตรไว้เหมือนเดิม
// มี 2 ชีต: "confirm" (รายการตาม planning) และ "PACKING" (รายการตามกล่อง)

const TEMPLATE_URL = "/templates/packing-list-template.xlsx";

// ตำแหน่งในไฟล์ต้นแบบ
const PK_FIRST = 6; // แถวข้อมูลแรกของชีต PACKING
const PK_ROWS = 16; // แถวข้อมูลที่มีในต้นแบบ (6-21)
const PK_TAIL = 27; // แถวสุดท้ายของพื้นที่พิมพ์
const CF_FIRST = 2; // แถวข้อมูลแรกของชีต confirm
const CF_ROWS = 1; // ต้นแบบมีแถวข้อมูล 1 แถว (แถว 2) เพิ่มแถวตามจำนวนรายการ

// สีธีมที่ไฟล์เดิมใช้แยกกล่องในชีต confirm (Accent 5, 6, 4, 3 แบบอ่อน) วนใช้ต่อกล่อง
const BOX_THEMES = [8, 9, 7, 6, 5, 4];

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
// เลขล้วนเก็บเป็นตัวเลขแบบไฟล์เดิม ที่มีตัวอักษรเก็บเป็นข้อความ
const numOrText = (v) => (v === "" || v == null ? null : /^\d+$/.test(String(v)) && String(v).length < 15 && !/^0/.test(String(v)) ? Number(v) : String(v));
const toDate = (v) => {
  if (!v) return null;
  const d = new Date(String(v).slice(0, 10));
  return Number.isNaN(d.getTime()) ? String(v) : d;
};

function addRows(ws, at, count, srcRow) {
  // คัดลอกรูปแบบทุกช่องและความสูงจากแถวข้อมูลแรกของต้นแบบ
  const src = ws.getRow(srcRow);
  const height = src.height;
  const styles = [];
  src.eachCell({ includeEmpty: true }, (cell, col) => (styles[col] = JSON.parse(JSON.stringify(cell.style || {}))));
  for (let i = 0; i < count; i++) {
    const row = ws.insertRow(at, []);
    row.height = height;
    styles.forEach((st, col) => st && (row.getCell(col).style = JSON.parse(JSON.stringify(st))));
  }
}

// ทำให้แถวข้อมูลทุกแถวใช้รูปแบบเดียวกับแถวแรก (แถวว่างในต้นแบบมีฟอนต์ไม่เท่ากันบางช่อง)
function matchRowStyle(ws, srcRow, fromRow, toRow) {
  const src = ws.getRow(srcRow);
  for (let r = fromRow; r <= toRow; r++) {
    const row = ws.getRow(r);
    src.eachCell({ includeEmpty: true }, (cell, col) => (row.getCell(col).style = JSON.parse(JSON.stringify(cell.style || {}))));
  }
}

// ExcelJS เปลี่ยนฟอนต์ตั้งต้นของไฟล์เป็น Calibri 11 — คืนเป็น AngsanaUPC 14 แบบไฟล์เดิม
// (ฟอนต์ตั้งต้นมีผลกับช่องว่าง และกับหน่วยความกว้างคอลัมน์ที่ Excel ใช้)
async function restoreDefaultFont(buffer) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file("xl/styles.xml").async("string");
  const fixed = xml.replace(/(<fonts[^>]*>)<font>[\s\S]*?<\/font>/, '$1<font><sz val="14"/><name val="AngsanaUPC"/><family val="1"/><charset val="222"/></font>');
  zip.file("xl/styles.xml", fixed);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export async function exportPackingExcel(pl, orderQty) {
  const { default: ExcelJS } = await import("exceljs");
  const buf = await (await fetch(TEMPLATE_URL)).arrayBuffer();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  wb.calcProperties.fullCalcOnLoad = true;

  // ---------- ชีต PACKING ----------
  const pk = wb.getWorksheet("PACKING");
  const rows = [];
  (pl.boxes || []).forEach((b) =>
    b.items.forEach((it, i) => rows.push({ box: b, first: i === 0, itemNo: i + 1, line: pl.lines[it.line] || {}, qty: num(it.qty) }))
  );
  const extra = Math.max(0, rows.length - PK_ROWS);
  if (extra) addRows(pk, PK_FIRST + PK_ROWS - 1, extra, PK_FIRST);
  const pkLast = PK_FIRST + PK_ROWS - 1 + extra;
  matchRowStyle(pk, PK_FIRST, PK_FIRST + 1, pkLast - 1);

  pk.getCell("E2").value = pl.customer;
  pk.getCell("H2").value = `ORDER No. PO.${pl.po}`;
  pk.getCell("P3").value = pl.date;

  rows.forEach((r, i) => {
    const n = PK_FIRST + i;
    const set = (col, v) => (pk.getCell(`${col}${n}`).value = v);
    set("B", r.itemNo);
    set("C", numOrText(r.line.itemPlan));
    set("D", r.line.po ?? pl.po);
    set("E", r.line.customerPartNo || null);
    set("F", r.line.partNo || null);
    set("G", r.line.description || null);
    set("H", r.qty);
    set("I", r.qty);
    if (r.first) {
      const b = r.box;
      set("A", String(b.cartonNo ?? ""));
      set("J", num(b.w));
      set("K", "X");
      set("L", num(b.l));
      set("M", "X");
      set("N", num(b.h));
      set("O", num(b.net));
      set("P", num(b.gross));
      set("Q", 1);
      set("R", { formula: `+O${n}*Q${n}` });
      set("S", { formula: `+P${n}*Q${n}` });
      set("T", { formula: `+Q${n}*J${n}*L${n}*N${n}/1000000` });
    }
  });

  const tot = pkLast + 2; // แถว Total
  pk.getCell(`G${pkLast + 1}`).value = `SO # ${pl.so}`;
  pk.getCell(`I${tot}`).value = { formula: `SUM(I${PK_FIRST}:I${pkLast})` };
  ["O", "P", "Q", "R", "S", "T"].forEach((c) => (pk.getCell(`${c}${tot}`).value = { formula: `SUM(${c}${PK_FIRST}:${c}${pkLast})` }));
  pk.pageSetup.printArea = `A1:Q${PK_TAIL + extra}`;

  // ---------- ชีต confirm ----------
  const cf = wb.getWorksheet("confirm");
  const packed = pl.lines.map(() => 0);
  (pl.boxes || []).forEach((b) => b.items.forEach((it) => (packed[it.line] += num(it.qty) || 0)));
  // สีพื้นแถวตามกล่อง: พาร์ทที่อยู่กล่องเดียวกันใช้สีเดียวกัน (ใช้สีธีมแบบเดียวกับไฟล์เดิม)
  // พาร์ทที่แบ่งหลายกล่อง ใช้สีของกล่องแรกที่ใส่ / ที่ยังไม่ได้แพ็คไม่มีสีพื้น
  const boxOfLine = pl.lines.map(() => -1);
  (pl.boxes || []).forEach((b, bi) => b.items.forEach((it) => boxOfLine[it.line] < 0 && (boxOfLine[it.line] = bi)));
  const cfExtra = Math.max(0, pl.lines.length - CF_ROWS);
  if (cfExtra) addRows(cf, CF_FIRST + CF_ROWS, cfExtra, CF_FIRST);
  const cfLast = CF_FIRST + Math.max(pl.lines.length, 1) - 1;

  pl.lines.forEach((l, i) => {
    const n = CF_FIRST + i;
    const set = (col, v) => (cf.getCell(`${col}${n}`).value = v);
    set("A", numOrText(l.itemPlan));
    set("B", l.customer || pl.customer);
    set("C", numOrText(l.so ?? pl.so));
    set("D", l.po ?? pl.po);
    set("E", l.customerPartNo || null);
    set("F", l.partNo || null);
    set("G", l.description || null);
    set("H", l.week || null);
    set("I", toDate(l.reqDate));
    set("J", orderQty(l));
    set("K", packed[i]);
    set("L", { formula: `J${n}-K${n}` });
    set("M", l.loading || null);
    const bi = boxOfLine[i];
    const fill =
      bi < 0
        ? { type: "pattern", pattern: "none" }
        : { type: "pattern", pattern: "solid", fgColor: { theme: BOX_THEMES[bi % BOX_THEMES.length], tint: 0.5999938962981048 }, bgColor: { indexed: 64 } };
    for (let c = 1; c <= 13; c++) cf.getRow(n).getCell(c).fill = fill;
  });
  cf.getCell(`K${cfLast + 2}`).value = { formula: `SUM(K${CF_FIRST}:K${cfLast})` };

  const out = await restoreDefaultFont(await wb.xlsx.writeBuffer());
  const url = URL.createObjectURL(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `PACKING LIST ${pl.customer} PO.${pl.po} SO.${pl.so}.xlsx`.replace(/[\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
