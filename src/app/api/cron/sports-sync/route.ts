import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { getMatchesAndSync } from "@/lib/sports";

export const revalidate = 0; // Always dynamic

export async function GET(request: Request) {
  try {
    if (!isCronAuthorized(request)) {
      return NextResponse.json({ success: false, error: "Non autorisé" }, { status: 401 });
    }

    // Run the sync
    await getMatchesAndSync();

    return NextResponse.json({
      success: true,
      message: "Synchronisation réussie.",
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error("[CRON SPORTS-SYNC ERROR]:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

