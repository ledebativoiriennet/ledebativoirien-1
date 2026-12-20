import { NextResponse } from 'next/server';
import { getGA4Stats } from '@/lib/ga4';
import { checkAdminOrEditor } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await checkAdminOrEditor();
  } catch {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  }

  const stats = await getGA4Stats();
  return NextResponse.json({ stats });
}
