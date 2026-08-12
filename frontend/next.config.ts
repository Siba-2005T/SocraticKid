import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép truy cập dev resources từ thiết bị trong mạng LAN
  allowedDevOrigins: ["192.168.1.10"],
  // Ẩn nút "N" Dev Tools indicator góc màn hình
  devIndicators: false,
  // Cho phép tải ảnh từ domain bên ngoài (Google Avatar)
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      }
    ],
  },
};

export default nextConfig;
