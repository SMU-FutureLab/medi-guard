import { Platform } from 'react-native';

/** 다른 사이트 안에 끼워진 화면인지 (예: claude.ai 아티팩트). 이때는 카메라·다운로드·인쇄가 막혀 있다 */
export const EMBEDDED = Platform.OS === 'web' && typeof window !== 'undefined' && window.self !== window.top;
