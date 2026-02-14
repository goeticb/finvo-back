import { Router } from "express";
import { z } from "zod";
import { IdentityVerification } from "../models/IdentityVerification.js";
import { addToWhitelist } from "../tempo.js";

const router = Router();

const updateStatusSchema = z
  .object({
    onChainAddress: z.string().trim().min(1),
    status: z.enum(["approved", "rejected"])
  })
  .strict();

router.patch("/admin/status", async (req, res) => {
  const apiKey = process.env.ADMIN_API_KEY;
  const providedKey = req.header("x-api-key");

  if (!apiKey) {
    return res.status(500).json({ error: "admin_api_key_not_configured" });
  }

  if (!providedKey || providedKey !== apiKey) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const { onChainAddress, status } = parsed.data;
  const normalizedAddress = onChainAddress.toLowerCase();

  if (status === "approved") {
    const existing = await IdentityVerification.findOne({
      onChainAddress: normalizedAddress
    })
      .select("_id")
      .lean();

    if (!existing) {
      return res.status(404).json({ error: "not_found" });
    }

    try {
      const txHash = await addToWhitelist(normalizedAddress);
      console.log("Whitelist update succeeded", {
        address: normalizedAddress,
        txHash
      });
    } catch (error) {
      console.error("Failed to add address to whitelist", {
        address: normalizedAddress,
        error
      });
      return res.status(502).json({ error: "whitelist_update_failed" });
    }
  }

  const record = await IdentityVerification.findOneAndUpdate(
    { onChainAddress: normalizedAddress },
    { status },
    { new: true }
  )
    .select("onChainAddress status")
    .lean();

  if (!record) {
    return res.status(404).json({ error: "not_found" });
  }

  return res.json({
    success: true,
    data: {
      onChainAddress: record.onChainAddress,
      status: record.status
    }
  });
});

export { router as adminRouter };
