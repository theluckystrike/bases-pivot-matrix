import { Modal, Notice, type App } from 'obsidian';
import {
	ALL_AGGREGATIONS,
	FREE_MAX_RECORDS,
	evaluateBasesPivotMatrix,
	type PercentMode,
	type PivotAggregation,
	type PivotMatrixReport,
} from './engine';
import type BasesPivotMatrixPlugin from './main';
import {
	HEATMAP_PRO_LEAD,
	LARGE_SCAN_PRO_LEAD,
	MULTI_METRIC_PRO_LEAD,
	isPro,
	proNotice,
} from './pro';

export function renderPivotTableElement(container: HTMLElement, report: PivotMatrixReport): void {
	if (report.rows.length === 0) {
		container.createDiv({
			cls: 'bpm-empty',
			text: 'No matching notes found for the current pivot scope.',
		});
		return;
	}
	const wrap = container.createDiv({ cls: 'bpm-table-wrap' });
	const table = wrap.createEl('table', { cls: 'bpm-table' });
	const thead = table.createEl('thead');
	const headRow = thead.createEl('tr');
	const rowHeader = report.rowSubProperty
		? `${report.rowProperty} / ${report.rowSubProperty}`
		: report.rowProperty;
	headRow.createEl('th', { text: rowHeader });
	for (const ck of report.colKeys) {
		headRow.createEl('th', { text: ck });
	}
	headRow.createEl('th', { text: 'Total' });

	const tbody = table.createEl('tbody');
	for (const row of report.rows) {
		const tr = tbody.createEl('tr');
		tr.createEl('td', { cls: 'bpm-row-label', text: row.rowKey });
		for (const ck of report.colKeys) {
			const cell = row.cells[ck];
			const heatCls = cell && cell.heatLevel !== 'none' ? `bpm-heat-${cell.heatLevel}` : '';
			tr.createEl('td', {
				cls: heatCls ? `bpm-num ${heatCls}` : 'bpm-num',
				text: cell ? cell.display : '0',
			});
		}
		tr.createEl('td', { cls: 'bpm-num bpm-total-cell', text: row.total.display });
	}

	const tfoot = table.createEl('tfoot');
	const footRow = tfoot.createEl('tr');
	footRow.createEl('th', { text: 'Grand total' });
	for (const ck of report.colKeys) {
		footRow.createEl('th', {
			cls: 'bpm-num',
			text: report.colTotals[ck]?.display ?? '0',
		});
	}
	footRow.createEl('th', { cls: 'bpm-num', text: report.grandTotal.display });
}

export class BasesPivotMatrixModal extends Modal {
	private plugin: BasesPivotMatrixPlugin;
	private baseYaml: string;
	private rowProperty: string;
	private rowSubProperty: string;
	private colProperty: string;
	private valueProperty: string;
	private selectedAggs: Set<PivotAggregation>;
	private percentMode: PercentMode;
	private heatmap: boolean;
	private resultsEl: HTMLElement | null = null;
	private lastReport: PivotMatrixReport | null = null;

	constructor(app: App, plugin: BasesPivotMatrixPlugin, baseYaml = '') {
		super(app);
		this.plugin = plugin;
		this.baseYaml = baseYaml;
		this.rowProperty = plugin.settings.rowProperty;
		this.rowSubProperty = plugin.settings.rowSubProperty;
		this.colProperty = plugin.settings.colProperty;
		this.valueProperty = plugin.settings.valueProperty;
		this.selectedAggs = new Set([plugin.settings.defaultAggregation]);
		this.percentMode = plugin.settings.percentMode;
		this.heatmap = plugin.settings.heatmap;
	}

	onOpen(): void {
		this.plugin.trackModal(this);
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('bpm-modal');
		contentEl.createEl('h2', { text: 'Bases pivot matrix workbench' });

		const controls = contentEl.createDiv({ cls: 'bpm-controls' });
		this.addTextField(controls, 'Row property', this.rowProperty, (val) => {
			this.rowProperty = val;
			this.refresh();
		});
		this.addTextField(controls, 'Nested row sub-property (Pro)', this.rowSubProperty, (val) => {
			this.rowSubProperty = val;
			const wantsMultiMetric = this.selectedAggs.size > 1 || Boolean(this.rowSubProperty.trim());
			if (wantsMultiMetric && !isPro()) { proNotice(MULTI_METRIC_PRO_LEAD); }
			this.refresh();
		});
		this.addTextField(controls, 'Column property', this.colProperty, (val) => {
			this.colProperty = val;
			this.refresh();
		});
		this.addTextField(controls, 'Value property', this.valueProperty, (val) => {
			this.valueProperty = val;
			this.refresh();
		});

		const aggRow = contentEl.createDiv({ cls: 'bpm-agg-bar' });
		aggRow.createSpan({ cls: 'bpm-label', text: 'Aggregations' });
		for (const agg of ALL_AGGREGATIONS) {
			const btn = aggRow.createEl('button', {
				text: agg,
				cls: this.selectedAggs.has(agg) ? 'bpm-pill is-active' : 'bpm-pill',
			});
			btn.addEventListener('click', () => {
				if (this.selectedAggs.has(agg)) {
					if (this.selectedAggs.size > 1) this.selectedAggs.delete(agg);
				} else {
					this.selectedAggs.add(agg);
				}
				const wantsMultiMetric = this.selectedAggs.size > 1 || Boolean(this.rowSubProperty.trim());
				if (wantsMultiMetric && !isPro()) { proNotice(MULTI_METRIC_PRO_LEAD); }
				btn.toggleClass('is-active', this.selectedAggs.has(agg));
				this.refresh();
			});
		}

		const actions = contentEl.createDiv({ cls: 'bpm-actions' });
		const heatBtn = actions.createEl('button', {
			text: this.heatmap ? 'Heat-map on' : 'Heat-map off (Pro)',
		});
		heatBtn.addEventListener('click', () => {
			this.heatmap = !this.heatmap;
			const wantsHeatmap = this.heatmap || this.percentMode !== 'none';
			if (wantsHeatmap && !isPro()) { proNotice(HEATMAP_PRO_LEAD); }
			heatBtn.setText(this.heatmap ? 'Heat-map on' : 'Heat-map off (Pro)');
			this.refresh();
		});

		const pctSelect = actions.createEl('select', { cls: 'dropdown' });
		for (const [val, label] of [
			['none', 'Raw values'],
			['row', 'Row % (Pro)'],
			['col', 'Col % (Pro)'],
			['grand', 'Grand % (Pro)'],
		] as const) {
			const opt = pctSelect.createEl('option', { value: val, text: label });
			if (val === this.percentMode) opt.selected = true;
		}
		pctSelect.addEventListener('change', () => {
			this.percentMode = pctSelect.value as PercentMode;
			const wantsHeatmap = this.heatmap || this.percentMode !== 'none';
			if (wantsHeatmap && !isPro()) { proNotice(HEATMAP_PRO_LEAD); }
			this.refresh();
		});

		const copyMdBtn = actions.createEl('button', { text: 'Copy markdown' });
		copyMdBtn.addEventListener('click', () => {
			if (!this.lastReport) return;
			void navigator.clipboard?.writeText(this.lastReport.markdownTable);
			new Notice(`Copied pivot markdown (${this.lastReport.scannedRecords} notes).`);
		});

		const exportBtn = actions.createEl('button', {
			cls: 'mod-cta',
			text: 'Export markdown + CSV to vault (Pro)',
		});
		exportBtn.addEventListener('click', () => {
			if (!this.lastReport) return;
			void this.plugin.exportPivotToVault(this.lastReport);
		});

		if (this.plugin.settings.maxRecords > FREE_MAX_RECORDS && !isPro()) { proNotice(LARGE_SCAN_PRO_LEAD); }

		this.resultsEl = contentEl.createDiv({ cls: 'bpm-results' });
		this.refresh();
	}

	onClose(): void {
		this.plugin.untrackModal(this);
		this.contentEl.empty();
	}

	private addTextField(
		parent: HTMLElement,
		label: string,
		initial: string,
		onChange: (val: string) => void,
	): void {
		const field = parent.createDiv({ cls: 'bpm-field' });
		field.createEl('label', { text: label });
		const input = field.createEl('input', { type: 'text', value: initial });
		input.addEventListener('input', () => onChange(input.value));
	}

	private refresh(): void {
		if (!this.resultsEl) return;
		this.resultsEl.empty();
		const report = evaluateBasesPivotMatrix({
			records: this.plugin.collectVaultRecords(),
			baseYaml: this.baseYaml,
			rowProperty: this.rowProperty,
			rowSubProperty: this.rowSubProperty,
			colProperty: this.colProperty,
			valueProperty: this.valueProperty,
			aggregations: [...this.selectedAggs],
			percentMode: this.percentMode,
			heatmap: this.heatmap,
			scopeFolder: this.plugin.settings.scopeFolder,
			scopeTag: this.plugin.settings.scopeTag,
			maxRecords: this.plugin.settings.maxRecords,
			isPro: isPro(),
		});
		this.lastReport = report;

		const bar = this.resultsEl.createDiv({ cls: 'bpm-summary-bar' });
		bar.createSpan({ cls: 'bpm-stat', text: `Notes: ${report.scannedRecords}/${report.matchedRecords}` });
		bar.createSpan({ cls: 'bpm-stat', text: `Rows: ${report.rowKeys.length}` });
		bar.createSpan({ cls: 'bpm-stat', text: `Cols: ${report.colKeys.length}` });
		bar.createSpan({ cls: 'bpm-stat-accent', text: `Grand total: ${report.grandTotal.display}` });
		if (report.lockedFeatures.length > 0) {
			bar.createSpan({
				cls: 'bpm-stat',
				text: `Pro locked: ${report.lockedFeatures.join(', ')}`,
			});
		}

		renderPivotTableElement(this.resultsEl, report);
	}
}
