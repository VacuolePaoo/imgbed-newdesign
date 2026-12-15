"use client";

import { Button, Modal, useOverlayState } from "@heroui/react";
import { Settings2 } from "lucide-react";
import type { Channels } from "@/types/api";
import type { UploadOptions } from "@/hooks/use-uploader";
import { UploadSettingsPanel } from "./upload-settings-panel";
import { useI18n } from "@/lib/i18n";

interface Props {
  value: UploadOptions;
  onChange: (patch: Partial<UploadOptions>) => void;
  channels: Channels | null;
  expiryOptions: number[];
  dirSuggestions: string[];
}

/** 上传设置：居中弹窗，宽屏两列排布，避免侧边抽屉的视觉偏移 */
export function UploadSettingsDrawer({ value, onChange, channels, expiryOptions, dirSuggestions }: Props) {
  const state = useOverlayState();
  const { t } = useI18n();

  return (
    <Modal state={state}>
      <Button variant="secondary" onPress={state.open}>
        <Settings2 className="size-4" />
        {t("upload.settings")}
      </Button>
      <Modal.Backdrop>
        <Modal.Container size="lg">
          <Modal.Dialog className="sm:max-w-2xl">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{t("upload.settings")}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="max-h-[65vh] overflow-y-auto">
              <UploadSettingsPanel
                value={value}
                onChange={onChange}
                channels={channels}
                expiryOptions={expiryOptions}
                dirSuggestions={dirSuggestions}
              />
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="primary">
                {t("common.done")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}