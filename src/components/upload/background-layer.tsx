"use client";

import { useEffect, useMemo, useState } from "react";
import { useSite } from "@/hooks/use-site";

const BING_API = "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN";
const BING_FALLBACK = "https://bing.img.run/1920x1080.php";

function parseUrls(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string" && !!v);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed === "bing") return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === "string");
      if (typeof parsed === "string") return [parsed];
    } catch {
      return [trimmed];
    }
  }
  return [];
}

interface Props {
  /** 页面背景配置：bing / JSON 数组 / 单条 URL */
  value: unknown;
  /** 轮播间隔（毫秒，对应后台 bkInterval） */
  interval?: unknown;
  /** 背景不透明度 0-1（对应后台 bkOpacity） */
  opacity?: unknown;
  className?: string;
}

/**
 * 页面背景层（对齐旧版 backgroundManager）
 * - 受「启用背景图」开关控制（wallpaperEnabled=false 时完全不渲染）
 * - bkInterval 单位为毫秒，与后台配置一致
 * - 无图或加载失败时退回蓝晒网格底纹
 */
export function BackgroundLayer({ value, interval, opacity, className }: Props) {
  const { config } = useSite();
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
  const rawMs = Number(interval);
  const delayMs = Math.max(3000, Number.isFinite(rawMs) && rawMs > 0 ? rawMs : 3000);

  useEffect(() => {
    if (list.length <= 1) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % list.length), delayMs);
    return () => window.clearInterval(timer);
  }, [list.length, delayMs]);

  const rawOpacity = opacity === undefined || opacity === null || opacity === "" ? NaN : Number(opacity);
  const alpha = Number.isFinite(rawOpacity) ? Math.min(1, Math.max(0, rawOpacity)) : 1;

  const wallpaperOff = config?.wallpaperEnabled === false;
  const showImage = !wallpaperOff && !failed && list.length > 0;

  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden ${className || ""}`}>
      {showImage &&
        list.map((url, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={url}
            src={url}
            alt=""
            decoding="async"
            onError={() => i === index && setFailed(true)}
            className="absolute inset-0 size-full object-cover transition-opacity duration-1000"
            style={{ opacity: i === index ? alpha : 0 }}
          />
        ))}
      {showImage && <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />}
    </div>
  );
}