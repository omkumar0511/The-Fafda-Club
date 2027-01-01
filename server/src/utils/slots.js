import { SlotConfig } from "../models/SlotConfig.js";
import { SlotReservation } from "../models/SlotReservation.js";
import { isSlotPastIST } from "./istTime.js";

export const DEFAULT_SLOTS = [
  { slot: "07:00-07:30", capacity: 10, enabled: true },
  { slot: "07:30-08:00", capacity: 10, enabled: true },
  { slot: "08:00-08:30", capacity: 10, enabled: true },
  { slot: "08:30-09:00", capacity: 10, enabled: true },
  { slot: "09:00-09:30", capacity: 10, enabled: true },
  { slot: "09:30-10:00", capacity: 10, enabled: true },
  { slot: "10:00-10:30", capacity: 10, enabled: true },
  { slot: "10:30-11:00", capacity: 10, enabled: true },
  { slot: "11:00-11:30", capacity: 10, enabled: true },
  { slot: "11:30-12:00", capacity: 10, enabled: true },
];

export const SUNDAY_EXTRA_SLOTS = [
  { slot: "06:30-07:00", capacity: 10, enabled: true },
  { slot: "12:00-12:30", capacity: 10, enabled: true },
  { slot: "12:30-13:00", capacity: 10, enabled: true },
];

function isSundayDate(dateStr) {
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return false;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

function mergeSundaySlots(baseSlots, defaultCapacity) {
  const bySlot = new Map(baseSlots.map((s) => [s.slot, s]));
  for (const extra of SUNDAY_EXTRA_SLOTS) {
    if (!bySlot.has(extra.slot)) {
      bySlot.set(extra.slot, {
        slot: extra.slot,
        capacity: Number.isFinite(defaultCapacity) ? defaultCapacity : extra.capacity,
        enabled: true,
      });
    }
  }
  return [...bySlot.values()].sort((a, b) => a.slot.localeCompare(b.slot));
}

export async function getEffectiveSlotConfig(dateStr) {
  const override = await SlotConfig.findOne({ date: dateStr }).lean();
  if (override) {
    return {
      date: dateStr,
      label: override.label || `Custom slots (${dateStr})`,
      isOverride: true,
      defaultCapacity: override.defaultCapacity ?? 10,
      slots: override.slots || [],
    };
  }

  const fallback = await SlotConfig.findOne({ date: "default" }).lean();
  const baseDefaultCap = fallback?.defaultCapacity ?? 10;
  const baseSlots =
    fallback && Array.isArray(fallback.slots) && fallback.slots.length > 0
      ? fallback.slots
      : DEFAULT_SLOTS;

  if (dateStr !== "default" && isSundayDate(dateStr)) {
    return {
      date: dateStr,
      label: "Sunday morning slots (6:30 AM–1:00 PM)",
      isOverride: false,
      defaultCapacity: baseDefaultCap,
      slots: mergeSundaySlots(baseSlots, baseDefaultCap),
    };
  }

  return {
    date: dateStr,
    label: fallback?.label || "Default morning slots (7:00 AM–12:00 PM)",
    isOverride: false,
    defaultCapacity: baseDefaultCap,
    slots: baseSlots,
  };
}

export async function getSlotsAvailability(dateStr) {
  const config = await getEffectiveSlotConfig(dateStr);
  const reservations = await SlotReservation.find({ date: dateStr }).lean();
  const bookedBySlot = new Map(reservations.map((r) => [r.slot, r.bookedCount]));

  const slots = config.slots.map((entry) => {
    const capacity = Number.isFinite(entry.capacity) ? entry.capacity : config.defaultCapacity;
    const bookedCount = bookedBySlot.get(entry.slot) || 0;
    const remaining = Math.max(0, capacity - bookedCount);
    const isPast = isSlotPastIST(dateStr, entry.slot);
    const enabled = entry.enabled !== false;
    return {
      slot: entry.slot,
      capacity,
      bookedCount,
      remaining,
      enabled,
      isPast,
      isFull: remaining === 0,
      available: enabled && !isPast && remaining > 0,
    };
  });

  return {
    date: dateStr,
    timezone: "Asia/Kolkata",
    label: config.label,
    isOverride: config.isOverride,
    slots,
  };
}

export async function reserveSlotAtomically(dateStr, slot, maxCapacity) {
  try {
    await SlotReservation.updateOne(
      { date: dateStr, slot },
      { $setOnInsert: { date: dateStr, slot, bookedCount: 0, capacity: maxCapacity } },
      { upsert: true }
    );
  } catch (err) {
    // Concurrent upsert race on the unique (date, slot) index is safe to ignore.
    if (err?.code !== 11000) throw err;
  }

  return SlotReservation.findOneAndUpdate(
    { date: dateStr, slot, bookedCount: { $lt: maxCapacity } },
    { $inc: { bookedCount: 1 }, $set: { capacity: maxCapacity } },
    { new: true }
  ).lean();
}

export async function releaseSlotReservation(dateStr, slot) {
  await SlotReservation.updateOne(
    { date: dateStr, slot, bookedCount: { $gt: 0 } },
    { $inc: { bookedCount: -1 } }
  );
}
