import mongoose from "mongoose";

const slotReservationSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      trim: true,
    },
    slot: {
      type: String,
      required: true,
      trim: true,
    },
    bookedCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    capacity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

slotReservationSchema.index({ date: 1, slot: 1 }, { unique: true });

export const SlotReservation = mongoose.model("SlotReservation", slotReservationSchema);
