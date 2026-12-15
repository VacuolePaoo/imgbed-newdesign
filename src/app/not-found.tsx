import Link from "next/link";
import { buttonVariants } from "@heroui/styles";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-7xl font-bold tracking-tight text-muted">404</p>
      <h1 className="text-xl font-semibold">页面走丢了</h1>
      <p className="text-sm text-muted">你访问的页面不存在或已被移动。</p>
      <Link href="/" className={buttonVariants({ variant: "primary" })}>
        返回首页
      </Link>
    </main>
  );
}
