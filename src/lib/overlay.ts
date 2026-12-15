/**
 * HeroUI 受控遮罩的挂载桥接
 *
 * 直接给 Backdrop 传 isOpen 时，关闭会进入 HeroUI 的退出动画保持逻辑（data-exiting），
 * 在部分环境（React StrictMode / 无动画帧）下会一直停在退出态，导致遮罩吞掉点击且无法关闭。
 * 这里改为「关闭即卸载 + defaultOpen」，由父级状态决定是否存在，避免卡死。
 */
export function overlayBridge(isOpen: boolean, onOpenChange: (open: boolean) => void) {
  return {
    mounted: isOpen,
    props: {
      defaultOpen: true,
      onOpenChange: (open: boolean) => {
        if (!open) onOpenChange(false);
      },
    },
  };
}