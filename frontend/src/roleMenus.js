// เมนูที่ซ่อนตามตำแหน่ง
const HIDDEN_MENUS = {
  packer: ["file"], // ฝ่ายแพ็ค ไม่เห็นหน้าไฟล์
  saler: [], // ฝ่ายขายเห็นหน้า Packing แบบดูอย่างเดียว (เฉพาะใบที่ส่งมาแล้ว)
};

export const canSeeMenu = (role, menu) => !(HIDDEN_MENUS[role] || []).includes(menu);
