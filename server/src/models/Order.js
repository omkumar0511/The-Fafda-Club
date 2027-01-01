import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["dish", "plate"],
      required: true,
    },
    slug: {
      type: String,
      default: null,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    detail: {
      type: String,
      default: "",
      trim: true,
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
    },
    lineTotalPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    plate: {
      fafdaWeight: { type: String },
      jalebiWeight: { type: String },
      sides: [{ type: String }],
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    tokenNumber: {
      type: Number,
      default: null,
      min: 101,
    },
    customer: {
      name: { type: String, required: true, trim: true, maxlength: 100 },
      mobile: { type: String, required: true, trim: true, maxlength: 20 },
    },
    pickup: {
      date: { type: String, required: true, trim: true },
      slot: { type: String, required: true, trim: true },
      timezone: { type: String, default: "Asia/Kolkata" },
    },
    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "upi"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "pay_at_counter"],
      default: "unpaid",
    },
    paidMethod: {
      type: String,
      enum: ["cash", "upi", null],
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["new", "confirmed", "preparing", "ready", "collected", "cancelled"],
      default: "new",
    },
    receiptPrintCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastPrintedAt: {
      type: Date,
      default: null,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(arr) => Array.isArray(arr) && arr.length > 0, "Order must have at least one item."],
    },
    totalPaise: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true }
);

orderSchema.index({ "pickup.date": 1, "pickup.slot": 1 });
orderSchema.index(
  { "pickup.date": 1, tokenNumber: 1 },
  { unique: true, partialFilterExpression: { tokenNumber: { $type: "number" } } }
);

export const Order = mongoose.model("Order", orderSchema);
