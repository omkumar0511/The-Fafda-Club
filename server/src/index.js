import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { getAllowedOrigins } from "./config/auth.js";
import { connectDB, isDbConnected } from "./config/db.js";
import dishesRouter from "./routes/dishes.js";
import messagesRouter from "./routes/messages.js";
import slotsRouter from "./routes/slots.js";
import ordersRouter from "./routes/orders.js";
import adminAuthRouter from "./routes/adminAuth.js";
import adminRouter from "./routes/admin.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = getAllowedOrigins();

app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "same-site" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests with no Origin header.
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({
    service: "the-fafda-club-api",
    status: "ok",
    dbConnected: isDbConnected(),
    appUrl: allowedOrigins[0] || "http://localhost:5173",
    endpoints: ["/api/health", "/api/dishes", "/api/slots", "/api/orders", "/api/messages"],
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "the-fafda-club-api",
    dbConnected: isDbConnected(),
  });
});

app.use("/api/dishes", dishesRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/slots", slotsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/admin/auth", adminAuthRouter);
app.use("/api/admin", adminRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, _req, res, _next) => {
  console.error("Server error:", err.message);
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  return res.status(500).json({ error: "Internal server error" });
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

connectDB(process.env.MONGODB_URI)
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.warn(`MongoDB connection unavailable: ${err.message}`);
  });
