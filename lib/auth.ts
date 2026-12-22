// AI maintenance map: canonical NextAuth options, Google provider and domain rule.
// Route protection is in the repository-root middleware.ts.
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

// Sem domínio padrão: sem ALLOWED_EMAIL_DOMAIN definido, nenhum login é aceito.
const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase() ?? "";
const nextAuthSecret =
  process.env.NEXTAUTH_SECRET ||
  process.env.AUTH_SECRET ||
  (process.env.NODE_ENV === "development" ? "local-dev-secret-only-for-front-tests" : undefined);

export const authOptions: NextAuthOptions = {
  secret: nextAuthSecret,
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID ?? "",
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? ""
    })
  ],
  callbacks: {
    async signIn({ profile }) {
      const email = profile?.email?.toLowerCase() ?? "";
      return allowedDomain !== "" && email.endsWith(`@${allowedDomain}`);
    },
    async session({ session, token }) {
      if (session.user && token.email) {
        session.user.email = token.email;
      }
      return session;
    }
  },
  pages: {
    signIn: "/login",
    error: "/login"
  }
};
