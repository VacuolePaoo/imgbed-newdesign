"use client";

import { Button, Drawer, useOverlayState } from "@heroui/react";
import { Settings2 } from "lucide-react";
import type { Channels } from "@/types/api";
import type { UploadOptions } from "@/hooks/use-uploader";
import { UploadSettingsPanel } from "./upload-settings-panel";

interface Props {
  value: UploadOptions;
  onChange: (patch: Partial<UploadOptions>) => void;
  channels: Channels | null;
  expiryOptions: number[];
  dirSuggestions: string[];
}

export function UploadSettingsDrawer({ value, onChange, channels, expiryOptions, dirSuggestions }: Props) {
  const state = useOverlayState();

  return (
    <>
      <Button variant="secondary" onPress={state.open}>
        <Settings2 className="size-4" />
        上传设置
      </Button>
      <Drawer.Backdrop isOpen={state.isOpen} onOpenChange={state.setOpen}>
        <Drawer.Content placement="right" className="w-full max-w-md">
          <Drawer.Dialog>
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>上传设置</Drawer.Heading>
            </Drawer.Header>
            <Drawer.Body>
              <UploadSettingsPanel
                value={value}
                onChange={onChange}
                channels={channels}
                expiryOptions={expiryOptions}
                dirSuggestions={dirSuggestions}
              />
            </Drawer.Body>
            <Drawer.Footer>
              <Button slot="close" variant="primary">
                完成
              </Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </>
  );
}
