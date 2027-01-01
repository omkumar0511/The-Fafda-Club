import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { formatPrice } from "../api/dishes.js";
import "./AdminPage.css";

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

function formatGrams(grams) {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
  }
  return `${grams} g`;
}

function formatISTTimestamp(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export default function AdminPage() {
  const todayIST = getTodayIST();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectAfterLogin = location.state?.from || "";

  const csrfRef = useRef("");
  const [authChecked, setAuthChecked] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState("orders");
  const [notice, setNotice] = useState({ type: "", text: "" });

  // Orders & Kitchen state
  const [orderDate, setOrderDate] = useState(todayIST);
  const [showAllDates, setShowAllDates] = useState(false);
  const [orderSlot, setOrderSlot] = useState("all");
  const [orderStatus, setOrderStatus] = useState("all");
  const [orders, setOrders] = useState([]);
  const [kitchenTotals, setKitchenTotals] = useState({ bySlot: [], overall: [] });
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Dishes state
  const [dishes, setDishes] = useState([]);
  const [dishDrafts, setDishDrafts] = useState({});
  const [dishesLoading, setDishesLoading] = useState(false);

  // Slot capacity state
  const [slotMode, setSlotMode] = useState("default"); // "default" | "date"
  const [slotDate, setSlotDate] = useState(todayIST);
  const [slotLabel, setSlotLabel] = useState("");
  const [slotIsOverride, setSlotIsOverride] = useState(false);
  const [slotDrafts, setSlotDrafts] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Messages state
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const apiFetch = useCallback(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const csrfToken = csrfRef.current || readCookie("fc_csrf");
    const res = await fetch(url, {
      credentials: "include",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(!SAFE_METHODS.has(method) && csrfToken && url !== "/api/admin/auth/login"
          ? { "X-CSRF-Token": csrfToken }
          : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (data?.csrfToken) csrfRef.current = data.csrfToken;
    if (res.status === 401 && url !== "/api/admin/auth/login") {
      setAdmin(null);
      csrfRef.current = "";
    }
    return { res, data };
  }, []);

  useEffect(() => {
    apiFetch("/api/admin/auth/me")
      .then(({ res, data }) => {
        if (res.ok && data.admin) setAdmin(data.admin);
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [apiFetch]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("date", showAllDates ? "all" : orderDate);
      if (orderSlot !== "all") params.set("slot", orderSlot);
      if (orderStatus !== "all") params.set("status", orderStatus);
      const { res, data } = await apiFetch(`/api/admin/orders?${params.toString()}`);
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not load orders." });
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setKitchenTotals(data.kitchenTotals || { bySlot: [], overall: [] });
    } finally {
      setOrdersLoading(false);
    }
  }, [apiFetch, orderDate, showAllDates, orderSlot, orderStatus]);

  const loadDishes = useCallback(async () => {
    setDishesLoading(true);
    try {
      const { res, data } = await apiFetch("/api/admin/dishes");
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not load dishes." });
        return;
      }
      const list = Array.isArray(data) ? data : [];
      setDishes(list);
      const nextDrafts = {};
      for (const d of list) {
        nextDrafts[d.slug] = {
          unit: d.unit || "",
          priceRupees: d.pricePaise != null ? String(d.pricePaise / 100) : "",
          available: d.available !== false,
        };
      }
      setDishDrafts(nextDrafts);
    } catch {
      setNotice({ type: "error", text: "Could not reach the server to load dishes." });
    } finally {
      setDishesLoading(false);
    }
  }, [apiFetch]);

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    try {
      const target = slotMode === "default" ? "default" : slotDate;
      const { res, data } = await apiFetch(`/api/admin/slots?date=${encodeURIComponent(target)}`);
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not load slot settings." });
        return;
      }
      setSlotLabel(data.label || "");
      setSlotIsOverride(Boolean(data.isOverride));
      setSlotDrafts(
        (data.slots || []).map((s) => ({
          slot: s.slot,
          capacity: s.capacity,
          enabled: s.enabled !== false,
          bookedCount: s.bookedCount || 0,
        }))
      );
    } catch {
      setNotice({ type: "error", text: "Could not reach the server to load slots." });
    } finally {
      setSlotsLoading(false);
    }
  }, [apiFetch, slotMode, slotDate]);

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const { res, data } = await apiFetch("/api/admin/messages");
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Could not load messages." });
        return;
      }
      setMessages(Array.isArray(data) ? data : []);
    } catch {
      setNotice({ type: "error", text: "Could not reach the server to load messages." });
    } finally {
      setMessagesLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!admin) return;
    if (tab === "orders") loadOrders();
    if (tab === "dishes") loadDishes();
    if (tab === "slots") loadSlots();
    if (tab === "messages") loadMessages();
  }, [admin, tab, loadOrders, loadDishes, loadSlots, loadMessages]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    try {
      const { res, data } = await apiFetch("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      if (!res.ok) {
        setLoginError(data.error || "Sign in failed.");
        return;
      }
      setAdmin(data.admin);
      setLoginPassword("");
      setNotice({ type: "", text: "" });
      if (redirectAfterLogin) {
        navigate(redirectAfterLogin, { replace: true });
      }
    } catch {
      setLoginError("Could not reach the server.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch("/api/admin/auth/logout", { method: "POST" });
    setAdmin(null);
    setOrders([]);
    setMessages([]);
    setNotice({ type: "", text: "" });
  };

  const handleStatusChange = async (orderNumber, status) => {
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
    setNotice({ type: "ok", text: `Updated ${orderNumber} to "${status}".` });
    loadOrders();
  };

  const handleSaveDish = async (slug) => {
    const draft = dishDrafts[slug];
    if (!draft) return;

    let pricePaise = null;
    const rawPrice = draft.priceRupees.trim();
    if (rawPrice !== "") {
      const parsed = Number(rawPrice);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setNotice({ type: "error", text: "Enter a valid non-negative price in ₹ (or leave empty)." });
        return;
      }
      pricePaise = Math.round(parsed * 100);
    }

    const { res, data } = await apiFetch(`/api/admin/dishes/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: JSON.stringify({
        unit: draft.unit.trim(),
        pricePaise,
        available: draft.available,
      }),
    });

    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Could not save dish." });
      return;
    }
    setNotice({ type: "ok", text: `Saved ${data.name}.` });
    loadDishes();
  };

  const handleSaveSlots = async () => {
    const target = slotMode === "default" ? "default" : slotDate;
    const payload = {
      label: slotLabel.trim(),
      slots: slotDrafts.map((s) => ({
        slot: s.slot,
        capacity: Number(s.capacity),
        enabled: s.enabled,
      })),
    };
    const { res, data } = await apiFetch(`/api/admin/slots/${encodeURIComponent(target)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Could not save slot capacity." });
      return;
    }
    setNotice({ type: "ok", text: `Saved slot capacity for ${target}.` });
    loadSlots();
  };

  const handleRemoveOverride = async () => {
    const { res, data } = await apiFetch(`/api/admin/slots/${encodeURIComponent(slotDate)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Could not remove override." });
      return;
    }
    setNotice({ type: "ok", text: `Removed date override for ${slotDate}.` });
    loadSlots();
  };

  const handleDeleteMessage = async (id) => {
    const { res, data } = await apiFetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Could not delete message." });
      return;
    }
    setNotice({ type: "ok", text: "Message deleted." });
    loadMessages();
  };

  if (!authChecked) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Owner Dashboard</h1>
        <p className="page-lead">Checking session…</p>
      </main>
    );
  }

  if (!admin) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Owner Sign In</h1>
        <p className="page-lead">
          Manage pickup orders, kitchen prep totals, menu prices, slot capacity, and customer messages.
        </p>

        <form className="admin-login-card checkout-form" onSubmit={handleLogin} noValidate>
          <h2>Sign in</h2>
          <div className="form-field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
          </div>

          <div aria-live="polite">
            {loginError && <p className="form-error">{loginError}</p>}
          </div>

          <button type="submit" className="btn-primary" disabled={loginBusy}>
            {loginBusy ? "Signing in…" : "Sign in"}
          </button>
          <p className="form-note">No public sign-up. Admin accounts are created via server script.</p>
        </form>
      </main>
    );
  }

  const slotOptions = Array.from(
    new Set([
      "06:30-07:00",
      "07:00-07:30",
      "07:30-08:00",
      "08:00-08:30",
      "08:30-09:00",
      "09:00-09:30",
      "09:30-10:00",
      "10:00-10:30",
      "10:30-11:00",
      "11:00-11:30",
      "11:30-12:00",
      "12:00-12:30",
      "12:30-13:00",
      ...orders.map((o) => o.pickup?.slot).filter(Boolean),
    ])
  ).sort();

  return (
    <main className="page-shell">
      <div className="admin-topbar">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Owner Dashboard</h1>
          <p className="admin-user-label" style={{ margin: 0 }}>
            Signed in as {admin.name} ({admin.email})
          </p>
        </div>
        <div className="admin-topbar-meta">
          <Link to="/admin/counter" className="btn-primary">
            Counter Screen
          </Link>
          <button type="button" className="btn-secondary" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </div>

      <nav className="admin-tabs" aria-label="Admin sections">
        {[
          ["orders", "Orders & Kitchen"],
          ["dishes", "Menu & Prices"],
          ["slots", "Slot Capacity"],
          ["messages", "Messages"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`admin-tab${tab === id ? " is-active" : ""}`}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setNotice({ type: "", text: "" });
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <div aria-live="polite">
        {notice.text && (
          <p className={`admin-status-msg${notice.type === "error" ? " is-error" : ""}`}>
            {notice.text}
          </p>
        )}
      </div>

      {tab === "orders" && (
        <>
          <section className="admin-panel" aria-labelledby="orders-filter-heading">
            <h2 id="orders-filter-heading">Filter Orders</h2>
            <div className="admin-filters">
              <div>
                <label htmlFor="filter-date">Pickup date (IST)</label>
                <input
                  id="filter-date"
                  type="date"
                  disabled={showAllDates}
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                />
                <label className="admin-checkbox" style={{ minHeight: 30, marginTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={showAllDates}
                    onChange={(e) => setShowAllDates(e.target.checked)}
                  />
                  <span>Show all dates</span>
                </label>
              </div>
              <div>
                <label htmlFor="filter-slot">Time slot</label>
                <select
                  id="filter-slot"
                  value={orderSlot}
                  onChange={(e) => setOrderSlot(e.target.value)}
                >
                  <option value="all">All slots</option>
                  {slotOptions.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("-", "–")}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-status">Status</label>
                <select
                  id="filter-status"
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button type="button" className="btn-secondary" onClick={loadOrders} style={{ width: "100%" }}>
                  Refresh
                </button>
              </div>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="kitchen-heading">
            <h2 id="kitchen-heading">Kitchen Prep Totals per Slot</h2>
            {kitchenTotals.bySlot.length === 0 ? (
              <p className="summary-note">No active (non-cancelled) orders in this view.</p>
            ) : (
              <div className="kitchen-grid">
                {kitchenTotals.bySlot.map((bucket) => (
                  <div key={bucket.slot} className="kitchen-card">
                    <div className="kitchen-card-head">
                      <span className="kitchen-slot">{bucket.slot.replace("-", "–")}</span>
                      <span className="kitchen-orders">
                        {bucket.orderCount} {bucket.orderCount === 1 ? "order" : "orders"}
                      </span>
                    </div>
                    <ul className="kitchen-list">
                      {bucket.items.map((item) => (
                        <li key={item.key}>
                          <span>{item.label}</span>
                          <span className="kitchen-qty">
                            {item.grams > 0 ? formatGrams(item.grams) : item.count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="admin-panel" aria-labelledby="orders-list-heading">
            <h2 id="orders-list-heading">
              Orders ({orders.length})
            </h2>
            {ordersLoading ? (
              <p className="summary-note">Loading orders…</p>
            ) : orders.length === 0 ? (
              <p className="summary-note">No orders match these filters.</p>
            ) : (
              <ul className="admin-orders-list">
                {orders.map((order) => (
                  <li
                    key={order.orderNumber}
                    className="admin-order-row"
                    data-status={order.status}
                  >
                    <div className="admin-order-head">
                      <p className="admin-order-num">{order.orderNumber}</p>
                      <span className="rate-price">{formatPrice(order.totalPaise)}</span>
                    </div>
                    <p className="admin-order-meta">
                      {order.customer?.name} · {order.customer?.mobile} ·{" "}
                      {order.pickup?.date} {String(order.pickup?.slot || "").replace("-", "–")} IST ·{" "}
                      {order.paymentMethod === "upi" ? "UPI" : "Cash"} at counter
                    </p>
                    <ul className="admin-order-items">
                      {(order.items || []).map((item, idx) => (
                        <li key={idx}>
                          {item.qty} × {item.name}
                          {item.detail ? ` — ${item.detail}` : ""}
                        </li>
                      ))}
                    </ul>
                    {order.notes && (
                      <p className="admin-order-meta">
                        <strong>Note:</strong> {order.notes}
                      </p>
                    )}
                    <div className="admin-order-actions">
                      <label htmlFor={`status-${order.orderNumber}`} style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                        Status
                      </label>
                      <select
                        id={`status-${order.orderNumber}`}
                        className="admin-input"
                        style={{ maxWidth: 180 }}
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
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === "dishes" && (
        <section className="admin-panel" aria-labelledby="dishes-heading">
          <h2 id="dishes-heading">Menu Prices &amp; Availability</h2>
          <p className="summary-note" style={{ marginBottom: 16 }}>
            Leave price empty to mark an item as unpriced ([Price TBD]) and block checkout for it.
          </p>
          {dishesLoading ? (
            <p className="summary-note">Loading dishes…</p>
          ) : dishes.length === 0 ? (
            <p className="summary-note">No dishes found in the database. Run the seed script first.</p>
          ) : (
            <ul className="admin-dish-list">
            {dishes.map((dish) => {
              const draft = dishDrafts[dish.slug] || { unit: "", priceRupees: "", available: true };
              return (
                <li
                  key={dish.slug}
                  className="admin-dish-row"
                  style={{ "--dish-color": dish.color }}
                >
                  <div>
                    <h3 className="admin-dish-name">{dish.name}</h3>
                    <span className="placeholder-tag">{dish.slug}</span>
                  </div>
                  <div>
                    <label className="admin-field-label" htmlFor={`unit-${dish.slug}`}>
                      Unit / portion
                    </label>
                    <input
                      id={`unit-${dish.slug}`}
                      className="admin-input"
                      type="text"
                      placeholder="e.g. 250 g"
                      value={draft.unit}
                      onChange={(e) =>
                        setDishDrafts((p) => ({
                          ...p,
                          [dish.slug]: { ...draft, unit: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="admin-field-label" htmlFor={`price-${dish.slug}`}>
                      Price (₹)
                    </label>
                    <input
                      id={`price-${dish.slug}`}
                      className="admin-input"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Empty = TBD"
                      value={draft.priceRupees}
                      onChange={(e) =>
                        setDishDrafts((p) => ({
                          ...p,
                          [dish.slug]: { ...draft, priceRupees: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <label className="admin-checkbox">
                    <input
                      type="checkbox"
                      checked={draft.available}
                      onChange={(e) =>
                        setDishDrafts((p) => ({
                          ...p,
                          [dish.slug]: { ...draft, available: e.target.checked },
                        }))
                      }
                    />
                    <span>Available</span>
                  </label>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => handleSaveDish(dish.slug)}
                  >
                    Save
                  </button>
                </li>
              );
            })}
          </ul>
          )}
        </section>
      )}

      {tab === "slots" && (
        <section className="admin-panel" aria-labelledby="slots-heading">
          <h2 id="slots-heading">Slot Capacity (IST)</h2>
          <p className="summary-note" style={{ marginBottom: 14 }}>
            Use a date override for busy mornings like Dussehra so slots cannot be overbooked.
          </p>

          <div className="admin-filters" style={{ marginBottom: 16 }}>
            <div>
              <label htmlFor="slot-mode">Schedule scope</label>
              <select
                id="slot-mode"
                value={slotMode}
                onChange={(e) => setSlotMode(e.target.value)}
              >
                <option value="default">Default daily schedule</option>
                <option value="date">Specific date override</option>
              </select>
            </div>
            {slotMode === "date" && (
              <div>
                <label htmlFor="slot-date">Date (IST)</label>
                <input
                  id="slot-date"
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                />
              </div>
            )}
            <div className={slotMode === "date" ? "slot-label-col-date" : "slot-label-col-default"}>
              <label htmlFor="slot-label">Schedule label</label>
              <input
                id="slot-label"
                className="admin-input"
                type="text"
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder="e.g. Dussehra morning schedule"
              />
            </div>
          </div>

          {slotsLoading ? (
            <p className="summary-note">Loading slot schedule…</p>
          ) : slotDrafts.length === 0 ? (
            <p className="summary-note">No slots configured yet.</p>
          ) : (
            <ul className="slot-edit-list">
            {slotDrafts.map((entry, idx) => (
              <li key={entry.slot} className="slot-edit-row">
                <span className="kitchen-slot">{entry.slot.replace("-", "–")}</span>
                <div>
                  <label className="admin-field-label" htmlFor={`cap-${entry.slot}`}>
                    Capacity
                  </label>
                  <input
                    id={`cap-${entry.slot}`}
                    className="admin-input"
                    type="number"
                    min="0"
                    step="1"
                    value={entry.capacity}
                    onChange={(e) =>
                      setSlotDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, capacity: e.target.value } : s))
                      )
                    }
                  />
                </div>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    checked={entry.enabled}
                    onChange={(e) =>
                      setSlotDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, enabled: e.target.checked } : s))
                      )
                    }
                  />
                  <span>Open</span>
                </label>
                <span className="placeholder-tag">
                  {slotMode === "date" ? `Booked: ${entry.bookedCount}` : "Template"}
                </span>
              </li>
            ))}
          </ul>
          )}

          <div className="admin-btn-row">
            <button type="button" className="btn-primary" onClick={handleSaveSlots}>
              Save slot capacity
            </button>
            {slotMode === "date" && slotIsOverride && (
              <button type="button" className="btn-secondary" onClick={handleRemoveOverride}>
                Remove date override
              </button>
            )}
          </div>
        </section>
      )}

      {tab === "messages" && (
        <section className="admin-panel" aria-labelledby="messages-heading">
          <h2 id="messages-heading">Customer Messages ({messages.length})</h2>
          {messagesLoading ? (
            <p className="summary-note">Loading messages…</p>
          ) : messages.length === 0 ? (
            <p className="summary-note">No messages yet.</p>
          ) : (
            <ul className="admin-msg-list">
              {messages.map((msg) => (
                <li key={msg._id} className="admin-msg-card">
                  <div className="admin-order-head">
                    <strong>{msg.name}</strong>
                    <span className="placeholder-tag">{formatISTTimestamp(msg.createdAt)}</span>
                  </div>
                  <p className="admin-order-meta">{msg.contact}</p>
                  <p style={{ margin: 0 }}>{msg.message}</p>
                  <div>
                    <button
                      type="button"
                      className="btn-quiet"
                      onClick={() => handleDeleteMessage(msg._id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
