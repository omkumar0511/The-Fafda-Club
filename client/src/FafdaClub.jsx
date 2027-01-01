import { useEffect, useRef, useState } from "react";
import { dishes as localDishes, story } from "./fafdaData";
import { fetchDishes } from "./api/dishes";
import "./FafdaClub.css";

const STRIPS = [
  { x: 112, y: 196, r: -24 }, { x: 142, y: 186, r: -9 }, { x: 176, y: 188, r: 7 },
  { x: 160, y: 214, r: -38 },
];

function Plate({ active, onPick }) {
  const item = (id, label) => ({
    className: `fc-item ${active === id ? "is-active" : ""}`,
    role: "button", tabIndex: 0, "aria-label": label,
    onClick: () => onPick(id),
    onMouseEnter: () => onPick(id),
    onKeyDown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(id)),
  });

  return (
    <svg className="fc-plate" viewBox="0 0 500 500" role="group" aria-label="Fafda platter">
      <g className="fc-base">
        <circle cx="250" cy="260" r="220" fill="#c9ced3" />
        <circle cx="250" cy="254" r="216" fill="#eef1f3" />
        <circle cx="250" cy="254" r="188" fill="#dfe4e8" />
      </g>

      <g {...item("fafda", "Fafda")}>
        {STRIPS.map((s, i) => (
          <g key={i} className="fc-drop" style={{ animationDelay: `${0.5 + i * 0.18}s` }}>
            <g transform={`rotate(${s.r} ${s.x + 18} ${s.y + 75})`}>
              <path d={`M${s.x} ${s.y} q18 -10 36 0 q-7 38 0 75 q7 38 0 75 q-18 10 -36 0 q7 -37 0 -75 q-7 -37 0 -75z`}
                fill="#f2b92c" stroke="#c98a10" strokeWidth="3" />
              {[25, 55, 85, 115].map((d, j) => (
                <circle key={j} cx={s.x + (j % 2 ? 24 : 13)} cy={s.y + d} r="2.5" fill="#7a5209" />
              ))}
            </g>
          </g>
        ))}
      </g>

      <g {...item("jalebi", "Jalebi")}>
        {[[300, 150], [357, 190], [296, 212]].map(([x, y], i) => (
          <g key={i} className="fc-drop" style={{ animationDelay: `${1.3 + i * 0.2}s` }}>
            <path className="fc-spiral" pathLength="1" style={{ animationDelay: `${1.3 + i * 0.2}s` }}
              d={`M${x} ${y} a6 6 0 0 1 12 0 a12 12 0 0 1 -24 0 a18 18 0 0 1 36 0 a24 24 0 0 1 -48 0 a30 30 0 0 1 60 0`}
              fill="none" stroke="#f26b1d" strokeWidth="9" strokeLinecap="round" />
          </g>
        ))}
      </g>

      <g {...item("kadhi", "Kadhi chutney")}>
        <g className="fc-drop" style={{ animationDelay: "1.9s" }}>
          <circle cx="338" cy="332" r="54" fill="#aab1b8" />
          <circle cx="338" cy="332" r="44" fill="#e8c21a" />
          <path className="fc-swirl" d="M315 332 q12 -20 24 0 t24 0" fill="none" stroke="#fff3a6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="325" cy="352" r="3" fill="#3b2b08" />
          <circle cx="352" cy="314" r="3" fill="#3b2b08" />
        </g>
      </g>

      <g {...item("sambharo", "Papaya sambharo")}>
        <g className="fc-drop" style={{ animationDelay: "2.1s" }}>
          {Array.from({ length: 34 }, (_, i) => {
            const x = 190 + ((i * 29) % 80), y = 368 + ((i * 17) % 40);
            return <path key={i} d={`M${x} ${y} q12 ${i % 2 ? -10 : 10} 28 ${(i % 5) - 2}`}
              fill="none" stroke={["#b9d65c", "#e3ec9a", "#8fbf45"][i % 3]} strokeWidth="5" strokeLinecap="round" />;
          })}
        </g>
      </g>

      <g {...item("marcha", "Fried green chillies")}>
        {[[105, 150, -30], [158, 108, -8]].map(([x, y, r], i) => (
          <g key={i} className="fc-drop" style={{ animationDelay: `${2.3 + i * 0.15}s` }}>
            <g transform={`rotate(${r} ${x} ${y})`}>
              <path d={`M${x} ${y} q45 -14 90 4 q-42 28 -90 -4z`} fill="#3f8f35" />
              <path d={`M${x} ${y} q-12 -2 -16 -13`} fill="none" stroke="#6b5a1e" strokeWidth="5" strokeLinecap="round" />
              <path d={`M${x + 15} ${y + 2} q30 -5 55 5`} fill="none" stroke="#bfe39a" strokeWidth="3" />
            </g>
          </g>
        ))}
      </g>

      <g className="fc-steam" aria-hidden="true">
        {[200, 245, 290].map((x, i) => (
          <path key={x} style={{ animationDelay: `${2.8 + i * 0.7}s` }}
            d={`M${x} 170 q-16 -22 0 -44 t0 -44`} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
        ))}
      </g>
    </svg>
  );
}

function Reveal({ children, delay }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`fc-reveal ${seen ? "is-seen" : ""}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

const PLATE_IDS = new Set(["fafda", "jalebi", "kadhi", "sambharo", "marcha"]);

export default function FafdaClub() {
  const [dishList, setDishList] = useState(localDishes);
  const [active, setActive] = useState("fafda");

  useEffect(() => {
    const controller = new AbortController();
    fetchDishes({ signal: controller.signal })
      .then(({ dishes: loaded }) => {
        const plateOnly = loaded.filter((d) => PLATE_IDS.has(d.id));
        if (plateOnly.length > 0) setDishList(plateOnly);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const dish = dishList.find((d) => d.id === active) || dishList[0] || localDishes[0];

  return (
    <main className="fc">
      <section className="fc-hero">
        <div>
          <h1 className="fc-title">
            {"The Fafda Club".split(" ").map((w, i) => (
              <span key={w} style={{ animationDelay: `${i * 0.15}s` }}>{w} </span>
            ))}
          </h1>
          <p className="fc-story">{story}</p>
          <div aria-live="polite">
            <div className="fc-card" key={dish.id} style={{ borderColor: dish.color }}>
              <small>{dish.role}</small>
              <h2>{dish.name}</h2>
              <p>{dish.text}</p>
            </div>
          </div>
        </div>
        <Plate active={active} onPick={setActive} />
      </section>

      <h2 className="fc-heading">The complete plate</h2>
      <section className="fc-grid">
        {dishList.map((d, i) => (
          <Reveal key={d.id} delay={i * 100}>
            <article style={{ borderTopColor: d.color }}>
              <h3>{d.name}</h3>
              <p>{d.text}</p>
            </article>
          </Reveal>
        ))}
      </section>
    </main>
  );
}
