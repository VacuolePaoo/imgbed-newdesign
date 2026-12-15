"use client";

import { useEffect, useMemo, useState } from "react";

const BING_API = "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN";
const BING_FALLBACK = "https://bing.img.run/1920x1080.php";

function parseUrls(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string" && !!v);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed === "bing") return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter((v) => typeof v === "string");
      if (typeof parsed === "string") return [parsed];
    } catch {
      return [trimmed];
    }
  }
  return [];
}

interface Props {
  /** 页面配置 uploadBkImg：bing / JSON 数组 / 单条 URL */
  value: unknown;
  /** 轮播间隔（秒） */
  interval?: unknown;
  /** 背景不透明度 0-1 */
  opacity?: unknown;
}

/** 上传页背景轮播：支持必应壁纸与自定义图片列表，加载失败自动降级为渐变 */
export function BackgroundLayer({ value, interval, opacity }: Props) {
  const isBing = typeof value === "string" && value.trim() === "bing";
  const urls = useMemo(() => parseUrls(value), [value]);
  const [bingUrls, setBingUrls] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isBing) return;
    let alive = true;
    fetch(BING_API)
      .then((r) => r.json())
      .then((data: { images?: { url?: string }[] }) => {
        if (!alive) return;
        const list = (data.images || []).map((img) => (img.url ? `https://www.bing.com${img.url}` : "")).filter(Boolean);
        setBingUrls(list.length ? list : [BING_FALLBACK]);
      })
      .catch(() => alive && setBingUrls([BING_FALLBACK]));
    return () => {
      alive = false;
    };
  }, [isBing]);

  const list = isBing ? bingUrls : urls;
  const seconds = Math.max(3, Number(interval) || 10);

  useEffect(() => {
    if (list.length <= 1) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % list.length), seconds * 1000);
    return () => window.clearInterval(timer);
  }, [list.length, seconds]);

  const alpha = Math.min(1, Math.max(0, Number(opacity) || 0.85));

  if (failed || !list.length) {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_-10%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_60%)]"
      />
    );
  }

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {list.map((url, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt=""
          onError={() => i === index && setFailed(true)}
          className="absolute inset-0 size-full object-cover transition-opacity duration-1000"
          style={{ opacity: i === index ? alpha : 0 }}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />
    </div>
  );
}