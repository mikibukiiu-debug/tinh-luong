/* =========================================================
   CẤU HÌNH WEB SALARY
   Dán URL Apps Script (Deploy → Web app URL) vào giữa hai dấu nháy.
   Khi có URL: ai mở web chỉ cần nhập mật khẩu (= SALARY_WEB_KEY
   trong Apps Script) là thấy dữ liệu chung trên Google Sheet.
   URL này để công khai được: không có mật khẩu thì không đọc được dữ liệu.
   KHÔNG dán mật khẩu / KEY vào file này.
   ========================================================= */
window.SALARY_CONFIG = {
  gasUrl: 'https://script.google.com/macros/s/AKfycbxtGozPZOvMz7m3r0Z1W9yUgNXSj1W3v7Muuzsik364NLU0PfqHCutsB_TwS-7oCucn/exec'
};
