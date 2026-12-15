import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 纯静态导出：产物部署到 Cloudflare Pages 的 frontend-dist 目录，
  // 后端由同仓库的 functions/ 目录提供 /api，前端与 API 同域。
  // 不开 trailingSlash：Cloudflare Pages 会自动把 /dashboard 映射到 dashboard.html，
  // 而 trailingSlash 会给 /api/* 也追加斜杠导致 308 跳转，破坏 API 调用。
  output: "export",
  images: { unoptimized: true },
  // 本地用 127.0.0.1 访问 dev server 时需要放行，否则 HMR 资源被跨域拦截导致客户端不启动
  allowedDevOrigins: ["127.0.0.1"],
  // 开发期把 /api 与 /upload 代理到本地 wrangler pages dev (端口 8080)
  async rewrites() {
    return [
      { source: "/api/:path*", destination: "http://127.0.0.1:8080/api/:path*" },
      { source: "/upload/:path*", destination: "http://127.0.0.1:8080/upload/:path*" },
      // 文件直链与缩略图也走本地后端，否则 dev 下 /file/* 404，预览与打包下载无法联调
      { source: "/file/:path*", destination: "http://127.0.0.1:8080/file/:path*" },
    ];
  },
};

export default nextConfig;
