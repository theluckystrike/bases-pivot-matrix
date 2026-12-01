import { describe, expect, it } from 'vitest';
import {
	FREE_MAX_RECORDS,
	evaluateBasesPivotMatrix,
	parseBasePivotYaml,
	type PivotFrontmatterRecord,
} from '../src/engine';

const SAMPLE: PivotFrontmatterRecord[] = [
	{
		path: 'Finance/R1.md',
		basename: 'R1',
		folder: 'Finance',
		tags: ['revenue', 'q1'],
		properties: { category: 'Cloud', region: 'EU', quarter: 'Q1', amount: 1200 },
	},
	{
		path: 'Finance/R2.md',
		basename: 'R2',
		folder: 'Finance',
		tags: ['revenue', 'q1'],
		properties: { category: 'Cloud', region: 'US', quarter: 'Q1', amount: 1800 },
	},
	{
		path: 'Finance/R3.md',
		basename: 'R3',
		folder: 'Finance',
		tags: ['revenue', 'q2'],
		properties: { category: 'Cloud', region: 'EU', quarter: 'Q2', amount: 2100 },
	},
	{
		path: 'Finance/R4.md',
		basename: 'R4',
		folder: 'Finance',
		tags: ['revenue', 'q2'],
		properties: { category: 'Desktop', region: 'US', quarter: 'Q2', amount: 900 },
	},
	{
		path: 'Finance/R5.md',
		basename: 'R5',
		folder: 'Finance',
		tags: ['revenue', 'q1'],
		properties: { category: 'Desktop', region: 'EU', quarter: 'Q1', amount: 600 },
	},
	{
		path: 'Archive/Old.md',
		basename: 'Old',
		folder: 'Archive',
		tags: ['legacy'],
		properties: { category: 'Legacy', region: 'US', quarter: 'Q1', amount: 50 },
	},
];

describe('parseBasePivotYaml', () => {
	it('parses folder, tag, numeric filters, and pivot bindings', () => {
		const yaml = [
			'filters:',
			'  - file.inFolder("Finance")',
			'  - file.hasTag("revenue")',
			'  - amount >= 1000',
			'views:',
			'  - name: Big Deals',
			'    rowProperty: category',
			'    rowSubProperty: region',
			'    colProperty: quarter',
			'    valueProperty: amount',
			'    aggregations: [sum, avg]',
		].join('\n');
		const parsed = parseBasePivotYaml(yaml);
		expect(parsed.viewName).toBe('Big Deals');
		expect(parsed.rowProperty).toBe('category');
		expect(parsed.rowSubProperty).toBe('region');
		expect(parsed.colProperty).toBe('quarter');
		expect(parsed.valueProperty).toBe('amount');
		expect(parsed.aggregations).toEqual(['sum', 'avg']);
		expect(parsed.filters).toHaveLength(3);
	});

	it('returns safe defaults on empty YAML', () => {
		const parsed = parseBasePivotYaml('');
		expect(parsed.viewName).toBe('Pivot Matrix');
		expect(parsed.filters).toEqual([]);
	});
});

describe('evaluateBasesPivotMatrix', () => {
	it('computes basic cross-tab sum with row, column, and grand totals in Free mode', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			rowProperty: 'category',
			colProperty: 'quarter',
			valueProperty: 'amount',
			aggregations: ['sum'],
			isPro: false,
		});
		expect(report.matchedRecords).toBe(5);
		expect(report.rowKeys).toEqual(['Cloud', 'Desktop']);
		expect(report.colKeys).toEqual(['Q1', 'Q2']);
		expect(report.grandTotal.sum).toBe(6600);
		expect(report.colTotals.Q1?.sum).toBe(3600);
		expect(report.colTotals.Q2?.sum).toBe(3000);
		const cloud = report.rows.find((r) => r.rowKey === 'Cloud');
		expect(cloud?.cells.Q1?.sum).toBe(3000);
		expect(cloud?.cells.Q2?.sum).toBe(2100);
		expect(cloud?.total.sum).toBe(5100);
	});

	it('computes avg, count, min, and max individually in Free mode', () => {
		const avgReport = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			aggregations: ['avg'],
			isPro: false,
		});
		expect(avgReport.grandTotal.avg).toBe(1320);

		const minReport = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			aggregations: ['min'],
			isPro: false,
		});
		expect(minReport.grandTotal.min).toBe(600);

		const maxReport = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			aggregations: ['max'],
			isPro: false,
		});
		expect(maxReport.grandTotal.max).toBe(2100);

		const countReport = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			aggregations: ['count'],
			isPro: false,
		});
		expect(countReport.grandTotal.count).toBe(5);
	});

	it('applies .base YAML filters including numeric comparisons', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			baseYaml: 'filters:\n  - file.inFolder("Finance")\n  - amount >= 1000\nviews:\n  - name: High Value',
			isPro: false,
		});
		expect(report.viewName).toBe('High Value');
		expect(report.matchedRecords).toBe(3);
		expect(report.grandTotal.sum).toBe(5100);
	});

	it('clamps multi-metric, nested rows, heatmap, percentMode, and maxRecords in Free mode', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			rowSubProperty: 'region',
			aggregations: ['sum', 'avg', 'max'],
			percentMode: 'grand',
			heatmap: true,
			maxRecords: 500,
			isPro: false,
		});
		expect(report.effectiveAggregations).toEqual(['sum']);
		expect(report.rowSubProperty).toBe('');
		expect(report.effectivePercentMode).toBe('none');
		expect(report.heatmapEnabled).toBe(false);
		expect(report.lockedFeatures).toEqual([
			'multi-metric-pivots',
			'conditional-heatmap',
			'large-vault-scans',
		]);
	});

	it('caps scanned records at FREE_MAX_RECORDS in Free mode', () => {
		const many: PivotFrontmatterRecord[] = Array.from({ length: 180 }, (_, i) => ({
			path: `Notes/N${i}.md`,
			basename: `N${i}`,
			folder: 'Notes',
			tags: [],
			properties: { category: i % 2 === 0 ? 'A' : 'B', quarter: 'Q1', amount: 10 },
		}));
		const freeRep = evaluateBasesPivotMatrix({ records: many, maxRecords: 500, isPro: false });
		expect(freeRep.scannedRecords).toBe(FREE_MAX_RECORDS);
		expect(freeRep.recordsCapped).toBe(true);

		const proRep = evaluateBasesPivotMatrix({ records: many, maxRecords: 500, isPro: true });
		expect(proRep.scannedRecords).toBe(180);
		expect(proRep.recordsCapped).toBe(false);
	});

	it('supports nested two-level rows and all 5 aggregations in Pro mode', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			rowProperty: 'category',
			rowSubProperty: 'region',
			colProperty: 'quarter',
			valueProperty: 'amount',
			aggregations: ['sum', 'avg', 'count', 'min', 'max'],
			isPro: true,
		});
		expect(report.effectiveAggregations).toEqual(['sum', 'avg', 'count', 'min', 'max']);
		expect(report.rowKeys).toEqual(['Cloud / EU', 'Cloud / US', 'Desktop / EU', 'Desktop / US']);
		const cloudEu = report.rows.find((r) => r.rowKey === 'Cloud / EU');
		expect(cloudEu?.total.sum).toBe(3300);
		expect(cloudEu?.total.avg).toBe(1650);
		expect(cloudEu?.total.count).toBe(2);
		expect(cloudEu?.total.min).toBe(1200);
		expect(cloudEu?.total.max).toBe(2100);
		expect(cloudEu?.total.display).toContain('sum:3300');
		expect(cloudEu?.total.display).toContain('max:2100');
	});

	it('computes row, col, and grand percentages plus heat-map tiers in Pro mode', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			aggregations: ['sum'],
			percentMode: 'grand',
			heatmap: true,
			isPro: true,
		});
		expect(report.heatmapEnabled).toBe(true);
		expect(report.effectivePercentMode).toBe('grand');
		const cloud = report.rows.find((r) => r.rowKey === 'Cloud');
		expect(cloud?.cells.Q1?.pctOfGrand).toBe(45.45);
		expect(cloud?.cells.Q1?.heatLevel).toBe('peak');
		expect(cloud?.cells.Q1?.display).toBe('3000 (45.45%)');
		const desktop = report.rows.find((r) => r.rowKey === 'Desktop');
		expect(desktop?.cells.Q1?.heatLevel).toBe('low');
	});

	it('computes row and col percentage modes accurately in Pro mode', () => {
		const rowPct = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			percentMode: 'row',
			isPro: true,
		});
		const cloud = rowPct.rows.find((r) => r.rowKey === 'Cloud');
		expect(cloud?.cells.Q1?.pctOfRow).toBe(58.82);

		const colPct = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeFolder: 'Finance',
			percentMode: 'col',
			isPro: true,
		});
		const cloudCol = colPct.rows.find((r) => r.rowKey === 'Cloud');
		expect(cloudCol?.cells.Q1?.pctOfCol).toBe(83.33);
	});

	it('filters by scopeTag case-insensitively with or without leading hash', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			scopeTag: '#Q2',
			isPro: false,
		});
		expect(report.matchedRecords).toBe(2);
		expect(report.grandTotal.sum).toBe(3000);
	});

	it('parses currency-formatted numeric strings safely', () => {
		const report = evaluateBasesPivotMatrix({
			records: [
				{
					path: 'A.md',
					basename: 'A',
					folder: '',
					tags: [],
					properties: { category: 'Ads', quarter: 'Q1', amount: '$1250.50' },
				},
				{
					path: 'B.md',
					basename: 'B',
					folder: '',
					tags: [],
					properties: { category: 'Ads', quarter: 'Q1', amount: '249.50' },
				},
			],
		});
		expect(report.grandTotal.sum).toBe(1500);
		expect(report.grandTotal.avg).toBe(750);
	});

	it('escapes commas and quotes cleanly in RFC-4180 CSV export', () => {
		const report = evaluateBasesPivotMatrix({
			records: [
				{
					path: 'A.md',
					basename: 'A',
					folder: '',
					tags: [],
					properties: { category: 'Ops, "Core"', quarter: 'Q1', amount: 400 },
				},
			],
		});
		expect(report.csvContent).toContain('"Ops, ""Core""",400,400');
		expect(report.markdownTable).toContain('| Ops, "Core" | 400 | 400 |');
	});

	it('handles empty records and non-numeric values without NaN', () => {
		const emptyRep = evaluateBasesPivotMatrix({ records: [] });
		expect(emptyRep.rows).toEqual([]);
		expect(emptyRep.grandTotal.sum).toBe(0);
		expect(emptyRep.grandTotal.avg).toBe(0);
		expect(Number.isNaN(emptyRep.grandTotal.avg)).toBe(false);

		const badValRep = evaluateBasesPivotMatrix({
			records: [
				{
					path: 'X.md',
					basename: 'X',
					folder: '',
					tags: [],
					properties: { amount: 'not-a-number' },
				},
			],
		});
		expect(badValRep.rowKeys).toEqual(['(none)']);
		expect(badValRep.colKeys).toEqual(['(none)']);
		expect(badValRep.grandTotal.count).toBe(1);
		expect(badValRep.grandTotal.sum).toBe(0);
	});

	it('filters equality and comparison rules in .base YAML', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			baseYaml: 'filters:\n  - category == Cloud\n  - amount < 2000',
			isPro: false,
		});
		expect(report.matchedRecords).toBe(2);
		expect(report.grandTotal.sum).toBe(3000);
	});

	it('sanitizes exportBasename from viewName', () => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE,
			baseYaml: 'views:\n  - name: Q4 Revenue & Ops!',
		});
		expect(report.exportBasename).toBe('q4-revenue-ops');
	});
});
