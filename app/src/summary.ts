// 요약 이미지에 들어갈 내용을 공식 원문에서 골라낸다.
// 원칙: 문장을 새로 쓰지 않는다. 원문을 그대로 쓰고, 긴 문장에서 뺀 부분은 '…'로 표시한다.
import type { IconName } from './components/Icon';
import { CONDITIONS, needsPrevious, type Profile } from './profile';
import type { DrugDetail } from './types';
import { toBullets } from './utils';

/** 효능 원문에 이 단어가 있으면 아이콘으로 보여준다 */
const SYMPTOMS: { pattern: RegExp; label: string; icon: IconName }[] = [
  { pattern: /발열|해열/, label: '발열', icon: 'thermometer' },
  { pattern: /두통/, label: '두통', icon: 'headache' },
  { pattern: /근육통/, label: '근육통', icon: 'muscle' },
  { pattern: /치통/, label: '치통', icon: 'tooth' },
  { pattern: /월경통|생리통/, label: '생리통', icon: 'drop' },
  { pattern: /관절통|관절염/, label: '관절', icon: 'bone' },
  { pattern: /소화불량|식욕감퇴|과식|체함/, label: '소화불량', icon: 'stomach' },
  { pattern: /기침|콧물|코막힘|가래/, label: '기침·콧물', icon: 'wind' },
];

/** 주의사항에서 먼저 찾아볼 주제 (위에 있을수록 먼저) */
const TOPICS: { label: string; pattern: RegExp }[] = [
  { label: '간 질환', pattern: CONDITIONS.find((x) => x.key === 'liver')!.pattern },
  { label: '음주', pattern: CONDITIONS.find((x) => x.key === 'alcohol')!.pattern },
  { label: '임신·수유', pattern: CONDITIONS.find((x) => x.key === 'pregnant')!.pattern },
  { label: '어린이', pattern: /소아|어린이|세\s?(미만|이하)/ },
  { label: '알레르기', pattern: CONDITIONS.find((x) => x.key === 'allergy')!.pattern },
  { label: '신장 질환', pattern: CONDITIONS.find((x) => x.key === 'kidney')!.pattern },
  { label: '위장 질환', pattern: CONDITIONS.find((x) => x.key === 'stomach')!.pattern },
];
const TOPIC_OF_CONDITION: Record<string, string> = { pregnant: '임신·수유', liver: '간 질환', kidney: '신장 질환', stomach: '위장 질환', allergy: '알레르기', alcohol: '음주' };

const MAX_CAUTIONS = 3;
const LONG = 90;

/** 긴 문장은 관련 단어가 든 부분과 문장 끝(…하지 마십시오)만 남기고 사이를 …로 줄인다 */
export function shorten(sentence: string, hit: string): string {
  if (sentence.length <= LONG) return sentence;
  const parts = sentence.split(/,\s*/);
  const at = parts.findIndex((p) => p.includes(hit));
  const last = parts.length - 1;
  if (at < 0 || last < 1) return sentence;
  const head = at > 0 ? '… ' : '';
  if (at === last) return head + parts[last];
  // 마지막 조각에서 다른 조건(예: '임신 예정인')은 빼고 '환자는 이 약을 복용하지 마십시오'만 남긴다
  const ending = parts[last].match(/(환자|사람|경우)(?!.*(환자|사람|경우)).*$/)?.[0] ?? parts[last];
  return `${head}${parts[at]} … ${ending}`;
}

export interface SummaryContent {
  symptoms: { label: string; icon: IconName }[];
  efficacy: string[];
  usage: string[];
  cautions: { label: string; text: string }[];
}

export function summarize(drug: DrugDetail, profile: Profile): SummaryContent {
  const text = (key: string) => drug.sections.find((s) => s.key === key)?.original ?? '';
  const efficacy = text('efficacy');

  // 내가 고른 상태와 관련된 주제를 앞으로
  const mine = profile.conditions.map((k) => TOPIC_OF_CONDITION[k]);
  const topics = [...TOPICS.filter((t) => mine.includes(t.label)), ...TOPICS.filter((t) => !mine.includes(t.label))];

  // 앞 문장 없이 혼자 두면 뜻이 달라지는 문장은 요약에 쓰지 않는다
  const warnings = toBullets(text('warning')).filter((w) => !needsPrevious(w));
  const used = new Set<string>();
  const cautions: SummaryContent['cautions'] = [];
  // 함께 먹는 약: 상호작용 원문의 첫 문장은 항상 넣는다
  const interaction = toBullets(text('interaction'))[0];
  const room = MAX_CAUTIONS - (interaction ? 1 : 0);
  for (const t of topics) {
    if (cautions.length >= room) break;
    for (const w of warnings) {
      const hit = used.has(w) ? undefined : w.match(t.pattern)?.[0];
      if (!hit) continue;
      used.add(w);
      cautions.push({ label: t.label, text: shorten(w, hit) });
      break;
    }
  }
  // 주제를 하나도 못 찾았으면 첫 문장이라도 보여준다
  if (cautions.length === 0 && warnings[0]) cautions.push({ label: '주의', text: warnings[0] });
  if (interaction) cautions.push({ label: '함께 먹는 약', text: interaction });

  return {
    symptoms: SYMPTOMS.filter((s) => s.pattern.test(efficacy)).slice(0, 3),
    efficacy: toBullets(efficacy),
    // 용법·용량은 연령별 기준이 섞여 있어서 줄이지 않고 원문 전체를 쓴다
    usage: toBullets(text('usage')),
    cautions,
  };
}

/** 용법 문장에서 굵게 표시할 부분: 1회 1~2정, 1일 3~4회, 1일 최대 4그램(8정), 4~6시간 … */
export const DOSE = /(1\s?회\s?[\d~∼\-.]+\s?(?:정|캡슐|포|병|mL|ml|g)씩?|1\s?일\s?(?:최대\s?)?[\d~∼\-.]+\s?(?:회|그램|g|mg|정)(?:\s?\(\d+정\))?|[\d~∼\-]+\s?시간\s?(?:이상|마다)?|만?\s?\d+\s?세\s?(?:이상|미만|이하))/g;
