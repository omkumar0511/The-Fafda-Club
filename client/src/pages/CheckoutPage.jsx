import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice } from "../api/dishes.js";
import "./CheckoutPage.css";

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

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const da = String(dt.getUTCDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, totalCount, estimatedTotalPaise, clearCart } = useCart();
  const todayIST = getTodayIST();
  const tomorrowIST = addDays(todayIST, 1);

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [pickupDate, setPickupDate] = useState(todayIST);
  const [pickupSlot, setPickupSlot] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");

  const [slots, setSlots] = useState([]);
  const [slotsLabel, setSlotsLabel] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [itemIssues, setItemIssues] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadSlots = useCallback(async (date, signal) => {
    setSlotsLoading(true);
    setSlotsError("");
    try {
      const res = await fetch(`/api/slots?date=${encodeURIComponent(date)}`, { signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSlots([]);
        setSlotsError(data.error || "Could not load pickup slots.");
        return;
      }
      const list = Array.isArray(data.slots) ? data.slots : [];
      setSlots(list);
      setSlotsLabel(data.label || "");
      setPickupSlot((current) => {
        const stillValid = list.some((s) => s.slot === current && s.available);
        if (stillValid) return current;
        const firstOpen = list.find((s) => s.available);
        return firstOpen ? firstOpen.slot : "";
      });
    } catch (err) {
      if (err.name === "AbortError") return;
      setSlots([]);
      setSlotsError("Could not reach the server to load pickup slots.");
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!pickupDate) return;
    const controller = new AbortController();
    loadSlots(pickupDate, controller.signal);
    return () => controller.abort();
  }, [pickupDate, loadSlots]);

  if (items.length === 0) {
    return (
      <main className="page-shell">
        <h1 className="page-title">Pickup Checkout</h1>
        <div className="cart-empty">
          <p>Your cart is empty. Add items from the menu before checking out.</p>
          <Link to="/menu" className="btn-primary">
            Go to Menu
          </Link>
        </div>
      </main>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = "Please enter your name.";
    if (!mobile.trim()) nextErrors.mobile = "Please enter your mobile number.";
    if (!pickupDate) nextErrors.pickupDate = "Please select a pickup date.";
    if (!pickupSlot) nextErrors.pickupSlot = "Please choose an available pickup slot.";

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSubmitError("Please fix the highlighted fields before placing your order.");
      setItemIssues([]);
      return;
    }

    setFieldErrors({});
    setSubmitError("");
    setItemIssues([]);
    setIsSubmitting(true);

    try {
      const payload = {
        customer: {
          name: name.trim(),
          mobile: mobile.trim(),
        },
        pickup: {
          date: pickupDate,
          slot: pickupSlot,
        },
        paymentMethod,
        notes: notes.trim(),
        items: items.map((item) =>
          item.type === "plate"
            ? { type: "plate", qty: item.qty, plate: item.plate, name: item.name }
            : { type: "dish", slug: item.slug, qty: item.qty, name: item.name }
        ),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.fields) setFieldErrors(data.fields);
        if (Array.isArray(data.itemIssues)) setItemIssues(data.itemIssues);
        setSubmitError(data.error || "Could not place order. Please try again.");
        if (res.status === 409) {
          loadSlots(pickupDate);
        }
        return;
      }

      clearCart();
      navigate(`/order/${encodeURIComponent(data.orderNumber)}`, {
        state: { order: data },
      });
    } catch {
      setSubmitError("Could not reach the server. Please try again when the server is running.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="page-shell">
      <h1 className="page-title">Pickup Checkout</h1>
      <p className="pickup-banner">
        <strong>Pickup only.</strong> Pay cash or UPI at the counter when collecting your
        order. No online payment is taken here.
      </p>

      <div className="checkout-grid">
        <section className="checkout-panel" aria-labelledby="checkout-form-heading">
          <h2 id="checkout-form-heading">Pickup Details</h2>
          <form className="checkout-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="checkout-name">Name</label>
              <input
                id="checkout-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFieldErrors((p) => ({ ...p, name: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name && <p className="form-error">{fieldErrors.name}</p>}
            </div>

            <div className="form-field">
              <label htmlFor="checkout-mobile">Mobile number</label>
              <input
                id="checkout-mobile"
                type="tel"
                autoComplete="tel"
                placeholder="10-digit mobile number"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  setFieldErrors((p) => ({ ...p, mobile: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.mobile)}
              />
              {fieldErrors.mobile && <p className="form-error">{fieldErrors.mobile}</p>}
            </div>

            <div className="form-field">
              <label htmlFor="checkout-date">Pickup date (India time / IST)</label>
              <input
                id="checkout-date"
                type="date"
                min={todayIST}
                value={pickupDate}
                onChange={(e) => {
                  setPickupDate(e.target.value);
                  setFieldErrors((p) => ({ ...p, pickupDate: "", pickupSlot: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.pickupDate)}
              />
              {fieldErrors.pickupDate && <p className="form-error">{fieldErrors.pickupDate}</p>}
            </div>

            <fieldset className="form-field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 600, fontSize: "0.95rem", marginBottom: 4 }}>
                Pickup time slot (IST)
                {slotsLabel && (
                  <span style={{ fontWeight: 400, color: "var(--color-ink-muted)", marginLeft: 8, fontSize: "0.85rem" }}>
                    {slotsLabel}
                  </span>
                )}
              </legend>

              {slotsLoading && <p className="summary-note">Loading slots…</p>}
              {slotsError && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 6 }}>
                  <p className="form-error" style={{ margin: 0 }}>{slotsError}</p>
                  <button type="button" className="btn-quiet" onClick={() => loadSlots(pickupDate)}>
                    Retry
                  </button>
                </div>
              )}

              {!slotsLoading && !slotsError && slots.length === 0 && (
                <p className="summary-note">No pickup slots configured for this date.</p>
              )}

              {!slotsLoading && slots.length > 0 && slots.every((s) => !s.available) && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, margin: "6px 0 8px" }}>
                  <p className="summary-note" style={{ margin: 0 }}>
                    No pickup slots left for {pickupDate}.
                  </p>
                  {pickupDate <= todayIST && (
                    <button
                      type="button"
                      className="btn-quiet"
                      onClick={() => {
                        setPickupDate(tomorrowIST);
                        setFieldErrors((p) => ({ ...p, pickupDate: "", pickupSlot: "" }));
                      }}
                    >
                      Pick tomorrow ({tomorrowIST})
                    </button>
                  )}
                </div>
              )}

              {!slotsLoading && slots.length > 0 && (
                <div className="slot-grid">
                  {slots.map((entry) => {
                    const metaText = !entry.enabled
                      ? "Closed"
                      : entry.isPast
                      ? "Past (IST)"
                      : entry.isFull
                      ? "Full"
                      : `${entry.remaining} left`;
                    return (
                      <label key={entry.slot} className="slot-option">
                        <input
                          type="radio"
                          name="pickup-slot"
                          value={entry.slot}
                          checked={pickupSlot === entry.slot}
                          disabled={!entry.available}
                          onChange={() => {
                            setPickupSlot(entry.slot);
                            setFieldErrors((p) => ({ ...p, pickupSlot: "" }));
                          }}
                        />
                        <span className="slot-tile">
                          <span className="slot-time">{entry.slot.replace("-", "–")}</span>
                          <span className="slot-meta">{metaText}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              {fieldErrors.pickupSlot && <p className="form-error">{fieldErrors.pickupSlot}</p>}
            </fieldset>

            <fieldset className="form-field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 600, fontSize: "0.95rem", marginBottom: 8 }}>
                Payment at counter
              </legend>
              <div className="payment-options">
                <label className="payment-option">
                  <input
                    type="radio"
                    name="payment-method"
                    value="cash"
                    checked={paymentMethod === "cash"}
                    onChange={() => setPaymentMethod("cash")}
                  />
                  <span>Cash at counter</span>
                </label>
                <label className="payment-option">
                  <input
                    type="radio"
                    name="payment-method"
                    value="upi"
                    checked={paymentMethod === "upi"}
                    onChange={() => setPaymentMethod("upi")}
                  />
                  <span>UPI at counter</span>
                </label>
              </div>
              {fieldErrors.paymentMethod && (
                <p className="form-error">{fieldErrors.paymentMethod}</p>
              )}
            </fieldset>

            <div className="form-field">
              <label htmlFor="checkout-notes">Notes (optional)</label>
              <textarea
                id="checkout-notes"
                maxLength={500}
                placeholder="Any pickup or packing notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              {fieldErrors.notes && <p className="form-error">{fieldErrors.notes}</p>}
            </div>

            <div aria-live="polite">
              {(submitError || itemIssues.length > 0) && (
                <div className="checkout-error-box">
                  <p>{submitError}</p>
                  {itemIssues.length > 0 && (
                    <ul>
                      {itemIssues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Placing pickup order…" : "Place pickup order"}
            </button>
          </form>
        </section>

        <aside className="checkout-panel" aria-labelledby="order-summary-heading">
          <h2 id="order-summary-heading">Order Summary ({totalCount})</h2>
          <ul className="summary-list">
            {items.map((item) => (
              <li key={item.key} className="summary-item">
                <div>
                  <p className="summary-item-name">
                    {item.qty} × {item.name}
                  </p>
                  <p className="summary-item-detail">{item.detail}</p>
                </div>
                <span className="summary-item-price">
                  {item.pricePaise != null
                    ? formatPrice(item.pricePaise * item.qty)
                    : item.priceLabel}
                </span>
              </li>
            ))}
          </ul>

          <div className="summary-total-row">
            <span>Estimated total</span>
            <span>
              {estimatedTotalPaise === null ? "[Total TBD]" : formatPrice(estimatedTotalPaise)}
            </span>
          </div>

          <p className="summary-note">
            Final total is calculated on the server from database prices. Orders with
            unavailable or unpriced items will be rejected.
          </p>
          <p className="summary-note">
            <Link to="/cart">Edit cart</Link>
          </p>
        </aside>
      </div>
    </main>
  );
}
