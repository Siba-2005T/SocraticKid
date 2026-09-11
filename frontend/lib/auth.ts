// =============================================================================
// SocraticKid — NextAuth Configuration v2
// Providers: CredentialsProvider + GoogleProvider
// Adapter: PrismaAdapter (quản lý Account/Session/VerificationToken tự động)
// Strategy: JWT (phù hợp Vercel Free Tier — không query DB mỗi request)
// =============================================================================

import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// ─── Type extensions ─────────────────────────────────────────────────────────

declare module "next-auth" {
  interface User {
    role: "STUDENT" | "ADMIN" | "PARENT";
    gradeLevel?: number | null;
    isOnboarded: boolean;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: "STUDENT" | "ADMIN" | "PARENT";
      gradeLevel?: number | null;
      isOnboarded: boolean;
    };
    accessToken?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "STUDENT" | "ADMIN" | "PARENT";
    gradeLevel?: number | null;
    isOnboarded: boolean;
  }
}

// ─── Auth Options ─────────────────────────────────────────────────────────────

export const authOptions: NextAuthOptions = {
  // PrismaAdapter tự động quản lý Account/Session/VerificationToken trong DB
  adapter: PrismaAdapter(prisma),

  providers: [
    // ── Google OAuth ──────────────────────────────────────────────────────────
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // Yêu cầu email đã xác thực từ Google
      authorization: {
        params: { prompt: "consent", access_type: "offline", response_type: "code" },
      },
    }),

    // ── Email/Password (giữ tương thích với tài khoản cũ) ────────────────────
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "student@example.com" },
        password: { label: "Mật khẩu", type: "password" },
      },

      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Vui lòng nhập đầy đủ email và mật khẩu.");
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email.toLowerCase().trim() },
        });

        if (!user) {
          throw new Error("Email không tồn tại trong hệ thống.");
        }

        // Tài khoản Google OAuth không có passwordHash
        if (!user.passwordHash) {
          throw new Error("Tài khoản này dùng đăng nhập Google. Hãy dùng nút 'Đăng nhập với Google'.");
        }

        const isValidPassword = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!isValidPassword) {
          throw new Error("Mật khẩu không chính xác.");
        }

        if (!user.emailVerified) {
          throw new Error("Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email để xác thực.");
        }

        // Ghi log đăng nhập (fire-and-forget)
        prisma.systemLog
          .create({
            data: {
              userId: user.id,
              action: "USER_LOGIN_CREDENTIALS",
              metadata: { email: user.email, role: user.role },
            },
          })
          .catch((err) => console.warn("[credentials log error — non-fatal]:", err?.message));

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          gradeLevel: user.gradeLevel,
          isOnboarded: user.isOnboarded,
        };
      },
    }),
  ],

  callbacks: {
    // ── signIn: Xử lý user Google lần đầu ────────────────────────────────────
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.id) {
        // Fire-and-forget: không await để không block OAuth flow
        // PrismaAdapter đã tự tạo User và Account trước khi callback này chạy
        prisma.systemLog
          .create({
            data: {
              userId: user.id,
              action: "USER_LOGIN_GOOGLE",
              metadata: { email: user.email ?? "", provider: "google" },
            },
          })
          .catch((err) => console.warn("[signIn log error — non-fatal]:", err?.message));
      }
      return true;
    },

    // ── JWT: Đưa role + gradeLevel + isOnboarded vào token ────────────────────
    async jwt({ token, user, account, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "STUDENT";
        token.gradeLevel = user.gradeLevel ?? null;
        token.isOnboarded = user.isOnboarded ?? false;
      }

      // Nếu là Google OAuth hoặc update session (sau khi onboarding xong)
      if (account?.provider === "google" || trigger === "update") {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id ?? token.sub },
          select: { role: true, gradeLevel: true, isOnboarded: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.gradeLevel = dbUser.gradeLevel;
          token.isOnboarded = dbUser.isOnboarded;
        }
      }

      return token;
    },

    // ── Session: Đưa role, isOnboarded từ JWT vào Session object ──────────────
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? token.sub ?? "";
        session.user.role = token.role ?? "STUDENT";
        session.user.gradeLevel = token.gradeLevel ?? null;
        session.user.isOnboarded = token.isOnboarded ?? false;
      }
      session.accessToken = token as unknown as string;
      return session;
    },
  },

  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 ngày
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  // Fix "State cookie was missing" trên HTTP dev
  // NextAuth mặc định dùng secure=true → cookie bị drop trên HTTP
  useSecureCookies: process.env.NEXTAUTH_URL?.startsWith("https://") ?? false,

  cookies: {
    state: {
      name: "next-auth.state",
      options: {
        httpOnly: true,
        sameSite: "lax" as const,
        path: "/",
        secure: process.env.NEXTAUTH_URL?.startsWith("https://") ?? false,
        maxAge: 900,
      },
    },
    pkceCodeVerifier: {
      name: "next-auth.pkce.code_verifier",
      options: {
        httpOnly: true,
        sameSite: "lax" as const,
        path: "/",
        secure: process.env.NEXTAUTH_URL?.startsWith("https://") ?? false,
        maxAge: 900,
      },
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development",
};
