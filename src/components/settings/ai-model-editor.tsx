"use client";

import { Button, Input, Label, ListBox, Modal, Select, Switch, TextField, useOverlayState } from "@heroui/react";
import { useEffect, useState } from "react";
import type { AIModel, AIProvider } from "@/types/api";

interface Props {
  model?: AIModel;
  providers: AIProvider[];
  trigger: React.ReactNode;
  onSubmit: (model: AIModel) => void;
}

const EMPTY: AIModel = {
  id: "",
  providerId: "",
  model: "",
  vision: true,
  structuredOutput: "json",
  maxOutputTokens: 256,
};

/** 模型编辑器：绑定 Provider、模型名、视觉能力、结构化输出 */
export function AIModelEditor({ model, providers, trigger, onSubmit }: Props) {
  const state = useOverlayState();
  const [draft, setDraft] = useState<AIModel>(model ?? EMPTY);

  useEffect(() => {
    if (state.isOpen) setDraft(model ?? { ...EMPTY, providerId: providers[0]?.id ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  const isEdit = Boolean(model);

  return (
    <Modal state={state}>
      {trigger}
      <Modal.Backdrop>
        <Modal.Container size="sm">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{isEdit ? "编辑模型" : "添加模型"}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <TextField value={draft.id} onChange={(v) => setDraft({ ...draft, id: v.trim() })} isDisabled={isEdit}>
                <Label>ID</Label>
                <Input placeholder="如 gpt-4o-mini" />
              </TextField>
              <Select
                aria-label="Provider"
                selectedKey={draft.providerId || null}
                onSelectionChange={(k) => k && setDraft({ ...draft, providerId: String(k) })}
              >
                <Label>Provider</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {providers.map((p) => (
                      <ListBox.Item key={p.id} id={p.id}>
                        {p.name}（{p.id}）
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <TextField value={draft.model} onChange={(v) => setDraft({ ...draft, model: v.trim() })}>
                <Label>模型名</Label>
                <Input placeholder="provider 侧的真实模型 ID" />
              </TextField>
              <Select
                aria-label="结构化输出"
                selectedKey={draft.structuredOutput}
                onSelectionChange={(k) => k && setDraft({ ...draft, structuredOutput: String(k) as AIModel["structuredOutput"] })}
              >
                <Label>结构化输出</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="json">json（response_format）</ListBox.Item>
                    <ListBox.Item id="none">none（仅提示词约束）</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
              <TextField value={String(draft.maxOutputTokens)} onChange={(v) => setDraft({ ...draft, maxOutputTokens: Number(v) || 0 })}>
                <Label>最大输出 Token（64–2048）</Label>
                <Input inputMode="numeric" />
              </TextField>
              <label className="flex items-center gap-2 text-sm">
                <Switch isSelected={draft.vision} onChange={(v) => setDraft({ ...draft, vision: v })} aria-label="支持图片输入">
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
                支持图片输入（打标必选）
              </label>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary">
                取消
              </Button>
              <Button
                variant="primary"
                isDisabled={!draft.id || !draft.model || !draft.providerId}
                onPress={() => {
                  onSubmit(draft);
                  state.close();
                }}
              >
                保存
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}