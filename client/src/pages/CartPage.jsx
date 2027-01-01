import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice } from "../api/dishes.js";
import "./CartPage.css";

export default function CartPage() {
  const {
    items,
    totalCount,
    estimatedTotalPaise,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();

  const totalLabel =
    estimatedTotalPaise === null ? "[Total TBD]" : formatPrice(estimatedTotalPaise);

  return (
    <main className="page-shell">
      <h1 className="page-title">Your Cart</h1>
      <p className="page-lead">
        Saved in this browser. Adjust quantities before heading to pickup checkout.
      </p>

      {items.length === 0 ? (
        <div className="cart-empty">
          <p>Your plate is currently empty. Add fafda, jalebi, or sides from the menu.</p>
          <Link to="/menu" className="btn-primary">
            Go to Menu
          </Link>
        </div>
      ) : (
        <>
          <div className="cart-board">
            <ul className="cart-list">
              {items.map((item) => (
                <li
                  key={item.key}
                  className="cart-row"
                  style={{ "--dish-color": item.color }}
                >
                  <div>
                    <h2 className="cart-item-name">{item.name}</h2>
                    <p className="cart-item-detail">{item.detail}</p>
                  </div>

                  <div className="cart-controls">
                    <span className="placeholder-tag">
                      {item.pricePaise != null
                        ? formatPrice(item.pricePaise * item.qty)
                        : item.priceLabel}
                    </span>
                    <div className="qty-control" aria-label={`Quantity for ${item.name}`}>
                      <button
                        type="button"
                        className="btn-quiet"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQty(item.key, -1)}
                      >
                        −
                      </button>
                      <span className="qty-value">{item.qty}</span>
                      <button
                        type="button"
                        className="btn-quiet"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQty(item.key, 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-quiet"
                      onClick={() => removeItem(item.key)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart-footer">
              <p className="cart-total">
                {totalCount} {totalCount === 1 ? "item" : "items"} ·{" "}
                <span className={estimatedTotalPaise === null ? "placeholder-tag" : ""}>
                  {totalLabel}
                </span>
              </p>
              <div className="cart-footer-actions">
                <button type="button" className="btn-secondary" onClick={clearCart}>
                  Clear cart
                </button>
                <Link to="/checkout" className="btn-primary">
                  Proceed to pickup checkout
                </Link>
              </div>
            </div>
          </div>

          <p className="cart-phase-note">
            Pickup only — pay cash or UPI at the counter. Final totals are verified by the
            server from database prices when you place your order.
          </p>
        </>
      )}
    </main>
  );
}
