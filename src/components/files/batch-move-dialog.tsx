"use client";

import { Button, Input, Label, ListBox, Modal, Select, TextField, useOverlayState } from "@heroui/react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Props {
  ids: string[];
  onDone: () => void;
}

/** 批量移动对话框：选择目标目录（含目录树）后逐个移动 */
export function BatchMoveDialog({ ids, onDone }: Props) {
  const state = useOverlayState();
  const [target, setTarget] = useState("__root");
  const [dirs, setDirs] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.isOpen) {
      setCustom("");
      void api
        .directoryTree()
        .then((r) => {
          const acc: string[] = [];
          const walk = (n: { path: string; children?: { path: string }[] }) => {
            if (n.path) acc.push(n.path);
            n.children?.forEach((c) => walk(c as never));
          };
          walk(r.tree);
          setDirs(acc);
        })
        .catch(() => setDirs([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOpen]);

  async function submit() {
    const dist = custom.trim() ? custom.trim().replace(/^\/+|\/+$/g, "") : target === "__root" ? "" : target;
    setBusy(true);
    let ok = 0;
    for (const id of ids) {
      try {
        await api.move(id, dist);
        ok++;
      } catch {
        /* 单个失败继续 */
      }
    }
    setBusy(false);
    state.close();
    onDone();
    if (ok === ids.length) alert(`已移动 ${ok} 个文件`);
    else alert(`已移动 ${ok}/${ids.length} 个文件`);
  }

  return (
    <Modal>
      <Button
        variant="secondary"
        size="sm"
        onPress={state.open}
        isDisabled={!ids.length}
      >
        移动 {ids.length > 0 && `(${ids.length})`}
      </Button>
      <Modal.Backdrop isOpen={state.isOpen} onOpenChange={state.setOpen}>
        <Modal.Container size="sm">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>移动 {ids.length} 个文件</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
              <Select aria-label="目标目录" selectedKey={custom.trim() ? null : target} onSelectionChange={(k) => k && setTarget(String(k))}>
                <Label>目标目录</Label>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="__root">根目录</ListBox.Item>
                    {dirs.map((d) => (
                      <ListBox.Item key={d} id={d}>
                        {d}
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <TextField value={custom} onChange={setCustom}>
                <Label>自定义路径</Label>
                <Input placeholder="填写后将优先生效，如 images/2026" />
              </TextField>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary">
                取消
              </Button>
              <Button variant="primary" isPending={busy} onPress={() => void submit()}>
                移动
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
