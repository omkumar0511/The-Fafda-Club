import { siteInfo } from "../siteInfo.js";

function maskMobile(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length <= 4) return digits;
  return `${"*".repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

function formatReceiptPrice(paise) {
  const rupees = Number(paise || 0) / 100;
  return `Rs ${Number.isInteger(rupees) ? rupees : rupees.toFixed(2)}`;
}

function formatISTDateTime(value) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(value ? new Date(value) : new Date());
  } catch {
    return String(value || "");
  }
}

export async function downloadReceiptPdf(order, { isReprint = false } = {}) {
  if (!order) return;

  const { jsPDF } = await import("jspdf");

  const pageW = 80;
  const margin = 4;
  const contentW = pageW - margin * 2; // 72 mm printable width
  const left = margin;
  const right = pageW - margin;
  const center = pageW / 2;

  // Measure lines with a scratch doc so single-item and long multi-item receipts fit cleanly.
  const measureDoc = new jsPDF({ unit: "mm", format: [pageW, 200] });
  measureDoc.setFont("courier", "normal");

  measureDoc.setFontSize(7.5);
  const addressLines = measureDoc.splitTextToSize(siteInfo.address, contentW);

  measureDoc.setFontSize(8.2);
  const itemBlocks = (order.items || []).map((item) => {
    const title = `${item.qty} x ${item.name}`;
    const price = formatReceiptPrice(item.lineTotalPaise);
    const titleMaxW = contentW - measureDoc.getTextWidth(price) - 2;
    const titleLines = measureDoc.splitTextToSize(title, Math.max(24, titleMaxW));
    const detailLines = item.detail
      ? measureDoc.splitTextToSize(item.detail, contentW - 4)
      : [];
    return { titleLines, price, detailLines };
  });

  measureDoc.setFontSize(7.5);
  const noteLines = order.notes
    ? measureDoc.splitTextToSize(`Note: ${order.notes}`, contentW)
    : [];

  let h = 10; // top padding
  h += 6 + addressLines.length * 3.4 + 4; // shop name + address + phone
  if (isReprint) h += 8;
  h += 4; // divider
  if (order.tokenNumber != null) h += 16; // large token
  h += 5 * 4 + 4; // 5 metadata rows + divider
  for (const blk of itemBlocks) {
    h += blk.titleLines.length * 3.8 + blk.detailLines.length * 3.3 + 2.4;
  }
  h += 4 + 7 + 9; // divider + total + payment box
  if (noteLines.length > 0) h += noteLines.length * 3.4 + 2;
  h += 4 + 8 + 8; // divider + thank you + bottom padding

  const pageH = Math.max(95, Math.ceil(h));
  const doc = new jsPDF({ unit: "mm", format: [pageW, pageH] });
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);

  let y = 8;

  const drawDivider = () => {
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.setLineWidth(0.25);
    doc.line(left, y, right, y);
    doc.setLineDashPattern([], 0);
    y += 4;
  };

  // Shop header
  doc.setFont("courier", "bold");
  doc.setFontSize(12);
  doc.text("THE FAFDA CLUB", center, y, { align: "center" });
  y += 4.8;

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  for (const line of addressLines) {
    doc.text(line, center, y, { align: "center" });
    y += 3.4;
  }
  doc.text(`Tel: ${siteInfo.phone}`, center, y, { align: "center" });
  y += 4;

  if (isReprint) {
    doc.setLineWidth(0.4);
    doc.rect(center - 14, y - 2.6, 28, 6);
    doc.setFont("courier", "bold");
    doc.setFontSize(9.5);
    doc.text("REPRINT", center, y + 1.6, { align: "center" });
    y += 7;
  }

  drawDivider();

  // Token number
  if (order.tokenNumber != null) {
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.text("TOKEN", center, y, { align: "center" });
    y += 9;
    doc.setFontSize(26);
    doc.text(`#${order.tokenNumber}`, center, y, { align: "center" });
    y += 6;
  }

  // Order metadata
  doc.setFont("courier", "normal");
  doc.setFontSize(7.8);
  const metaRows = [
    ["Order:", order.orderNumber],
    ["Placed:", formatISTDateTime(order.createdAt)],
    ["Pickup:", `${order.pickup?.date || ""} ${order.pickup?.slot || ""} IST`],
    ["Name:", String(order.customer?.name || "").slice(0, 26)],
    ["Mobile:", maskMobile(order.customer?.mobile)],
  ];
  for (const [label, val] of metaRows) {
    doc.text(label, left, y);
    doc.text(String(val), right, y, { align: "right" });
    y += 3.9;
  }
  y += 1;

  drawDivider();

  // Line items
  doc.setFontSize(8.2);
  for (const blk of itemBlocks) {
    doc.setFont("courier", "bold");
    blk.titleLines.forEach((line, idx) => {
      doc.text(line, left, y);
      if (idx === 0) doc.text(blk.price, right, y, { align: "right" });
      y += 3.8;
    });
    if (blk.detailLines.length > 0) {
      doc.setFont("courier", "normal");
      doc.setFontSize(7.3);
      for (const line of blk.detailLines) {
        doc.text(line, left + 3, y);
        y += 3.3;
      }
      doc.setFontSize(8.2);
    }
    y += 2;
  }

  drawDivider();

  // Total (no GST or tax lines)
  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL", left, y + 1);
  doc.text(formatReceiptPrice(order.totalPaise), right, y + 1, { align: "right" });
  y += 6.5;

  // Payment status box
  const isPaid = order.paymentStatus === "paid";
  const paidMethod = (order.paidMethod || order.paymentMethod) === "upi" ? "UPI" : "Cash";
  const paymentText = isPaid ? `PAID - ${paidMethod}` : "PAYMENT DUE";
  doc.setLineWidth(0.35);
  doc.rect(left, y - 2, contentW, 7);
  doc.setFontSize(9.5);
  doc.text(paymentText, center, y + 2.7, { align: "center" });
  y += 9;

  if (noteLines.length > 0) {
    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    for (const line of noteLines) {
      doc.text(line, left, y);
      y += 3.4;
    }
    y += 1.5;
  }

  drawDivider();

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.text("Thank you! Enjoy your fafda plate.", center, y + 1, { align: "center" });

  const filePrefix = order.tokenNumber != null ? `token-${order.tokenNumber}-` : "";
  doc.save(`receipt-${filePrefix}${order.orderNumber}.pdf`);
}
