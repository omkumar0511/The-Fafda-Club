import { TokenCounter } from "../models/TokenCounter.js";

export async function getNextTokenNumber(dateStr) {
  try {
    await TokenCounter.updateOne(
      { date: dateStr },
      { $setOnInsert: { date: dateStr, seq: 100 } },
      { upsert: true }
    );
  } catch (err) {
    // Concurrent upsert on unique date index is safe to ignore.
    if (err?.code !== 11000) throw err;
  }

  const doc = await TokenCounter.findOneAndUpdate(
    { date: dateStr },
    { $inc: { seq: 1 } },
    { new: true }
  ).lean();

  return doc.seq;
}
