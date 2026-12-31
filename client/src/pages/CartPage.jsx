import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import "./CartPage.css";

export default function CartPage() {
  const { items, totalCount, updateQty, removeItem, clearCart } = useCart();

  return (
    <main className="page-shell">
      <h1 className="page-title">Your Cart</h1>
      <p className="page-lead">
        Review items selected from the menu rate board or plate builder.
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
                    <span className="placeholder-tag">{item.priceLabel}</span>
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
                <span className="placeholder-tag">[Total TBD]</span>
              </p>
              <div className="cart-footer-actions">
                <button type="button" className="btn-secondary" onClick={clearCart}>
                  Clear cart
                </button>
                <Link to="/menu" className="btn-primary">
                  Add more items
                </Link>
              </div>
            </div>
          </div>

          <p className="cart-phase-note">
            Pickup pre-order checkout and live pricing will be connected in the next phase.
          </p>
        </>
      )}
    </main>
  );
}
