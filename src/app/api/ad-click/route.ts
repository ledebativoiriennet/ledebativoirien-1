import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAdEvent } from "@/lib/ad-tracking";

// La destination vient de la base, jamais de l'adresse : sinon le site servirait de relais d'hameçonnage.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const ad = id ? await prisma.advertisement.findUnique({ where: { id }, select: { id: true, linkUrl: true } }) : null;

  if (ad) {
    await recordAdEvent(ad.id, "CLICK");
    if (ad.linkUrl && /^https?:\/\//i.test(ad.linkUrl) && URL.canParse(ad.linkUrl)) {
      return NextResponse.redirect(ad.linkUrl);
    }
  }

  return NextResponse.redirect(new URL("/", req.url));
}
