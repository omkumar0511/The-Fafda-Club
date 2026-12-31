export const DISH_COLORS = {
  fafda: "var(--color-besan)",
  jalebi: "var(--color-jalebi)",
  kadhi: "var(--color-kadhi)",
  sambharo: "var(--color-papaya)",
  marcha: "var(--color-chilli)",
  chai: "var(--color-rust)",
};

export const MENU_ITEMS = [
  {
    id: "fafda",
    name: "Fafda",
    role: "The star",
    color: DISH_COLORS.fafda,
    description:
      "Long, crisp, hand-stretched strips of besan dough with ajwain and black pepper, deep fried. Papad khar is a traditional ingredient.",
    portion: "100 g / 250 g / 500 g",
    priceLabel: "[Price TBD]",
  },
  {
    id: "jalebi",
    name: "Jalebi",
    role: "The sweet partner",
    color: DISH_COLORS.jalebi,
    description:
      "Fried batter spirals in warm sugar syrup, often with saffron. The classic sweet partner.",
    portion: "100 g / 250 g / 500 g",
    priceLabel: "[Price TBD]",
  },
  {
    id: "kadhi",
    name: "Kadhi Chutney",
    role: "The dip",
    color: DISH_COLORS.kadhi,
    description: "Thin, tangy-sweet dip of besan and curd.",
    portion: "Side bowl",
    priceLabel: "[Price TBD]",
  },
  {
    id: "sambharo",
    name: "Papaya Sambharo",
    role: "The crunch",
    color: DISH_COLORS.sambharo,
    description:
      "Grated raw papaya with green chillies and a mustard seed tempering, lightly cooked or raw.",
    portion: "Side portion",
    priceLabel: "[Price TBD]",
  },
  {
    id: "marcha",
    name: "Fried Marcha",
    role: "The kick",
    color: DISH_COLORS.marcha,
    description: "Salted fried green chillies.",
    portion: "Side portion",
    priceLabel: "[Price TBD]",
  },
  {
    id: "chai",
    name: "Masala Chai",
    role: "Alongside",
    color: DISH_COLORS.chai,
    description: "A common drink served alongside the fafda plate.",
    portion: "1 cup",
    priceLabel: "[Price TBD]",
  },
];

export const FAFDA_WEIGHTS = ["100 g", "250 g", "500 g", "1 kg"];
export const JALEBI_WEIGHTS = ["None", "100 g", "250 g", "500 g", "1 kg"];

export const ACCOMPANIMENTS = [
  {
    id: "kadhi",
    name: "Kadhi Chutney",
    detail: "Thin, tangy-sweet dip of besan and curd",
    color: DISH_COLORS.kadhi,
  },
  {
    id: "sambharo",
    name: "Papaya Sambharo",
    detail: "Grated raw papaya with green chillies and mustard seed tempering",
    color: DISH_COLORS.sambharo,
  },
  {
    id: "marcha",
    name: "Fried Marcha",
    detail: "Salted fried green chillies",
    color: DISH_COLORS.marcha,
  },
];

export const STORY_PLATES = MENU_ITEMS.filter((item) =>
  ["fafda", "jalebi", "kadhi", "sambharo", "marcha"].includes(item.id)
);

export const VISIT_INFO = {
  address: "[Address placeholder — street, area, city, PIN]",
  phone: "[Phone placeholder]",
  hours: "[Hours placeholder — days and morning timing TBD]",
  email: "[Email placeholder]",
  mapLabel: "[Map area placeholder — shop pin will be added here]",
};
