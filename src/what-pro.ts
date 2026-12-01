import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { evaluateBasesPivotMatrix, type PivotFrontmatterRecord } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_RECORDS: PivotFrontmatterRecord[] = [
	{
		path: 'Finance/R1.md',
		basename: 'R1',
		folder: 'Finance',
		tags: ['revenue'],
		properties: { category: 'Cloud', region: 'EU', quarter: 'Q1', amount: 1200 },
	},
	{
		path: 'Finance/R2.md',
		basename: 'R2',
		folder: 'Finance',
		tags: ['revenue'],
		properties: { category: 'Cloud', region: 'US', quarter: 'Q1', amount: 1800 },
	},
	{
		path: 'Finance/R3.md',
		basename: 'R3',
		folder: 'Finance',
		tags: ['revenue'],
		properties: { category: 'Cloud', region: 'EU', quarter: 'Q2', amount: 2100 },
	},
	{
		path: 'Finance/R4.md',
		basename: 'R4',
		folder: 'Finance',
		tags: ['revenue'],
		properties: { category: 'Desktop', region: 'US', quarter: 'Q2', amount: 950 },
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'multi-metric-pivots': (el) => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE_RECORDS,
			rowProperty: 'category',
			rowSubProperty: 'region',
			colProperty: 'quarter',
			valueProperty: 'amount',
			aggregations: ['sum', 'avg', 'count'],
			isPro: true,
		});
		demoText(el, 'Nested row grouping with sum, avg, and count per cell.', report.markdownTable);
	},
	'conditional-heatmap': (el) => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE_RECORDS,
			rowProperty: 'category',
			colProperty: 'quarter',
			valueProperty: 'amount',
			aggregations: ['sum'],
			percentMode: 'grand',
			heatmap: true,
			isPro: true,
		});
		demoText(el, 'Grand-total percentages and heat-map tiers computed locally.', report.markdownTable);
	},
	'large-vault-scans': (el) => {
		demoText(
			el,
			'Scan up to 5,000 vault notes in a single local pass.',
			'Free limit: 150 notes | Pro limit: 5,000 notes',
		);
	},
	'vault-csv-md-export': (el) => {
		const report = evaluateBasesPivotMatrix({
			records: SAMPLE_RECORDS,
			rowProperty: 'category',
			colProperty: 'quarter',
			valueProperty: 'amount',
			aggregations: ['sum'],
			isPro: true,
		});
		demoText(el, 'RFC-4180 CSV snapshot ready for vault write-back.', report.csvContent);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
