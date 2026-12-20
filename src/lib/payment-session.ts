import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { GENIUSPAY_BASE_URL } from "./geniuspay";
import { prisma } from "./prisma";

/** Lecteur connecté, relu en base. Ne jamais se fier à un e-mail envoyé par le navigateur. */
export async function getPayingUser() {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true } });
}

/** Identifiant de transaction non devinable. */
export const newTransactionId = (prefix: "TX" | "ART" | "PDF") => `${prefix}-${randomUUID()}`;

export const hasGeniusPayKeys = () => Boolean(process.env.GENIUSPAY_API_KEY && process.env.GENIUSPAY_API_SECRET);

/** Le paiement simulé (accès accordé sans payer) n'existe qu'en développement. */
export const canSimulatePayment = () => !hasGeniusPayKeys() && process.env.NODE_ENV === "development";

export const paymentUnavailable = () =>
  NextResponse.json({ error: "Le paiement en ligne est momentanément indisponible." }, { status: 503 });

interface Checkout {
  amount: number;
  description: string;
  customer: { name: string; email: string };
  successPath: string;
  errorPath: string;
  metadata: Record<string, string>;
}

/** Crée le paiement chez GeniusPay et renvoie au navigateur l'adresse où payer. */
export async function createGeniusPayCheckout(checkout: Checkout): Promise<NextResponse> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const response = await fetch(`${GENIUSPAY_BASE_URL}/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": process.env.GENIUSPAY_API_KEY!,
      "X-API-Secret": process.env.GENIUSPAY_API_SECRET!,
    },
    body: JSON.stringify({
      amount: checkout.amount,
      currency: "XOF",
      description: checkout.description,
      customer: checkout.customer,
      success_url: `${baseUrl}${checkout.successPath}`,
      error_url: `${baseUrl}${checkout.errorPath}`,
      metadata: checkout.metadata,
    }),
  });
  const data = await response.json();

  if (!response.ok || !data.success) {
    console.error("[GENIUSPAY] Erreur init paiement:", data);
    return NextResponse.json(
      { error: data?.error?.message || "Erreur lors de l'initialisation du paiement." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    data: { payment_url: data.data?.checkout_url || data.data?.payment_url, reference: data.data?.reference },
  });
}
