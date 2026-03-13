import { GatewayClient } from "@circle-fin/x402-batching/client";
import dotenv from "dotenv";

dotenv.config();

if (!process.env.PRIVATE_KEY) {
  throw new Error("Add PRIVATE_KEY to .env");
}

const client = new GatewayClient({
  chain: "arcTestnet",
  privateKey: process.env.PRIVATE_KEY as `0x${string}`,
});

async function main() {
  // Check balances
  const balances = await client.getBalances();
  console.log("Gateway available:", balances.gateway.formattedAvailable, "USDC");
  console.log("On-chain wallet:", balances.wallet.formatted);

  // Deposit if low (one-time, costs gas once)
  if (balances.gateway.available < 1_000_000n) { // < 1 USDC
    console.log("Depositing 5 test USDC to Gateway...");
    const deposit = await client.deposit("5");
    console.log("Deposit TX:", deposit.depositTxHash);
    console.log("Wait for confirmation on https://testnet.arcscan.app/tx/" + deposit.depositTxHash);
  }

  // Call our local paid API exposed by seller.ts
  const testUrl = "http://localhost:3000/weather";

  const support = await client.supports(testUrl);
  if (!support.supported) {
    console.log("This URL does NOT support nanopayments yet.");
    return;
  }

  console.log("Price quoted:", support.requirements.price?.formatted);

  const response = await client.pay(testUrl, {
    method: "GET", // or POST + body if needed
  });

  console.log("Status:", response.status);
  console.log("Paid data:", response.data);
}

main().catch(console.error);