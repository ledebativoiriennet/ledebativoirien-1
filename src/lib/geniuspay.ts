import { createHmac } from "crypto";
import { NextResponse } from "next/server";
import { secretsMatch } from "./secrets";

export const GENIUSPAY_BASE_URL = "https://geniuspay.ci/api/v1/merchant";

export interface ConfirmedPayment {
  reference: string;
  transactionId: string;
  amount: number;
  metadata: Record<string, string | undefined>;
  customerEmail: string;
}

type Result = { payment: ConfirmedPayment } | { response: NextResponse };

const reply = (body: object, status = 200): Result => ({ response: NextResponse.json(body, { status }) });

/**
 * Authentifie un webhook GeniusPay puis confirme le paiement auprès de l'API.
 * Signature : HMAC-SHA256(timestamp + "." + corps brut, GENIUSPAY_WEBHOOK_SECRET).
 * Tout webhook non signé est refusé.
 */
export async function confirmGeniusPayWebhook(request: Request): Promise<Result> {
  const secret = process.env.GENIUSPAY_WEBHOOK_SECRET;
  const apiKey = process.env.GENIUSPAY_API_KEY;
  const apiSecret = process.env.GENIUSPAY_API_SECRET;
  if (!secret || !apiKey || !apiSecret) {
    console.error("[GENIUSPAY] Webhook refusé : clés ou GENIUSPAY_WEBHOOK_SECRET absents.");
    return reply({ error: "Webhook non configuré" }, 503);
  }

  const rawBody = await request.text();
  const signature = request.headers.get("X-Webhook-Signature");
  const timestamp = request.headers.get("X-Webhook-Timestamp") || "";
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  if (!secretsMatch(signature, expected)) {
    console.warn("[GENIUSPAY] Signature webhook absente ou invalide");
    return reply({ error: "Invalid signature" }, 401);
  }
  // Protection contre le rejeu (5 minutes)
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300)) {
    return reply({ error: "Timestamp too old" }, 400);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return reply({ error: "Invalid JSON payload" }, 400);
  }

  const event = request.headers.get("X-Webhook-Event") || payload?.event || "";
  if (event !== "payment.success") return reply({ received: true, event });

  const data = payload?.data;
  const reference = data?.reference;
  if (typeof reference !== "string" || !reference) return reply({ error: "Missing reference" }, 400);

  const verifyRes = await fetch(`${GENIUSPAY_BASE_URL}/payments/${encodeURIComponent(reference)}`, {
    headers: { "X-API-Key": apiKey, "X-API-Secret": apiSecret },
  });
  const verified = await verifyRes.json();
  if (!verified.success || verified.data?.status !== "completed") {
    console.log(`[GENIUSPAY] Vérification échouée pour ref: ${reference}`);
    return reply({ received: true });
  }

  const metadata = verified.data.metadata || data.metadata || {};
  return {
    payment: {
      reference,
      transactionId: String(metadata.transaction_id || reference),
      amount: Number(verified.data.amount ?? data.amount),
      metadata,
      customerEmail: String(metadata.customer_email || data.customer_email || ""),
    },
  };
}

/** Vrai si le montant payé couvre le prix attendu. */
export function isPaidInFull(payment: ConfirmedPayment, expected: number): boolean {
  if (payment.amount >= expected) return true;
  console.error(`[GENIUSPAY] Montant insuffisant ou absent — ref: ${payment.reference}, reçu: ${payment.amount}, attendu: ${expected}`);
  return false;
}
