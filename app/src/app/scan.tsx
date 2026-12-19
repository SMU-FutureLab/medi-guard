// 사진으로 약 찾기: 촬영(또는 앨범에서 선택) → 분석 → 결과 확인
// 사진은 긴 변 1280px JPEG로 줄여 서버에 보내고, 서버가 포장의 제품명을 읽어 DB에서 찾는다.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { USE_MOCK, api } from '../api/client';
import { DrugTags, Thumb, ingredientLine } from '../components/drug';
import { EMBEDDED } from '../embedded';
import { Icon, type IconName } from '../components/Icon';
import { Button, Card, Disclaimer, Empty, ErrorBox, PageTop, Row, Screen, SourceInfo, T } from '../components/ui';
import { useAppStore } from '../store/AppStore';
import { fonts, radius, useTheme } from '../theme/theme';
import type { DrugDetail, PhotoMatch, SectionKey } from '../types';
import { toBullets } from '../utils';

type Photo = { uri: string; width: number; height: number };
/** 분석 진행: 0 이미지 준비 중 → 1 후보 검색 중 → 2 정보 확인 중 */
type Stage =
  | { name: 'camera' }
  | { name: 'analyzing'; uri: string; step: 0 | 1 | 2 }
  | { name: 'result'; uri: string; match: PhotoMatch; drug?: DrugDetail }
  | { name: 'error'; uri: string; error: Error };

const MAX_SIDE = 1280;

async function toJpegBase64({ uri, width, height }: Photo) {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
  if (!base64) throw new Error('사진을 읽지 못했어요. 다른 사진으로 시도해 주세요.');
  return base64;
}

export default function ScanScreen() {
  const [stage, setStage] = useState<Stage>({ name: 'camera' });
  // 다시 찍거나 화면을 나간 뒤에 늦게 온 결과는 무시한다
  const run = useRef(0);

  const analyze = async (photo: Photo) => {
    const me = ++run.current;
    const set = (s: Stage) => me === run.current && setStage(s);
    const { uri } = photo;
    set({ name: 'analyzing', uri, step: 0 });
    try {
      const base64 = await toJpegBase64(photo);
      set({ name: 'analyzing', uri, step: 1 });
      const match = await api.recognizePhoto(base64);
      if (match.drugs.length === 0) return set({ name: 'result', uri, match });
      set({ name: 'analyzing', uri, step: 2 });
      const drug = await api.getDrug(match.drugs[0].id);
      set({ name: 'result', uri, match, drug });
    } catch (e) {
      set({ name: 'error', uri, error: e as Error });
    }
  };
  const retake = () => {
    run.current++;
    setStage({ name: 'camera' });
  };

  if (stage.name === 'camera') return <Camera onPhoto={analyze} />;
  if (stage.name === 'analyzing') return <Analyzing uri={stage.uri} step={stage.step} onCancel={retake} />;
  if (stage.name === 'error')
    return (
      <Screen header={<PageTop title="사진으로 검색" />}>
        <Preview uri={stage.uri} />
        <ErrorBox error={stage.error} />
        <Button block label="다시 찍기" icon="camera" onPress={retake} />
        <Button block variant="ghost" label="약 이름으로 검색하기" icon="search" href="/search" />
      </Screen>
    );
  return <Result match={stage.match} first={stage.drug} uri={stage.uri} onRetake={retake} />;
}

/* ───────── 촬영 ───────── */

function Camera({ onPhoto }: { onPhoto: (p: Photo) => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<ComponentRef<typeof CameraView>>(null);
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const shoot = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const p = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (p) onPhoto(p);
    } catch {
      setProblem('사진을 찍지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled) onPhoto(res.assets[0]);
  };

  const granted = permission?.granted;
  return (
    <View style={{ flex: 1, backgroundColor: '#0b120e' }}>
      {granted && (
        <CameraView
          ref={camera}
          facing="back"
          enableTorch={torch}
          onCameraReady={() => setReady(true)}
          onMountError={() => setProblem('카메라를 열 수 없어요. 앨범에서 사진을 골라 주세요.')}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}

      <Row style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, justifyContent: 'space-between' }}>
        <DarkButton icon="close" label="닫기" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T v="h3" color="#ffffff">
          의약품 촬영
        </T>
        <View style={{ width: 48 }} />
      </Row>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, gap: 18 }}>
        {granted ? (
          <>
            <Frame />
            <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16 }}>
              <T v="small" color="#ffffff" style={{ textAlign: 'center' }}>
                {problem || '약 이름이 보이게 포장을 맞춰 주세요'}
              </T>
            </View>
          </>
        ) : permission ? (
          <>
            <Icon name="camera" size={44} color="#ffffff" />
            <T color="#ffffff" style={{ textAlign: 'center' }}>
              {EMBEDDED ? '이 화면에서는 카메라를 쓸 수 없어요.\n아래 앨범 버튼으로 사진을 골라 주세요.' : '약 포장을 찍으려면 카메라 사용을 허용해 주세요.\n앨범에 있는 사진으로도 찾을 수 있어요.'}
            </T>
            {EMBEDDED ? null : permission.canAskAgain ? (
              <View style={{ alignItems: 'center' }}>
                <Button label="카메라 허용하기" onPress={requestPermission} />
              </View>
            ) : (
              <T v="small" color="#b9c6be" style={{ textAlign: 'center' }}>
                카메라가 막혀 있어요. 기기나 브라우저 설정에서 허용할 수 있어요.
              </T>
            )}
          </>
        ) : null}
      </View>

      <View style={{ paddingBottom: insets.bottom + 22, gap: 14, backgroundColor: 'rgba(0,0,0,0.35)', paddingTop: 18 }}>
        <Row style={{ justifyContent: 'space-around', paddingHorizontal: 24 }}>
          <DarkButton icon="image" label="앨범에서 고르기" onPress={pick} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="사진 찍기"
            disabled={!granted || !ready || busy}
            onPress={shoot}
            style={({ pressed }) => ({ width: 74, height: 74, borderRadius: 37, borderWidth: 4, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center', opacity: !granted || !ready ? 0.35 : pressed ? 0.7 : 1 })}
          >
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#ffffff' }} />
          </Pressable>
          <DarkButton icon="flash" label={torch ? '조명 끄기' : '조명 켜기'} active={torch} onPress={() => setTorch((v) => !v)} />
        </Row>
        <T v="label" color="#b9c6be" style={{ textAlign: 'center', fontFamily: fonts.regular, paddingHorizontal: 24 }}>
          {USE_MOCK ? '지금은 예시 화면이라 사진을 어디에도 보내지 않아요.' : '사진은 약 이름을 읽기 위해 AI(Gemini)로 보내고, 우리 서버에는 저장하지 않아요.'}
        </T>
      </View>
    </View>
  );
}

function DarkButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: active ? '#ffffff' : 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={22} color={active ? '#16875a' : '#ffffff'} />
    </Pressable>
  );
}

/** 네 모서리 안내선 */
function Frame() {
  const corner = (v: 'top' | 'bottom', h: 'left' | 'right') => (
    <View
      key={v + h}
      style={{
        position: 'absolute',
        width: 38,
        height: 38,
        borderColor: '#ffffff',
        [v]: 0,
        [h]: 0,
        [v === 'top' ? 'borderTopWidth' : 'borderBottomWidth']: 4,
        [h === 'left' ? 'borderLeftWidth' : 'borderRightWidth']: 4,
        [`border${v === 'top' ? 'Top' : 'Bottom'}${h === 'left' ? 'Left' : 'Right'}Radius`]: 14,
      }}
    />
  );
  return (
    <View pointerEvents="none" style={{ width: '100%', maxWidth: 360, aspectRatio: 1.15 }}>
      {corner('top', 'left')}
      {corner('top', 'right')}
      {corner('bottom', 'left')}
      {corner('bottom', 'right')}
    </View>
  );
}

/* ───────── 분석 중 ───────── */

function Preview({ uri, height = 220 }: { uri: string; height?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surface2 }}>
      <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: '100%' }} accessibilityLabel="찍은 사진" />
    </View>
  );
}

function Analyzing({ uri, step, onCancel }: { uri: string; step: number; onCancel: () => void }) {
  const { c } = useTheme();
  const items = ['사진 준비', '의약품 후보 검색', '정보 확인'];
  return (
    <Screen header={<PageTop title="사진으로 검색" />}>
      <Preview uri={uri} />
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 12 }}>
        <ActivityIndicator size="large" color={c.primary} />
        <T v="h2" style={{ marginTop: 10, textAlign: 'center' }}>
          의약품을 분석하고 있어요
        </T>
        <T color={c.muted}>잠시만 기다려 주세요.</T>
      </View>
      <Card style={{ padding: 18, gap: 14, borderRadius: radius.lg }}>
        {items.map((label, i) => {
          const done = i < step;
          const now = i === step;
          return (
            <Row key={label} gap={12}>
              <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.primaryStrong : c.surface2 }}>
                {done ? <Icon name="check" size={15} color={c.onPrimary} /> : now ? <ActivityIndicator size="small" color={c.primary} /> : null}
              </View>
              <T v={now ? 'bodyBold' : 'body'} color={done || now ? c.text : c.muted}>
                {label} {done ? '완료' : now ? '중' : ''}
              </T>
            </Row>
          );
        })}
      </Card>
      <Button block variant="ghost" label="취소" onPress={onCancel} />
    </Screen>
  );
}

/* ───────── 결과 ───────── */

const TABS: { label: string; keys: SectionKey[] }[] = [
  { label: '기본정보', keys: ['efficacy', 'usage'] },
  { label: '주의사항', keys: ['warning'] },
  { label: '상호작용', keys: ['interaction'] },
  { label: '부작용', keys: ['sideEffect'] },
];

function Result({ match, first, uri, onRetake }: { match: PhotoMatch; first?: DrugDetail; uri: string; onRetake: () => void }) {
  const { c } = useTheme();
  const { medList } = useAppStore();
  const [drug, setDrug] = useState(first);
  const [loadingId, setLoadingId] = useState('');
  const [error, setError] = useState<Error>();
  const [tab, setTab] = useState(0);
  const latest = useRef('');

  const choose = async (id: string) => {
    latest.current = id;
    setLoadingId(id);
    setError(undefined);
    try {
      const d = await api.getDrug(id);
      if (latest.current === id) setDrug(d);
    } catch (e) {
      if (latest.current === id) setError(e as Error);
    } finally {
      if (latest.current === id) setLoadingId('');
    }
  };

  if (!drug)
    return (
      <Screen header={<PageTop title="검색 결과" />}>
        <Preview uri={uri} height={180} />
        <Empty
          title={match.names.length ? `‘${match.names[0]}’을(를) 찾지 못했어요` : '사진에서 약 이름을 읽지 못했어요'}
          desc={match.names.length ? '아직 MEDI GUARD에 등록되지 않은 약일 수 있어요. 이름으로 한 번 더 검색해 보세요.' : '약 이름이 크게 보이도록 밝은 곳에서 다시 찍어 주세요.'}
        />
        <Button block label="다시 찍기" icon="camera" onPress={onRetake} />
        <Button block variant="ghost" icon="search" label="약 이름으로 검색하기" href={match.names.length ? { pathname: '/search', params: { q: match.names[0] } } : '/search'} />
      </Screen>
    );

  const added = medList.has(drug.id);
  const several = match.drugs.length > 1;
  const sections = drug.sections.filter((s) => TABS[tab].keys.includes(s.key));
  return (
    <Screen header={<PageTop title="검색 결과" />}>
      {match.example && (
        <View style={{ backgroundColor: c.warnSoft, borderRadius: radius.md, padding: 14 }}>
          <T v="small" color={c.warn}>
            예시 화면이에요. 지금은 사진을 실제로 분석하지 않고, 항상 타이레놀을 예시로 보여드려요.
          </T>
        </View>
      )}
      <Row gap={10} style={{ backgroundColor: c.mint, borderRadius: radius.md, padding: 14 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.primaryStrong, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={15} color={c.onPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="bodyBold">{several ? '비슷한 의약품을 찾았어요.' : '다음 의약품으로 확인했어요.'}</T>
          <T v="small" color={c.text2}>
            포장에 적힌 이름·함량과 같은지 꼭 확인해 주세요.
          </T>
        </View>
      </Row>

      {/* 후보가 여러 개면 직접 고른다 */}
      {several && (
        <View style={{ gap: 8 }}>
          {match.drugs.map((d) => {
            const on = (loadingId || drug.id) === d.id;
            return (
              <Pressable
                key={d.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                aria-checked={on}
                onPress={() => choose(d.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? c.primaryStrong : c.line, backgroundColor: on ? c.mint : c.surface, padding: 12 }}
              >
                <View style={{ flex: 1 }}>
                  <T v="bodyBold" style={{ fontSize: 15 }}>
                    {d.name}
                  </T>
                  <T v="small" color={c.muted}>
                    {ingredientLine(d)}
                  </T>
                </View>
                {loadingId === d.id ? <ActivityIndicator color={c.primary} /> : on ? <Icon name="check" color={c.primaryStrong} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
      {error && <ErrorBox error={error} />}

      <Card style={{ padding: 18, gap: 16, borderRadius: radius.lg, opacity: loadingId ? 0.4 : 1 }}>
        <Row gap={14}>
          <Thumb uri={drug.imageUrl} size={72} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h3">{drug.name}</T>
            <T v="small" color={c.muted}>
              {ingredientLine(drug)}
            </T>
            <DrugTags drug={drug} />
          </View>
        </Row>

        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.line }} accessibilityRole="tablist">
          {TABS.map((t, i) => {
            const on = i === tab;
            return (
              <Pressable key={t.label} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => setTab(i)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2.5, borderBottomColor: on ? c.primaryStrong : 'transparent' }}>
                <T v="label" color={on ? c.primaryStrong : c.muted} numberOfLines={1}>
                  {t.label}
                </T>
              </Pressable>
            );
          })}
        </View>

        {sections.length === 0 && <T color={c.muted}>공식 정보에 이 항목이 없어요.</T>}
        {sections.map((s) => (
          <Section key={s.key} title={s.title}>
            {toBullets(s.original).map((line, i) => (
              <T key={i} color={c.text2} style={{ fontSize: 14, lineHeight: 22 }}>
                {line}
              </T>
            ))}
          </Section>
        ))}
        <SourceInfo source={drug.source} />
      </Card>

      <Button block icon={added ? 'check' : 'plus'} label={added ? '내 의약품에 등록했어요' : '내 의약품으로 등록'} disabled={added || !!loadingId} onPress={() => medList.add(drug)} />
      <Button block variant="ghost" label="자세히 보기" href={{ pathname: '/drugs/[id]', params: { id: drug.id } }} />
      <Pressable accessibilityRole="button" onPress={onRetake} style={{ alignItems: 'center', paddingVertical: 8 }}>
        <T v="small" color={c.muted} style={{ textDecorationLine: 'underline' }}>
          이 약이 아니에요. 다시 찍을게요
        </T>
      </Pressable>
      <Disclaimer />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="bodyBold">{title}</T>
      {children}
    </View>
  );
}
