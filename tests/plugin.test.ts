import { describe, expect, it } from 'vitest';
import { App } from 'obsidian';
import BasesPivotMatrixPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import { isPro } from '../src/pro';
import manifest from '../manifest.json';

describe('BasesPivotMatrixPlugin lifecycle', () => {
	it('normalizes settings safely within bounds', () => {
		expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		const normalized = normalizeSettings({
			rowProperty: '  dept  ',
			rowSubProperty: '  region  ',
			colProperty: '  month  ',
			valueProperty: '  cost  ',
			defaultAggregation: 'avg',
			percentMode: 'grand',
			heatmap: true,
			maxRecords: 99999,
			exportFolder: '  Reports/Pivots  ',
		});
		expect(normalized.rowProperty).toBe('dept');
		expect(normalized.rowSubProperty).toBe('region');
		expect(normalized.colProperty).toBe('month');
		expect(normalized.valueProperty).toBe('cost');
		expect(normalized.defaultAggregation).toBe('avg');
		expect(normalized.percentMode).toBe('grand');
		expect(normalized.heatmap).toBe(true);
		expect(normalized.maxRecords).toBe(5000);
		expect(normalized.exportFolder).toBe('Reports/Pivots');
	});

	it('loads and unloads cleanly with Free Pro state', async () => {
		const app = new App();
		const plugin = new BasesPivotMatrixPlugin(app, manifest);
		await plugin.onload();
		expect(plugin.pro).not.toBeNull();
		expect(isPro()).toBe(false);
		expect(plugin.settings.defaultAggregation).toBe('sum');
		plugin.onunload();
		expect(plugin.pro).toBeNull();
		expect(plugin.openModals.size).toBe(0);
	});

	it('evaluates current vault without throwing on empty vault', async () => {
		const app = new App();
		const plugin = new BasesPivotMatrixPlugin(app, manifest);
		await plugin.onload();
		const report = plugin.evaluateCurrentVault();
		expect(report.scannedRecords).toBe(0);
		expect(report.grandTotal.sum).toBe(0);
		plugin.onunload();
	});
});
