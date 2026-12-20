import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
    const siteUrl = process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL;

    if (!isCronAuthorized(req)) {
      return NextResponse.json({ success: false, error: "Non autorisé" }, { status: 401 });
    }

    if (!clientId || !clientSecret || !refreshToken || !siteUrl) {
      return NextResponse.json({ 
        success: false, 
        error: `Variables d'environnement manquantes. Statut : GOOGLE_CLIENT_ID: ${!!clientId}, GOOGLE_CLIENT_SECRET: ${!!clientSecret}, GOOGLE_REFRESH_TOKEN: ${!!refreshToken}, GOOGLE_SEARCH_CONSOLE_SITE_URL: ${!!siteUrl}` 
      }, { status: 500 });
    }

    const auth = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost');
    auth.setCredentials({ refresh_token: refreshToken });

    const searchconsole = google.searchconsole({ version: "v1", auth });

    // Récupération des sites autorisés pour ce compte
    let accessibleSites: string[] = [];
    try {
      const sitesRes = await searchconsole.sites.list();
      accessibleSites = (sitesRes.data.siteEntry || []).map(s => s.siteUrl || "");
    } catch (e: any) {
      console.error("Error listing sites:", e);
      return NextResponse.json({
        success: false,
        error: `Impossible de récupérer la liste des sites Google : ${e.message}`
      }, { status: 500 });
    }

    let finalSiteUrl = siteUrl;
    if (accessibleSites.length > 0) {
      if (!accessibleSites.includes(siteUrl)) {
        // Recherche d'un domaine correspondant dans les sites autorisés
        const match = accessibleSites.find(s => s.includes("ledebativoirien.net"));
        finalSiteUrl = match || accessibleSites[0];
        console.log(`Auto-switching siteUrl from '${siteUrl}' to '${finalSiteUrl}' based on Search Console permissions.`);
      }
    } else {
      return NextResponse.json({
        success: false,
        error: `Le compte Google configuré n'a accès à aucune propriété sur votre Google Search Console. Sites trouvés: []. Assurez-vous que l'authentification a été faite avec le bon compte propriétaire.`,
      }, { status: 403 });
    }

    const today = new Date();
    // On recule de 3 jours car Google a généralement 2 à 3 jours de latence sur Search Console
    const endDate = new Date();
    endDate.setDate(today.getDate() - 2);
    
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 30); // 30 jours de données

    const formattedStartDate = startDate.toISOString().split("T")[0];
    const formattedEndDate = endDate.toISOString().split("T")[0];

    console.log(`Querying Search Console from ${formattedStartDate} to ${formattedEndDate} for site ${finalSiteUrl}`);

    const response = await searchconsole.searchanalytics.query({
      siteUrl: finalSiteUrl,
      requestBody: {
        startDate: formattedStartDate,
        endDate: formattedEndDate,
        dimensions: ["date", "query"],
        rowLimit: 1000,
      },
    });

    const rows = response.data.rows || [];
    console.log(`Retrieved ${rows.length} rows from Google Search Console.`);

    let addedCount = 0;

    // Utilisation d'une transaction Prisma séquentielle pour éviter de bloquer SQLite
    await prisma.$transaction(
      rows.map((row) => {
        const dateStr = row.keys?.[0];
        const query = row.keys?.[1];
        if (!dateStr || !query) return prisma.$executeRaw`SELECT 1`; // no-op

        const date = new Date(dateStr + "T00:00:00Z");
        const clicks = row.clicks || 0;
        const impressions = row.impressions || 0;
        const ctr = row.ctr || 0;
        const position = row.position || 0;

        addedCount++;

        return prisma.googleSearchStat.upsert({
          where: {
            date_query: {
              date,
              query,
            },
          },
          update: {
            clicks,
            impressions,
            ctr,
            position,
          },
          create: {
            date,
            query,
            clicks,
            impressions,
            ctr,
            position,
          },
        });
      })
    );

    return NextResponse.json({ 
      success: true, 
      message: `${addedCount} statistiques de recherche synchronisées avec succès.` 
    });
  } catch (error: any) {
    console.error("Search Console sync error:", error);
    return NextResponse.json({ success: false, error: error.message || "Erreur interne" }, { status: 500 });
  }
}
