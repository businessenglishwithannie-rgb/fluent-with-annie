import { STATUS_LABEL, type Lead } from "./types";

const COLS: [keyof Lead, string][] = [
  ["leadId", "Lead ID"],
  ["createdAt", "Thời gian đăng ký"],
  ["status", "Trạng thái"],
  ["name", "Họ và tên"],
  ["phone", "Số điện thoại"],
  ["email", "Email"],
  ["job", "Nghề nghiệp/Chức vụ"],
  ["level", "Trình độ"],
  ["goal", "Mục tiêu"],
  ["challenge", "Khó khăn hiện tại"],
  ["timeSlots", "Khung giờ mong muốn"],
  ["trialAt", "Lịch học thử"],
  ["meetLink", "Link Google Meet"],
  ["source", "Nguồn"],
  ["utm_source", "utm_source"],
  ["utm_medium", "utm_medium"],
  ["utm_campaign", "utm_campaign"],
  ["utm_content", "utm_content"],
  ["utm_term", "utm_term"],
  ["submissions", "Số lần đăng ký"],
  ["notes", "Ghi chú tư vấn"],
];

function cell(v: string) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s; // chống chèn công thức khi mở bằng Excel
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Xuất CSV mở được bằng Excel (UTF-8 có BOM để hiện đúng tiếng Việt). */
export function downloadCsv(leads: Lead[]) {
  const lines = [COLS.map((c) => c[1]).join(",")];
  for (const l of leads) {
    lines.push(
      COLS.map(([k]) => {
        if (k === "status") return cell(STATUS_LABEL[l.status] || l.status);
        if (k === "createdAt" || k === "trialAt") return cell(l[k] ? l[k].replace("T", " ").slice(0, 16) : "");
        // Có khoảng trắng để Excel giữ số 0 đầu: 0912 345 678
        if (k === "phone") return cell(l.phone ? l.phone.replace(/^(\d{4})(\d{3})(\d+)$/, "$1 $2 $3") : "");
        return cell(l[k] ?? "");
      }).join(","),
    );
  }
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const d = new Date();
  a.download = `fluent-with-annie-leads-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
