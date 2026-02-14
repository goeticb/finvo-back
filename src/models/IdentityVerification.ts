import mongoose, { Schema } from "mongoose";

export const STATUS_VALUES = ["submitted", "approved", "rejected"] as const;
export type VerificationStatus = (typeof STATUS_VALUES)[number];

const kycSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    dateOfBirth: { type: String, required: true, trim: true },
    countryOfResidence: { type: String, required: true, trim: true },
    nationality: { type: String, required: true, trim: true },
    idType: { type: String, required: true, trim: true },
    idNumber: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const kybSchema = new Schema(
  {
    companyName: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, trim: true },
    taxId: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    companyType: { type: String, required: true, trim: true },
    incorporationDate: { type: String, required: true, trim: true },
    businessAddress: { type: String, required: true, trim: true },
    website: { type: String, required: false, trim: true }
  },
  { _id: false }
);

const identitySchema = new Schema(
  {
    onChainAddress: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true
    },
    kyc: { type: kycSchema, required: true },
    kyb: { type: kybSchema, required: true },
    status: {
      type: String,
      enum: STATUS_VALUES,
      required: true,
      default: "submitted"
    }
  },
  { timestamps: true }
);

identitySchema.index({ "kyb.companyName": 1 });

export const IdentityVerification =
  mongoose.models.IdentityVerification ??
  mongoose.model("IdentityVerification", identitySchema);
