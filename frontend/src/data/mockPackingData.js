// ข้อมูลจำลองสำหรับหน้า Packing List
// แถว "เตรียมเสร็จแล้ว" นำมาจากไฟล์จริง:
//   PACKING LIST HAIER ELECTRONICS MIDDLE EAST FZE PO.4502013703 S22.05.xls
// แถวสถานะอื่นใส่ไว้เพื่อทดสอบว่าระบบกรองเฉพาะที่เตรียมเสร็จแล้วจริง

export const DONE_STATUS = "เตรียมเสร็จแล้ว";

const HME = "HAIER ELECTRONICS MIDDLE EAST FZE";
const ELX = "ELECTROLUX SEA PTE LTD";
const FNP = "FISHER&PAYKEL APPLIANCES LIMITED";

// cartonNo = เลขกล่อง, size = ขนาดกล่อง W x L x H (cm), weight ต่อกล่อง (kg), boxes = จำนวนกล่อง
export const MOCK_ORDERS = [
  // ---- HAIER ELECTRONICS MIDDLE EAST FZE PO.4502013703 (ชีต confirm / PACKING) ----
  { customer: HME, so: "2500030704", po: "4502013703", itemPlan: 506, customerPartNo: "0064002674BN", partNo: "0064002674BN", description: "DEFROSTING HEATER-/STEEL_HEATER_G3_595", planDate: "W07", qty: 2, qtyPerBox: 2, cartonNo: "1", size: [25, 44, 13], netWeight: 0.33, grossWeight: 0.85, boxes: 1, statusPacked: DONE_STATUS },

  // ---- ELECTROLUX SEA PTE LTD PO 10600013 ----
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "1512801035N", description: "TRAY DRAIN SR-F518 2MK-2-1307-001-00 (SCRAP)", planDate: "", qty: 8, qtyPerBox: 8, cartonNo: "19", size: [61, 75, 26], netWeight: 5, grossWeight: 6.5, boxes: 1, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "1512801035N", description: "TRAY DRAIN SR-F518 2MK-2-1307-001-00 (SCRAP)", planDate: "", qty: 7, qtyPerBox: 7, cartonNo: "20", size: [71, 104, 26], netWeight: 2.5, grossWeight: 17.5, boxes: 1, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "1813001016N", description: "CLIP CBZ", planDate: "", qty: 3, qtyPerBox: 3, cartonNo: "20", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "1517501001N", description: "COVER CBZ", planDate: "", qty: 2, qtyPerBox: 2, cartonNo: "20", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "2MK03216038000N", description: 'DOOR GASKET F (698X537) SR-F440 "289392"', planDate: "", qty: 11, qtyPerBox: 11, cartonNo: "20", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "2MK03216039000N", description: "DOOR GASKET R (698X1021) SR-F440", planDate: "", qty: 14, qtyPerBox: 14, cartonNo: "20", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: DONE_STATUS },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "2MK22203040552N", description: "TRAY CRISPER ETM-4407 (TEMPERED GLASS) SCREEN", planDate: "", qty: 6, qtyPerBox: 6, cartonNo: "21", size: [43, 64.5, 21], netWeight: 13.5, grossWeight: 14, boxes: 1, statusPacked: DONE_STATUS },

  // ---- FISHER&PAYKEL APPLIANCES LIMITED PO.50312002 (ชีตซ่อน Sheet1) ----
  { customer: FNP, so: "", po: "50312002", itemPlan: 286, customerPartNo: "0060854338", partNo: "0060854338", description: "VEG FOAM DR ASSY-/HRF360BDG_S(NZ)", planDate: "", qty: 10, qtyPerBox: 1, cartonNo: "1-10", size: [62, 68, 20], netWeight: 3.1, grossWeight: 5.5, boxes: 10, statusPacked: DONE_STATUS },
  { customer: FNP, so: "", po: "50312002", itemPlan: 284, customerPartNo: "0060854337", partNo: "0060854337", description: "FRZ FOAM DR ASSY-/FT_HRF360BDG_S(NZ)", planDate: "", qty: 4, qtyPerBox: 2, cartonNo: "11-12", size: [62, 68, 20], netWeight: 3.6, grossWeight: 6, boxes: 2, statusPacked: DONE_STATUS },
  { customer: FNP, so: "", po: "50312002", itemPlan: 285, customerPartNo: "0060854336", partNo: "0060854336", description: "FRZ FOAM DR ASSY-/FB_HRF360BDG_S(NZ)", planDate: "", qty: 4, qtyPerBox: 2, cartonNo: "13-14", size: [62, 68, 20], netWeight: 3.6, grossWeight: 6, boxes: 2, statusPacked: DONE_STATUS },
  { customer: FNP, so: "", po: "FPAPO0729201984LREF-HTC", itemPlan: 2751, customerPartNo: "2MK4S101011000N", partNo: "0064002355BN", description: "LAMP SWITCH-/DR_SWITCH_HC-056K_(3PIN)", planDate: "", qty: 4, qtyPerBox: 4, cartonNo: "2", size: [19, 28, 9], netWeight: 0.21, grossWeight: 0.34, boxes: 1, statusPacked: DONE_STATUS },

  // ---- ยังไม่เสร็จ (ต้องไม่ถูกดึงมา) ----
  { customer: HME, so: "2500030711", po: "4502013750", itemPlan: 512, customerPartNo: "0064002680BN", partNo: "0064002680BN", description: "DOOR HANDLE-/HRF_G3", planDate: "W08", qty: 6, qtyPerBox: 6, cartonNo: "", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: "กำลังเตรียม" },
  { customer: ELX, so: "", po: "10600013", itemPlan: null, customerPartNo: "", partNo: "1517501002N", description: "COVER CBZ R", planDate: "", qty: 5, qtyPerBox: 5, cartonNo: "", size: null, netWeight: null, grossWeight: null, boxes: 0, statusPacked: "รอเตรียม" },
];
