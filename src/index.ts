import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { connectDb } from "./db.js";
import { registerRouter } from "./routes/register.js";
import { statusRouter } from "./routes/status.js";
import { adminRouter } from "./routes/admin.js";
import { profileRouter } from "./routes/profile.js";
import { companiesRouter } from "./routes/companies.js";
import { invoicesRouter } from "./routes/invoices.js";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173"
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use(registerRouter);
app.use(statusRouter);
app.use(adminRouter);
app.use(profileRouter);
app.use(companiesRouter);
app.use(invoicesRouter);

const port = Number(process.env.PORT ?? 3000);

connectDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`API listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to connect to MongoDB", error);
    process.exit(1);
  });
