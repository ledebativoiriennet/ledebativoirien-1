import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { scoreQuiz } from "@/lib/quiz";

const PERFECT_SCORE_POINTS = 20;

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { quizId, answers } = await request.json();
    if (typeof quizId !== "string" || !quizId) {
      return NextResponse.json({ error: "Quiz ID manquant" }, { status: 400 });
    }

    const quiz = await prisma.articleQuiz.findUnique({ where: { id: quizId }, include: { questions: true } });
    if (!quiz || quiz.questions.length === 0) {
      return NextResponse.json({ error: "Quiz introuvable" }, { status: 404 });
    }

    // Le score est recalculé ici, et les points ne sont donnés qu'au premier sans-faute.
    const total = quiz.questions.length;
    const score = scoreQuiz(quiz.questions, answers);
    const awarded = await prisma.$transaction(async (tx) => {
      const alreadyPerfect = await tx.quizAttempt.findFirst({
        where: { userId, quizId, score: { gte: total } },
        select: { id: true },
      });
      if (alreadyPerfect) return 0;
      await tx.quizAttempt.create({ data: { userId, quizId, score } });
      if (score < total) return 0;
      await tx.user.update({ where: { id: userId }, data: { points: { increment: PERFECT_SCORE_POINTS } } });
      return PERFECT_SCORE_POINTS;
    });

    return NextResponse.json({ success: true, score, total, awarded });
  } catch (error) {
    console.error("Erreur quiz submit:", error);
    return NextResponse.json({ error: "Erreur lors de la soumission du quiz" }, { status: 500 });
  }
}
