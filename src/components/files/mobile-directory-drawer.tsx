"use client";

import { Button, Drawer, Spinner } from "@heroui/react";
import { ChevronRight, Folder, FolderOpen, Home } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { overlayBridge } from "@/lib/overlay";

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  current: string;
  onSelect: (dir: string) => void;
}

interface Node {
  path: string;
  children?: Node[];
}

/** 移动端目录抽屉：树形展示全部目录并跳转 */
export function MobileDirectoryDrawer({ isOpen, onOpenChange, current, onSelect }: Props) {
  const [tree, setTree] = useState<Node[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    void api
      .directoryTree()
      .then((r) => {
        const root = r.tree as unknown as Node;
        setTree(root?.children || [{ path: root?.path || "" }]);
      })
      .catch(() => setTree([]))
      .finally(() => setLoading(false));
  }, [isOpen]);

  function renderNodes(nodes: Node[], depth = 0): React.ReactNode {
    return nodes.map((node) => {
      const open = expanded.has(node.path);
      const isCurrent = current === node.path;
      return (
        <div key={node.path}>
          <div
            className={`flex items-center gap-1 rounded-lg pr-2 ${isCurrent ? "bg-accent/10 text-accent" : "hover:bg-surface"}`}
            style={{ paddingLeft: depth * 12 }}
          >
            {node.children?.length ? (
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={open ? "收起" : "展开"}
                onPress={() =>
                  setExpanded((prev) => {
                    const next = new Set(prev);
                    if (next.has(node.path)) next.delete(node.path);
                    else next.add(node.path);
                    return next;
                  })
                }
              >
                <ChevronRight className={`size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
              </Button>
            ) : (
              <span className="w-8" />
            )}
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm"
              onClick={() => {
                onSelect(node.path);
                onOpenChange(false);
              }}
            >
              {isCurrent ? <FolderOpen className="size-4 shrink-0" /> : <Folder className="size-4 shrink-0" />}
              <span className="truncate">{node.path.split("/").filter(Boolean).pop() || node.path}</span>
            </button>
          </div>
          {open && node.children?.length ? <div>{renderNodes(node.children, depth + 1)}</div> : null}
        </div>
      );
    });
  }

  const overlay = overlayBridge(isOpen, onOpenChange);
  if (!overlay.mounted) return null;

  return (
    <Drawer.Backdrop {...overlay.props}>
      <Drawer.Content placement="left" className="w-72">
        <Drawer.Dialog>
          <Drawer.CloseTrigger onPress={() => onOpenChange(false)} />
          <Drawer.Header>
            <Drawer.Heading>目录</Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-1">
            <button
              type="button"
              className={`flex items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${
                current === "" ? "bg-accent/10 text-accent" : "hover:bg-surface"
              }`}
              onClick={() => {
                onSelect("");
                onOpenChange(false);
              }}
            >
              <Home className="size-4" /> 根目录
            </button>
            {loading ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : (
              renderNodes(tree)
            )}
          </Drawer.Body>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  );
}