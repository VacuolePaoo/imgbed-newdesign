"use client";

import { Button, Chip, Input, Label, ListBox, Select, Spinner, TextArea, TextField, toast } from "@heroui/react";
import { Plus, Trash2, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { AIModel, AIProvider, AISettings } from "@/types/api";
import { AIProviderEditor } from "./ai-provider-editor";
import { AIModelEditor } from "./ai-model-editor";
import { LabeledSwitch, SaveBar, SettingsSection } from "./shared";

/** AI 设置：Provider / 模型 / 图片打标能力 / 执行参数 */
export function AISettingsTab() {
  const [cfg, setCfg] = useState<AISettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCfg(await api.aiSettings());
    } catch {
      toast.danger("加载 AI 设置失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !cfg) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    );
  }

  const tags = cfg.capabilities["image.tags"];
  const defaultPrompt = cfg.defaults?.tagPrompt ?? "";
  const upsertProvider = (p: AIProvider) =>
    setCfg({
      ...cfg,
      providers: cfg.providers.some((x) => x.id === p.id) ? cfg.providers.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : [...cfg.providers, p],
    });
  const removeProvider = (id: string) =>
    setCfg({ ...cfg, providers: cfg.providers.filter((p) => p.id !== id), models: cfg.models.filter((m) => m.providerId !== id) });
  const upsertModel = (m: AIModel) =>
    setCfg({
      ...cfg,
      models: cfg.models.some((x) => x.id === m.id) ? cfg.models.map((x) => (x.id === m.id ? m : x)) : [...cfg.models, m],
    });
  const removeModel = (id: string) =>
    setCfg({ ...cfg, models: cfg.models.filter((m) => m.id !== id), capabilities: { "image.tags": { ...tags, modelId: tags.modelId === id ? "" : tags.modelId } } });

  async function save() {
    setSaving(true);
    try {
      const saved = await api.saveAISettings(cfg as AISettings);
      setCfg(saved);
      toast.success("AI 设置已保存");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast.danger("配置已被其他会话修改，请刷新后重试");
      } else {
        toast.danger(e instanceof Error ? e.message : "保存失败");
      }
    } finally {
      setSaving(false);
    }
  }

  async function testModel(m: AIModel) {
    setTesting(m.id);
    try {
      await api.aiTest(cfg as AISettings, m.id);
      toast.success(`模型 ${m.id} 连通性正常`);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "连接测试失败");
    } finally {
      setTesting(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsSection
        title="AI 能力"
        description="开启后可对图片自动或手动打标；密钥由服务端加密保存，前端只显示掩码"
      >
        <LabeledSwitch
          label="启用 AI 功能"
          description="关闭后所有 AI 接口直接返回未启用"
          isSelected={cfg.enabled}
          onChange={(v) => setCfg({ ...cfg, enabled: v })}
        />
        {cfg.canStoreCredentials === false && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            服务端未配置 AI_CONFIG_SECRET（至少 32 字符），API Key 无法加密保存，请先在部署环境变量中补齐。
          </div>
        )}
      </SettingsSection>

      <SettingsSection
        stacked
        title="Provider"
        description="OpenAI 兼容接口，最多 8 个"
        actions={
          <AIProviderEditor
            trigger={
              <Button size="sm" variant="secondary" isDisabled={cfg.providers.length >= 8}>
                <Plus className="size-4" /> 添加 Provider
              </Button>
            }
            onSubmit={upsertProvider}
          />
        }
      >
        {cfg.providers.length === 0 && <p className="text-sm text-muted">还没有 Provider，先添加一个再配置模型。</p>}
        {cfg.providers.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-medium">{p.name}</p>
                <Chip size="sm" variant="secondary">
                  {p.id}
                </Chip>
                {p.credential.configured ? (
                  <Chip size="sm" color="success" variant="soft">
                    Key {p.credential.maskedKey}
                  </Chip>
                ) : (
                  <Chip size="sm" color="warning" variant="soft">
                    未配置 Key
                  </Chip>
                )}
                {!p.enabled && (
                  <Chip size="sm" variant="soft">
                    已停用
                  </Chip>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-xs text-muted">{p.baseUrl}</p>
            </div>
            <AIProviderEditor provider={p} trigger={<Button size="sm" variant="ghost">编辑</Button>} onSubmit={upsertProvider} />
            <Button isIconOnly size="sm" variant="ghost" aria-label={`删除 ${p.id}`} onPress={() => removeProvider(p.id)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </SettingsSection>

      <SettingsSection
        stacked
        title="模型"
        description="最多 16 个；图片打标需要勾选「支持图片输入」"
        actions={
          <AIModelEditor
            providers={cfg.providers}
            trigger={
              <Button size="sm" variant="secondary" isDisabled={!cfg.providers.length || cfg.models.length >= 16}>
                <Plus className="size-4" /> 添加模型
              </Button>
            }
            onSubmit={upsertModel}
          />
        }
      >
        {cfg.models.length === 0 && <p className="text-sm text-muted">还没有模型。</p>}
        {cfg.models.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-medium">{m.model}</p>
                <Chip size="sm" variant="secondary">
                  {m.id}
                </Chip>
                <Chip size="sm" variant="soft">
                  {m.providerId}
                </Chip>
                {m.vision && (
                  <Chip size="sm" color="accent" variant="soft">
                    视觉
                  </Chip>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {m.structuredOutput === "json" ? "结构化输出 json" : "仅提示词约束"} · 最大 {m.maxOutputTokens} tokens
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              isPending={testing === m.id}
              onPress={() => void testModel(m)}
            >
              <Zap className="size-3.5" /> 测试
            </Button>
            <AIModelEditor model={m} providers={cfg.providers} trigger={<Button size="sm" variant="ghost">编辑</Button>} onSubmit={upsertModel} />
            <Button isIconOnly size="sm" variant="ghost" aria-label={`删除 ${m.id}`} onPress={() => removeModel(m.id)}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </SettingsSection>

      <SettingsSection stacked title="图片打标" description="上传后自动或手动生成标签，结果写入文件标签">
        <LabeledSwitch label="启用图片打标" isSelected={tags.enabled} onChange={(v) => setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, enabled: v } } })} />
        <LabeledSwitch
          label="上传后自动打标"
          description="新上传的图片自动调用所选模型生成标签"
          isSelected={tags.autoTagOnUpload}
          onChange={(v) => setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, autoTagOnUpload: v } } })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            aria-label="打标模型"
            selectedKey={tags.modelId || null}
            placeholder="选择用于打标的模型"
            onSelectionChange={(k) => k && setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, modelId: String(k) } } })}
          >
            <Label>打标模型</Label>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {cfg.models.filter((m) => m.vision).map((m) => (
                  <ListBox.Item key={m.id} id={m.id}>
                    {m.model}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <Select
            aria-label="标签语言"
            selectedKey={tags.language}
            placeholder="选择标签语言"
            onSelectionChange={(k) => k && setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, language: String(k) as "zh-CN" | "en" } } })}
          >
            <Label>标签语言</Label>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="zh-CN">中文</ListBox.Item>
                <ListBox.Item id="en">English</ListBox.Item>
              </ListBox>
            </Select.Popover>
          </Select>
          <TextField value={String(tags.maxTags)} onChange={(v) => setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, maxTags: Number(v) || 1 } } })}>
            <Label>最多标签数（1–10）</Label>
            <Input inputMode="numeric" />
          </TextField>
          <TextField
            value={tags.preferredTags.join(", ")}
            onChange={(v) => setCfg({ ...cfg, capabilities: { "image.tags": { ...tags, preferredTags: v.split(/[,，]/).map((s) => s.trim()).filter(Boolean) } } })}
          >
            <Label>偏好标签（逗号分隔，最多 100 个）</Label>
            <Input placeholder="风景, 人像, 截图" />
          </TextField>
        </div>
        <TextField
          value={cfg.promptOverrides["image.tags"]?.template ?? ""}
          onChange={(v) =>
            setCfg({ ...cfg, promptOverrides: { ...cfg.promptOverrides, "image.tags": { template: v } } })
          }
        >
          <Label>自定义提示词（留空使用默认）</Label>
          <TextArea rows={6} placeholder={defaultPrompt.slice(0, 200)} />
        </TextField>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => setCfg({ ...cfg, promptOverrides: { ...cfg.promptOverrides, "image.tags": { template: defaultPrompt } } })}
            isDisabled={!defaultPrompt}
          >
            填入默认提示词
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              const next = { ...cfg.promptOverrides };
              delete next["image.tags"];
              setCfg({ ...cfg, promptOverrides: next });
            }}
          >
            清除自定义
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection stacked title="执行参数" description="超时与并发，受平台限制约束">
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["requestDeadlineMs", "请求总超时（5000–25000ms）"],
              ["providerTimeoutMs", "单 Provider 超时（1000–20000ms）"],
              ["maxBatchSize", "单批图片数（1–3）"],
              ["concurrency", "并发批次数（1–2）"],
            ] as const
          ).map(([key, label]) => (
            <TextField
              key={key}
              value={String(cfg.execution[key])}
              onChange={(v) => setCfg({ ...cfg, execution: { ...cfg.execution, [key]: Number(v) || 0 } })}
            >
              <Label>{label}</Label>
              <Input inputMode="numeric" />
            </TextField>
          ))}
        </div>
      </SettingsSection>

      <SaveBar onSave={() => void save()} saving={saving} label="保存 AI 设置" />
    </div>
  );
}