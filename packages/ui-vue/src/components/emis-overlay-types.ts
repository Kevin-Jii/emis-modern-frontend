export type EmisOverlayCloseHook = (done: () => void) => void;

export type EmisDialogProps = {
  modelValue: boolean;
  title: string;
  width?: string | number;
  closeOnClickModal?: boolean;
};

export type EmisDrawerProps = {
  modelValue: boolean;
  title: string;
  size?: string | number;
};

export type EmisOverlayHandle = {
  close: () => void;
  toggleFullscreen: () => void;
};
