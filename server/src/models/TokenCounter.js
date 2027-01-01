import mongoose from "mongoose";

const tokenCounterSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 100,
    },
  },
  { timestamps: true }
);

export const TokenCounter = mongoose.model("TokenCounter", tokenCounterSchema);
