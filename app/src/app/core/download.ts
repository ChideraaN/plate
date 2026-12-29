/**
 * Shares a file, or downloads it where sharing isn't available.
 * Home-screen apps on iPhone can't download, so they need the share sheet.
 * The share sheet only exists on https. Over plain Wi-Fi, Safari downloads instead.
 */
export async function saveFile(name: string, text: string, type: string): Promise<void> {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => undefined); // closed the sheet
    return;
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
