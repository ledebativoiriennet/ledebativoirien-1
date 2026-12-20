import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { newspaperId, email, name, transactionRef } = await request.json();

    if (![newspaperId, email, transactionRef].every((v) => typeof v === 'string' && v.trim())) {
      return NextResponse.json({ error: 'Données manquantes' }, { status: 400 });
    }

    const newspaper = await prisma.digitalNewspaper.findUnique({ where: { id: newspaperId } });
    if (!newspaper || !newspaper.isActive) {
      return NextResponse.json({ error: 'Journal introuvable' }, { status: 404 });
    }

    const reference = transactionRef.trim();
    if (await prisma.purchase.findUnique({ where: { transactionId: reference }, select: { id: true } })) {
      return NextResponse.json({ error: 'Cette référence de transaction a déjà été utilisée.' }, { status: 409 });
    }

    // Achat en attente de validation manuelle, au prix enregistré en base
    const purchase = await prisma.purchase.create({
      data: {
        digitalNewspaperId: newspaper.id,
        amount: newspaper.price,
        customerEmail: email.trim(),
        customerName: typeof name === 'string' && name.trim() ? name.trim() : 'Client Anonyme',
        status: 'PENDING',
        paymentMethod: 'MANUAL_TRANSFER',
        transactionId: reference,
      },
    });

    return NextResponse.json({
      success: true,
      purchaseId: purchase.id,
      message: 'Demande de paiement manuel enregistrée avec succès',
    });
  } catch (error) {
    console.error('Manual payment error:', error);
    return NextResponse.json({ error: 'Erreur lors du traitement du paiement manuel' }, { status: 500 });
  }
}
