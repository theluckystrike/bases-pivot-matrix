import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'multi-metric-pivots',
		line: 'Combine up to five aggregations (sum, avg, count, min, max) per cell with nested two-level row groupings.',
		gate: { file: 'src/modal.ts', text: 'if (wantsMultiMetric && !isPro()) { proNotice(MULTI_METRIC_PRO_LEAD); }' },
	},
	{
		id: 'conditional-heatmap',
		line: 'Normalize pivot matrices by row, column, or grand total percentage with visual heat-map intensity tiers.',
		gate: { file: 'src/modal.ts', text: 'if (wantsHeatmap && !isPro()) { proNotice(HEATMAP_PRO_LEAD); }' },
	},
	{
		id: 'large-vault-scans',
		line: 'Expand local cross-tab scans from 150 notes up to 5,000 frontmatter records in one pass.',
		gate: { file: 'src/modal.ts', text: 'if (this.plugin.settings.maxRecords > FREE_MAX_RECORDS && !isPro()) { proNotice(LARGE_SCAN_PRO_LEAD); }' },
	},
	{
		id: 'vault-csv-md-export',
		line: 'Write pivot matrix snapshots directly into your vault as Markdown tables and RFC-4180 CSV files.',
		gate: { file: 'src/main.ts', text: 'if (!isPro()) { proNotice(EXPORT_VAULT_PRO_LEAD); return; }' },
	},
];
