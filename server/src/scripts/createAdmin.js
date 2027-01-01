import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import { Admin } from "../models/Admin.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

async function run() {
  const email = (parseArg("--email") || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = parseArg("--password") || process.env.ADMIN_PASSWORD || "";
  const name = (parseArg("--name") || process.env.ADMIN_NAME || "Owner").trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("Usage: node src/scripts/createAdmin.js --email <email> --password <min 8 chars> [--name <name>]");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  try {
    await connectDB(process.env.MONGODB_URI);
    const passwordHash = await bcrypt.hash(password, 12);

    const existing = await Admin.findOne({ email });
    if (existing) {
      existing.passwordHash = passwordHash;
      existing.name = name || existing.name;
      await existing.save();
      console.log(`Updated admin account: ${email}`);
    } else {
      await Admin.create({ email, passwordHash, name, role: "admin" });
      console.log(`Created admin account: ${email}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("create-admin failed:", err.message);
  process.exit(1);
});
