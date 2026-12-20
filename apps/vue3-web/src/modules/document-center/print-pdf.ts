// Shared PDF popup printing: open the window synchronously (popup blockers),
// then mount the fetched PDF blob and auto-open the print dialog.
export function openPrintWindow(title: string): Window | null {
  const popup = window.open('about:blank', '_blank', 'popup');
  if (!popup) return null;
  popup.opener = null;
  popup.document.open();
  popup.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"></head><body></body></html>');
  popup.document.close();
  popup.document.title = title;
  return popup;
}

export function appendPrintLoading(popup: Window, message = '正在生成 PDF，请稍候...') {
  const loading = popup.document.createElement('p');
  loading.style.cssText = 'padding:24px;font:14px sans-serif;color:#526572';
  loading.textContent = message;
  popup.document.body.replaceChildren(loading);
}

export function printPdfBlob(popup: Window, blob: Blob, title: string) {
  const objectUrl = URL.createObjectURL(blob);
  popup.document.title = title;
  const style = popup.document.createElement('style');
  style.textContent = 'html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#eef2f4;font:14px sans-serif}'
    + '.print-toolbar{display:flex;height:48px;align-items:center;justify-content:space-between;padding:0 16px;color:#324451;background:#fff;border-bottom:1px solid #dbe3e7;box-sizing:border-box}'
    + '.print-toolbar button{height:32px;padding:0 14px;border:0;color:#fff;background:#1779ad;cursor:pointer;font:inherit}'
    + '.print-frame{display:block;width:100%;height:calc(100% - 49px);border:0;background:#fff}'
    + '@media print{.print-toolbar{display:none}.print-frame{height:100%}}';
  popup.document.head.append(style);
  const toolbar = popup.document.createElement('div');
  toolbar.className = 'print-toolbar';
  const status = popup.document.createElement('span');
  status.textContent = 'PDF 正在加载，完成后将自动打开打印对话框';
  const button = popup.document.createElement('button');
  button.type = 'button';
  button.textContent = '打印';
  toolbar.append(status, button);
  const frame = popup.document.createElement('iframe');
  frame.className = 'print-frame';
  frame.title = `${title} PDF`;
  popup.document.body.replaceChildren(toolbar, frame);
  const requestPrint = () => {
    if (popup.closed || !frame.contentWindow) return;
    try {
      status.textContent = '打印对话框已打开；若未显示，请点击右侧“打印”';
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      status.textContent = '浏览器未能自动打开打印，请点击右侧“打印”重试';
    }
  };
  button.addEventListener('click', requestPrint);
  frame.addEventListener('load', () => popup.setTimeout(requestPrint, 300), {once: true});
  popup.addEventListener('beforeunload', () => URL.revokeObjectURL(objectUrl), {once: true});
  frame.src = objectUrl;
}
