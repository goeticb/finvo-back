import { Router } from "express";
import { IdentityVerification } from "../models/IdentityVerification.js";

const router = Router();

router.get("/kyc-status", async (req, res) => {
  const addressParam = req.query.address;
  const address = typeof addressParam === "string" ? addressParam.trim() : "";

  if (!address) {
    return res.status(400).json({ error: "address_query_param_required" });
  }

  const normalizedAddress = address.toLowerCase();

  const record = await IdentityVerification.findOne({
    onChainAddress: normalizedAddress
  })
    .select("onChainAddress status")
    .lean();

  if (!record) {
    return res.status(404).json({ error: "not_found" });
  }

  return res.json({
    onChainAddress: record.onChainAddress,
    status: record.status
  });
});

export { router as statusRouter };
