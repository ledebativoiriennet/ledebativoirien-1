import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { PLANS, isPlanName } from '@/lib/plans';
import {
  canSimulatePayment, createGeniusPayCheckout, getPayingUser, hasGeniusPayKeys, newTransactionId, paymentUnavailable,
} from '@/lib/payment-session';

export async function POST(request: Request) {
  try {
    const user = await getPayingUser();
    if (!user?.email) {
      return NextResponse.json({ error: 'Veuillez vous connecter pour vous abonner.' }, { status: 401 });
    }

    // Seul le nom de la formule vient du navigateur : le prix est fixé ici.
    const { plan: planName } = await request.json();
    if (!isPlanName(planName)) {
      return NextResponse.json({ error: 'Formule inconnue.' }, { status: 400 });
    }
    const plan = PLANS[planName];
    const simulate = canSimulatePayment();
    if (!simulate && !hasGeniusPayKeys()) return paymentUnavailable();

    const transactionId = newTransactionId('TX');
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + plan.days);

    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: planName,
        transactionId,
        ...(simulate ? { status: 'ACTIVE', endDate } : { status: 'PENDING' }),
      },
    });

    if (simulate) {
      console.warn('⚠️ Clés GENIUSPAY absentes — abonnement simulé (développement).');
      if (!['ADMIN', 'EDITOR', 'CONTRIBUTOR'].includes(user.role)) {
        await prisma.user.update({ where: { id: user.id }, data: { role: plan.role } });
      }
      return NextResponse.json({
        success: true,
        data: { payment_url: `/abonnement?success=true&transaction_id=${transactionId}` },
      });
    }

    return await createGeniusPayCheckout({
      amount: plan.amount,
      description: `Abonnement ${planName} - Le Débat Ivoirien`,
      customer: { name: user.name || 'Abonné', email: user.email },
      successPath: '/abonnement?success=true',
      errorPath: '/abonnement?error=true',
      metadata: { transaction_id: transactionId, plan: planName, customer_email: user.email },
    });
  } catch (error) {
    console.error("Erreur d'initialisation du paiement:", error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
