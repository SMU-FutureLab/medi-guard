// 요약 이미지 내보내기 (웹): 화면의 요약 카드를 PNG로 만들어 저장·공유·인쇄한다.
import html2canvas from 'html2canvas-pro';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { EMBEDDED } from './embedded';

export type ExportAction = 'save' | 'share' | 'print';

/** 파일 공유를 지원하는 브라우저(주로 휴대폰)에서만 '공유하기'를 보여준다 */
const canShareFiles = (() => {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
})();

export const EXPORT_ACTIONS: ExportAction[] = EMBEDDED ? ['save'] : canShareFiles ? ['save', 'share', 'print'] : ['save', 'print'];

/** 식약처 사진은 다른 사이트에서 이미지로 저장할 수 없어서, 개발 서버가 대신 받은 사진을 쓴다 (metro.config.js) */
const sameOrigin = (url: string) =>
  __DEV__ ? url.replace(/^https:\/\/nedrug\.mfds\.go\.kr\/pbp\/cmn\/itemImageDownload\/([\w-]+)$/, '/drug-photo/$1') : url;

/** 파일로 저장할 수 없는 환경이면 이미지 주소를 돌려준다 → 화면에 띄워서 길게 눌러 저장 */
export async function exportPoster(ref: RefObject<ComponentRef<typeof View> | null>, action: ExportAction, title: string): Promise<string | undefined> {
  const canvas = await html2canvas(ref.current as unknown as HTMLElement, {
    scale: 3,
    useCORS: true,
    backgroundColor: '#ffffff',
    // 사진 주소가 상대 경로면 복사본에서 못 찾을 수 있어서 절대 주소로 바꾼다
    onclone: (_doc, el) => {
      for (const node of el.querySelectorAll<HTMLElement>('[style*="background-image"]')) {
        const url = node.style.backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)?.[1];
        if (url) node.style.backgroundImage = `url("${new URL(sameOrigin(url), document.baseURI).href}")`;
      }
    },
  });
  if (EMBEDDED) return canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('toBlob'))), 'image/png'));

  if (action === 'share') {
    try {
      await navigator.share({ files: [new File([blob], `${title}.png`, { type: 'image/png' })], title });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e; // 사용자가 공유 창을 닫은 것은 오류가 아니다
    }
    return;
  }

  const url = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  if (action === 'save') {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}.png`;
    a.click();
    return;
  }

  // 인쇄: 이미지 한 장만 든 보이지 않는 창을 만들어 인쇄한다
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(frame);
  const win = frame.contentWindow!;
  const img = win.document.createElement('img');
  win.document.head.innerHTML = '<style>@page{margin:10mm}body{margin:0;text-align:center}img{max-width:100%;max-height:270mm}</style>';
  img.src = url;
  win.document.body.appendChild(img);
  await img.decode();
  win.addEventListener('afterprint', () => frame.remove());
  win.focus();
  win.print();
}
