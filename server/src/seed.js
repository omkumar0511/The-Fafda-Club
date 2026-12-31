import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { dishes } from "../../client/src/fafdaData.js";
import { connectDB } from "./config/db.js";
import { Dish } from "./models/Dish.js";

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

    const result = await Dish.bulkWrite(ops);
    const total = await Dish.countDocuments();
    console.log(
      `Seed complete: inserted=${result.upsertedCount}, matched=${result.matchedCount}, modified=${result.modifiedCount}, total=${total}`
    );
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
