/* Cắt khoảng trắng / xuống dòng thừa ở biến môi trường (hay bị dính khi dán vào trang Render).
   index.js import file này đầu tiên, trước mọi file đọc process.env. */
for (const [k, v] of Object.entries(process.env)) {
  if (typeof v === "string" && v !== v.trim()) process.env[k] = v.trim();
}
