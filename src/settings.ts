import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import {
	FREE_MAX_RECORDS,
	PRO_MAX_RECORDS,
	type PercentMode,
	type PivotAggregation,
} from './engine';
import type BasesPivotMatrixPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface BasesPivotMatrixSettings {
	rowProperty: string;
	rowSubProperty: string;
	colProperty: string;
	valueProperty: string;
	defaultAggregation: PivotAggregation;
	percentMode: PercentMode;
	heatmap: boolean;
	scopeFolder: string;
	scopeTag: string;
	maxRecords: number;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: BasesPivotMatrixSettings = {
	rowProperty: 'category',
	rowSubProperty: '',
	colProperty: 'quarter',
	valueProperty: 'amount',
	defaultAggregation: 'sum',
	percentMode: 'none',
	heatmap: false,
	scopeFolder: '',
	scopeTag: '',
	maxRecords: FREE_MAX_RECORDS,
	exportFolder: 'Pivots',
};

const VALID_AGGS = new Set<PivotAggregation>(['sum', 'avg', 'count', 'min', 'max']);
const VALID_PCT = new Set<PercentMode>(['none', 'row', 'col', 'grand']);

function isAggregation(val: unknown): val is PivotAggregation {
	return typeof val === 'string' && VALID_AGGS.has(val as PivotAggregation);
}

function isPercentMode(val: unknown): val is PercentMode {
	return typeof val === 'string' && VALID_PCT.has(val as PercentMode);
}

export function normalizeSettings(
	raw: Partial<BasesPivotMatrixSettings> | null | undefined,
): BasesPivotMatrixSettings {
	const agg = isAggregation(raw?.defaultAggregation)
		? raw.defaultAggregation
		: DEFAULT_SETTINGS.defaultAggregation;
	const pct = isPercentMode(raw?.percentMode) ? raw.percentMode : DEFAULT_SETTINGS.percentMode;
	const rawRecords = Number(raw?.maxRecords);
	const maxRecords = Number.isFinite(rawRecords)
		? Math.max(10, Math.min(PRO_MAX_RECORDS, Math.round(rawRecords)))
		: DEFAULT_SETTINGS.maxRecords;

	return {
		rowProperty:
			typeof raw?.rowProperty === 'string' && raw.rowProperty.trim()
				? raw.rowProperty.trim()
				: DEFAULT_SETTINGS.rowProperty,
		rowSubProperty: typeof raw?.rowSubProperty === 'string' ? raw.rowSubProperty.trim() : '',
		colProperty:
			typeof raw?.colProperty === 'string' && raw.colProperty.trim()
				? raw.colProperty.trim()
				: DEFAULT_SETTINGS.colProperty,
		valueProperty:
			typeof raw?.valueProperty === 'string' && raw.valueProperty.trim()
				? raw.valueProperty.trim()
				: DEFAULT_SETTINGS.valueProperty,
		defaultAggregation: agg,
		percentMode: pct,
		heatmap: Boolean(raw?.heatmap),
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim() : '',
		maxRecords,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class BasesPivotMatrixSettingTab extends PluginSettingTab {
	private plugin: BasesPivotMatrixPlugin;

	constructor(app: App, plugin: BasesPivotMatrixPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Pivot defaults',
				items: [
					{
						name: 'Row group property',
						desc: 'Frontmatter field used for pivot table rows.',
						control: { type: 'text', key: 'rowProperty', placeholder: 'category' },
					},
					{
						name: 'Nested row sub-property',
						desc: 'Optional second-level row grouping property unlocked in Pro.',
						control: { type: 'text', key: 'rowSubProperty', placeholder: 'region' },
					},
					{
						name: 'Column group property',
						desc: 'Frontmatter field used for pivot table columns.',
						control: { type: 'text', key: 'colProperty', placeholder: 'quarter' },
					},
					{
						name: 'Numeric value property',
						desc: 'Frontmatter numeric field aggregated inside each cell.',
						control: { type: 'text', key: 'valueProperty', placeholder: 'amount' },
					},
					{
						name: 'Default aggregation',
						desc: 'Numeric rollup function applied to every cross-tab cell.',
						control: {
							type: 'dropdown',
							key: 'defaultAggregation',
							options: {
								sum: 'Sum',
								avg: 'Average',
								count: 'Count',
								min: 'Minimum',
								max: 'Maximum',
							},
						},
					},
					{
						name: 'Percentage mode',
						desc: 'Normalize cell values against row, column, or grand totals in Pro.',
						control: {
							type: 'dropdown',
							key: 'percentMode',
							options: {
								none: 'None (free)',
								row: 'Percent of row (pro)',
								col: 'Percent of column (pro)',
								grand: 'Percent of grand total (pro)',
							},
						},
					},
					{
						name: 'Heat-map cell shading',
						desc: 'Shade matrix cells by intensity tier in Pro.',
						control: { type: 'toggle', key: 'heatmap' },
					},
					{
						name: 'Scope folder',
						desc: 'Optional folder prefix to limit scanned notes.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Finance' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'revenue' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes Markdown pivot tables and CSV files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Pivots' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === 'defaultAggregation' && isAggregation(value)) {
			this.plugin.settings.defaultAggregation = value;
		} else if (key === 'percentMode' && isPercentMode(value)) {
			this.plugin.settings.percentMode = value;
		} else if (key === 'heatmap' && typeof value === 'boolean') {
			this.plugin.settings.heatmap = value;
		} else if (typeof value === 'string') {
			if (key === 'rowProperty') this.plugin.settings.rowProperty = value;
			else if (key === 'rowSubProperty') this.plugin.settings.rowSubProperty = value;
			else if (key === 'colProperty') this.plugin.settings.colProperty = value;
			else if (key === 'valueProperty') this.plugin.settings.valueProperty = value;
			else if (key === 'scopeFolder') this.plugin.settings.scopeFolder = value;
			else if (key === 'scopeTag') this.plugin.settings.scopeTag = value;
			else if (key === 'exportFolder') this.plugin.settings.exportFolder = value;
		}
		this.plugin.settings = normalizeSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}
}
