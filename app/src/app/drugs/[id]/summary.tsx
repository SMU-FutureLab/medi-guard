// 요약 이미지: 공식 정보를 정해진 틀에 넣어 한 장으로 만든다. 가족에게 보내거나 인쇄해서 붙여 두는 용도.
// 글자와 아이콘은 앱이 직접 그린다 (AI 그림이 아니라서 글자가 틀리지 않는다).
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Platform, Text, View, type TextStyle } from 'react-native';
import { api } from '../../../api/client';
import { PILL_PHOTO_BG, imageSource } from '../../../api/images';
import { ingredientLine } from '../../../components/drug';
import { Icon, PillArt, type IconName } from '../../../components/Icon';
import { LogoLockup } from '../../../components/logo';
import { Button, ErrorBox, PageTop, Row, Screen, Spinner, T } from '../../../components/ui';
import { useAsync } from '../../../hooks/useAsync';
import { useAppStore } from '../../../store/AppStore';
import { EXPORT_ACTIONS, exportPoster, type ExportAction } from '../../../summaryExport';
import { DOSE, summarize } from '../../../summary';
import { fonts, shadow, useTheme } from '../../../theme/theme';
import type { DrugDetail } from '../../../types';
import { wrapName } from '../../../utils';

// 인쇄용이라 다크 모드·글자 크기 설정과 상관없이 항상 같은 색과 크기로 그린다
const INK = '#17211c';
const SUB = '#4b5a52';
const TONE = {
  green: { bg: '#e8f7ef', fg: '#12734a' },
  blue: { bg: '#e8f1fd', fg: '#1d5fb8' },
  red: { bg: '#fdeceb', fg: '#c23a2c' },
} as const;

const ACTIONS: Record<ExportAction, { label: string; icon: IconName }> = {
  save: { label: '이미지 저장', icon: 'download' },
  share: { label: '공유하기', icon: 'share' },
  print: { label: '인쇄하기', icon: 'print' },
};

export default function SummaryScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const drug = useAsync(() => api.getDrug(id), [id]);
  const poster = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  /** 파일로 저장할 수 없는 환경에서 화면에 띄우는 완성 이미지 */
  const [image, setImage] = useState<string>();

  const run = async (action: ExportAction) => {
    if (!drug.data || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const made = await exportPoster(poster, action, `${drug.data.name.replace(/[\\/:*?"<>|]/g, '')} 요약`);
      setImage(made);
    } catch {
      setError(new Error('이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<PageTop title="요약 이미지" />}>
      {drug.loading && <Spinner label="요약 이미지를 만들고 있어요…" />}
      {drug.error && <ErrorBox error={drug.error} onRetry={drug.retry} />}
      {drug.data && (
        <>
          <T v="small" color={c.muted}>
            가족에게 보내거나, 인쇄해서 냉장고에 붙여 두세요.
          </T>
          <View style={[{ width: '100%', maxWidth: 460, alignSelf: 'center', borderRadius: 24 }, shadow(c)]}>
            <View ref={poster} collapsable={false} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#ffffff' }}>
              <Poster drug={drug.data} />
            </View>
          </View>
          {error && <ErrorBox error={error} />}
          {image && (
            <View style={{ gap: 10, alignItems: 'center', backgroundColor: c.mint, borderRadius: 24, padding: 16 }}>
              <T v="bodyBold" style={{ textAlign: 'center' }}>
                {'이미지가 완성됐어요.\n길게 누르거나 마우스 오른쪽 버튼을 눌러 저장하세요.'}
              </T>
              <Image source={{ uri: image }} resizeMode="contain" accessibilityLabel="완성된 요약 이미지" style={{ width: '100%', height: 520 }} />
            </View>
          )}
          <View style={{ gap: 10 }}>
            {EXPORT_ACTIONS.map((a, i) => (
              <Button
                key={a}
                block
                variant={i === 0 ? 'primary' : 'ghost'}
                icon={ACTIONS[a].icon}
                label={busy && i === 0 ? '이미지를 만들고 있어요…' : Platform.OS !== 'web' ? '저장·공유·인쇄하기' : ACTIONS[a].label}
                disabled={busy}
                onPress={() => run(a)}
              />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

function P({ children, size = 14, bold, color = INK, style }: { children: ReactNode; size?: number; bold?: boolean; color?: string; style?: TextStyle }) {
  return (
    <Text lineBreakStrategyIOS="hangul-word" style={[{ fontFamily: bold ? fonts.bold : fonts.medium, fontSize: size, lineHeight: Math.round(size * 1.5), color }, style]}>
      {children}
    </Text>
  );
}

function Poster({ drug }: { drug: DrugDetail }) {
  const { profile } = useAppStore();
  const s = summarize(drug, profile);
  const photo = drug.images?.find((i) => i.kind === 'package') ?? drug.images?.[0];
  const src = photo ? imageSource(photo.url) : drug.imageUrl ? imageSource(drug.imageUrl) : undefined;
  const date = new Date(drug.source.retrievedAt).toLocaleDateString('ko-KR');

  return (
    <View>
      <View style={{ backgroundColor: '#16875a', padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <P size={22} bold color="#ffffff" style={{ lineHeight: 30 }}>
            {wrapName(drug.name)}
          </P>
          <P size={14} color="#d9f2e5">
            {ingredientLine(drug)}
          </P>
        </View>
        <View style={{ width: 112, height: 88, borderRadius: 14, overflow: 'hidden', backgroundColor: src ? (photo?.kind === 'package' ? '#ffffff' : PILL_PHOTO_BG) : '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
          {src ? <Image source={src} resizeMode="contain" style={{ width: '100%', height: '100%' }} /> : <PillArt size={70} />}
        </View>
      </View>

      <View style={{ padding: 14, gap: 12 }}>
        {s.efficacy.length > 0 && (
          <Block tone="green" icon="shield" title="효능·효과">
            {s.symptoms.length > 0 && (
              <Row gap={8} style={{ alignItems: 'stretch' }}>
                {s.symptoms.map((x) => (
                  <View key={x.label} style={{ flex: 1, alignItems: 'center', gap: 6, backgroundColor: '#ffffff', borderRadius: 14, paddingVertical: 12 }}>
                    <Icon name={x.icon} size={32} color={TONE.green.fg} />
                    <P size={14} bold>
                      {x.label}
                    </P>
                  </View>
                ))}
              </Row>
            )}
            {s.efficacy.map((line) => (
              <P key={line} size={13} color={SUB}>
                {line}
              </P>
            ))}
          </Block>
        )}

        {s.usage.length > 0 && (
          <Block tone="blue" icon="clock" title="복용법">
            {s.usage.map((line) => (
              <Bullet key={line} color={TONE.blue.fg}>
                {line.split(DOSE).map((part, i) =>
                  // split에 괄호 묶음을 쓰면 홀수 번째가 찾은 부분이다
                  i % 2 ? (
                    <Text key={i} style={{ fontFamily: fonts.bold, color: TONE.blue.fg }}>
                      {part}
                    </Text>
                  ) : (
                    part
                  ),
                )}
              </Bullet>
            ))}
          </Block>
        )}

        {s.cautions.length > 0 && (
          <Block tone="red" icon="alert" title="주의사항">
            {s.cautions.map((x) => (
              <View key={x.label} style={{ gap: 1 }}>
                <P size={14} bold color={TONE.red.fg}>
                  {x.label}
                </P>
                <P>{x.text}</P>
              </View>
            ))}
            <P size={12} color={SUB}>
              일부만 골라 담았어요. 전체 주의사항은 앱이나 제품 설명서에서 확인하세요.
            </P>
          </Block>
        )}

        <View style={{ gap: 6, paddingHorizontal: 4, paddingBottom: 4 }}>
          <P size={12} bold>
            복용 전 의사·약사와 상담하세요. 안전 여부를 판단한 자료가 아니에요.
          </P>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }} gap={12}>
            <P size={11} color={SUB} style={{ flex: 1 }}>
              {`출처: ${drug.source.name}\n${date} 조회`}
            </P>
            <LogoLockup height={20} onWhite />
          </Row>
        </View>
      </View>
    </View>
  );
}

function Block({ tone, icon, title, children }: { tone: keyof typeof TONE; icon: IconName; title: string; children: ReactNode }) {
  const t = TONE[tone];
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: 18, padding: 16, gap: 10 }}>
      <Row gap={8}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.fg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={16} color="#ffffff" />
        </View>
        <P size={17} bold color={t.fg}>
          {title}
        </P>
      </Row>
      {children}
    </View>
  );
}

function Bullet({ children, color }: { children: ReactNode; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: 8 }} />
      <P style={{ flex: 1 }}>{children}</P>
    </View>
  );
}
