# imgbed-newdesign

CloudFlare-ImgBed 的新前端重写：Next.js 16 + React 19 + TypeScript + HeroUI v3 + Tailwind CSS v4，静态导出（`output: "export"`）后由 Cloudflare Pages 直接托管，后端复用现有的 Pages Functions 接口。

## 开发

```bash
npm install
npx next dev --port 3000
```

本地联调需要同时跑后端（在 `worker` 目录）：

```bash
npx wrangler pages dev ./frontend-dist \
  --compatibility-date=2026-02-16 \
  --kv "img_url" --r2 "img_r2" \
  --ip 127.0.0.1 --port 8080 --persist-to ./data
```

`next.config.ts` 里已配置开发代理与 `allowedDevOrigins`，前端 3000 端口的 `/api`、`/upload`、`/file` 会转发到 8080。

## 构建

```bash
npx next build     # 产物在 out/
```

产物需要复制到 `worker/frontend-dist` 后再提交推送，触发 Cloudflare Pages 自动部署。

## 结构

```
src/app              路由（静态导出，全部为客户端渲染）
src/components       上传、文件管理、设置、登录等 UI 组件
src/hooks            会话、站点配置、上传器、文件浏览器
src/lib              后端 API 客户端、链接格式化、备份与恢复
src/types            与 worker/functions 的数据契约
```

## 说明

- 不使用 `HeroUIProvider`，全部使用 compound components 与 `onPress`
- 会话使用后端下发的 HttpOnly Cookie，前端不保存 token
- `/browse` 采用 `?dir=` 查询参数而非动态路由，以适配静态导出