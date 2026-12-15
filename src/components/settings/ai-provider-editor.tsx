"use client";

import { Button, Input, Label, Modal, Switch, TextField, useOverlayState } from "@heroui/react";
import { useEffect, useState } from "react";
import type { AIProvider } from "@/types/api";

interface Props {
  provider?: AIProvider;
  trigger: React.ReactNode;
  onSubmit: (provider: AIProvider) => void;
}

const EMPTY: AIProvider = {
  id: "",
  name: "",
  protocol: "openai-compatible",
  baseUrl: "",
  enabled: true,
  credential: { source: "stored", configured: false, maskedKey: "" },
};

/** Provider 编辑器：ID / 名称 / Base URL / API Key */
export function AIProviderEditor({ provider, trigger, onSubmit }: Props) {
  const state = useOverlayState();
  const [draft, setDraft] = useState<AIProvider>(provider ?? EMPTY);
  const [apiKey, setApiKey] = useState("");
  const [clearKey, setClearKey] = useState(false);

  useEffect(() => {
    if (state.isOpen) {
      setDraft(provider ?? EMPTY);
      setApiKey("");
      setClearKey(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  const isEdit = Boolean(provider);

  return (
    <Modal state={state}>
      {trigger}
      <Modal.Backdrop>
        <Modal.Container size="sm">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{isEdit ? "编辑 Provider" : "添加 Provider"}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <TextField value={draft.id} onChange={(v) => setDraft({ ...draft, id: v.trim() })} isDisabled={isEdit}>
                <Label>ID</Label>
                <Input placeholder="如 openai（仅字母数字下划线短横线）" />
              </TextField>
              <TextField value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })}>
                <Label>名称</Label>
                <Input placeholder="显示名称" />
              </TextField>
              <TextField value={draft.baseUrl} onChange={(v) => setDraft({ ...draft, baseUrl: v.trim() })}>
                <Label>Base URL</Label>
                <Input placeholder="https://api.openai.com/v1" />
              </TextField>
              <TextField value={apiKey} onChange={setApiKey}>
                <Label>API Key</Label>
                <Input
                  type="password"
                  placeholder={draft.credential.configured ? `已配置 ${draft.credential.maskedKey}，留空保持不变` : "sk-..."}
                />
              </TextField>
              {draft.credential.configured && (
                <label className="flex items-center gap-2 text-sm">
                  <Switch isSelected={clearKey} onChange={setClearKey} aria-label="清除已保存的 Key">
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Content>
                  </Switch>
                  清除已保存的 API Key
                </label>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Switch isSelected={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v })} aria-label="启用该 Provider">
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
                启用
              </label>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary">
                取消
              </Button>
              <Button
                variant="primary"
                isDisabled={!draft.id || !draft.name || !draft.baseUrl}
                onPress={() => {
                  onSubmit({
                    ...draft,
                    ...(apiKey ? { apiKey } : {}),
                    ...(clearKey ? { clearApiKey: true } : {}),
                  });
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