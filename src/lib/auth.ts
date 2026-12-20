import { NextAuthOptions, getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { checkAndExpireSubscriptions } from "./subscription";
import { getAuthSecret, passwordFingerprint } from "./secrets";
import { clientIp, hit, isLimited, resetLimit } from "./rate-limit";

const MAX_LOGIN_FAILURES = 10;
const LOGIN_WINDOW = 15 * 60 * 1000;

/** Rôle réellement accordé, abonnements actifs compris. */
function effectiveRoleOf(user: { role: string; subscriptions: { plan: string }[] }): string {
  if (user.role !== "USER" || user.subscriptions.length === 0) return user.role;
  const plans = user.subscriptions.map((s) => s.plan.toUpperCase());
  if (plans.some((p) => p.includes("ULTIMATE") || p.includes("ANNUEL"))) return "ULTIMATE";
  if (plans.some((p) => p.includes("CONFIDENTIEL"))) return "CONFIDENTIEL";
  return "PREMIUM";
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email et mot de passe requis");
        }

        const email = credentials.email;
        const limitKey = `login:${clientIp((name) => req?.headers?.[name])}:${email.toLowerCase()}`;
        if (isLimited(limitKey, MAX_LOGIN_FAILURES)) {
          throw new Error("Trop de tentatives. Réessayez dans quelques minutes.");
        }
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
          hit(limitKey, MAX_LOGIN_FAILURES, LOGIN_WINDOW);
          throw new Error("Identifiants incorrects");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          hit(limitKey, MAX_LOGIN_FAILURES, LOGIN_WINDOW);
          throw new Error("Identifiants incorrects");
        }
        resetLimit(limitKey);

        // Vérification email désactivée — tous les utilisateurs peuvent se connecter
        // if (!user.emailVerified) {
        //   throw new Error("Veuillez confirmer votre adresse email avant de vous connecter. Vérifiez votre boîte de réception.");
        // }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: effectiveRoleOf(user),
          points: user.points,
          pwd: passwordFingerprint(user.password),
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
        token.pwd = (user as any).pwd;
        return token;
      }

      // Le jeton vit 30 jours : rôle, e-mail et points sont relus en base à chaque usage,
      // pour qu'un accès retiré ou un mot de passe changé prenne effet tout de suite.
      let dbUser;
      try {
        dbUser = await prisma.user.findUnique({
          where: { id: String(token.id ?? "") },
          select: {
            role: true, points: true, name: true, email: true, password: true,
            subscriptions: { where: { status: "ACTIVE" }, select: { plan: true } },
          },
        });
      } catch (error) {
        // Base indisponible : le lecteur reste connecté, mais sans privilège.
        console.error("[AUTH] Relecture du compte impossible:", error);
        return { ...token, role: "USER" };
      }

      const fingerprint = passwordFingerprint(dbUser?.password);
      if (!dbUser || (token.pwd && token.pwd !== fingerprint)) {
        throw new Error("Session révoquée");
      }
      token.role = effectiveRoleOf(dbUser);
      token.points = dbUser.points;
      token.name = dbUser.name;
      token.email = dbUser.email;
      token.pwd = fingerprint;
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
