import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { formatPrice } from "../api/dishes.js";
import ThermalReceipt from "../components/ThermalReceipt.jsx";
import { downloadReceiptPdf } from "../utils/receiptPdf.js";
import "./OrderConfirmationPage.css";

function formatPaymentLabel(order) {
  if (order.paymentStatus === "paid") {
    const method = (order.paidMethod || order.paymentMethod) === "upi" ? "UPI" : "Cash";
    return `PAID — ${method}`;
  }
  const preferred = order.paymentMethod === "upi" ? "UPI" : "Cash";
  return `Payment due at counter (${preferred})`;
}

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const stateOrder =
    location.state?.order?.orderNumber === orderNumber ? location.state.order : null;

  const [order, setOrder] = useState(stateOrder);
  const [loading, setLoading] = useState(!stateOrder);
  const [error, setError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [printSeq, setPrintSeq] = useState(0);

  useEffect(() => {
    if (stateOrder) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Order not found.");
        setOrder(data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [orderNumber, stateOrder]);

  useEffect(() => {
    if (printSeq === 0) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [printSeq]);

  const handleDownloadPdf = async () => {
    setPdfError("");
    setPdfBusy(true);
    try {
      await downloadReceiptPdf(order, { isReprint: false });
    } catch {
      setPdfError("Could not generate receipt PDF. Please try Print Receipt instead.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handlePrint = () => {
    setPrintSeq((n) => n + 1);
  };

  if (loading) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Order Confirmation</h1>
        <p className="page-lead">Loading your pickup order slip…</p>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Order Not Found</h1>
        <p className="page-lead">{error || "We could not find that pickup order."}</p>
        <Link to="/menu" className="btn-primary">
          Back to Menu
        </Link>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <h1 className="page-title">Pickup Order Confirmed</h1>
      <p className="page-lead">
        Show your token number at the counter when picking up your plate.
      </p>

      <div className="confirmation-slip">
        <div className="confirmation-head">
          {order.tokenNumber != null && (
            <div>
              <p className="confirmation-kicker">Token Number</p>
              <p className="confirmation-token-value">#{order.tokenNumber}</p>
            </div>
          )}
          <div>
            <p className="confirmation-kicker">Order Number</p>
            <p className="confirmation-number">{order.orderNumber}</p>
          </div>
        </div>

        <div className="confirmation-body">
          <dl className="confirmation-meta">
            <div>
              <dt>Customer</dt>
              <dd>{order.customer?.name}</dd>
            </div>
            <div>
              <dt>Mobile</dt>
              <dd>{order.customer?.mobile}</dd>
            </div>
            <div>
              <dt>Pickup Date</dt>
              <dd>{order.pickup?.date}</dd>
            </div>
            <div>
              <dt>Pickup Slot (IST)</dt>
              <dd>{String(order.pickup?.slot || "").replace("-", "–")}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{formatPaymentLabel(order)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{order.status}</dd>
            </div>
          </dl>

          {order.notes && (
            <div>
              <p className="plate-summary-label">Notes</p>
              <p style={{ margin: 0 }}>{order.notes}</p>
            </div>
          )}

          <ul className="confirmation-items">
            {order.items.map((item, idx) => (
              <li key={idx} className="confirmation-item">
                <div>
                  <p className="summary-item-name">
                    {item.qty} × {item.name}
                  </p>
                  {item.detail && <p className="summary-item-detail">{item.detail}</p>}
                </div>
                <span className="summary-item-price">
                  {formatPrice(item.lineTotalPaise)}
                </span>
              </li>
            ))}
          </ul>

          <div className="confirmation-total">
            <span>{order.paymentStatus === "paid" ? "Total paid" : "Total due at counter"}</span>
            <span className="summary-item-price">{formatPrice(order.totalPaise)}</span>
          </div>
        </div>
      </div>

      {pdfError && <p className="form-error" style={{ marginTop: 12 }}>{pdfError}</p>}

      <div className="confirmation-actions">
        <button
          type="button"
          className="btn-primary"
          disabled={pdfBusy}
          onClick={handleDownloadPdf}
        >
          {pdfBusy ? "Creating PDF…" : "Download Receipt (PDF)"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={handlePrint}
        >
          Print Receipt
        </button>
        <Link to="/menu" className="btn-quiet" style={{ minHeight: 44, padding: "10px 18px" }}>
          Order again
        </Link>
        <Link to="/" className="btn-quiet" style={{ minHeight: 44, padding: "10px 18px" }}>
          Back to Home
        </Link>
      </div>

      <ThermalReceipt key={`${order.orderNumber}-${printSeq}`} order={order} isReprint={false} />
    </main>
  );
}
