"use client";

import { Button, Chip, ListBox, Modal, Select, Switch } from "@heroui/react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize2, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDate, previewKind } from "@/lib/api";
import type { FileItem } from "@/types/api";
import { publicFileUrl } from "./public-card";

interface Props {
  items: FileItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const SPEEDS = [0.5, 1, 1.5, 2];

/** 公开浏览灯箱：图片缩放/旋转/拖拽，音视频带倍速与循环 */
export function Lightbox({ items, index, onIndexChange, onClose }: Props) {
  const item = items[index];
  const [scale, setScale] = useState(1);
  const [rotate, setRotate] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const dragging = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setRotate(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    resetView();
    setSpeed(1);
  }, [index, resetView]);

  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.playbackRate = speed;
      mediaRef.current.loop = loop;
    }
  }, [speed, loop]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" && index > 0) onIndexChange(index - 1);
      if (e.key === "ArrowRight" && index < items.length - 1) onIndexChange(index + 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onIndexChange]);

  if (!item) return null;
  const kind = previewKind(item.metadata);
  const src = publicFileUrl(item.name);
  const title = item.metadata.FileName ?? item.name;

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal.Container size="cover">
        <Modal.Dialog className="max-h-[92vh] overflow-hidden">
          <Modal.CloseTrigger />
          <Modal.Header className="pr-12">
            <div className="min-w-0">
              <Modal.Heading className="truncate">{title}</Modal.Heading>
              <p className="mt-0.5 text-xs text-muted">
                {formatDate(item.metadata.TimeStamp)} · {index + 1}/{items.length}
              </p>
            </div>
          </Modal.Header>
          <Modal.Body className="relative flex min-h-[50vh] items-center justify-center overflow-hidden bg-black/60 p-0">
            {kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt={title}
                draggable={false}
                onWheel={(e) => {
                  e.preventDefault();
                  setScale((s) => Math.min(5, Math.max(0.5, s - e.deltaY * 0.001)));
                }}
                onPointerDown={(e) => {
                  dragging.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!dragging.current) return;
                  setOffset({ x: dragging.current.ox + e.clientX - dragging.current.x, y: dragging.current.oy + e.clientY - dragging.current.y });
                }}
                onPointerUp={() => (dragging.current = null)}
                onDoubleClick={resetView}
                className="max-h-[70vh] max-w-full cursor-grab select-none object-contain active:cursor-grabbing"
                style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotate}deg)` }}
              />
            ) : kind === "video" ? (
              <video
                key={src}
                ref={(el) => {
                  mediaRef.current = el;
                }}
                src={src}
                controls
                autoPlay
                playsInline
                className="max-h-[70vh] w-full bg-black"
              />
            ) : kind === "audio" ? (
              <div className="flex w-full max-w-md flex-col items-center gap-4 p-8">
                <div className="flex size-24 items-center justify-center rounded-full bg-accent/20 text-accent">
                  <Maximize2 className="size-10" />
                </div>
                <audio
                  key={src}
                  ref={(el) => {
                    mediaRef.current = el;
                  }}
                  src={src}
                  controls
                  autoPlay
                  className="w-full"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 p-10 text-center text-muted">
                <p>该文件类型不支持在线预览</p>
                <a href={src} target="_blank" rel="noreferrer" className="text-sm text-accent underline">
                  在新窗口打开
                </a>
              </div>
            )}

            {index > 0 && (
              <Button
                isIconOnly
                variant="ghost"
                aria-label="上一项"
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 text-white"
                onPress={() => onIndexChange(index - 1)}
              >
                <ChevronLeft className="size-5" />
              </Button>
            )}
            {index < items.length - 1 && (
              <Button
                isIconOnly
                variant="ghost"
                aria-label="下一项"
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 text-white"
                onPress={() => onIndexChange(index + 1)}
              >
                <ChevronRight className="size-5" />
              </Button>
            )}

            {kind === "image" && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/50 px-2 py-1">
                <Button isIconOnly size="sm" variant="ghost" aria-label="缩小" className="text-white" onPress={() => setScale((s) => Math.max(0.5, s - 0.25))}>
                  <ZoomOut className="size-4" />
                </Button>
                <Chip size="sm" variant="soft" className="bg-white/15 text-white">
                  {Math.round(scale * 100)}%
                </Chip>
                <Button isIconOnly size="sm" variant="ghost" aria-label="放大" className="text-white" onPress={() => setScale((s) => Math.min(5, s + 0.25))}>
                  <ZoomIn className="size-4" />
                </Button>
                <Button isIconOnly size="sm" variant="ghost" aria-label="旋转" className="text-white" onPress={() => setRotate((r) => (r + 90) % 360)}>
                  <RotateCw className="size-4" />
                </Button>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap items-center gap-2">
            {(kind === "video" || kind === "audio") && (
              <>
                <Select aria-label="播放速度" selectedKey={String(speed)} onSelectionChange={(k) => k && setSpeed(Number(k))} className="w-28">
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {SPEEDS.map((s) => (
                        <ListBox.Item key={s} id={String(s)}>
                          {s}x
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
                <label className="flex items-center gap-2 text-sm">
                  <Switch isSelected={loop} onChange={setLoop} aria-label="循环播放">
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Content>
                  </Switch>
                  循环
                </label>
              </>
            )}
            <div className="ml-auto flex gap-2">
              <Button variant="secondary" size="sm" onPress={() => window.open(src, "_blank")}>
                <ExternalLink className="size-4" /> 打开
              </Button>
              <Button
                variant="primary"
                size="sm"
                onPress={() => {
                  const a = document.createElement("a");
                  a.href = src;
                  a.download = title;
                  a.click();
                }}
              >
                <Download className="size-4" /> 下载
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}