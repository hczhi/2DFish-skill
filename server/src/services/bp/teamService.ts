import type { FactCard } from './factCardService.js';
import { gatherSources, nameBacked, srcList, DOCS_RULES, TIER_LABEL, type Source, type Gathered, type ExtraSource } from './sources.js';
import { bpJson } from './llm.js';
import { bpMethod, TEAM_SLOT, TEAM_METHOD } from './prompts.js';
import { norm } from './quotes.js';
import type { Keywords } from './keywordsService.js';

// 5.10 团队竞争力评估。最危险的失败是**把同名的人的履历安到创始人头上**：「张伟，前阿里 P9」读起来是核实过的，
// 投资人会拿它当事实。所以（硬规则 3）：
//   ① 成员名单由代码从事实卡「团队」里取，模型不许加人；名字必须在 BP 原文里出现；
//   ② 每条外部印证都要引资料编号，且被引资料里必须出现这个人的名字（`nameBacked`），否则丢掉；
//   ③ 成员的核实状态由代码按留下来的印证条数定（已核实 / 部分核实 / 待外部核实），不收模型的；
//   ④ 「外部验证」这一维的等级也由代码按已核实的成员占比定。
// 这一章不打断流水线：团队页没写人名时整章 skipped 并说原因。

const MAX_MEMBERS = 5;
const MAX_TEAM_SOURCES = 12;
const MAX_TEAM_PASSAGE_CHARS = 900;
const MAX_TEAM_DOCS_CHARS = 12_000;
const ORG_MARKERS = [
  '计算机科学与工程学院', '研究生院', '数据中心', '实验室', '研究中心', '研究院', '研究所',
  '工程院', '科学院', '大学', '学院', '学会', '协会', '专委会', '委员会', '集团', '公司',
  '电信', '科技', '中心',
];
const NAME_SUFFIXES = [
  '院士', '博士后', '博士', '硕士', '教授', '研究员', '学者', '先生', '女士',
  '创始人', '联合创始人', '董事长', '副总裁', '总裁', '院长', '主任', '校长',
  '现任', '曾任', '担任', '任职', '在', '于', '的', '是', '为', '他', '她',
];
const AMBIGUOUS_PAGE = /多义词|共\s*\d+\s*个义项|更多义项|同名人物|人物消歧/;
const ANCHOR_ALIASES: Record<string, string[]> = {
  '北京大学': ['北大', 'pekinguniversity'],
  '牛津大学': ['oxforduniversity', 'universityofoxford'],
  '南洋理工大学': ['nanyangtechnologicaluniversity', 'ntu'],
  '中国工程院': ['chineseacademyofengineering'],
  '新加坡工程院': ['singaporeacademyofengineering', 'saeng'],
};

export type Level = '强' | '中' | '弱' | '待核实';
const LEVELS = new Set<Level>(['强', '中', '弱', '待核实']);

export interface TeamMember {
  name: string; role: string; bio: string;
  signals: { text: string; src: number[] }[];
  gaps: string; verifyPath: string;
  status: '已核实' | '部分核实' | '待外部核实';
}

export interface TeamDim { key: 'fmf' | 'complement' | 'external'; name: string; level: Level; evidence: string; gap: string }

export interface Team {
  skipped: string | null;
  overall: { level: Level; note: string };
  dims: TeamDim[];
  members: TeamMember[];
  advice: string[];
  /** 模型给的、但资料里没有这个人名字的印证条数（已丢掉）。 */
  droppedSignals: number;
  queries: string[];
  failedQueries: { q: string; error: string }[];
  sources: Source[];
  excludedSources: { n: number; title: string; url: string; reason: string }[];
  promptSource: 'skill' | 'default';
}

export interface TeamEvidenceSelection {
  sources: Source[];
  contents: Map<number, string>;
  docs: string;
  excludedSources: Team['excludedSources'];
}

function hasWholeName(text: string, name: string): boolean {
  if (!name || !text) return false;
  if (!/[一-龥]/.test(name)) {
    return new RegExp(`(^|[^A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^A-Za-z0-9])`, 'i').test(text);
  }
  let at = text.indexOf(name);
  while (at >= 0) {
    const after = text.slice(at + name.length);
    const next = after[0] || '';
    if (!/[\u3400-\u9fff]/.test(next) || NAME_SUFFIXES.some((suffix) => after.startsWith(suffix))) return true;
    at = text.indexOf(name, at + 1);
  }
  return false;
}

function affiliationAnchors(bio: string, name: string): string[] {
  const anchors = new Set<string>();
  const clauses = bio.replaceAll(name, '').split(/[，,、；;：:（）()\n]/);
  for (const clause of clauses) {
    const text = clause.replace(/^(?:曾任|曾担任|现任|前任|前|任职于|就职于|担任|加入|毕业于|来自|兼任)+/, '');
    for (const marker of ORG_MARKERS) {
      const end = text.indexOf(marker);
      if (end < 0) continue;
      let start = end;
      while (start > 0 && /[一-龥A-Za-z0-9&.+-]/.test(text[start - 1]) && end - start < 24) start--;
      let anchor = text.slice(start, end + marker.length)
        .replace(/^(?:曾任|曾担任|现任|前任|前|任职于|就职于|担任|加入|毕业于|来自|兼任)+/, '');
      if (anchor.length >= 4) {
        anchors.add(anchor);
        for (const prefix of ['中国', '新加坡']) {
          if (anchor.startsWith(prefix) && anchor.length - prefix.length >= 4) anchors.add(anchor.slice(prefix.length));
        }
      }
    }
    for (const acronym of text.match(/[A-Z][A-Z0-9&.-]{1,}/g) || []) anchors.add(acronym);
  }
  for (const [anchor, aliases] of Object.entries(ANCHOR_ALIASES)) {
    if (anchors.has(anchor)) for (const alias of aliases) anchors.add(alias);
  }
  return [...anchors].filter((a) => norm(a).length >= 2);
}

function matchingAnchor(member: TeamEvidenceRosterMember, passage: string): string | null {
  const normalized = norm(passage);
  return affiliationAnchors(member.bio, member.name)
    .sort((a, b) => b.length - a.length)
    .find((anchor) => normalized.includes(norm(anchor))) || null;
}

type TeamEvidenceRosterMember = { name: string; role: string; bio: string };

function boundedPassage(text: string, name: string, anchor: string): string {
  if (text.length <= MAX_TEAM_PASSAGE_CHARS) return text;
  const nameAt = text.indexOf(name);
  const anchorAt = text.toLowerCase().indexOf(anchor.toLowerCase());
  if (nameAt < 0 || anchorAt < 0) return text.slice(0, MAX_TEAM_PASSAGE_CHARS);
  const start = Math.min(nameAt, anchorAt);
  const end = Math.max(nameAt + name.length, anchorAt + anchor.length);
  if (end - start <= MAX_TEAM_PASSAGE_CHARS) {
    const from = Math.max(0, Math.min(start - 180, text.length - MAX_TEAM_PASSAGE_CHARS));
    return text.slice(from, from + MAX_TEAM_PASSAGE_CHARS);
  }
  const window = (at: number, length: number) => {
    const from = Math.max(0, at - 180);
    return text.slice(from, Math.min(text.length, at + length + 180));
  };
  const excerpt = `${window(nameAt, name.length)}\n…\n${window(anchorAt, anchor.length)}`;
  return excerpt.slice(0, MAX_TEAM_PASSAGE_CHARS);
}

/** 只让可归属到成员的短摘录进入模型；完整全文仅在本地做后置引用核验。 */
export function selectTeamEvidence(
  roster: TeamEvidenceRosterMember[],
  gathered: Pick<Gathered, 'sources' | 'contents' | 'passages'>
): TeamEvidenceSelection {
  const sources: Source[] = [];
  const contents = new Map<number, string>();
  const docs: string[] = [];
  const excludedSources: Team['excludedSources'] = [];
  let docsChars = 0;

  for (const source of gathered.sources) {
    const passage = gathered.passages.get(source.n) || '';
    const full = gathered.contents.get(source.n) || '';
    const pageContext = `${source.title}\n${passage}\n${full.slice(0, 4_000)}`;
    let reason = '';
    let matched: { member: TeamEvidenceRosterMember; anchor: string } | undefined;

    if (AMBIGUOUS_PAGE.test(pageContext)) {
      reason = '疑似同名/多义词页面';
    } else {
      for (const member of roster) {
        if (!hasWholeName(`${source.title}\n${passage}`, member.name)) continue;
        const anchor = matchingAnchor(member, passage);
        if (anchor) {
          matched = { member, anchor };
          break;
        }
      }
      if (!matched) {
        const nameHit = roster.some((member) => hasWholeName(`${source.title}\n${passage}`, member.name));
        reason = nameHit ? '姓名命中，但摘录未命中该成员的履历/机构锚点' : '摘录中未找到名单成员的完整姓名';
      }
    }

    if (!reason && matched) {
      const excerpt = boundedPassage(passage, matched.member.name, matched.anchor);
      const meta = `[${source.n}] 〔${TIER_LABEL[source.tier]}〕${source.title.slice(0, 160)}（${source.domain || '本地文件'} · ${source.published || '未标日期'}）`;
      const block = `${meta}\n${excerpt}`;
      if (sources.length >= MAX_TEAM_SOURCES) reason = `超过团队评估来源上限（${MAX_TEAM_SOURCES} 条）`;
      else if (docsChars + block.length > MAX_TEAM_DOCS_CHARS) reason = '超过团队评估资料总长度上限';
      else {
        sources.push(source);
        contents.set(source.n, full);
        docs.push(block);
        docsChars += block.length;
      }
    }

    if (reason) excludedSources.push({ n: source.n, title: source.title, url: source.url, reason });
  }

  return { sources, contents, docs: docs.join('\n\n'), excludedSources };
}

const str = (v: any) => String(v ?? '').trim();

/** 事实卡「团队」→ 成员（名字取 value 的第一段，必须是像人名的一段、且在 BP 原文里出现）。 */
export function membersOf(card: Pick<FactCard, 'sections'>, bpText: string): { name: string; role: string; bio: string }[] {
  const items = card.sections.find((s) => s.key === 'team')?.items.filter((i) => i.label !== 'missing' && i.value.trim()) || [];
  const nbp = norm(bpText);
  const out: { name: string; role: string; bio: string }[] = [];
  for (const it of items) {
    const name = it.value.split(/[，,：:（(、；;\s/|]/)[0].trim();
    const looksLikeName = /^[一-龥·]{2,5}$/.test(name) || /^[A-Za-z][A-Za-z.\- ]{1,30}$/.test(name);
    if (!looksLikeName || !nbp.includes(norm(name)) || out.some((m) => m.name === name)) continue;
    out.push({ name, role: it.field, bio: it.value });
    if (out.length >= MAX_MEMBERS) break;
  }
  return out;
}

/** 纯函数：模型输出 + 资料 → 核验过的团队评估。 */
export function buildTeam(parsed: any, roster: { name: string; role: string; bio: string }[], contents: Map<number, string>) {
  let droppedSignals = 0;
  const byName = new Map((Array.isArray(parsed?.members) ? parsed.members : []).map((m: any) => [str(m?.name), m]));
  const members: TeamMember[] = roster.map((r) => {
    const m: any = byName.get(r.name) || {};
    const signals: TeamMember['signals'] = [];
    for (const s of Array.isArray(m?.signals) ? m.signals : []) {
      const src = srcList(s?.src, contents);
      const text = str(s?.text);
      if (!text) continue;
      // 被引资料里必须出现这个人的名字：否则是同名的人、或者干脆是模型补的。
      if (!src.length || !nameBacked(r.name, src, contents)) { droppedSignals++; continue; }
      signals.push({ text, src });
    }
    return {
      name: r.name, role: r.role, bio: r.bio, signals,
      gaps: str(m?.gaps), verifyPath: str(m?.verify_path) || '前雇主公开报道 / 领英 / 专利库 / 工商任职记录',
      status: signals.length >= 2 ? '已核实' : signals.length === 1 ? '部分核实' : '待外部核实',
    };
  });
  const verified = members.filter((m) => m.status !== '待外部核实').length;
  const extLevel: Level = !members.length ? '待核实' : verified / members.length >= 0.6 ? '强' : verified > 0 ? '中' : '待核实';
  const dimRaw = (k: string) => parsed?.dims?.[k] || {};
  const lv = (v: any): Level => (LEVELS.has(v) ? v : '待核实');
  const dims: TeamDim[] = [
    { key: 'fmf', name: '创始人与赛道匹配度', level: lv(dimRaw('fmf').level), evidence: str(dimRaw('fmf').evidence), gap: str(dimRaw('fmf').gap) },
    { key: 'complement', name: '团队互补性', level: lv(dimRaw('complement').level), evidence: str(dimRaw('complement').evidence), gap: str(dimRaw('complement').gap) },
    {
      key: 'external', name: '外部验证', level: extLevel,
      evidence: `${members.length} 位核心成员中 ${verified} 位在公开资料里找到了印证（等级由系统按这个比例定）。${str(dimRaw('external').evidence)}`,
      gap: str(dimRaw('external').gap),
    },
  ];
  return {
    overall: { level: lv(parsed?.overall?.level), note: str(parsed?.overall?.note) },
    dims, members, advice: (Array.isArray(parsed?.advice) ? parsed.advice : []).map(str).filter(Boolean).slice(0, 6), droppedSignals,
  };
}

const skipped = (reason: string): Team => ({
  skipped: reason, overall: { level: '待核实', note: '' }, dims: [], members: [], advice: [], droppedSignals: 0,
  queries: [], failedQueries: [], sources: [], excludedSources: [], promptSource: 'default',
});

export async function runTeam(input: {
  card: FactCard; bpText: string; keywords?: Keywords; materials?: { exclude: Set<string>; extra: ExtraSource[] };
  filename: string; userId: string;
}): Promise<Team> {
  const roster = membersOf(input.card, input.bpText);
  if (!roster.length) return skipped('BP 的团队页里没有能认出来的人名（或事实卡没抽到团队），没法做外部核验。团队页写清每位核心成员的姓名和履历后重传。');
  const company = input.card.sections.find((s) => s.key === 'company')?.items.find((i) => i.field === '公司名称' && i.label !== 'missing')?.value || '';
  const alias = input.keywords?.aliases?.[0] || company.replace(/（.*?）|\(.*?\)|有限公司|股份|科技|集团/g, '').slice(0, 8);
  const queries = roster.flatMap((m) => [`"${m.name}" ${alias}`, `"${m.name}" ${m.role} 履历`]);
  let g;
  try {
    g = await gatherSources(queries, {
      chapter: '团队竞争力评估', focus: [...roster.map((m) => m.name), alias, '履历', '曾任', '毕业'],
      exclude: input.materials?.exclude, extra: input.materials?.extra, perQuery: 4,
    });
  } catch (e: any) {
    return { ...skipped(String(e?.message || e)), members: roster.map((r) => ({ ...r, signals: [], gaps: '', verifyPath: '', status: '待外部核实' as const })) };
  }
  const evidence = selectTeamEvidence(roster, g);
  const method = bpMethod(TEAM_SLOT, TEAM_METHOD);
  if (!evidence.sources.length) {
    return {
      ...skipped(`检索到 ${g.sources.length} 条资料，但没有来源同时匹配成员完整姓名和履历锚点，未将这些资料发送给模型。`),
      members: roster.map((r) => ({ ...r, signals: [], gaps: '公开资料尚未能与该成员的身份/履历可靠对应。', verifyPath: '核对官方简介、前雇主资料、论文或专利原文', status: '待外部核实' as const })),
      queries: g.queries, failedQueries: g.failedQueries, excludedSources: evidence.excludedSources, promptSource: method.origin,
    };
  }
  const parsed = await bpJson({
    system: `${method.text}

---
## 输出（系统规定，必须遵守）
- members 只能是下面名单里的人（name 一字不差），不要加人。
- 每条 signals 是一条外部印证（这个人做过什么、在哪任职、有什么公开成果），src 写资料编号；被引资料里必须出现这个人的名字，否则会被系统丢掉。
- dims 三个键：fmf（创始人与赛道匹配度）、complement（团队互补性）、external（外部验证）；level 只能是 强 / 中 / 弱 / 待核实。external 的等级由系统按核实比例重算。
- overall.level 同样四选一；advice 是 3-5 条可执行的核实 / 补强建议。

只输出 JSON：
{"overall":{"level":"","note":""},"dims":{"fmf":{"level":"","evidence":"","gap":""},"complement":{},"external":{}},
 "members":[{"name":"","signals":[{"text":"","src":[1]}],"gaps":"","verify_path":""}],"advice":[""]}`,
    user: `## 团队名单（来自 BP 事实卡）\n${roster.map((m) => `- ${m.name}（${m.role}）：${m.bio}`).join('\n')}\n\n## 公司\n${company}\n\n${DOCS_RULES}\n\n## 检索资料（编号即 src；均通过身份与相关性筛选）\n${evidence.docs}`,
    userId: input.userId, operation: 'team', label: '团队竞争力评估', filename: input.filename, maxTokens: 10_000,
  });
  return {
    skipped: null, ...buildTeam(parsed, roster, evidence.contents),
    queries: g.queries, failedQueries: g.failedQueries, sources: evidence.sources,
    excludedSources: evidence.excludedSources, promptSource: method.origin,
  };
}
