import { Router } from "express";
import { IdentityVerification } from "../models/IdentityVerification.js";

const router = Router();

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.get("/companies/search", async (req, res) => {
  const queryParam = req.query.query;
  const query = typeof queryParam === "string" ? queryParam.trim() : "";

  if (!query) {
    return res.status(400).json({ error: "query_param_required" });
  }

  const limitParam = req.query.limit;
  let limit = 10;

  if (typeof limitParam === "string" && limitParam.trim() !== "") {
    const parsed = Number(limitParam);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 50) {
      return res.status(400).json({ error: "invalid_limit" });
    }
    limit = Math.floor(parsed);
  }

  const regex = new RegExp(`^${escapeRegex(query)}`, "i");

  const companies = await IdentityVerification.find({
    status: "approved",
    "kyb.companyName": { $regex: regex }
  })
    .select("onChainAddress kyb.companyName")
    .sort({ "kyb.companyName": 1 })
    .limit(limit)
    .lean();

  return res.json({
    data: companies.map((record) => ({
      companyName: record.kyb.companyName,
      onChainAddress: record.onChainAddress
    }))
  });
});

router.get("/companies/name", async (req, res) => {
  const addressParam = req.query.address;
  const address = typeof addressParam === "string" ? addressParam.trim() : "";

  if (!address) {
    return res.status(400).json({ error: "address_query_param_required" });
  }

  const normalizedAddress = address.toLowerCase();

  const record = await IdentityVerification.findOne({
    onChainAddress: normalizedAddress
  })
    .select("onChainAddress kyb.companyName status")
    .lean();

  if (!record) {
    return res.status(404).json({ error: "not_found" });
  }

  return res.json({
    onChainAddress: record.onChainAddress,
    companyName: record.kyb.companyName,
    status: record.status
  });
});

export { router as companiesRouter };
