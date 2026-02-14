import { Router } from "express";
import { z } from "zod";
import { IdentityVerification } from "../models/IdentityVerification.js";

const router = Router();

const nonEmptyString = z.string().trim().min(1);
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const registerSchema = z
  .object({
    onChainAddress: nonEmptyString,
    kyc: z
      .object({
        firstName: nonEmptyString,
        lastName: nonEmptyString,
        email: z.string().trim().email(),
        dateOfBirth: nonEmptyString,
        countryOfResidence: nonEmptyString,
        nationality: nonEmptyString,
        idType: nonEmptyString,
        idNumber: nonEmptyString
      })
      .strict(),
    kyb: z
      .object({
        companyName: nonEmptyString,
        registrationNumber: nonEmptyString,
        taxId: nonEmptyString,
        country: nonEmptyString,
        companyType: nonEmptyString,
        incorporationDate: nonEmptyString,
        businessAddress: nonEmptyString,
        website: z.preprocess(emptyToUndefined, z.string().trim().url().optional())
      })
      .strict()
  })
  .strict();

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "invalid_payload",
      details: parsed.error.flatten()
    });
  }

  const { onChainAddress, kyc, kyb } = parsed.data;
  const normalizedAddress = onChainAddress.toLowerCase();

  try {
    const record = await IdentityVerification.create({
      onChainAddress: normalizedAddress,
      kyc,
      kyb,
      status: "submitted"
    });

    return res.status(201).json({
      success: true,
      data: {
        onChainAddress: record.onChainAddress,
        status: record.status
      }
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      return res.status(409).json({ error: "address_already_registered" });
    }

    return res.status(500).json({ error: "internal_server_error" });
  }
});

export { router as registerRouter };
