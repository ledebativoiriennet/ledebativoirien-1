"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function voteOnPoll(optionId: string) {
  try {
    const option = await prisma.pollOption.findUnique({ where: { id: optionId }, select: { pollId: true } });
    if (!option) return { success: false, error: "Failed to vote." };

    // Un vote par navigateur et par sondage
    const cookieStore = await cookies();
    const cookieName = `ldi_poll_${option.pollId}`;
    if (cookieStore.has(cookieName)) return { success: true };
    cookieStore.set(cookieName, "1", { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });

    await prisma.pollOption.update({
      where: { id: optionId },
      data: { votes: { increment: 1 } }
    });
    
    // Revalidate paths where poll is shown (e.g., home page)
    revalidatePath("/");
    
    return { success: true };
  } catch (error) {
    console.error("Error voting on poll:", error);
    return { success: false, error: "Failed to vote." };
  }
}
