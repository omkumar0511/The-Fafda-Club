import { Link } from "react-router-dom";
import { DISH_COLORS, STORY_PLATES } from "../data/siteData.js";
import "./StoryPage.css";

export default function StoryPage() {
  return (
    <main className="page-shell">
      <h1 className="page-title">Our Story</h1>
      <p className="page-lead">
        Fafda is a favourite Gujarati breakfast farsan, especially on Sundays.
        At its best it arrives not alone, but as a complete plate paired with warm jalebi
        and three simple accompaniments.
      </p>

      <section className="story-section" aria-labelledby="dish-heading">
        <h2 id="dish-heading">The complete plate</h2>
        <p>
          Every part of the plate plays a clear role — crisp besan strips, warm sweetness,
          a tangy-sweet dip, grated raw papaya, and salted fried green chillies.
        </p>

        <ul className="plate-ledger">
          {STORY_PLATES.map((dish) => (
            <li
              key={dish.id}
              className="plate-ledger-item"
              style={{ "--dish-color": dish.color }}
            >
              <span className="plate-ledger-role">{dish.role}</span>
              <h3 className="plate-ledger-name">{dish.name}</h3>
              <p className="plate-ledger-text">{dish.description}</p>
            </li>
          ))}
        </ul>

        <div className="story-callout" style={{ borderLeftColor: DISH_COLORS.chai }}>
          <h3>Alongside the plate</h3>
          <p>Masala chai is a common drink served alongside fafda and jalebi.</p>
        </div>
      </section>

      <section className="story-section" aria-labelledby="dussehra-heading">
        <h2 id="dussehra-heading">Sunday mornings &amp; Dussehra</h2>
        <p>
          As a Gujarati breakfast, fafda is especially loved on Sunday mornings.
          Its classic partner is jalebi — fried batter spirals in warm sugar syrup, often
          with saffron — balancing the crisp, savoury strips.
        </p>
        <p>
          On Dussehra morning, many families eat fafda and jalebi together, and farsan
          shops see long queues waiting for fresh batches from the counter.
        </p>

        <div className="story-cta">
          <Link to="/menu" className="btn-primary">
            Explore the menu
          </Link>
        </div>
      </section>
    </main>
  );
}
