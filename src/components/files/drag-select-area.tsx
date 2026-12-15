"use client";

import { useRef, useState } from "react";

interface Props {
  children: React.ReactNode;
  onSelect: (ids: string[], additive: boolean) => void;
  className?: string;
}

/**
 * 拖拽框选：在空白区域按住拖动，松开时把与选框相交的 [data-file-id] 加入选择
 * 卡片内部（按钮/复选框/链接）按下不触发，避免和点击冲突
 */
export function DragSelectArea({ children, onSelect, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  function localPoint(e: React.PointerEvent) {
    const box = ref.current?.getBoundingClientRect();
    return { x: e.clientX - (box?.left ?? 0) + (ref.current?.scrollLeft ?? 0), y: e.clientY - (box?.top ?? 0) + (ref.current?.scrollTop ?? 0) };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, [data-file-id], [role='checkbox']")) return;
    const p = localPoint(e);
    start.current = p;
    setRect({ left: p.x, top: p.y, width: 0, height: 0 });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!start.current) return;
    const p = localPoint(e);
    setRect({
      left: Math.min(start.current.x, p.x),
      top: Math.min(start.current.y, p.y),
      width: Math.abs(p.x - start.current.x),
      height: Math.abs(p.y - start.current.y),
    });
  }

  function finish(e: React.PointerEvent, canceled = false) {
    if (!start.current) return;
    const current = rect;
    start.current = null;
    setRect(null);
    if (canceled || !current || current.width < 6 || current.height < 6 || !ref.current) return;

    const box = ref.current.getBoundingClientRect();
    const sel = {
      left: box.left + current.left - ref.current.scrollLeft,
      top: box.top + current.top - ref.current.scrollTop,
      right: box.left + current.left + current.width - ref.current.scrollLeft,
      bottom: box.top + current.top + current.height - ref.current.scrollTop,
    };
    const ids: string[] = [];
    ref.current.querySelectorAll<HTMLElement>("[data-file-id]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const hit = r.left < sel.right && r.right > sel.left && r.top < sel.bottom && r.bottom > sel.top;
      if (hit) ids.push(el.dataset.fileId || "");
    });
    onSelect(ids.filter(Boolean), e.shiftKey || e.metaKey || e.ctrlKey);
  }

  return (
    <div
      ref={ref}
      className={className}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e)}
      onPointerCancel={(e) => finish(e, true)}
    >
      {children}
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-20 rounded border border-accent bg-accent/15"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        />
      )}
    </div>
  );
}