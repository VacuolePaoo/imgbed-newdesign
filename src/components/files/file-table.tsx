"use client";

import { Button, Checkbox, Chip, Table, toast } from "@heroui/react";
import type { Selection } from "@heroui/react";
import { Copy, ExternalLink } from "lucide-react";
import type { FileItem } from "@/types/api";
import { fileUrl, formatBytes, formatDate, formatSizeMB, previewUrl } from "@/lib/api";
import { useSite } from "@/hooks/use-site";
import { FileThumb } from "./file-thumb";

interface Props {
  files: FileItem[];
  selected: Selection;
  onSelectionChange: (s: Selection) => void;
  onOpen: (item: FileItem) => void;
}

/** 表格视图：适合快速浏览元数据，列宽固定不折行 */
export function FileTable({ files, selected, onSelectionChange, onOpen }: Props) {
  const { config } = useSite();

  async function copyLink(id: string) {
    await navigator.clipboard.writeText(fileUrl(config?.urlPrefix as string | undefined, id));
    toast.success("已复制链接");
  }

  return (
    <Table variant="secondary">
      <Table.ScrollContainer>
        <Table.Content
          aria-label="文件列表"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={onSelectionChange}
          className="min-w-[860px]"
        >
          <Table.Header>
            <Table.Column className="w-10 pe-0">
              <Checkbox aria-label="全选" slot="selection" variant="secondary">
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
            </Table.Column>
            <Table.Column isRowHeader className="min-w-56">名称</Table.Column>
            <Table.Column className="w-24 whitespace-nowrap">大小</Table.Column>
            <Table.Column className="w-32 whitespace-nowrap">渠道</Table.Column>
            <Table.Column className="w-40 whitespace-nowrap">上传时间</Table.Column>
            <Table.Column className="w-44">标签</Table.Column>
            <Table.Column className="w-24 whitespace-nowrap">操作</Table.Column>
          </Table.Header>
          <Table.Body items={files}>
            {(item) => {
              const m = item.metadata;
              const tags = m.Tags || [];
              const size = m.FileSizeBytes != null ? formatBytes(m.FileSizeBytes) : formatSizeMB(m.FileSize);
              return (
                <Table.Row id={item.name} onAction={() => onOpen(item)}>
                  <Table.Cell className="pe-0">
                    <Checkbox aria-label={`选择 ${m.FileName ?? item.name}`} slot="selection" variant="secondary">
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                      </Checkbox.Content>
                    </Checkbox>
                  </Table.Cell>
                  <Table.Cell>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-auto w-full min-w-0 justify-start gap-2.5 px-1 py-1 font-normal"
                      onPress={() => onOpen(item)}
                    >
                      <FileThumb id={item.name} meta={m} className="size-9 shrink-0 rounded-lg" />
                      <span className="truncate font-medium">{m.FileName ?? item.name}</span>
                    </Button>
                  </Table.Cell>
                  <Table.Cell className="whitespace-nowrap font-mono text-xs tabular-nums text-muted">{size}</Table.Cell>
                  <Table.Cell className="truncate text-muted">{m.ChannelName ?? m.Channel ?? "-"}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap font-mono text-xs tabular-nums text-muted">{formatDate(m.TimeStamp)}</Table.Cell>
                  <Table.Cell>
                    <div className="flex flex-wrap gap-1">
                      {tags.slice(0, 2).map((t) => (
                        <Chip key={t} size="sm" variant="soft" color="accent" className="max-w-20">
                          <span className="truncate">{t}</span>
                        </Chip>
                      ))}
                      {tags.length > 2 && (
                        <Chip size="sm" variant="soft">
                          +{tags.length - 2}
                        </Chip>
                      )}
                      {tags.length === 0 && <span className="text-xs text-muted">-</span>}
                    </div>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center gap-0.5">
                      <Button isIconOnly size="sm" variant="ghost" aria-label="复制链接" onPress={() => void copyLink(item.name)}>
                        <Copy className="size-3.5" />
                      </Button>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        aria-label="在新窗口打开"
                        onPress={() => window.open(previewUrl(item.name), "_blank")}
                      >
                        <ExternalLink className="size-3.5" />
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              );
            }}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}