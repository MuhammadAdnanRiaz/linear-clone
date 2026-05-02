import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import GitLab from "next-auth/providers/gitlab";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID!,
      clientSecret: process.env.AUTH_GITHUB_SECRET!,
      authorization: { params: { scope: "read:user user:email" } },
    }),
    GitLab({
      clientId: process.env.AUTH_GITLAB_ID!,
      clientSecret: process.env.AUTH_GITLAB_SECRET!,
      authorization: { params: { scope: "read_user" } },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user, account, profile }) {
      // Handle missing email (GitLab private accounts, GitHub private email)
      if (!user.email && account?.providerAccountId) {
        // Use a deterministic fallback email so the user record is stable
        user.email = `${account.provider}-${account.providerAccountId}@noreply.linear-clone.app`;
      }
      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.userId = user.id;
      }
      if (trigger === "update" && session?.activeTeamId) {
        token.activeTeamId = session.activeTeamId;
      }
      // Hydrate activeTeamId on first login
      if (token.userId && !token.activeTeamId) {
        const membership = await prisma.membership.findFirst({
          where: { userId: token.userId as string },
          orderBy: { createdAt: "asc" },
        });
        token.activeTeamId = membership?.teamId ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.userId as string;
      session.user.activeTeamId = (token.activeTeamId as string) ?? null;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});
