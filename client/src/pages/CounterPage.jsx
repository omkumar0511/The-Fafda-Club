import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatPrice } from "../api/dishes.js";
import ThermalReceipt from "../components/ThermalReceipt.jsx";
import { downloadReceiptPdf } from "../utils/receiptPdf.js";
import "./CounterPage.css";

const ORDER_STATUSES = ["new", "confirmed", "preparing", "ready", "collected", "cancelled"];
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function getTodayIST() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t)?.value || "01";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function getNowTimeIST() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date());
}

export default function CounterPage() {
  const navigate = useNavigate();
  const todayIST = getTodayIST();
  const csrfRef = useRef("");
  const printingRef = useRef(false);

  const [authChecked, setAuthChecked] = useState(false);
  const [admin, setAdmin] = useState(null);

  const [date, setDate] = useState(todayIST);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [busyOrder, setBusyOrder] = useState("");

  const [printJob, setPrintJob] = useState(null); // { order, isReprint }

  const apiFetch = useCallback(
    async (url, options = {}) => {
      const method = (options.method || "GET").toUpperCase();
      const csrfToken = csrfRef.current || readCookie("fc_csrf");
      const res = await fetch(url, {
        credentials: "include",
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(!SAFE_METHODS.has(method) && csrfToken
            ? { "X-CSRF-Token": csrfToken }
            : {}),
          ...(options.headers || {}),
        },
        ...options,
      });
      const data = await res.json().catch(() => ({}));
      if (data?.csrfToken) csrfRef.current = data.csrfToken;
      if (res.status === 401) {
        setAdmin(null);
        csrfRef.current = "";
        navigate("/admin", { replace: true, state: { from: "/admin/counter" } });
      }
      return { res, data };
    },
    [navigate]
  );

  // Verify session immediately; logged-out users are redirected to /admin sign-in.
  useEffect(() => {
    apiFetch("/api/admin/auth/me")
      .then(({ res, data }) => {
        if (res.ok && data.admin) {
          setAdmin(data.admin);
        }
      })
      .catch(() => {
        navigate("/admin", { replace: true, state: { from: "/admin/counter" } });
      })
      .finally(() => setAuthChecked(true));
  }, [apiFetch, navigate]);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("date", date);
        if (searchQuery) params.set("q", searchQuery);
        const { res, data } = await apiFetch(`/api/admin/orders?${params.toString()}`);
        if (!res.ok) {
          if (!silent) {
            setNotice({ type: "error", text: data.error || "Could not load orders." });
          }
          return;
        }
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setLastUpdated(getNowTimeIST());
      } catch {
        if (!silent) {
          setNotice({ type: "error", text: "Could not reach the server." });
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch, date, searchQuery]
  );

  // Initial load & whenever date/search changes
  useEffect(() => {
    if (!admin) return;
    loadOrders();
  }, [admin, loadOrders]);

  // Auto-refresh every 10 seconds (paused while printing or tab hidden)
  useEffect(() => {
    if (!admin || !autoRefresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && !printingRef.current) {
        loadOrders({ silent: true });
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [admin, autoRefresh, loadOrders]);

  // Trigger window.print() after ThermalReceipt renders in portal
  useEffect(() => {
    if (!printJob) return;
    printingRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 60);
    const onAfterPrint = () => {
      printingRef.current = false;
    };
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", onAfterPrint);
      printingRef.current = false;
    };
  }, [printJob]);

  const updateOrderInList = (updated) => {
    setOrders((prev) =>
      prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
    );
  };

  const handleStatusChange = async (orderNumber, status) => {
    setBusyOrder(orderNumber);
    setNotice({ type: "", text: "" });
    try {
      const { res, data } = await apiFetch(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not update order status." });
        return;
      }
      if (data.order) updateOrderInList(data.order);
      setNotice({ type: "ok", text: `Order ${orderNumber} marked "${status}".` });
    } finally {
      setBusyOrder("");
    }
  };

  const handlePaymentChange = async (orderNumber, paymentStatus, paymentMethod) => {
    setBusyOrder(orderNumber);
    setNotice({ type: "", text: "" });
    try {
      const { res, data } = await apiFetch(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}/payment`,
        {
          method: "PATCH",
          body: JSON.stringify({ paymentStatus, paymentMethod }),
        }
      );
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not update payment status." });
        return;
      }
      if (data.order) updateOrderInList(data.order);
      setNotice({
        type: "ok",
        text:
          paymentStatus === "paid"
            ? `Order ${orderNumber} marked PAID (${paymentMethod.toUpperCase()}).`
            : `Order ${orderNumber} marked unpaid.`,
      });
    } finally {
      setBusyOrder("");
    }
  };

  const handlePrintReceipt = async (orderNumber) => {
    setBusyOrder(orderNumber);
    setNotice({ type: "", text: "" });
    try {
      const { res, data } = await apiFetch(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}/print`,
        { method: "POST" }
      );
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not prepare receipt." });
        return;
      }
      if (data.order) updateOrderInList(data.order);
      setPrintJob({
        order: data.order,
        isReprint: Boolean(data.isReprint),
        seq: Date.now(),
      });
    } finally {
      setBusyOrder("");
    }
  };

  if (!authChecked || !admin) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Counter Screen</h1>
        <p className="page-lead">Checking owner session…</p>
      </main>
    );
  }

  const newCount = orders.filter((o) => o.status === "new").length;

  return (
    <main className="page-shell">
      <div className="counter-topbar">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Counter Screen</h1>
          <p className="admin-user-label" style={{ margin: 0 }}>
            {orders.length} {orders.length === 1 ? "order" : "orders"}
            {newCount > 0 ? ` · ${newCount} new` : ""}
          </p>
        </div>
        <div className="counter-topbar-actions">
          <Link to="/admin" className="btn-secondary">
            Owner Dashboard
          </Link>
          <button
            type="button"
            className="btn-quiet"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            Auto-refresh: {autoRefresh ? "ON (10s)" : "OFF"}
          </button>
          <button type="button" className="btn-primary" onClick={() => loadOrders()}>
            Refresh
          </button>
        </div>
      </div>

      <section className="counter-toolbar" aria-label="Counter order filters">
        <div>
          <label htmlFor="counter-date">Pickup date (IST)</label>
          <input
            id="counter-date"
            className="admin-input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="counter-search">Search token, order number, or mobile</label>
          <input
            id="counter-search"
            className="admin-input"
            type="search"
            placeholder="e.g. 101, FC-2027..., or 9876543210"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn-quiet"
          style={{ minHeight: 42 }}
          onClick={() => {
            setSearchInput("");
            setSearchQuery("");
          }}
        >
          Clear
        </button>
      </section>

      <div className="counter-refresh-meta">
        <span>{lastUpdated ? `Updated ${lastUpdated} IST` : "Loading…"}</span>
        <span>Confirm order → Mark paid → Print receipt (80 mm thermal)</span>
      </div>

      <div aria-live="polite">
        {notice.text && (
          <p className={`admin-status-msg${notice.type === "error" ? " is-error" : ""}`}>
            {notice.text}
          </p>
        )}
      </div>

      {loading && orders.length === 0 ? (
        <p className="summary-note">Loading today&apos;s orders…</p>
      ) : orders.length === 0 ? (
        <div className="admin-panel">
          <p className="summary-note" style={{ margin: 0 }}>
            No orders found for {date}
            {searchQuery ? ` matching "${searchQuery}"` : ""}.
          </p>
        </div>
      ) : (
        <ul className="counter-list">
          {orders.map((order) => {
            const isPaid = order.paymentStatus === "paid";
            const paidMethod = (order.paidMethod || order.paymentMethod) === "upi" ? "UPI" : "Cash";
            const isBusy = busyOrder === order.orderNumber;
            const printCount = Number(order.receiptPrintCount) || 0;

            return (
              <li
                key={order.orderNumber}
                className={`counter-card${order.status === "new" ? " is-new" : ""}`}
                data-status={order.status}
              >
                <div className="counter-card-head">
                  <div className="counter-token-group">
                    <p className="counter-token">
                      {order.tokenNumber != null ? `#${order.tokenNumber}` : "—"}
                    </p>
                    <p className="counter-order-num">{order.orderNumber}</p>
                  </div>
                  <div className="counter-badges">
                    {order.status === "new" && <span className="badge-new">NEW</span>}
                    <span className="badge-status">{order.status}</span>
                    {isPaid ? (
                      <span className="badge-paid">PAID - {paidMethod}</span>
                    ) : (
                      <span className="badge-due">PAYMENT DUE</span>
                    )}
                    <span className="rate-price">{formatPrice(order.totalPaise)}</span>
                  </div>
                </div>

                <p className="counter-meta">
                  <strong>{order.customer?.name}</strong> · {order.customer?.mobile} · Pickup{" "}
                  <strong>{String(order.pickup?.slot || "").replace("-", "–")} IST</strong> ·{" "}
                  Preferred: {order.paymentMethod === "upi" ? "UPI" : "Cash"}
                </p>

                <ul className="counter-items">
                  {(order.items || []).map((item, idx) => (
                    <li key={idx}>
                      <strong>
                        {item.qty} × {item.name}
                      </strong>
                      {item.detail ? ` — ${item.detail}` : ""} ({formatPrice(item.lineTotalPaise)})
                    </li>
                  ))}
                </ul>

                {order.notes && (
                  <p className="admin-order-meta">
                    <strong>Note:</strong> {order.notes}
                  </p>
                )}

                <div className="counter-actions">
                  {order.status === "new" && (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(order.orderNumber, "confirmed")}
                    >
                      Confirm order
                    </button>
                  )}

                  {!isPaid ? (
                    <span className="counter-paid-group">
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={isBusy}
                        onClick={() => handlePaymentChange(order.orderNumber, "paid", "cash")}
                      >
                        Mark paid (Cash)
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={isBusy}
                        onClick={() => handlePaymentChange(order.orderNumber, "paid", "upi")}
                      >
                        Mark paid (UPI)
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-quiet"
                      disabled={isBusy}
                      onClick={() => handlePaymentChange(order.orderNumber, "unpaid")}
                    >
                      Mark unpaid
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-quiet"
                    style={{ minHeight: 44, fontWeight: 600 }}
                    disabled={isBusy}
                    onClick={() => handlePrintReceipt(order.orderNumber)}
                  >
                    {printCount > 0 ? `Reprint receipt (${printCount})` : "Print receipt"}
                  </button>

                  <button
                    type="button"
                    className="btn-quiet"
                    style={{ minHeight: 44, fontWeight: 600 }}
                    disabled={isBusy}
                    onClick={() =>
                      downloadReceiptPdf(order, { isReprint: printCount > 0 }).catch(() =>
                        setNotice({ type: "error", text: "Could not generate receipt PDF." })
                      )
                    }
                  >
                    Download PDF
                  </button>

                  <select
                    className="admin-input"
                    aria-label={`Order status for ${order.orderNumber}`}
                    style={{ maxWidth: 150, marginLeft: "auto" }}
                    disabled={isBusy}
                    value={order.status}
                    onChange={(e) => handleStatusChange(order.orderNumber, e.target.value)}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {printJob && (
        <ThermalReceipt
          key={`${printJob.order.orderNumber}-${printJob.seq}`}
          order={printJob.order}
          isReprint={printJob.isReprint}
        />
      )}
    </main>
  );
}
