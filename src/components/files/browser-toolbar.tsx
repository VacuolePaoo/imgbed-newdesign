"use client";

import { Button, Dropdown, ListBox, SearchField, Select, ToggleButton, ToggleButtonGroup, Tooltip } from "@heroui/react";
import { ArrowDownAZ, ArrowUpAZ, Filter, FolderTree, LayoutGrid, List, X } from "lucide-react";
import type { Channels } from "@/types/api";
import type { Filters, SortField, SortOrder } from "@/hooks/use-file-browser";
import { ChannelOptionContent, ChannelSelectValue } from "@/components/settings/channel-icon";

export type ViewMode = "grid" | "list";

interface Props {
  dir: string;
  onDir: (d: string) => void;
  search: string;
  onSearch: (s: string) => void;
  recursive: boolean;
  onRecursive: (v: boolean) => void;
  view: ViewMode;
  onView: (v: ViewMode) => void;
  filters: Filters;
  onFilters: (f: Filters) => void;
  sort: { field: SortField; order: SortOrder };
  onSort: (s: { field: SortField; order: SortOrder }) => void;
  channels: Channels | null;
  onOpenDirs?: () => void;
}

const SORT_FIELDS: { id: SortField; label: string }[] = [
  { id: "time", label: "上传时间" },
  { id: "size", label: "大小" },
  { id: "name", label: "名称" },
];

/** 工具栏：面包屑、搜索（#标签 语法）、筛选、排序、视图 */
export function BrowserToolbar(props: Props) {
  const { dir, onDir, search, onSearch, recursive, onRecursive, view, onView, filters, onFilters, sort, onSort, channels, onOpenDirs } = props;
  const parts = dir.split("/").filter(Boolean);
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const channelOptions = channels
    ? Object.entries(channels).flatMap(([t, list]) => (list || []).map((c) => ({ id: `${t}:${c.name}`, label: `${t} · ${c.name}` })))
    : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <nav aria-label="当前目录" className="flex min-w-0 flex-wrap items-center gap-1 text-[15px]">
          <Button
            size="sm"
            variant="ghost"
            className={`h-auto min-w-0 px-1.5 py-0.5 font-semibold ${parts.length ? "text-muted" : "text-foreground"}`}
            onPress={() => onDir("")}
          >
            全部文件
          </Button>
          {parts.map((p, i) => {
            const path = parts.slice(0, i + 1).join("/");
            const last = i === parts.length - 1;
            return (
              <span key={path} className="flex items-center gap-1">
                <span className="text-muted" aria-hidden>/</span>
                {last ? (
                  <span className="rounded px-1 py-0.5 font-semibold tracking-tight">{p}</span>
                ) : (
                  <Button size="sm" variant="ghost" className="h-auto min-w-0 px-1.5 py-0.5 font-normal text-muted" onPress={() => onDir(path)}>
                    {p}
                  </Button>
                )}
              </span>
            );
          })}
        </nav>
        {onOpenDirs && (
          <Button size="sm" variant="secondary" className="ml-auto md:hidden" aria-label="打开目录列表" onPress={onOpenDirs}>
            <FolderTree className="size-4" />
            目录
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchField aria-label="搜索文件" value={search} onChange={onSearch} className="w-full max-w-xs">
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="搜索" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <Select
          aria-label="排序字段"
          selectedKey={sort.field}
          onSelectionChange={(k) => k && onSort({ ...sort, field: k as SortField })}
        >
          <Select.Trigger className="min-w-32">
            <Select.Value />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {SORT_FIELDS.map((f) => (
                <ListBox.Item key={f.id} id={f.id}>
                  {f.label}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <Tooltip>
          <Tooltip.Trigger>
            <Button isIconOnly variant="secondary" aria-label="切换排序方向" onPress={() => onSort({ ...sort, order: sort.order === "asc" ? "desc" : "asc" })}>
              {sort.order === "asc" ? <ArrowUpAZ className="size-4" /> : <ArrowDownAZ className="size-4" />}
            </Button>
          </Tooltip.Trigger>
          <Tooltip.Content>{sort.order === "asc" ? "升序" : "降序"}</Tooltip.Content>
        </Tooltip>

        <Dropdown>
          <Button variant="secondary" aria-label="筛选">
            <Filter className="size-4" />
            筛选
            {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-accent px-1.5 text-xs text-accent-foreground">{activeFilterCount}</span>}
          </Button>
          <Dropdown.Popover placement="bottom end" className="w-72 p-3">
            <div className="flex flex-col gap-3">
              <Select
                aria-label="渠道"
                placeholder="全部渠道"
                selectedKey={filters.channelName || null}
                onSelectionChange={(k) => onFilters({ ...filters, channelName: k ? String(k) : undefined, channel: undefined })}
              >
                <Select.Trigger>
                  <ChannelSelectValue
                    channel={filters.channelName?.split(":")[0]}
                    placeholder="全部渠道"
                  />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {channelOptions.map((c) => (
                      <ListBox.Item key={c.id} id={c.id} textValue={c.label}>
                        <ChannelOptionContent channel={c.id.split(":")[0]}>
                          {c.label}
                        </ChannelOptionContent>
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <Select
                aria-label="访问状态"
                placeholder="全部状态"
                selectedKey={filters.listType || null}
                onSelectionChange={(k) => onFilters({ ...filters, listType: k ? String(k) : undefined })}
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="None">正常</ListBox.Item>
                    <ListBox.Item id="Block">已屏蔽</ListBox.Item>
                    <ListBox.Item id="White">白名单</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
              <Select
                aria-label="文件类型"
                placeholder="全部类型"
                selectedKey={filters.fileType || null}
                onSelectionChange={(k) => onFilters({ ...filters, fileType: k ? String(k) : undefined })}
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="image">图片</ListBox.Item>
                    <ListBox.Item id="video">视频</ListBox.Item>
                    <ListBox.Item id="audio">音频</ListBox.Item>
                    <ListBox.Item id="other">其他</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
              <ToggleButton isSelected={recursive} onChange={onRecursive} className="w-full justify-start">
                搜索时包含子目录
              </ToggleButton>
              {activeFilterCount > 0 && (
                <Button size="sm" variant="tertiary" onPress={() => onFilters({})}>
                  <X className="size-3.5" /> 清除筛选
                </Button>
              )}
            </div>
          </Dropdown.Popover>
        </Dropdown>

        <ToggleButtonGroup aria-label="视图" className="ml-auto">
          <ToggleButton aria-label="网格视图" isSelected={view === "grid"} onChange={() => onView("grid")}>
            <LayoutGrid className="size-3.5" />
            <span className="text-xs">网格</span>
          </ToggleButton>
          <ToggleButton aria-label="列表视图" isSelected={view === "list"} onChange={() => onView("list")}>
            <List className="size-3.5" />
            <span className="text-xs">列表</span>
          </ToggleButton>
        </ToggleButtonGroup>
      </div>
    </div>
  );
}
