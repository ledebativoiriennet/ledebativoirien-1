import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { confirmGeniusPayWebhook, isPaidInFull } from '@/lib/geniuspay';

export async function POST(request: Request) {
  try {
    const result = await confirmGeniusPayWebhook(request);
    if ('response' in result) return result.response;

    const { payment } = result;
    const purchase = await prisma.purchase.findUnique({ where: { transactionId: payment.transactionId } });

    if (!purchase) {
      console.warn(`[GENIUSPAY] Achat introuvable pour transaction_id: ${payment.transactionId}`);
    } else if (isPaidInFull(payment, purchase.amount)) {
      await prisma.purchase.update({ where: { id: purchase.id }, data: { status: 'COMPLETED' } });
      console.log(`[GENIUSPAY] Paiement marketplace validé — ref: ${payment.reference}, tx: ${payment.transactionId}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[GENIUSPAY] Erreur webhook marketplace:', error);
    return NextResponse.json({ error: 'Server Error' }, { status: 500 });
  }
}
