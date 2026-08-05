// =============================================================================
// SocraticKid — NextAuth Configuration
// CredentialsProvider + Role-based JWT (STUDENT | ADMIN)
// =============================================================================

import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// Mở rộng types của NextAuth để thêm trường role
declare module "next-auth" {
  interface User {
    role: "STUDENT" | "ADMIN";
    gradeLevel: number;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      role: "STUDENT" | "ADMIN";
      gradeLevel: number;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "STUDENT" | "ADMIN";
    gradeLevel: number;
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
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

        const isValidPassword = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!isValidPassword) {
          throw new Error("Mật khẩu không chính xác.");
        }

        // Ghi log đăng nhập
        await prisma.systemLog.create({
          data: {
            userId: user.id,
            action: "USER_LOGIN",
            metadata: { email: user.email, role: user.role },
          },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          gradeLevel: user.gradeLevel,
        };
      },
    }),
  ],

  callbacks: {
    // Đưa role vào JWT token khi đăng nhập
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.gradeLevel = user.gradeLevel;
      }
      return token;
    },

    // Đưa role từ JWT vào Session object
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.gradeLevel = token.gradeLevel;
      }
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

  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development",
};
