import { createPortal } from "react-dom";
import { siteInfo } from "../siteInfo.js";
import "./ThermalReceipt.css";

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

export default function ThermalReceipt({ order, isReprint = false }) {
  if (!order) return null;

  const isPaid = order.paymentStatus === "paid";
  const paidMethod = (order.paidMethod || order.paymentMethod) === "upi" ? "UPI" : "Cash";
  const paymentText = isPaid ? `PAID - ${paidMethod}` : "PAYMENT DUE";

  return createPortal(
    <div className="thermal-receipt-portal" aria-label="Printable receipt">
      <div className="thermal-receipt">
        <div className="receipt-center">
          <p className="receipt-shop-name">The Fafda Club</p>
          <p className="receipt-shop-line">{siteInfo.address}</p>
          <p className="receipt-shop-line">Tel: {siteInfo.phone}</p>
          {isReprint && <p className="receipt-reprint">REPRINT</p>}
        </div>

        <hr className="receipt-divider" />

        {order.tokenNumber != null && (
          <div className="receipt-token-block">
            <p className="receipt-token-label">Token</p>
            <p className="receipt-token-num">#{order.tokenNumber}</p>
          </div>
        )}

        <div className="receipt-meta">
          <div className="receipt-meta-row">
            <span>Order:</span>
            <span>{order.orderNumber}</span>
          </div>
          <div className="receipt-meta-row">
            <span>Placed:</span>
            <span>{formatISTDateTime(order.createdAt)}</span>
          </div>
          <div className="receipt-meta-row">
            <span>Pickup:</span>
            <span>
              {order.pickup?.date} {String(order.pickup?.slot || "")} IST
            </span>
          </div>
          <div className="receipt-meta-row">
            <span>Name:</span>
            <span>{order.customer?.name}</span>
          </div>
          <div className="receipt-meta-row">
            <span>Mobile:</span>
            <span>{maskMobile(order.customer?.mobile)}</span>
          </div>
        </div>

        <hr className="receipt-divider" />

        <ul className="receipt-items">
          {(order.items || []).map((item, idx) => (
            <li key={idx} className="receipt-item">
              <div className="receipt-item-top">
                <span>
                  {item.qty} x {item.name}
                </span>
                <span className="receipt-price">
                  {formatReceiptPrice(item.lineTotalPaise)}
                </span>
              </div>
              {item.detail && (
                <p className="receipt-item-detail">{item.detail}</p>
              )}
            </li>
          ))}
        </ul>

        <hr className="receipt-divider" />

        <div className="receipt-total-row">
          <span>TOTAL</span>
          <span className="receipt-price">{formatReceiptPrice(order.totalPaise)}</span>
        </div>

        <div className="receipt-payment-box">{paymentText}</div>

        {order.notes && (
          <p className="receipt-notes">Note: {order.notes}</p>
        )}

        <hr className="receipt-divider" />

        <p className="receipt-footer">
          Thank you! Enjoy your fafda plate.
        </p>
      </div>
    </div>,
    document.body
  );
}
