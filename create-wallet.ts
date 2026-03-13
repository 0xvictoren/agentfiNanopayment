import crypto from "node:crypto";
import fs from "node:fs";
import dotenv from "dotenv";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  registerEntitySecretCiphertext,
  initiateDeveloperControlledWalletsClient,
  type TokenBlockchain,
} from "@circle-fin/developer-controlled-wallets";

// Load .env file
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = path.join(__dirname, "output");

async function main() {
  const apiKey = process.env.CIRCLE_API_KEY;
  if (!apiKey) {
    throw new Error("CIRCLE_API_KEY is required in .env file.");
  }

  // 1. Get or generate Entity Secret
  let entitySecret = process.env.CIRCLE_ENTITY_SECRET;

  if (!entitySecret) {
    // Generate only if missing
    entitySecret = crypto.randomBytes(32).toString("hex");
    console.log("Entity Secret generated (new).");

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    try {
      const registration = await registerEntitySecretCiphertext({
        apiKey,
        entitySecret,
        outputFile: path.join(OUTPUT_DIR, "recovery-file.dat"),
      });
      console.log("Entity Secret registered successfully.");
      console.log("Recovery file saved to:", path.join(OUTPUT_DIR, "recovery-file.dat"));

      // Append to .env
      fs.appendFileSync(".env", `\nCIRCLE_ENTITY_SECRET=${entitySecret}\n`);
      console.log("Entity secret appended to .env");
    } catch (err: any) {
      if (err?.code === 156015 || err?.message?.includes("already been set")) {
        console.log("Entity secret is already registered with Circle. Using existing one.");
        // Still proceed with the generated one? No — better to require it in .env
        console.warn("Please add the previously generated secret to .env manually if you have it.");
        process.exit(1);
      } else {
        throw err;
      }
    }
  } else {
    console.log("Entity Secret already present in .env — skipping registration.");
  }

  // 3. Init client with the (now available) entity secret
  const client = initiateDeveloperControlledWalletsClient({ apiKey, entitySecret });

  // 4. Create Wallet Set (if it doesn't exist — for simplicity we create one every time; in prod you'd store/check ID)
  console.log("Creating Wallet Set...");
  const walletSetRes = await client.createWalletSet({ name: "Circle Wallet Onboarding" });
  const walletSetId = walletSetRes.data?.walletSet?.id;
  if (!walletSetId) {
    throw new Error("Failed to create wallet set: no ID returned");
  }
  console.log("Wallet Set created:", walletSetId);

  // 5. Create first wallet on Arc Testnet
  console.log("Creating first wallet on ARC-TESTNET...");
  const walletRes = await client.createWallets({
    blockchains: ["ARC-TESTNET" as TokenBlockchain],
    count: 1,
    walletSetId,
  });

  const wallet = walletRes.data?.wallets?.[0];
  if (!wallet) {
    throw new Error("Failed to create wallet");
  }

  console.log("\n✅ Wallet created!");
  console.log("  Address:", wallet.address);
  console.log("  Blockchain:", wallet.blockchain);

  // Save to .env
  fs.appendFileSync(".env", `\nCIRCLE_WALLET_ADDRESS=${wallet.address}`);
  fs.appendFileSync(".env", `\nCIRCLE_WALLET_BLOCKCHAIN=${wallet.blockchain}`);

  // Save detailed info
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "wallet-info.json"),
    JSON.stringify(wallet, null, 2)
  );

  // 6. Pause to fund wallet
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise<void>((resolve) => {
    rl.question(
      `\nFund your wallet at https://faucet.circle.com\nAddress: ${wallet.address}\n\nPress Enter when done...`,
      () => {
        rl.close();
        resolve();
      }
    );
  });

  // 7. Create second wallet (for transfer example)
  console.log("Creating second wallet on ARC-TESTNET...");
  const wallet2Res = await client.createWallets({
    blockchains: ["ARC-TESTNET" as TokenBlockchain],
    count: 1,
    walletSetId,
  });
  const wallet2 = wallet2Res.data?.wallets?.[0];
  if (wallet2) {
    console.log("\nSecond wallet created:", wallet2.address);
  }

  console.log("\nDone! Check output/ folder for wallet details and recovery file.");
  console.log("IMPORTANT: Keep recovery-file.dat and your .env secure!");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});