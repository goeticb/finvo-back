import mongoose, { Schema } from "mongoose";

export const INVOICE_STATUS_VALUES = [
  "issued",
  "accepted",
  "disputed",
  "canceled",
  "paid",
  "sold to Finvo"
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUS_VALUES)[number];

const lineItemSchema = new Schema(
  {
    item: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const invoiceSchema = new Schema(
  {
    invoiceId: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true
    },
    issuer: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    payer: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    amount: { type: String, required: true, trim: true },
    dueDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      required: true,
      trim: true,
      enum: INVOICE_STATUS_VALUES
    },
    currency: { type: String, required: true, trim: true, uppercase: true },
    items: { type: [lineItemSchema], required: true }
  },
  { timestamps: true }
);

invoiceSchema.index({ issuer: 1, payer: 1, createdAt: -1 });

export const Invoice =
  mongoose.models.Invoice ?? mongoose.model("Invoice", invoiceSchema);
