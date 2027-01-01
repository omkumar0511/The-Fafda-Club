import { Router } from "express";
import { isDbConnected } from "../config/db.js";
import { getISTNow, isValidDateString } from "../utils/istTime.js";
import { getSlotsAvailability } from "../utils/slots.js";

const router = Router();

router.use((_req, res, next) => {
  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable" });
  }
  return next();
});

router.get("/", async (req, res, next) => {
  try {
    const nowIST = getISTNow();
    const rawDate = req.query.date ? String(req.query.date).trim() : nowIST.date;

    if (!isValidDateString(rawDate)) {
      return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD." });
    }

    const data = await getSlotsAvailability(rawDate);
    return res.json({
      ...data,
      todayIST: nowIST.date,
      nowTimeIST: nowIST.time,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
