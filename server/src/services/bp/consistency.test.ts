import { describe, it, expect } from 'vitest';
import { buildConsistency } from './consistencyService.js';

const BP = [
  '--- 第 3 页 ---',
  '公司 2024 年收入 200 万元，服务客户 20 家。',
  '--- 第 9 页 ---',
  '注：上述 200 万元为成立以来累计收入。',
].join('\n');

describe('BP 一致性交叉表', () => {
  it('一处原文核不上的「口径冲突」整条丢掉，不显示成冲突也不降成单点', () => {
    const r = buildConsistency(
      {
        items: [{
          metric: '收入', status: 'conflict', severity: '致命',
          values: [{ quote: '公司 2024 年收入 200 万元' }, { quote: '年度收入为 80 万元' }],
          impact: '',
        }],
      },
      BP
    );
    expect(r.items).toEqual([]);
    expect(r.dropped).toEqual(['收入']);
  });

  it('同一段原文抄两遍不算两处，凑不成冲突', () => {
    const q = '公司 2024 年收入 200 万元';
    const r = buildConsistency(
      { items: [{ metric: '收入', status: 'conflict', values: [{ quote: q }, { quote: `「${q}」` }] }] },
      BP
    );
    expect(r.items).toEqual([]);
  });

  it('两处都核得上的冲突保留，页码由代码算', () => {
    const r = buildConsistency(
      {
        items: [{
          metric: '收入', status: 'conflict', severity: '致命',
          values: [{ quote: '公司 2024 年收入 200 万元', page: 1 }, { quote: '200 万元为成立以来累计收入' }],
        }],
      },
      BP
    );
    expect(r.items[0].values.map((v) => v.page)).toEqual([3, 9]);
  });

  it('只保留有优先级的发现，并在服务端限制条数和字段长度', () => {
    const conflicts = Array.from({ length: 15 }, (_, i) => ({
      metric: `指标${i}-${'x'.repeat(45)}`,
      status: 'conflict',
      severity: i === 14 ? '致命' : '可选',
      values: [
        { quote: `冲突${i}原文A 数值100万元` },
        { quote: `冲突${i}原文B 数值200万元` },
        { quote: `冲突${i}原文C 数值300万元` },
      ],
      impact: '影响说明'.repeat(40),
    }));
    const singles = Array.from({ length: 7 }, (_, i) => ({
      metric: `单点指标${i}`,
      status: 'single',
      values: [{ quote: `单点${i}唯一披露 数值${i}万元` }],
      impact: '关键单点说明',
    }));
    const allQuotes = [
      ...conflicts.flatMap((x) => x.values.map((v) => v.quote)),
      ...singles.flatMap((x) => x.values.map((v) => v.quote)),
      '前后完全一致 数值100万元',
    ];
    const r = buildConsistency({
      items: [...conflicts, ...singles, {
        metric: '一致项',
        status: 'consistent',
        values: [{ quote: '前后完全一致 数值100万元' }, { quote: '前后完全一致 数值100万元' }],
      }],
    }, allQuotes.join('\n'));

    expect(r.items).toHaveLength(17);
    expect(r.counts).toEqual({ conflict: 12, consistent: 0, single: 5 });
    expect(r.omitted).toBe(5);
    expect(r.items[0].severity).toBe('致命');
    expect(r.items.every((x) => x.values.length <= 2)).toBe(true);
    expect(r.items.every((x) => x.metric.length <= 40 && x.impact.length <= 120)).toBe(true);
    expect(r.items.flatMap((x) => x.values).every((v) => v.quote.length <= 60)).toBe(true);
  });

  it('拒绝超过引文长度上限的证据，不把它当成已核验发现', () => {
    const quote = '这是一个超过六十个字符的引用'.repeat(6);
    const r = buildConsistency({
      items: [{
        metric: '收入',
        status: 'single',
        values: [{ quote }],
      }],
    }, quote);

    expect(r.items).toEqual([]);
    expect(r.dropped).toEqual(['收入']);
  });
});
