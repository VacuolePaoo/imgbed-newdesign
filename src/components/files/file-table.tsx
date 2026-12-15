"use client";

import { Checkbox, Chip, Table } from "@heroui/react";
import type { Selection } from "@heroui/react";
import type { FileItem } from "@/types/api";
import { formatBytes, formatDate, previewUrl } from "@/lib/api";
import { FileThumb } from "./file-thumb";

interface Props {
  files: FileItem[];
  selected: Selection;
  onSelectionChange: (s: Selection) => void;
  onOpen: (item: FileItem) => void;
}

/** 表格视图：适合快速浏览元数据 */
export function FileTable({ files, selected, onSelectionChange, onOpen }: Props) {
  return (
    <Table variant="secondary">
      <Table.ScrollContainer>
        <Table.Content
          aria-label="文件列表"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={onSelectionChange}
          className="min-w-[720px]"
        >
          <Table.Header>
            <Table.Column className="pe-0">
              <Checkbox aria-label="全选" slot="selection" variant="secondary">
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                </Checkbox.Content>
              </Checkbox>
            </Table.Column>
            <Table.Column isRowHeader>名称</Table.Column>
            <Table.Column>大小</Table.Column>
            <Table.Column>渠道</Table.Column>
            <Table.Column>上传时间</Table.Column>
            <Table.Column>标签</Table.Column>
          </Table.Header>
          <Table.Body items={files}>
            {(item) => (
              <Table.Row id={item.name} onAction={() => onOpen(item)}>
                <Table.Cell className="pe-0">
                  <Checkbox aria-label={`选择 ${item.metadata.FileName}`} slot="selection" variant="secondary">
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                    </Checkbox.Content>
                  </Checkbox>
                </Table.Cell>
                <Table.Cell>
                  <button type="button" className="flex items-center gap-3 text-left" onClick={() => onOpen(item)}>
                    <FileThumb id={item.name} meta={item.metadata} className="size-9 rounded-lg object-cover" />
                    <span className="truncate font-medium">{item.metadata.FileName ?? item.name}</span>
                  </button>
                </Table.Cell>
                <Table.Cell className="tabular-nums text-muted">
                  {formatBytes(item.metadata.FileSizeBytes ?? Number(item.metadata.FileSize))}
                </Table.Cell>
                <Table.Cell className="text-muted">{item.metadata.ChannelName ?? item.metadata.Channel}</Table.Cell>
                <Table.Cell className="tabular-nums text-muted">{formatDate(item.metadata.TimeStamp)}</Table.Cell>
                <Table.Cell>
                  <div className="flex flex-wrap gap-1">
                    {item.metadata.Tags?.slice(0, 3).map((t) => (
                      <Chip key={t} size="sm" variant="soft" color="accent">
                        {t}
                      </Chip>
                    ))}
                  </div>
                </Table.Cell>
              </Table.Row>
            )}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
