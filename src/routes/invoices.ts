import { Router } from "express";
import { z } from "zod";
import { Invoice, INVOICE_STATUS_VALUES } from "../models/Invoice.js";
import { IdentityVerification } from "../models/IdentityVerification.js";

const router = Router();

const MONEY_DECIMALS = 6;
const MONEY_SCALE = 10n ** BigInt(MONEY_DECIMALS);
const MONEY_REGEX = new RegExp(`^\\d+(?:\\.\\d{1,${MONEY_DECIMALS}})?$`);

const nonEmptyString = z.string().trim().min(1);

const toMoneyString = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toFixed(MONEY_DECIMALS);
  }
  if (typeof value === "string") {
    return value.trim();
  }
  return value;
};

const moneySchema = z.preprocess(
  toMoneyString,
  z.string().trim().regex(MONEY_REGEX)
);

const toDate = (value: unknown) => {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) {
      return date;
    }
  }
  return value;
};

const dateSchema = z.preprocess(toDate, z.date());

const lineItemSchema = z
  .object({
    item: nonEmptyString,
    quantity: z.number().int().positive(),
    price: moneySchema
  })
  .strict();

const invoiceSchema = z
  .object({
    invoiceId: nonEmptyString,
    issuer: nonEmptyString,
    payer: nonEmptyString,
    amount: moneySchema.optional(),
    dueDate: dateSchema,
    status: z.enum(INVOICE_STATUS_VALUES),
    currency: nonEmptyString,
    items: z.array(lineItemSchema).min(1).max(200)
  })
  .strict();

const toInt = (value: unknown) => {
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }
  return value;
};

const listQuerySchema = z
  .object({
    invoiceId: nonEmptyString.optional(),
    issuer: nonEmptyString.optional(),
    payer: nonEmptyString.optional(),
    status: z.enum(INVOICE_STATUS_VALUES).optional(),
    currency: nonEmptyString.optional(),
    limit: z.preprocess(toInt, z.number().int().positive().max(100)).optional(),
    skip: z.preprocess(toInt, z.number().int().nonnegative().max(10000)).optional()
  })
  .strict();

const parseMoneyToMicros = (value: string): bigint => {
  const [whole, fraction = ""] = value.split(".");
  const fractionPadded = (fraction + "0".repeat(MONEY_DECIMALS)).slice(
    0,
    MONEY_DECIMALS
  );
  return BigInt(whole) * MONEY_SCALE + BigInt(fractionPadded);
};

const formatMicros = (micros: bigint): string => {
  const whole = micros / MONEY_SCALE;
  const fraction = (micros % MONEY_SCALE).toString().padStart(MONEY_DECIMALS, "0");
  return `${whole}.${fraction}`;
};

router.get("/invoices", async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_query",
      details: parsed.error.flatten()
    });
  }

  const { invoiceId, issuer, payer, status, currency, limit, skip } =
    parsed.data;

  if (invoiceId) {
    const invoice = await Invoice.findOne({ invoiceId })
      .select(
        "invoiceId issuer payer amount currency status dueDate createdAt items"
      )
      .lean();

    if (!invoice) {
      return res.status(404).json({ error: "not_found" });
    }

    return res.json({ data: invoice });
  }

  if (!issuer && !payer) {
    return res.status(400).json({ error: "issuer_or_payer_required" });
  }

  const filter: Record<string, unknown> = {};
  if (issuer) {
    filter.issuer = issuer.toLowerCase();
  }
  if (payer) {
    filter.payer = payer.toLowerCase();
  }
  if (status) {
    filter.status = status.trim();
  }
  if (currency) {
    filter.currency = currency.trim().toUpperCase();
  }

  const invoices = await Invoice.find(filter)
    .select(
      "invoiceId issuer payer amount currency status dueDate createdAt items"
    )
    .sort({ createdAt: -1 })
    .skip(skip ?? 0)
    .limit(limit ?? 20)
    .lean();

  return res.json({ data: invoices });
});

router.get("/invoices/by-address", async (req, res) => {
  const addressParam = req.query.address;
  const address = typeof addressParam === "string" ? addressParam.trim() : "";

  if (!address) {
    return res.status(400).json({ error: "address_query_param_required" });
  }

  const normalizedAddress = address.toLowerCase();
  const selectFields =
    "invoiceId issuer payer amount currency status dueDate createdAt items";

  const [issued, received] = await Promise.all([
    Invoice.find({ issuer: normalizedAddress })
      .select(selectFields)
      .sort({ createdAt: -1 })
      .lean(),
    Invoice.find({ payer: normalizedAddress })
      .select(selectFields)
      .sort({ createdAt: -1 })
      .lean()
  ]);

  return res.json({
    data: {
      issued,
      received
    }
  });
});

router.post("/invoices", async (req, res) => {
  const parsed = invoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const { invoiceId, issuer, payer, amount, dueDate, status, currency, items } =
    parsed.data;
  const normalizedIssuer = issuer.toLowerCase();
  const normalizedPayer = payer.toLowerCase();

  const [issuerRecord, payerRecord] = await Promise.all([
    IdentityVerification.findOne({ onChainAddress: normalizedIssuer })
      .select("onChainAddress status")
      .lean(),
    IdentityVerification.findOne({ onChainAddress: normalizedPayer })
      .select("onChainAddress status")
      .lean()
  ]);

  if (!issuerRecord) {
    return res.status(404).json({ error: "issuer_not_found" });
  }

  if (!payerRecord) {
    return res.status(404).json({ error: "payer_not_found" });
  }

  if (issuerRecord.status !== "approved") {
    return res.status(409).json({ error: "issuer_not_approved" });
  }

  if (payerRecord.status !== "approved") {
    return res.status(409).json({ error: "payer_not_approved" });
  }

  let totalMicros = 0n;
  const normalizedItems = items.map((item) => {
    const priceMicros = parseMoneyToMicros(item.price);
    totalMicros += priceMicros * BigInt(item.quantity);

    return {
      item: item.item,
      quantity: item.quantity,
      price: formatMicros(priceMicros)
    };
  });

  if (amount) {
    const providedMicros = parseMoneyToMicros(amount);
    if (providedMicros !== totalMicros) {
      return res.status(400).json({ error: "amount_mismatch" });
    }
  }

  const totalAmount = formatMicros(totalMicros);

  try {
    const invoice = await Invoice.create({
      invoiceId: invoiceId.trim(),
      issuer: normalizedIssuer,
      payer: normalizedPayer,
      amount: totalAmount,
      dueDate,
      status: status.trim(),
      currency: currency.trim().toUpperCase(),
      items: normalizedItems
    });

    return res.status(201).json({
      success: true,
      data: {
        id: invoice._id,
        invoiceId: invoice.invoiceId,
        issuer: invoice.issuer,
        payer: invoice.payer,
        amount: invoice.amount,
        currency: invoice.currency,
        status: invoice.status,
        dueDate: invoice.dueDate,
        createdAt: invoice.createdAt,
        items: invoice.items
      }
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      return res.status(409).json({ error: "invoice_id_already_exists" });
    }

    return res.status(500).json({ error: "internal_server_error" });
  }
});

router.patch("/invoices/status", async (req, res) => {
  const schema = z
    .object({
      invoiceId: nonEmptyString,
      status: z.enum(INVOICE_STATUS_VALUES)
    })
    .strict();

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const { invoiceId, status } = parsed.data;

  const updated = await Invoice.findOneAndUpdate(
    { invoiceId: invoiceId.trim() },
    { status: status.trim() },
    { new: true }
  )
    .select(
      "invoiceId issuer payer amount currency status dueDate createdAt items"
    )
    .lean();

  if (!updated) {
    return res.status(404).json({ error: "not_found" });
  }

  return res.json({ success: true, data: updated });
});

export { router as invoicesRouter };
