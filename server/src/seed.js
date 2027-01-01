import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { dishes } from "../../client/src/fafdaData.js";
import { connectDB } from "./config/db.js";
import { Dish } from "./models/Dish.js";
import { SlotConfig } from "./models/SlotConfig.js";
import { DEFAULT_SLOTS } from "./utils/slots.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

async function seed() {
  try {
    await connectDB(process.env.MONGODB_URI);

    const ops = dishes.map((dish, index) => ({
      updateOne: {
        filter: { slug: dish.id },
        update: {
          $set: {
            slug: dish.id,
            name: dish.name,
            role: dish.role,
            text: dish.text,
            color: dish.color,
            order: index,
          },
          $setOnInsert: {
            unit: "",
            pricePaise: null,
            available: true,
          },
        },
        upsert: true,
      },
    }));

    ops.push({
      updateOne: {
        filter: { slug: "chai" },
        update: {
          $set: {
            slug: "chai",
            name: "Masala Chai",
            role: "Alongside",
            text: "A common drink served alongside the fafda plate.",
            color: "#b4470b",
            order: dishes.length,
          },
          $setOnInsert: {
            unit: "1 cup",
            pricePaise: 1000,
            available: true,
          },
        },
        upsert: true,
      },
    });

    const result = await Dish.bulkWrite(ops);
    const totalDishes = await Dish.countDocuments();

    await SlotConfig.updateOne(
      { date: "default" },
      {
        $setOnInsert: {
          date: "default",
          label: "Default morning slots (configurable)",
          defaultCapacity: 10,
          slots: DEFAULT_SLOTS,
        },
      },
      { upsert: true }
    );
    const totalSlotConfigs = await SlotConfig.countDocuments();

    console.log(
      `Seed complete: inserted=${result.upsertedCount}, matched=${result.matchedCount}, modified=${result.modifiedCount}, totalDishes=${totalDishes}, slotConfigs=${totalSlotConfigs}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
