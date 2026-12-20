import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  canSimulatePayment, createGeniusPayCheckout, getPayingUser, hasGeniusPayKeys, newTransactionId, paymentUnavailable,
} from '@/lib/payment-session';

const ARTICLE_PRICE = 250;

export async function POST(request: Request) {
  try {
    const user = await getPayingUser();
    if (!user?.email) {
      return NextResponse.json({ error: 'Veuillez vous connecter pour acheter cet article.' }, { status: 401 });
    }

    const { articleId } = await request.json();
    if (typeof articleId !== 'string' || !articleId) {
      return NextResponse.json({ error: 'Article manquant.' }, { status: 400 });
    }

    const article = await prisma.article.findUnique({
      where: { id: articleId },
      select: { id: true, slug: true, title: true },
    });
    if (!article) {
      return NextResponse.json({ error: 'Article introuvable.' }, { status: 404 });
    }

    const successPath = `/article/${article.slug}?success=purchase`;
    const alreadyDone = () => NextResponse.json({ success: true, data: { payment_url: successPath } });

    const key = { userId_articleId: { userId: user.id, articleId: article.id } };
    const existing = await prisma.articlePurchase.findUnique({ where: key });
    // Ne pas faire repayer, ni remettre en attente, un article déjà acheté
    if (existing?.status === 'COMPLETED') return alreadyDone();

    const simulate = canSimulatePayment();
    if (!simulate && !hasGeniusPayKeys()) return paymentUnavailable();

    // Le préfixe ART- permet au webhook de reconnaître l'achat
    const transactionId = newTransactionId('ART');
    const purchase = { amount: ARTICLE_PRICE, status: simulate ? 'COMPLETED' : 'PENDING', transactionId };
    await prisma.articlePurchase.upsert({
      where: key,
      create: { userId: user.id, articleId: article.id, ...purchase },
      update: purchase,
    });

    if (simulate) {
      console.warn('⚠️ Clés GENIUSPAY absentes — achat simulé (développement).');
      return alreadyDone();
    }

    return await createGeniusPayCheckout({
      amount: ARTICLE_PRICE,
      description: `Achat article — ${article.title}`,
      customer: { name: user.name || 'Lecteur', email: user.email },
      successPath,
      errorPath: `/article/${article.slug}?error=purchase_failed`,
      metadata: {
        transaction_id: transactionId,
        type: 'article_purchase',
        article_id: article.id,
        user_id: user.id,
        customer_email: user.email,
      },
    });
  } catch (error) {
    console.error('Erreur initialisation paiement article:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
