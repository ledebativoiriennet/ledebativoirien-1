import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { confirmGeniusPayWebhook, isPaidInFull } from '@/lib/geniuspay';
import { PLANS, isPlanName } from '@/lib/plans';

const received = () => NextResponse.json({ received: true });

function endDateIn(days: number) {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + days);
  return endDate;
}

async function grantRole(userId: string, role: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user && !['ADMIN', 'EDITOR', 'CONTRIBUTOR'].includes(user.role)) {
    await prisma.user.update({ where: { id: userId }, data: { role } });
  }
}

export async function POST(request: Request) {
  try {
    const result = await confirmGeniusPayWebhook(request);
    if ('response' in result) return result.response;

    const { payment } = result;
    const { transactionId, reference, metadata, customerEmail } = payment;

    // Achat d'un journal PDF : traité par /api/marketplace/payment/webhook
    if (transactionId.startsWith('PDF-')) return received();

    // Achat d'article à l'unité (premium, confidentiel, archive)
    if (transactionId.startsWith('ART-')) {
      const purchase = await prisma.articlePurchase.findUnique({ where: { transactionId } });
      if (purchase && isPaidInFull(payment, purchase.amount)) {
        await prisma.articlePurchase.update({ where: { id: purchase.id }, data: { status: 'COMPLETED' } });
        console.log(`[GENIUSPAY] Achat d'article validé — ref: ${reference}, tx: ${transactionId}`);
      }
      return received();
    }

    const subscription = await prisma.subscription.findUnique({ where: { transactionId } });

    if (subscription) {
      if (subscription.status !== 'PENDING') {
        console.log(`[GENIUSPAY] Transaction déjà traitée (ref: ${reference})`);
        return received();
      }
      if (!isPlanName(subscription.plan)) {
        console.error(`[GENIUSPAY] Formule inconnue « ${subscription.plan} » — ref: ${reference}`);
        return received();
      }
      const plan = PLANS[subscription.plan];
      if (!isPaidInFull(payment, plan.amount)) return received();

      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'ACTIVE', endDate: endDateIn(plan.days) },
      });
      await grantRole(subscription.userId, plan.role);
      return received();
    }

    // Paiement sans demande enregistrée : on retrouve le lecteur par e-mail, au prix exact d'une formule
    const planName = metadata.plan;
    const user = customerEmail ? await prisma.user.findUnique({ where: { email: customerEmail } }) : null;
    if (user && isPlanName(planName) && isPaidInFull(payment, PLANS[planName].amount)) {
      const plan = PLANS[planName];
      await prisma.subscription.create({
        data: { userId: user.id, plan: planName, status: 'ACTIVE', endDate: endDateIn(plan.days), transactionId },
      });
      await grantRole(user.id, plan.role);
    } else {
      console.error(`[GENIUSPAY] Paiement non rattaché, à traiter à la main — ref: ${reference}`);
    }

    return received();
  } catch (error) {
    console.error('[GENIUSPAY] Erreur webhook abonnement:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
