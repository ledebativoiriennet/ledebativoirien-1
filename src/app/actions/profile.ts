"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { MIN_PASSWORD_LENGTH, PASSWORD_TOO_SHORT } from "@/lib/password";
import { revalidatePath } from "next/cache";

export async function updateProfile(name: string, email: string) {
  const session = await getServerSession(authOptions);
  if (!(session?.user as any)?.id) return { error: "Non autorisé" };

  if (typeof name !== "string" || !name.trim()) return { error: "Le nom est requis." };
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Adresse e-mail invalide." };

  const emailChanged = email !== session!.user!.email;
  // Les droits d'un contributeur sur ses articles reposent sur son adresse : il ne peut pas la changer seul.
  if (emailChanged && (session!.user as any).role === "CONTRIBUTOR") {
    return { error: "Demandez à un administrateur de modifier votre adresse e-mail." };
  }

  try {
    await prisma.user.update({
      where: { id: (session!.user as any).id as string },
      data: { name: name.trim(), email, ...(emailChanged && { emailVerified: null }) }
    });
    return { success: true };
  } catch (error) {
    return { error: "Erreur lors de la mise à jour du profil. L'email est peut-être déjà utilisé." };
  }
}

export async function updatePassword(password: string) {
  const session = await getServerSession(authOptions);
  if (!(session?.user as any)?.id) return { error: "Non autorisé" };

  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return { error: PASSWORD_TOO_SHORT };
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: (session!.user as any).id as string },
      data: { password: hashedPassword }
    });
    return { success: true };
  } catch (error) {
    return { error: "Erreur lors de la mise à jour du mot de passe." };
  }
}
