import type { ReactNode } from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme/theme';

// 선 아이콘 모음 (24x24). 웹 버전과 같은 모양.
const PATHS = {
  home: (
    <>
      <Path d="M3 10.5 12 3l9 7.5" />
      <Path d="M5 9.5V21h14V9.5" />
      <Path d="M10 21v-6h4v6" />
    </>
  ),
  search: (
    <>
      <Circle cx="11" cy="11" r="7" />
      <Path d="m20 20-3.5-3.5" />
    </>
  ),
  record: (
    <>
      <Rect x="5" y="3" width="14" height="18" rx="2" />
      <Path d="M9 8h6M9 12h6M9 16h4" />
    </>
  ),
  user: (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </>
  ),
  chevronRight: <Path d="m9 6 6 6-6 6" />,
  chevronDown: <Path d="m6 9 6 6 6-6" />,
  chevronUp: <Path d="m6 15 6-6 6 6" />,
  back: (
    <>
      <Path d="M20 12H4" />
      <Path d="m10 6-6 6 6 6" />
    </>
  ),
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  star: <Path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  clock: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  pill: (
    <>
      <Path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7l7-7Z" />
      <Path d="m7 7 7 7" />
    </>
  ),
  shield: (
    <>
      <Path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
      <Path d="m9 12 2 2 4-4" />
    </>
  ),
  alert: (
    <>
      <Path d="M12 3.5 2.5 20h19L12 3.5Z" />
      <Path d="M12 10v4M12 17h.01" />
    </>
  ),
  link: (
    <>
      <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  pulse: <Path d="M3 12h4l2-5 4 10 2-5h6" />,
  layers: (
    <>
      <Path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <Path d="m3 13 9 5 9-5" />
    </>
  ),
  sparkle: (
    <>
      <Path d="M11 4c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" />
      <Path d="M19 2.5v4M17 4.5h4" />
    </>
  ),
  file: (
    <>
      <Path d="M14 3H6v18h12V7l-4-4Z" />
      <Path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  bookmark: <Path d="M6 3h12v18l-6-4-6 4V3Z" />,
  info: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 11v6M12 7.5h.01" />
    </>
  ),
  help: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  check: <Path d="m5 12 5 5 9-10" />,
  send: <Path d="M4 12 20 4l-6 16-3-7-7-1Z" />,
  camera: (
    <>
      <Path d="M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <Circle cx="12" cy="13" r="3.5" />
    </>
  ),
  image: (
    <>
      <Rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <Circle cx="9" cy="10" r="1.6" />
      <Path d="m4 17.5 5-4 3 2.5 3.5-4 5 5" />
    </>
  ),
  flash: <Path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z" />,
  share: (
    <>
      <Path d="M12 15V3.5M8 7l4-4 4 4" />
      <Path d="M5 12v8h14v-8" />
    </>
  ),
  download: (
    <>
      <Path d="M12 3.5V15M8 11.5l4 4 4-4" />
      <Path d="M5 17v3.5h14V17" />
    </>
  ),
  print: (
    <>
      <Path d="M7 8V3.5h10V8M7 17H4V8h16v9h-3" />
      <Path d="M7 14h10v6.5H7Z" />
    </>
  ),
  text: <Path d="M3 19 8.5 5 14 19M5 14.5h7M15 19l3.2-8 3.3 8M16.2 16.2h4" />,
  // 요약 이미지용 증상 아이콘
  thermometer: (
    <>
      <Path d="M14 14V5.5a2.5 2.5 0 0 0-5 0V14a4 4 0 1 0 5 0Z" />
      <Path d="M11.5 9v8M17.5 6H20M17.5 10H20" />
    </>
  ),
  headache: (
    <>
      <Path d="M8 21v-3.5H6.5a1.5 1.5 0 0 1-1.5-1.5v-2.5L3.5 12 5 9.5A7 7 0 0 1 18.5 10c0 3-1.5 4-1.5 6v5" />
      <Path d="m12.5 6-2 3.5h3l-2 3.5" />
    </>
  ),
  muscle: <Path d="M5 4h4l1 4-2 1.5c0 2 1 3.5 2.5 4C12 11 15 10 17.5 11.5c3 2 2.5 6-.5 7.5-4 2-10 1-12-3C3.5 12.5 4 8 5 4Z" />,
  bone: <Path d="M7 9.5 14.5 17a2.5 2.5 0 1 0 3.5 1 2.5 2.5 0 1 0-1-3.5L9.5 7A2.5 2.5 0 1 0 6 6a2.5 2.5 0 1 0 1 3.5Z" />,
  tooth: <Path d="M12 6C9.5 4 5 3.5 5 8.5c0 4 1.5 5 2 9 .3 2.5 1 3.5 2 3.5 1.6 0 1-6 3-6s1.4 6 3 6c1 0 1.7-1 2-3.5.5-4 2-5 2-9C19 3.5 14.5 4 12 6Z" />,
  drop: <Path d="M12 3c4 5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2-6 6-11Z" />,
  stomach: <Path d="M10 3v4c0 2-5 2.5-5 7.5A6 6 0 0 0 11 21c3 0 4-2 6-2h2M14 3v4c0 1 1 1.5 2.5 2 2 .7 2.5 3 1.5 5-1 1.8-2.5 1.5-4 2" />,
  wind: <Path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7a2 2 0 1 1-2 2" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, color, fill }: { name: IconName; size?: number; color?: string; fill?: string }) {
  const { c } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ?? 'none'}
      stroke={color ?? c.text}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </Svg>
  );
}

/** 캡슐 일러스트 (의약품 이미지가 없을 때 쓰는 대표 이미지) */
export function PillArt({ size = 96 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <G transform="rotate(-40 60 60)">
        <Rect x="16" y="41" width="88" height="38" rx="19" fill={c.pillShell} stroke={c.pillLine} strokeWidth="2" />
        <Path d="M60 41h25a19 19 0 0 1 0 38H60Z" fill={c.primary} />
        <Path d="M60 41v38" stroke={c.pillLine} strokeWidth="2" />
        <Rect x="27" y="49" width="24" height="6" rx="3" fill={c.pillShine} />
      </G>
    </Svg>
  );
}
