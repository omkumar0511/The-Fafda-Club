import { dishes as fallbackDishes } from "../fafdaData.js";

export function normalizeDish(dish) {
  const id = dish.slug || dish.id;
  return {
    id,
    slug: dish.slug || id,
    name: dish.name,
    role: dish.role || "",
    text: dish.text || "",
    color: dish.color,
    unit: dish.unit || "",
    pricePaise: dish.pricePaise ?? null,
    available: dish.available !== false,
    order: typeof dish.order === "number" ? dish.order : 0,
  };
}

export function formatPrice(pricePaise) {
  if (pricePaise === null || pricePaise === undefined || Number.isNaN(Number(pricePaise))) {
    return "[Price TBD]";
  }
  const rupees = Number(pricePaise) / 100;
  return `₹${Number.isInteger(rupees) ? rupees : rupees.toFixed(2)}`;
}

export async function fetchDishes({ signal } = {}) {
  try {
    const res = await fetch("/api/dishes", { signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const list = Array.isArray(data) ? data : data?.dishes;
    if (!Array.isArray(list) || list.length === 0) {
      return {
        dishes: fallbackDishes.map(normalizeDish),
        source: "fallback",
      };
    }
    return {
      dishes: list.map(normalizeDish),
      source: "api",
    };
  } catch (err) {
    if (err.name === "AbortError") throw err;
    return {
      dishes: fallbackDishes.map(normalizeDish),
      source: "fallback",
    };
  }
}
