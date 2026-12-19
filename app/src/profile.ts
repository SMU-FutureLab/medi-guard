// 온보딩에서 고른 '내 정보'와, 그 정보로 공식 원문을 찾아 주는 코드.
// 안전 여부는 판단하지 않는다. 공식 원문에서 관련된 문장을 찾아 그대로 보여주기만 한다.
import type { DrugDetail, SectionKey } from './types';
import { toBullets } from './utils';

export type ConditionKey = 'pregnant' | 'liver' | 'kidney' | 'stomach' | 'allergy' | 'alcohol';
export type AgeGroup = '10' | '20' | '30' | '40' | '50';
export type InfoStyle = 'easy' | 'detail';
export type TextSize = 'normal' | 'large' | 'xlarge';

export interface Profile {
  /** 온보딩을 마쳤거나 건너뛰었으면 true */
  done: boolean;
  conditions: ConditionKey[];
  age?: AgeGroup;
  infoStyle: InfoStyle;
  textSize: TextSize;
  interests: SectionKey[];
}

/** 온보딩을 건너뛴 사람에게 적용되는 값 (기존 화면과 같은 동작) */
export const DEFAULT_PROFILE: Profile = { done: false, conditions: [], infoStyle: 'detail', textSize: 'normal', interests: ['efficacy'] };

/** 온보딩을 처음 열었을 때 미리 골라 두는 값 */
export const FIRST_DRAFT: Profile = { ...DEFAULT_PROFILE, infoStyle: 'easy', interests: ['efficacy', 'usage', 'warning'] };

export const CONDITIONS: { key: ConditionKey; label: string; pattern: RegExp }[] = [
  { key: 'pregnant', label: '임신·수유 중', pattern: /임신|임부|임산부|수유/ },
  { key: 'liver', label: '간 질환', pattern: /(?<![가-힣])(간\s?(질환|장애|손상|독성|경변|기능)|간염)/ },
  { key: 'kidney', label: '신장(콩팥) 질환', pattern: /신장|콩팥|신부전|신기능/ },
  { key: 'stomach', label: '위장 질환', pattern: /위장|궤양|십이지장/ },
  { key: 'allergy', label: '약 알레르기 경험', pattern: /과민|알레르기/ },
  { key: 'alcohol', label: '술을 자주 마셔요', pattern: /(?<![가-힣])술|음주|알코올/ },
];

export const AGES: { key: AgeGroup; label: string; pattern?: RegExp }[] = [
  { key: '10', label: '10대', pattern: /소아|청소년|어린이|세\s?(미만|이하)/ },
  { key: '20', label: '20대' },
  { key: '30', label: '30대' },
  { key: '40', label: '40대' },
  { key: '50', label: '50대 이상', pattern: /고령자|노인|노약자/ },
];

export const INTERESTS: { key: SectionKey; label: string }[] = [
  { key: 'efficacy', label: '효능·효과' },
  { key: 'usage', label: '용법·용량' },
  { key: 'warning', label: '사용상 주의사항' },
  { key: 'interaction', label: '상호작용 (함께 복용 시)' },
  { key: 'sideEffect', label: '부작용' },
];

export const TEXT_SCALE: Record<TextSize, number> = { normal: 1, large: 1.15, xlarge: 1.3 };
export const TEXT_SIZES: { key: TextSize; label: string }[] = [
  { key: 'normal', label: '보통' },
  { key: 'large', label: '크게' },
  { key: 'xlarge', label: '아주 크게' },
];

/** '이러한 사람이…'처럼 앞 문장이 있어야 뜻이 통하는 문장 */
export const needsPrevious = (line: string) => /^(이러한|이런|이 경우|이때|그러한|그런|또한|다만|단,)/.test(line);

/** 앞 문장이 필요한 문장은 앞 문장에 붙여서, 따로 떼어 놓았을 때 뜻이 달라지지 않게 한다 */
export const toWholeSentences = (text: string) =>
  toBullets(text).reduce<string[]>((out, line) => {
    if (out.length > 0 && needsPrevious(line)) out[out.length - 1] += ` ${line}`;
    else out.push(line);
    return out;
  }, []);

export interface RelatedGroup {
  label: string;
  lines: { section: string; text: string; /** 원문에서 찾은 단어 (형광펜 표시용) */ hit: string }[];
}

/** 내 정보와 관련된 단어가 들어 있는 공식 원문 문장. 고른 정보가 없으면 빈 배열 */
export function relatedSentences(drug: DrugDetail, profile: Profile): RelatedGroup[] {
  const targets: { label: string; pattern: RegExp }[] = CONDITIONS.filter((x) => profile.conditions.includes(x.key));
  const age = AGES.find((a) => a.key === profile.age);
  if (age?.pattern) targets.push({ label: age.label, pattern: age.pattern });

  return targets.map(({ label, pattern }) => ({
    label,
    lines: drug.sections
      // '어린이의 손이 닿지 않는 곳에 보관' 같은 보관 문장은 관련 정보가 아니라서 뺀다
      .filter((s) => s.key !== 'storage' && s.key !== 'efficacy')
      .flatMap((s) =>
        toWholeSentences(s.original).flatMap((text) => {
          const hit = text.match(pattern)?.[0];
          return hit ? [{ section: s.title, text, hit }] : [];
        }),
      ),
  }));
}

/** 관심 정보로 고른 항목을 앞으로 (나머지는 원래 순서 그대로) */
export function orderSections<S extends { key: SectionKey }>(sections: S[], interests: SectionKey[]): S[] {
  return [...sections.filter((s) => interests.includes(s.key)), ...sections.filter((s) => !interests.includes(s.key))];
}
