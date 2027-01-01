import { useEffect, useMemo, useState } from "react";
import {
  ACCOMPANIMENTS,
  DISH_COLORS,
  FAFDA_WEIGHTS,
  JALEBI_WEIGHTS,
  MENU_ITEMS,
} from "../data/siteData.js";
import { fetchDishes, formatPrice } from "../api/dishes.js";
import { useCart } from "../context/CartContext.jsx";
import "./MenuPage.css";

const DEFAULT_PORTIONS = Object.fromEntries(MENU_ITEMS.map((item) => [item.id, item.portion]));
const CHAI_ITEM = MENU_ITEMS.find((item) => item.id === "chai");

const WEIGHT_GRAMS = {
  "100 g": 100,
  "250 g": 250,
  "500 g": 500,
  "1 kg": 1000,
};

function parseUnitGrams(unit) {
  const s = String(unit || "").trim().toLowerCase();
  const kgMatch = /^(\d+(?:\.\d+)?)\s*kg$/.exec(s);
  if (kgMatch) return Number(kgMatch[1]) * 1000;
  const gMatch = /^(\d+(?:\.\d+)?)\s*g(?:m|ms|rams?)?$/.exec(s);
  if (gMatch) return Number(gMatch[1]);
  return 100;
}

export default function MenuPage() {
  const { addItem } = useCart();

  const [menuItems, setMenuItems] = useState(
    MENU_ITEMS.map((item) => ({ ...item, pricePaise: null, available: true, rawUnit: "" }))
  );
  const [dataSource, setDataSource] = useState("loading");
  const [fafdaWeight, setFafdaWeight] = useState("250 g");
  const [jalebiWeight, setJalebiWeight] = useState("250 g");
  const [selectedSides, setSelectedSides] = useState(["kadhi", "sambharo", "marcha"]);
  const [plateStatus, setPlateStatus] = useState("");
  const [addedId, setAddedId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchDishes({ signal: controller.signal })
      .then(({ dishes, source }) => {
        const mapped = dishes.map((dish) => ({
          id: dish.id,
          name: dish.name,
          role: dish.role,
          color: dish.color || DISH_COLORS[dish.id] || "var(--color-steel)",
          description: dish.text,
          rawUnit: dish.unit || "",
          portion: dish.unit || DEFAULT_PORTIONS[dish.id] || "[Portion TBD]",
          pricePaise: dish.pricePaise ?? null,
          priceLabel: formatPrice(dish.pricePaise),
          available: dish.available !== false,
        }));
        const hasChai = mapped.some((item) => item.id === "chai");
        setMenuItems(
          hasChai || !CHAI_ITEM
            ? mapped
            : [...mapped, { ...CHAI_ITEM, rawUnit: "", pricePaise: null, available: true }]
        );
        setDataSource(source);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const accompaniments = useMemo(() => {
    return ACCOMPANIMENTS.map((side) => {
      const live = menuItems.find((item) => item.id === side.id);
      return live
        ? {
            ...side,
            name: live.name,
            color: live.color,
            available: live.available !== false,
            pricePaise: live.pricePaise ?? null,
          }
        : { ...side, available: true, pricePaise: null };
    });
  }, [menuItems]);

  const toggleSide = (id) => {
    setSelectedSides((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeSideIds = accompaniments
    .filter((a) => selectedSides.includes(a.id) && a.available)
    .map((a) => a.id);

  const sideNames = accompaniments
    .filter((a) => activeSideIds.includes(a.id))
    .map((a) => a.name);

  const summaryParts = [
    `Fafda (${fafdaWeight})`,
    jalebiWeight !== "None" ? `Jalebi (${jalebiWeight})` : null,
    sideNames.length ? `with ${sideNames.join(", ")}` : "no accompaniments",
  ].filter(Boolean);

  const plateSummary = summaryParts.join(" · ");

  const plateEstimatePaise = useMemo(() => {
    const byId = new Map(menuItems.map((i) => [i.id, i]));
    let total = 0;

    const fafda = byId.get("fafda");
    if (!fafda || fafda.available === false || fafda.pricePaise == null || fafda.pricePaise <= 0) {
      return null;
    }
    total += Math.round(fafda.pricePaise * (WEIGHT_GRAMS[fafdaWeight] / parseUnitGrams(fafda.rawUnit)));

    if (jalebiWeight !== "None") {
      const jalebi = byId.get("jalebi");
      if (!jalebi || jalebi.available === false || jalebi.pricePaise == null || jalebi.pricePaise <= 0) {
        return null;
      }
      total += Math.round(jalebi.pricePaise * (WEIGHT_GRAMS[jalebiWeight] / parseUnitGrams(jalebi.rawUnit)));
    }

    for (const sid of activeSideIds) {
      const side = byId.get(sid);
      if (!side || side.available === false || side.pricePaise == null || side.pricePaise <= 0) {
        return null;
      }
      total += side.pricePaise;
    }

    return total;
  }, [menuItems, fafdaWeight, jalebiWeight, activeSideIds]);

  const platePriceLabel = formatPrice(plateEstimatePaise);

  const handleAddPlate = () => {
    const sortedSides = [...activeSideIds].sort();
    const key = `plate|${fafdaWeight}|${jalebiWeight}|${sortedSides.join(",")}`;
    addItem({
      key,
      type: "plate",
      name: "Custom Fafda Plate",
      detail: plateSummary,
      color: DISH_COLORS.fafda,
      pricePaise: plateEstimatePaise,
      priceLabel: platePriceLabel,
      plate: {
        fafdaWeight,
        jalebiWeight,
        sides: sortedSides,
      },
    });
    setPlateStatus("Added custom plate to cart.");
  };

  const handleAddMenuItem = (item) => {
    if (!item.available) return;
    addItem({
      key: `item|${item.id}`,
      type: "dish",
      slug: item.id,
      name: item.name,
      detail: item.portion,
      color: item.color,
      pricePaise: item.pricePaise ?? null,
      priceLabel: item.priceLabel,
    });
    setAddedId(item.id);
    window.setTimeout(() => {
      setAddedId((current) => (current === item.id ? "" : current));
    }, 1600);
  };

  return (
    <main className="page-shell">
      <h1 className="page-title">Menu &amp; Rate Board</h1>
      <p className="page-lead">
        Choose the complete plate by weight or add individual items from the counter rate board.
      </p>

      <section className="menu-section" aria-labelledby="builder-heading">
        <div className="plate-builder">
          <div className="plate-builder-header">
            <h2 id="builder-heading">Build your plate</h2>
            <span className="placeholder-tag">Pickup prices: {platePriceLabel}</span>
          </div>

          <div className="plate-builder-body">
            <fieldset className="builder-group" style={{ "--group-color": DISH_COLORS.fafda }}>
              <legend className="builder-legend">
                Fafda by weight
                <small>Crisp besan strips with ajwain and black pepper</small>
              </legend>
              <div className="weight-options">
                {FAFDA_WEIGHTS.map((weight) => (
                  <label key={weight} className="weight-option">
                    <input
                      type="radio"
                      name="fafda-weight"
                      value={weight}
                      checked={fafdaWeight === weight}
                      onChange={() => setFafdaWeight(weight)}
                    />
                    <span>{weight}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="builder-group" style={{ "--group-color": DISH_COLORS.jalebi }}>
              <legend className="builder-legend">
                Jalebi by weight
                <small>Warm syrup-soaked spirals — optional sweet partner</small>
              </legend>
              <div className="weight-options">
                {JALEBI_WEIGHTS.map((weight) => (
                  <label key={weight} className="weight-option">
                    <input
                      type="radio"
                      name="jalebi-weight"
                      value={weight}
                      checked={jalebiWeight === weight}
                      onChange={() => setJalebiWeight(weight)}
                    />
                    <span>{weight}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="builder-group" style={{ "--group-color": "var(--color-steel)" }}>
              <legend className="builder-legend">
                Accompaniments
                <small>Include the sides that complete the plate</small>
              </legend>
              <div className="accompaniment-list">
                {accompaniments.map((side) => (
                  <label
                    key={side.id}
                    className="accompaniment-row"
                    style={{ "--item-color": side.color }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedSides.includes(side.id) && side.available)}
                      disabled={!side.available}
                      onChange={() => toggleSide(side.id)}
                    />
                    <span>
                      <span className="accompaniment-name">
                        {side.name}
                        {!side.available ? " (Unavailable)" : ""}
                      </span>
                      <span className="accompaniment-detail">{side.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="plate-builder-footer">
            <div>
              <p className="plate-summary-label">Your plate</p>
              <p className="plate-summary-text">{plateSummary}</p>
            </div>
            <div className="plate-summary-actions">
              <span className="rate-price">{platePriceLabel}</span>
              <button type="button" className="btn-primary" onClick={handleAddPlate}>
                Add plate to cart
              </button>
            </div>
          </div>
          <div aria-live="polite">
            {plateStatus && (
              <p className="inline-status" style={{ padding: "0 20px 16px" }}>
                {plateStatus}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="menu-section" aria-labelledby="rate-board-heading">
        <h2 id="rate-board-heading" className="section-heading">
          Shop Rate Board
        </h2>
        <p className="section-sub">
          Each item keeps its plate colour across the counter board.
        </p>

        <div className="rate-board">
          <div className="rate-board-head" aria-hidden="true">
            <span>Item</span>
            <span>Portion</span>
            <span>Rate</span>
            <span>Order</span>
          </div>
          <ul className="rate-board-list">
            {menuItems.map((item) => (
              <li
                key={item.id}
                className="rate-row"
                style={{ "--dish-color": item.color }}
              >
                <div>
                  <div className="rate-item-head">
                    <span className="dish-swatch" aria-hidden="true" />
                    <h3 className="rate-item-name">{item.name}</h3>
                  </div>
                  <p className="rate-item-desc">{item.description}</p>
                </div>

                <div className="rate-meta">
                  <span className="rate-portion">{item.portion}</span>
                  <span className="rate-price">{item.priceLabel}</span>
                </div>

                <div className="rate-action">
                  <button
                    type="button"
                    className="btn-primary rate-add-btn"
                    disabled={item.available === false}
                    onClick={() => handleAddMenuItem(item)}
                  >
                    {item.available === false
                      ? "Unavailable"
                      : addedId === item.id
                      ? "Added"
                      : "Add"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="rate-board-note">
          Final totals are always calculated on the server from database prices at checkout.
          {dataSource === "loading" && " Checking live menu rates…"}
          {dataSource === "fallback" && " Showing offline dish data because the server is unavailable."}
        </p>
      </section>
    </main>
  );
}
