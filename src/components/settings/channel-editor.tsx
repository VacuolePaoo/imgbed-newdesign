"use client";

import { Button, Description, Input, Label, Modal, Switch, TextArea, TextField, useOverlayState } from "@heroui/react";
import { Copy, Plus } from "lucide-react";
import { useState } from "react";
import type { ChannelType } from "@/types/api";
import type { UploadChannel } from "./types";

const CHANNEL_LABELS: Record<string, string> = {
  telegram: "Telegram",
  cfr2: "Cloudflare R2",
  s3: "S3 兼容存储",
  discord: "Discord",
  huggingface: "HuggingFace",
  webdav: "WebDAV",
};

function emptyChannel(type: ChannelType): UploadChannel {
  const base: UploadChannel = { name: "", type, enabled: true };
  switch (type) {
    case "telegram":
      return { ...base, botToken: "", chatId: "", proxyUrl: "" };
    case "cfr2":
      return { ...base, publicUrl: "" };
    case "s3":
      return { ...base, endpoint: "", cdnDomain: "", userAgent: "", bucketName: "", region: "auto", accessKeyId: "", secretAccessKey: "", pathStyle: false, quota: { enabled: false } };
    case "discord":
      return { ...base, botToken: "", channelId: "", proxyUrl: "", isNitro: false };
    case "huggingface":
      return { ...base, repo: "", token: "", isPrivate: false };
    case "webdav":
      return { ...base, baseUrl: "", username: "", password: "", publicUrl: "", headers: "", createDirectory: true, quota: { enabled: false } };
  }
}

/** 添加 / 编辑渠道按钮 + Modal 表单 */
export function ChannelEditorButton({
  type,
  channel,
  onCreate,
  onUpdate,
}: {
  type: ChannelType;
  channel?: UploadChannel;
  onCreate: (c: UploadChannel) => void;
  onUpdate: (c: UploadChannel) => void;
}) {
  const state = useOverlayState();
  const editing = !!channel;
  const [draft, setDraft] = useState<UploadChannel>(channel || emptyChannel(type));

  function open() {
    setDraft(channel || emptyChannel(type));
    state.open();
  }

  function submit() {
    if (!draft.name.trim()) {
      return;
    }
    const next = { ...draft, name: draft.name.trim() };
    if (editing) onUpdate(next);
    else onCreate(next);
    state.setOpen(false);
  }

  function set<K extends keyof UploadChannel>(k: K, v: UploadChannel[K]) {
    setDraft((d) => ({ ...d, [k]: v }));
  }

  const label = CHANNEL_LABELS[type] || type;

  return (
    <>
      <Button variant={editing ? "ghost" : "secondary"} size="sm" aria-label={editing ? "编辑渠道" : "添加渠道"} onPress={open}>
        {editing ? <Copy className="size-3.5" /> : <Plus className="size-4" />}
        {editing ? "编辑" : "添加渠道"}
      </Button>
      <Modal>
        <Modal.Backdrop isOpen={state.isOpen} onOpenChange={state.setOpen}>
          <Modal.Container size="lg">
            <Modal.Dialog>
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>{`${editing ? "编辑" : "添加"}${label}渠道`}</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div className="flex flex-col gap-4">
                  <TextField value={draft.name} onChange={(v) => set("name", v)} isDisabled={editing} isRequired>
                    <Label>渠道名称</Label>
                    <Input placeholder="唯一标识，如 my-tg-01" />
                    {editing && <Description>渠道名称不可修改</Description>}
                  </TextField>

                  {type === "telegram" && (
                    <>
                      <TextField value={draft.botToken || ""} onChange={(v) => set("botToken", v)} type="password">
                        <Label>Bot Token</Label>
                        <Input placeholder="123456:ABC-DEF..." />
                      </TextField>
                      <TextField value={draft.chatId || ""} onChange={(v) => set("chatId", v)}>
                        <Label>Chat ID</Label>
                        <Input placeholder="-100xxxxxx" />
                      </TextField>
                      <TextField value={draft.proxyUrl || ""} onChange={(v) => set("proxyUrl", v)}>
                        <Label>代理地址</Label>
                        <Input placeholder="https://proxy.example.com（可选）" />
                      </TextField>
                    </>
                  )}

                  {type === "cfr2" && (
                    <>
                      <p className="rounded-lg bg-surface p-3 text-xs text-muted">
                        R2 渠道的 Access Key、Secret 与 Bucket 通过部署时的环境变量配置，这里仅需设置公开访问域名。
                      </p>
                      <TextField value={draft.publicUrl || ""} onChange={(v) => set("publicUrl", v)}>
                        <Label>公开访问域名</Label>
                        <Input placeholder="https://cdn.example.com" />
                      </TextField>
                    </>
                  )}

                  {type === "s3" && (
                    <>
                      <TextField value={draft.endpoint || ""} onChange={(v) => set("endpoint", v)}>
                        <Label>Endpoint</Label>
                        <Input placeholder="https://s3.example.com" />
                      </TextField>
                      <TextField value={draft.bucketName || ""} onChange={(v) => set("bucketName", v)}>
                        <Label>Bucket</Label>
                        <Input placeholder="my-bucket" />
                      </TextField>
                      <TextField value={draft.region || ""} onChange={(v) => set("region", v)}>
                        <Label>Region</Label>
                        <Input placeholder="auto" />
                      </TextField>
                      <TextField value={draft.accessKeyId || ""} onChange={(v) => set("accessKeyId", v)}>
                        <Label>Access Key ID</Label>
                        <Input />
                      </TextField>
                      <TextField value={draft.secretAccessKey || ""} onChange={(v) => set("secretAccessKey", v)} type="password">
                        <Label>Secret Access Key</Label>
                        <Input />
                      </TextField>
                      <TextField value={draft.cdnDomain || ""} onChange={(v) => set("cdnDomain", v)}>
                        <Label>CDN 域名</Label>
                        <Input placeholder="https://cdn.example.com（可选）" />
                      </TextField>
                      <TextField value={draft.userAgent || ""} onChange={(v) => set("userAgent", v)}>
                        <Label>User Agent</Label>
                        <Input placeholder="自定义 UA（可选）" />
                      </TextField>
                      <Switch isSelected={!!draft.pathStyle} onChange={(v) => set("pathStyle", v)}>
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          Path Style 请求
                        </Switch.Content>
                      </Switch>
                      <QuotaFields channel={draft} set={set} />
                    </>
                  )}

                  {type === "discord" && (
                    <>
                      <TextField value={draft.botToken || ""} onChange={(v) => set("botToken", v)} type="password">
                        <Label>Bot Token</Label>
                        <Input />
                      </TextField>
                      <TextField value={draft.channelId || ""} onChange={(v) => set("channelId", v)}>
                        <Label>Channel ID</Label>
                        <Input placeholder="123456789012345678" />
                      </TextField>
                      <TextField value={draft.proxyUrl || ""} onChange={(v) => set("proxyUrl", v)}>
                        <Label>代理地址</Label>
                        <Input placeholder="https://proxy.example.com（可选）" />
                      </TextField>
                      <Switch isSelected={!!draft.isNitro} onChange={(v) => set("isNitro", v)}>
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          Nitro 会员（支持 25MB 文件）
                        </Switch.Content>
                      </Switch>
                    </>
                  )}

                  {type === "huggingface" && (
                    <>
                      <TextField value={draft.repo || ""} onChange={(v) => set("repo", v)}>
                        <Label>仓库</Label>
                        <Input placeholder="username/repo-name" />
                      </TextField>
                      <TextField value={draft.token || ""} onChange={(v) => set("token", v)} type="password">
                        <Label>Access Token</Label>
                        <Input placeholder="hf_xxxxxxxx" />
                      </TextField>
                      <Switch isSelected={!!draft.isPrivate} onChange={(v) => set("isPrivate", v)}>
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          私有仓库
                        </Switch.Content>
                      </Switch>
                    </>
                  )}

                  {type === "webdav" && (
                    <>
                      <TextField value={draft.baseUrl || ""} onChange={(v) => set("baseUrl", v)}>
                        <Label>服务地址</Label>
                        <Input placeholder="https://dav.example.com/dav" />
                      </TextField>
                      <TextField value={draft.username || ""} onChange={(v) => set("username", v)}>
                        <Label>用户名</Label>
                        <Input />
                      </TextField>
                      <TextField value={draft.password || ""} onChange={(v) => set("password", v)} type="password">
                        <Label>密码</Label>
                        <Input />
                      </TextField>
                      <TextField value={draft.publicUrl || ""} onChange={(v) => set("publicUrl", v)}>
                        <Label>公开访问域名</Label>
                        <Input placeholder="https://cdn.example.com（可选）" />
                      </TextField>
                      <TextField value={typeof draft.headers === "string" ? draft.headers : draft.headers ? JSON.stringify(draft.headers, null, 2) : ""} onChange={(v) => set("headers", v)}>
                        <Label>自定义请求头</Label>
                        <TextArea rows={4} placeholder='{"Authorization": "Basic ..."}' />
                        <Description>JSON 格式，可留空</Description>
                      </TextField>
                      <Switch isSelected={draft.createDirectory !== false} onChange={(v) => set("createDirectory", v)}>
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          自动创建目录
                        </Switch.Content>
                      </Switch>
                      <QuotaFields channel={draft} set={set} />
                    </>
                  )}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="tertiary">
                  取消
                </Button>
                <Button variant="primary" onPress={submit} isDisabled={!draft.name.trim()}>
                  {editing ? "保存修改" : "添加"}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}

function QuotaFields({
  channel,
  set,
}: {
  channel: UploadChannel;
  set: <K extends keyof UploadChannel>(k: K, v: UploadChannel[K]) => void;
}) {
  const quota = channel.quota || { enabled: false };
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <Switch isSelected={quota.enabled} onChange={(v) => set("quota", { ...quota, enabled: v })}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          启用容量限制
        </Switch.Content>
      </Switch>
      {quota.enabled && (
        <div className="grid grid-cols-2 gap-3">
          <TextField value={String(quota.limitGB ?? "")} onChange={(v) => set("quota", { ...quota, limitGB: Number(v) || 0 })}>
            <Label>容量上限 (GB)</Label>
            <Input type="number" min={1} />
          </TextField>
          <TextField value={String(quota.threshold ?? "")} onChange={(v) => set("quota", { ...quota, threshold: Number(v) || 0 })}>
            <Label>预警阈值 (%)</Label>
            <Input type="number" min={1} max={100} />
          </TextField>
        </div>
      )}
    </div>
  );
}
