import { Router } from "express";
import { IdentityVerification } from "../models/IdentityVerification.js";

const router = Router();

router.get("/profile", async (req, res) => {
  const addressParam = req.query.address;
  const address = typeof addressParam === "string" ? addressParam.trim() : "";

  if (!address) {
    return res.status(400).json({ error: "address_query_param_required" });
  }

  const normalizedAddress = address.toLowerCase();

  const record = await IdentityVerification.findOne({
    onChainAddress: normalizedAddress
  })
    .select("onChainAddress status kyc kyb")
    .lean();

  if (!record) {
    return res.status(404).json({ error: "not_found" });
  }

  let balances: unknown[] = [];
  const balancesUrl = `https://explore.tempo.xyz/api/address/balances/${normalizedAddress}`;

  try {
    const response = await fetch(balancesUrl, {
      headers: { accept: "application/json" }
    });
    if (response.ok) {
      const payload = (await response.json()) as { balances?: unknown };
      if (Array.isArray(payload.balances)) {
        balances = payload.balances;
      }
    }
  } catch {
    // If the balances service fails, return the profile without balances.
  }
  return res.json({
    onChainAddress: record.onChainAddress,
    status: record.status,
    personalInfo: {
      firstName: record.kyc.firstName,
      lastName: record.kyc.lastName,
      email: record.kyc.email
    },
    companyInfo: record.kyb,
    balances
  });
});

export { router as profileRouter };
