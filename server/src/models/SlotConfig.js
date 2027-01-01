import mongoose from "mongoose";

const slotEntrySchema = new mongoose.Schema(
  {
    slot: {
      type: String,
      required: true,
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 0,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const slotConfigSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    label: {
      type: String,
      default: "Morning pickup slots",
      trim: true,
    },
    defaultCapacity: {
      type: Number,
      default: 10,
      min: 0,
    },
    slots: {
      type: [slotEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const SlotConfig = mongoose.model("SlotConfig", slotConfigSchema);
