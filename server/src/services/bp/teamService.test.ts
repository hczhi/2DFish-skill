import { describe, expect, it } from 'vitest';
import type { Source } from './sources.js';
import { selectTeamEvidence } from './teamService.js';

const source = (n: number, title: string): Source => ({
  n, title, url: `https://example.com/${n}`, published: '', tier: 3, domain: 'example.com', stale: false,
});

describe('团队资料入模前筛选', () => {
  const roster = [{
    name: '高文',
    role: '首席战略顾问',
    bio: '高文 院士，中国工程院院士、鹏城国家实验室主任、北京大学学部主任',
  }];

  it('排除高文谦同名内容和多义词页，只保留姓名及履历锚点都匹配的资料', () => {
    const sources = [
      source(1, 'Gao Wenqian - Wikipedia'),
      source(2, '高文 - 百度百科'),
      source(3, '高文 | 北京大学'),
    ];
    const contents = new Map([
      [1, 'Gao Wenqian (simplified Chinese: 高文谦) discussed Tiananmen Square and Mao Zedong.'],
      [2, '本词条是多义词，共22个义项。高文(中国工程院院士、北京大学教授)。另有多位同名人物。'],
      [3, `高文，中国工程院院士、北京大学教授，现任鹏城国家实验室主任。${'详细履历。'.repeat(200)}`],
    ]);
    const passages = new Map(contents);

    const result = selectTeamEvidence(roster, { sources, contents, passages });

    expect(result.sources.map((s) => s.n)).toEqual([3]);
    expect(result.docs).toContain('鹏城国家实验室');
    expect(result.docs).not.toContain('Tiananmen');
    expect(result.excludedSources).toMatchObject([
      { n: 1, reason: '摘录中未找到名单成员的完整姓名' },
      { n: 2, reason: '疑似同名/多义词页面' },
    ]);
    expect(result.contents.get(3)).toContain('高文');
    expect(result.contents.get(3)).toBe(contents.get(3));
    expect(result.docs.slice(result.docs.indexOf('\n') + 1).length).toBeLessThanOrEqual(900);
    expect(result.contents.get(3)!.length).toBeGreaterThan(900);
  });

  it('姓名相同但没有任何履历机构锚点时不把资料送入模型', () => {
    const sources = [source(1, '周昕个人简介')];
    const text = '周昕，上海朗迈医疗器械科技有限公司联合创始人、首席执行官。';
    const result = selectTeamEvidence(
      [{ name: '周昕', role: '联合创始人', bio: '周昕博士，广岛大学信息工程博士，南洋理工大学博士后' }],
      { sources, contents: new Map([[1, text]]), passages: new Map([[1, text]]) }
    );

    expect(result.sources).toEqual([]);
    expect(result.excludedSources[0].reason).toContain('履历/机构锚点');
  });

  it('摘录超长时保留姓名和身份锚点，并限制模型输入长度', () => {
    const text = `高文，${'无关导航和推荐内容。'.repeat(100)}北京大学、中国工程院院士。`;
    const result = selectTeamEvidence(
      roster,
      { sources: [source(1, '高文简介')], contents: new Map([[1, text]]), passages: new Map([[1, text]]) }
    );

    expect(result.sources).toHaveLength(1);
    expect(result.contents.get(1)).toContain('高文');
    expect(result.contents.get(1)).toContain('北京大学');
    expect(result.contents.get(1)).toBe(text);
    expect(result.docs.slice(result.docs.indexOf('\n') + 1).length).toBeLessThanOrEqual(900);
  });
});
