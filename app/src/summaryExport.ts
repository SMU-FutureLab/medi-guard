// 요약 이미지 내보내기 (휴대폰 앱). 웹은 summaryExport.web.ts가 대신 쓰인다.
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export type ExportAction = 'save' | 'share' | 'print';

/** 휴대폰은 공유 창 하나에서 저장·전송·인쇄를 모두 고를 수 있다 */
export const EXPORT_ACTIONS: ExportAction[] = ['share'];

export async function exportPoster(ref: RefObject<ComponentRef<typeof View> | null>, _action: ExportAction, title: string): Promise<string | undefined> {
  const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title, UTI: 'public.png' });
  return undefined;
}
