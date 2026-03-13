import express from "express";
import dotenv from "dotenv";
import { privateKeyToAccount } from "viem/accounts";
import { createGatewayMiddleware } from "@circle-fin/x402-batching/server";

dotenv.config();

if (!process.env.PRIVATE_KEY) {
  throw new Error("Add PRIVATE_KEY to .env");
}

const sellerAccount = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);

const app = express();

const gateway = createGatewayMiddleware({
  // Use the same wallet as in pay-test.ts for receiving payments
  sellerAddress: sellerAccount.address,
});

app.get("/weather", gateway.require("0.0005"), (req, res) => {   // $0.0005 per call
  res.json({
    city: "Amsterdam",
    temp: 12,
    condition: "Cloudy with nanopayments"
  });
});

app.listen(3000, () => console.log("Seller running on http://localhost:3000"));