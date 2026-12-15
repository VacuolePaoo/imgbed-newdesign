"use client";

import { Button, Modal, useOverlayState } from "@heroui/react";
import { Megaphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useSite } from "@/hooks/use-site";

/** 首次访问/公告更新时弹出的公告对话框（对齐旧版 announcement 逻辑） */
export function AnnouncementModal() {
  const { config } = useSite();
  const state = useOverlayState();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (checked || !config) return;
    setChecked(true);
    const content = config.announcement;
    if (!content) return;
    const refreshAt = Number(config.announcementRefreshAt) || 0;
    let ackRefresh = 0;
    let ackAt = 0;
    try {
      ackRefresh = Number(localStorage.getItem("announcementAcknowledgedRefreshAt")) || 0;
      ackAt = Number(localStorage.getItem("announcementAcknowledgedAt")) || 0;
    } catch {
      /* ignore */
    }
    const shouldShow = refreshAt > 0 ? refreshAt > ackRefresh : !ackAt;
    if (shouldShow) state.open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, checked]);

  function acknowledge() {
    try {
      localStorage.setItem("announcementAcknowledgedAt", String(Date.now()));
      const refreshAt = Number(config?.announcementRefreshAt) || 0;
      if (refreshAt > 0) localStorage.setItem("announcementAcknowledgedRefreshAt", String(refreshAt));
    } catch {
      /* ignore */
    }
    state.close();
  }

  if (!config?.announcement) return null;

  return (
    <Modal>
      <Modal.Backdrop isOpen={state.isOpen} onOpenChange={state.setOpen} isDismissable={false}>
        <Modal.Container size="sm">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Icon>
                <Megaphone className="size-5" />
              </Modal.Icon>
              <Modal.Heading>公告</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="prose prose-sm max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: config.announcement }} />
            </Modal.Body>
            <Modal.Footer>
              <Button variant="primary" onPress={acknowledge}>
                我已知晓
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
