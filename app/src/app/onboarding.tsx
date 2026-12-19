// 온보딩: 시작 화면 + 5단계 (주의할 상태 → 연령·안내 방식 → 복용 중인 약 → 글자 크기 → 관심 정보)
// 마이페이지 '내 정보 설정'에서 다시 열면(edit=1) 시작 화면 없이 1단계부터 보여준다.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { api } from '../api/client';
import { PILL_PHOTO_BG, imageSource } from '../api/images';
import { Mascot } from '../components/art';
import { SearchBar, Thumb, ingredientLine } from '../components/drug';
import { Icon } from '../components/Icon';
import { LogoLockup } from '../components/logo';
import { Button, ErrorBox, Row, Spinner, T } from '../components/ui';
import { useAsync } from '../hooks/useAsync';
import { AGES, CONDITIONS, FIRST_DRAFT, INTERESTS, TEXT_SCALE, TEXT_SIZES, type InfoStyle, type Profile } from '../profile';
import { useAppStore } from '../store/AppStore';
import { fonts, radius, useTheme } from '../theme/theme';

const STEPS = 5;

const STYLES: { key: InfoStyle; title: string; desc: string }[] = [
  { key: 'easy', title: '쉽게 이해하기', desc: '전문 용어를 줄이고, 핵심만 알려줘요.' },
  { key: 'detail', title: '자세히 알아보기', desc: '공식 정보를 바탕으로, 더 자세히 알려줘요.' },
];

const flip = <K,>(list: K[], key: K) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

export default function OnboardingScreen() {
  const { ready } = useAppStore();
  const { c } = useTheme();
  // 저장된 내 정보를 다 읽은 뒤에 시작해야 예전에 고른 값이 그대로 보인다
  return ready ? <Onboarding /> : <View style={{ flex: 1, backgroundColor: c.bg }} />;
}

function Onboarding() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const { profile, setProfile } = useAppStore();
  const [draft, setDraft] = useState<Profile>(() => (profile.done ? profile : FIRST_DRAFT));
  const [step, setStep] = useState(editing ? 1 : 0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [step]);

  const patch = (p: Partial<Profile>) => setDraft((d) => ({ ...d, ...p }));
  const leave = () => (editing && router.canGoBack() ? router.back() : router.replace('/'));
  const finish = () => {
    setProfile({ ...draft, done: true });
    leave();
  };
  const next = () => (step === STEPS ? finish() : setStep(step + 1));
  const back = () => (step === 1 && editing ? leave() : setStep(step - 1));

  if (step === 0)
    return (
      <Start
        onStart={() => setStep(1)}
        onSkip={() => {
          setProfile({ ...profile, done: true });
          router.replace('/');
        }}
      />
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {/* 뒤로 · 로고 · 진행 막대 */}
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 10, gap: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="이전" onPress={back} style={{ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" size={24} />
          </Pressable>
          <LogoLockup height={28} />
          <View style={{ width: 34 }} />
        </Row>
        <Row gap={12}>
          <View style={{ flex: 1, flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityLabel={`${STEPS}단계 중 ${step}단계`}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < step ? c.primary : c.surface2 }} />
            ))}
          </View>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: c.muted }}>
            {step}/{STEPS}
          </Text>
        </Row>
      </View>

      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 26, paddingBottom: 32 }}>
        <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, gap: 18 }}>
          {step === 1 && (
            <>
              <Title title="주의가 필요한 상태가 있나요?" desc="고른 상태와 관련된 공식 주의 문장을 찾아 먼저 보여드려요. 여러 개 고를 수 있어요." />
              <View style={{ gap: 10 }}>
                {CONDITIONS.map((x) => (
                  <CheckRow key={x.key} label={x.label} on={draft.conditions.includes(x.key)} onPress={() => setDraft((d) => ({ ...d, conditions: flip(d.conditions, x.key) }))} />
                ))}
                <CheckRow label="해당 없음" on={draft.conditions.length === 0} onPress={() => patch({ conditions: [] })} />
              </View>
              <Note text="건강 정보는 서버로 보내지 않고 이 기기에만 저장돼요." />
            </>
          )}

          {step === 2 && (
            <>
              <Title title="연령대" desc="연령에 맞는 의약품 정보와 주의사항을 안내해요." />
              <Row wrap gap={8}>
                {AGES.map((a) => {
                  const on = draft.age === a.key;
                  return (
                    <Pressable
                      key={a.key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      aria-checked={on}
                      onPress={() => patch({ age: on ? undefined : a.key })}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1.5, borderColor: on ? c.primaryStrong : c.line, backgroundColor: on ? c.mint : c.surface, paddingVertical: 11, paddingHorizontal: 18 }}
                    >
                      {on && <Icon name="check" size={15} color={c.primaryStrong} />}
                      <T v="body" color={on ? c.primaryStrong : c.text2} style={{ fontFamily: on ? fonts.bold : fonts.medium, fontSize: 15, lineHeight: 20 }}>
                        {a.label}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
              <View style={{ height: 6 }} />
              <Title title="정보 안내 방식" desc="의약품 정보를 어떤 방식으로 받을지 선택해요." />
              <View style={{ gap: 10 }}>
                {STYLES.map((s) => {
                  const on = draft.infoStyle === s.key;
                  return (
                    <Pressable key={s.key} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => patch({ infoStyle: s.key })} style={optionStyle(c, on)}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="bodyBold">{s.title}</T>
                        <T v="small" color={c.muted}>
                          {s.desc}
                        </T>
                      </View>
                      <Dot on={on} round />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 3 && <MedStep />}

          {step === 4 && (
            <>
              <Title title="글자 크기를 골라 주세요" desc="약 설명을 편하게 읽을 수 있는 크기로 보여드려요." />
              <View style={{ gap: 10 }}>
                {TEXT_SIZES.map((s) => {
                  const on = draft.textSize === s.key;
                  const k = TEXT_SCALE[s.key];
                  return (
                    <Pressable key={s.key} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => patch({ textSize: s.key })} style={optionStyle(c, on)}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: on ? c.primaryStrong : c.muted }}>{s.label}</Text>
                        {/* 실제로 적용될 크기 그대로 보여준다 */}
                        <Text style={{ fontFamily: fonts.medium, fontSize: Math.round(16 * k), lineHeight: Math.round(25 * k), color: c.text }}>식후 30분에 드세요</Text>
                      </View>
                      <Dot on={on} round />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 5 && (
            <>
              <Title title="관심 정보를 선택해 주세요" desc="자주 확인하고 싶은 의약품 정보를 선택하면, 더 맞춤형으로 안내해 드려요." />
              <View style={{ gap: 10 }}>
                {INTERESTS.map((x) => (
                  <CheckRow key={x.key} label={x.label} on={draft.interests.includes(x.key)} onPress={() => setDraft((d) => ({ ...d, interests: flip(d.interests, x.key) }))} />
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <Bottom>
        <Button block label={step < STEPS ? '다음' : editing ? '저장하기' : '완료'} onPress={next} />
      </Bottom>
    </View>
  );
}

/* ───────── 시작 화면 ───────── */

function Start({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 24, gap: 14 }}>
        <LogoLockup height={40} />
        <T v="h1" style={{ textAlign: 'center', marginTop: 14 }}>
          {'의약품 정보를\n더 쉽고, 더 안전하게'}
        </T>
        <T color={c.muted} style={{ textAlign: 'center' }}>
          {'공식 의약품 정보를 바탕으로\n필요한 주의사항을 쉽게 알려드려요.'}
        </T>
        <View style={{ width: 230, height: 230, marginTop: 10 }}>
          <Mascot size={230} halo="mint" />
          {/* 메디가 들고 있는 체크리스트 */}
          <View style={{ position: 'absolute', right: 8, bottom: 26, transform: [{ rotate: '7deg' }] }}>
            <Clipboard />
          </View>
        </View>
      </ScrollView>
      <Bottom>
        <Button block label="시작하기" onPress={onStart} />
        <Pressable accessibilityRole="button" onPress={onSkip} style={{ alignItems: 'center', paddingVertical: 8 }}>
          <T v="small" color={c.muted}>
            건너뛰고 둘러보기
          </T>
        </Pressable>
      </Bottom>
    </View>
  );
}

function Clipboard() {
  return (
    <Svg width={84} height={104} viewBox="0 0 84 104">
      <Rect x="2" y="8" width="80" height="94" rx="10" fill="#16875a" />
      <Rect x="9" y="17" width="66" height="78" rx="5" fill="#ffffff" />
      <Rect x="26" y="2" width="32" height="15" rx="6" fill="#bfe9d3" />
      {[30, 50, 70].map((y) => (
        <Path key={y} d={`M17 ${y + 5}l4 4 7-8`} stroke="#22a06b" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      {[30, 50, 70].map((y) => (
        <Rect key={y} x="35" y={y + 2} width="31" height="5" rx="2.5" fill="#d5e3db" />
      ))}
    </Svg>
  );
}

/* ───────── 3단계: 복용 중인 의약품 ───────── */

function MedStep() {
  const { c } = useTheme();
  const { medList } = useAppStore();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(medList.items.length === 0);
  const search = useAsync(() => api.searchDrugs(query), [query], !!query);

  return (
    <>
      <Title title="복용 중인 의약품 등록" desc="지금 복용 중인 약을 검색해서 추가해 주세요. 없으면 바로 다음으로 넘어가도 돼요." />
      {adding && <SearchBar onSearch={setQuery} onClear={() => setQuery('')} placeholder="의약품 이름을 검색해 보세요" />}
      {adding && query !== '' && (
        <View>
          {search.loading && <Spinner />}
          {search.error && <ErrorBox error={search.error} onRetry={search.retry} />}
          {search.data?.length === 0 && <T color={c.muted}>검색 결과가 없어요. 약 이름을 다시 확인해 주세요.</T>}
          {search.data?.map((d) => (
            <Row key={d.id} gap={12} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <Thumb uri={d.imageUrl} size={44} />
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{d.name}</T>
                <T v="small" color={c.muted}>
                  {ingredientLine(d)}
                </T>
              </View>
              <Button
                small
                variant={medList.has(d.id) ? 'ghost' : 'primary'}
                disabled={medList.has(d.id)}
                label={medList.has(d.id) ? '추가됨' : '추가'}
                onPress={() => {
                  medList.add(d);
                  setQuery('');
                  setAdding(false);
                }}
              />
            </Row>
          ))}
        </View>
      )}

      <T v="h3" style={{ marginTop: 4 }}>
        등록된 의약품 ({medList.items.length})
      </T>
      <View style={{ gap: 10 }}>
        {medList.items.map((d) => {
          const src = d.imageUrl ? imageSource(d.imageUrl) : undefined;
          return (
            <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.line, padding: 12 }}>
              {src ? (
                <View style={{ width: 52, height: 52, borderRadius: 14, overflow: 'hidden', backgroundColor: PILL_PHOTO_BG }}>
                  <Image source={src} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                </View>
              ) : (
                <Thumb size={52} />
              )}
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{d.name}</T>
                <T v="small" color={c.muted}>
                  {ingredientLine(d)}
                </T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${d.name} 빼기`} onPress={() => medList.remove(d.id)} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
          );
        })}
        {!adding && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.mintLine, backgroundColor: pressed ? c.mint : 'transparent', paddingVertical: 15 })}
          >
            <Icon name="plus" size={18} color={c.primaryStrong} />
            <T v="bodyBold" color={c.primaryStrong} style={{ fontSize: 15 }}>
              의약품 추가하기
            </T>
          </Pressable>
        )}
      </View>
    </>
  );
}

/* ───────── 조각 ───────── */

const optionStyle = (c: ReturnType<typeof useTheme>['c'], on: boolean) => ({
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 12,
  borderRadius: radius.md,
  borderWidth: 1.5,
  borderColor: on ? c.primaryStrong : c.line,
  backgroundColor: on ? c.mint : c.surface,
  paddingVertical: 15,
  paddingHorizontal: 18,
});

function Title({ title, desc }: { title: string; desc: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T v="h2" style={{ fontSize: 22, lineHeight: 30 }}>
        {title}
      </T>
      <T v="small" color={c.muted}>
        {desc}
      </T>
    </View>
  );
}

function Dot({ on, round = false }: { on: boolean; round?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 24, height: 24, borderRadius: round ? 12 : 7, borderWidth: on ? 0 : 1.5, borderColor: c.line, backgroundColor: on ? c.primaryStrong : c.surface, alignItems: 'center', justifyContent: 'center' }}>
      {on && <Icon name="check" size={15} color={c.onPrimary} />}
    </View>
  );
}

function CheckRow({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={optionStyle(c, on)}>
      <Dot on={on} />
      <T v="body" style={{ flex: 1, fontFamily: on ? fonts.bold : fonts.medium }}>
        {label}
      </T>
    </Pressable>
  );
}

function Note({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <Row gap={8} style={{ backgroundColor: c.surface2, borderRadius: radius.md, padding: 14 }}>
      <Icon name="shield" size={18} color={c.primaryStrong} />
      <T v="small" color={c.text2} style={{ flex: 1 }}>
        {text}
      </T>
    </Row>
  );
}

function Bottom({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.bg, paddingTop: 10, paddingBottom: insets.bottom + 16 }}>
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, gap: 6 }}>{children}</View>
    </View>
  );
}
