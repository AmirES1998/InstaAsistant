// Load Next's env files before importing the database configuration.
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const {approveManualPurchase} = await import("../lib/billing.ts");
const [id, reference, ...extra] = process.argv.slice(2);
if (!id || !reference || extra.length) {
  console.error("Usage: npm run payment:approve -- <purchase-id> <bank-reference>");
  process.exitCode = 1;
} else {
  try {
    const purchase = approveManualPurchase(id, reference);
    console.log(JSON.stringify({id: purchase.id, status: purchase.status, credits: purchase.credits}));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Approval failed");
    process.exitCode = 1;
  }
}
