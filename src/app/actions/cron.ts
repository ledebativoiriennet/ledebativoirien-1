"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runCronJob } from "@/lib/run-cron";

export async function executeCronJob(endpoint: string) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    
    if (role !== "ADMIN" && role !== "EDITOR") {
      return { success: false, error: "Non autorisé" };
    }

    const secret = process.env.CRON_SECRET;
    if (!secret) {
      return { success: false, error: "CRON_SECRET n'est pas défini sur le serveur." };
    }

    const res = await runCronJob(endpoint, secret);
    if (!res) {
      return { success: false, error: "Endpoint Cron non reconnu" };
    }

    const data = await res.text();
    let jsonResult;
    try {
      jsonResult = JSON.parse(data);
    } catch {
      jsonResult = data;
    }

    if (!res.ok) {
      return { success: false, error: `Erreur ${res.status}: ${JSON.stringify(jsonResult)}` };
    }

    return { success: true, data: jsonResult };
  } catch (error: any) {
    console.error("Erreur exécution cron :", error);
    return { success: false, error: error.message || String(error) };
  }
}
