import { NextAuthOptions, getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { checkAndExpireSubscriptions } from "./subscription";
import { getAuthSecret } from "./secrets";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email et mot de passe requis");
        }

        const email = credentials.email;
        // Obtenir temporairement l'ID utilisateur pour expirer ses abonnements
        const tempUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (tempUser) {
          await checkAndExpireSubscriptions(tempUser.id);
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: { subscriptions: { where: { status: 'ACTIVE' } } }
        });

        if (!user || !user.password) {
          throw new Error("Identifiants incorrects");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          throw new Error("Identifiants incorrects");
        }

        // Vérification email désactivée — tous les utilisateurs peuvent se connecter
        // if (!user.emailVerified) {
        //   throw new Error("Veuillez confirmer votre adresse email avant de vous connecter. Vérifiez votre boîte de réception.");
        // }

        // Déterminer le rôle effectif basé sur les abonnements actifs
        let effectiveRole = user.role;
        if (effectiveRole === 'USER' && user.subscriptions.length > 0) {
          const plans = user.subscriptions.map(s => s.plan.toUpperCase());
          if (plans.some(p => p.includes('ULTIMATE'))) {
            effectiveRole = 'ULTIMATE';
          } else if (plans.some(p => p.includes('CONFIDENTIEL'))) {
            effectiveRole = 'CONFIDENTIEL';
          } else {
            effectiveRole = 'PREMIUM';
          }
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: effectiveRole,
          points: user.points,
        };
      }
    })
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 jours
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role;
        token.id = user.id;
        token.points = (user as any).points || 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role;
        (session.user as any).id = token.id;
        (session.user as any).points = token.points;
      }
      return session;
    }
  },
  events: {
    async signIn({ user }) {
      const { logActivity } = await import("./activity");
      await logActivity({
        action: "LOGIN",
        userId: user.id,
        userName: user.name || undefined,
        userEmail: user.email || undefined,
        details: "Connexion réussie"
      });
    }
  },
  pages: {
    signIn: '/login',
  },
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production' && !process.env.NEXTAUTH_URL?.startsWith('http://'),
      },
    },
  },
  secret: getAuthSecret(),
};

/**
 * Helper pour vérifier si l'utilisateur est Admin ou Éditeur.
 * À utiliser dans les Server Actions ou les API Routes.
 */
export async function checkAdminOrEditor() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (role !== "ADMIN" && role !== "EDITOR") {
    throw new Error("Non autorisé. Vous devez être Administrateur ou Éditeur.");
  }
  return session;
}

/**
 * Helper pour vérifier si l'utilisateur est Admin.
 */
export async function checkAdmin() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (role !== "ADMIN") {
    throw new Error("Non autorisé. Vous devez être Administrateur.");
  }
  return session;
}
