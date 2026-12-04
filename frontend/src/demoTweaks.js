// Demo: ติด data-has-text ให้ปุ่มที่มีตัวหนังสือ เพื่อให้ demo.css ซ่อนไอคอนในปุ่มนั้น
// (ปุ่มที่มีแต่ไอคอน เช่น ปุ่มปิด/ดูรหัสผ่าน จะไม่โดนซ่อน)
function mark(root) {
  root.querySelectorAll?.("button, a").forEach((el) => {
    const hasText = el.textContent.trim().length > 0;
    if (hasText) el.setAttribute("data-has-text", "");
    else el.removeAttribute("data-has-text");
  });
}

mark(document);
new MutationObserver(() => mark(document)).observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
});
