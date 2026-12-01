export type PivotAggregation = 'sum' | 'avg' | 'count' | 'min' | 'max';
export type PercentMode = 'none' | 'row' | 'col' | 'grand';
export type HeatLevel = 'none' | 'low' | 'mid' | 'high' | 'peak';

export const FREE_MAX_RECORDS = 150;
export const PRO_MAX_RECORDS = 5000;
export const FREE_MAX_AGGREGATIONS = 1;
export const PRO_MAX_AGGREGATIONS = 5;

export const ALL_AGGREGATIONS: PivotAggregation[] = ['sum', 'avg', 'count', 'min', 'max'];

export interface PivotFrontmatterRecord {
	path: string;
	basename: string;
	folder: string;
	tags: string[];
	properties: Record<string, string | number | boolean | null | undefined>;
}

export interface ParsedBasePivotFilter {
	kind: 'folder' | 'tag' | 'eq' | 'gte' | 'lte' | 'gt' | 'lt';
	field: string;
	value: string;
}

export interface ParsedBasePivotView {
	viewName: string;
	rowProperty: string;
	rowSubProperty: string;
	colProperty: string;
	valueProperty: string;
	aggregations: PivotAggregation[];
	filters: ParsedBasePivotFilter[];
}

export interface PivotMatrixInput {
	records: PivotFrontmatterRecord[];
	baseYaml?: string;
	rowProperty?: string;
	rowSubProperty?: string;
	colProperty?: string;
	valueProperty?: string;
	aggregations?: PivotAggregation[];
	percentMode?: PercentMode;
	heatmap?: boolean;
	scopeFolder?: string;
	scopeTag?: string;
	maxRecords?: number;
	isPro?: boolean;
}

export interface PivotCellMetrics {
	rowKey: string;
	colKey: string;
	count: number;
	sum: number;
	avg: number;
	min: number;
	max: number;
	pctOfRow: number;
	pctOfCol: number;
	pctOfGrand: number;
	heatLevel: HeatLevel;
	display: string;
}

export interface PivotRowSummary {
	rowKey: string;
	primaryGroup: string;
	subGroup: string;
	cells: Record<string, PivotCellMetrics>;
	total: PivotCellMetrics;
}

export interface PivotMatrixReport {
	viewName: string;
	rowProperty: string;
	rowSubProperty: string;
	colProperty: string;
	valueProperty: string;
	effectiveAggregations: PivotAggregation[];
	effectivePercentMode: PercentMode;
	heatmapEnabled: boolean;
	totalRecords: number;
	matchedRecords: number;
	scannedRecords: number;
	recordsCapped: boolean;
	lockedFeatures: string[];
	rowKeys: string[];
	colKeys: string[];
	rows: PivotRowSummary[];
	colTotals: Record<string, PivotCellMetrics>;
	grandTotal: PivotCellMetrics;
	markdownTable: string;
	csvContent: string;
	exportBasename: string;
}

function round2(n: number): number {
	if (!Number.isFinite(n)) return 0;
	return Math.round(n * 100) / 100;
}

function toNumeric(val: unknown): number | null {
	if (typeof val === 'number' && Number.isFinite(val)) return val;
	if (typeof val === 'string') {
		const cleaned = val.trim().replace(/[$,%]/g, '');
		if (!cleaned) return null;
		const parsed = Number(cleaned);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

function toBucketLabel(val: unknown): string {
	if (val === null || val === undefined) return '(none)';
	if (typeof val === 'boolean') return val ? 'true' : 'false';
	const str = (typeof val === 'string' || typeof val === 'number' ? String(val) : '').trim();
	return str ? str : '(none)';
}

function sanitizeSlug(name: string): string {
	const cleaned = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return cleaned || 'pivot-matrix';
}

function isAggregation(val: string): val is PivotAggregation {
	return val === 'sum' || val === 'avg' || val === 'count' || val === 'min' || val === 'max';
}

export function parseBasePivotYaml(yaml: string): ParsedBasePivotView {
	const result: ParsedBasePivotView = {
		viewName: 'Pivot Matrix',
		rowProperty: '',
		rowSubProperty: '',
		colProperty: '',
		valueProperty: '',
		aggregations: [],
		filters: [],
	};
	if (!yaml || !yaml.trim()) return result;

	const lines = yaml.split(/\r?\n/);
	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#')) continue;

		const folderMatch = line.match(/file\.inFolder\(["']([^"']+)["']\)/);
		if (folderMatch && folderMatch[1]) {
			result.filters.push({ kind: 'folder', field: 'folder', value: folderMatch[1].trim() });
			continue;
		}
		const tagMatch = line.match(/file\.hasTag\(["']#?([^"']+)["']\)/);
		if (tagMatch && tagMatch[1]) {
			result.filters.push({ kind: 'tag', field: 'tag', value: tagMatch[1].trim() });
			continue;
		}
		const cmpMatch = line.match(/^-?\s*([A-Za-z0-9_.-]+)\s*(==|>=|<=|>|<)\s*["']?([^"'#]+?)["']?$/);
		if (cmpMatch && cmpMatch[1] && cmpMatch[2] && cmpMatch[3]) {
			const op = cmpMatch[2];
			const kind =
				op === '==' ? 'eq' : op === '>=' ? 'gte' : op === '<=' ? 'lte' : op === '>' ? 'gt' : 'lt';
			result.filters.push({ kind, field: cmpMatch[1].trim(), value: cmpMatch[3].trim() });
			continue;
		}

		const kvMatch = line.match(/^-?\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
		if (kvMatch && kvMatch[1] && kvMatch[2]) {
			const key = kvMatch[1].trim();
			const val = kvMatch[2].trim().replace(/^["']|["']$/g, '');
			if (key === 'name' && val) result.viewName = val;
			else if (key === 'rowProperty' && val) result.rowProperty = val;
			else if (key === 'rowSubProperty' && val) result.rowSubProperty = val;
			else if (key === 'colProperty' && val) result.colProperty = val;
			else if (key === 'valueProperty' && val) result.valueProperty = val;
			else if (key === 'aggregations' && val) {
				const parts = val
					.replace(/^\[|\]$/g, '')
					.split(',')
					.map((s) => s.trim().replace(/^["']|["']$/g, '').toLowerCase())
					.filter(isAggregation);
				if (parts.length > 0) result.aggregations = parts;
			}
		}
	}
	return result;
}

function matchesFilters(
	rec: PivotFrontmatterRecord,
	filters: ParsedBasePivotFilter[],
	scopeFolder: string,
	scopeTag: string,
): boolean {
	if (scopeFolder) {
		const normScope = scopeFolder.replace(/^\/+|\/+$/g, '');
		const normFolder = rec.folder.replace(/^\/+|\/+$/g, '');
		if (normFolder !== normScope && !normFolder.startsWith(`${normScope}/`)) return false;
	}
	if (scopeTag) {
		const needle = scopeTag.replace(/^#/, '').toLowerCase();
		if (!rec.tags.some((t) => t.replace(/^#/, '').toLowerCase() === needle)) return false;
	}
	for (const f of filters) {
		if (f.kind === 'folder') {
			const normScope = f.value.replace(/^\/+|\/+$/g, '');
			const normFolder = rec.folder.replace(/^\/+|\/+$/g, '');
			if (normFolder !== normScope && !normFolder.startsWith(`${normScope}/`)) return false;
		} else if (f.kind === 'tag') {
			const needle = f.value.replace(/^#/, '').toLowerCase();
			if (!rec.tags.some((t) => t.replace(/^#/, '').toLowerCase() === needle)) return false;
		} else {
			const raw = rec.properties[f.field];
			if (f.kind === 'eq') {
				if (toBucketLabel(raw).toLowerCase() !== f.value.toLowerCase()) return false;
			} else {
				const num = toNumeric(raw);
				const target = toNumeric(f.value);
				if (num === null || target === null) return false;
				if (f.kind === 'gte' && !(num >= target)) return false;
				if (f.kind === 'lte' && !(num <= target)) return false;
				if (f.kind === 'gt' && !(num > target)) return false;
				if (f.kind === 'lt' && !(num < target)) return false;
			}
		}
	}
	return true;
}

function computeCellStats(
	rowKey: string,
	colKey: string,
	values: number[],
	recordCount: number,
): PivotCellMetrics {
	if (values.length === 0) {
		return {
			rowKey,
			colKey,
			count: recordCount,
			sum: 0,
			avg: 0,
			min: 0,
			max: 0,
			pctOfRow: 0,
			pctOfCol: 0,
			pctOfGrand: 0,
			heatLevel: 'none',
			display: '',
		};
	}
	let sum = 0;
	let min = values[0] ?? 0;
	let max = values[0] ?? 0;
	for (const v of values) {
		sum += v;
		if (v < min) min = v;
		if (v > max) max = v;
	}
	return {
		rowKey,
		colKey,
		count: recordCount,
		sum: round2(sum),
		avg: round2(sum / values.length),
		min: round2(min),
		max: round2(max),
		pctOfRow: 0,
		pctOfCol: 0,
		pctOfGrand: 0,
		heatLevel: 'none',
		display: '',
	};
}

function getMetricValue(cell: PivotCellMetrics, agg: PivotAggregation): number {
	switch (agg) {
		case 'sum':
			return cell.sum;
		case 'avg':
			return cell.avg;
		case 'count':
			return cell.count;
		case 'min':
			return cell.min;
		case 'max':
			return cell.max;
	}
}

function formatCellDisplay(
	cell: PivotCellMetrics,
	aggs: PivotAggregation[],
	percentMode: PercentMode,
): string {
	const parts = aggs.map((agg) => {
		const val = getMetricValue(cell, agg);
		return aggs.length === 1 ? `${val}` : `${agg}:${val}`;
	});
	if (percentMode === 'row') parts.push(`(${cell.pctOfRow}%)`);
	else if (percentMode === 'col') parts.push(`(${cell.pctOfCol}%)`);
	else if (percentMode === 'grand') parts.push(`(${cell.pctOfGrand}%)`);
	return parts.join(' ');
}

function computeHeatLevel(value: number, minVal: number, maxVal: number): HeatLevel {
	if (maxVal <= minVal || value <= 0) return 'none';
	const ratio = (value - minVal) / (maxVal - minVal);
	if (ratio >= 0.8) return 'peak';
	if (ratio >= 0.55) return 'high';
	if (ratio >= 0.25) return 'mid';
	return 'low';
}

function escapeCsvField(val: string): string {
	if (/[",\r\n]/.test(val)) {
		return `"${val.replace(/"/g, '""')}"`;
	}
	return val;
}

export function formatMarkdownPivot(
	viewName: string,
	rowHeader: string,
	colKeys: string[],
	rows: PivotRowSummary[],
	colTotals: Record<string, PivotCellMetrics>,
	grandTotal: PivotCellMetrics,
): string {
	const headers = [rowHeader, ...colKeys, 'Total'];
	const lines: string[] = [
		`## ${viewName}`,
		'',
		`| ${headers.join(' | ')} |`,
		`| ${headers.map(() => '---').join(' | ')} |`,
	];
	for (const row of rows) {
		const cols = colKeys.map((ck) => row.cells[ck]?.display ?? '0');
		lines.push(`| ${[row.rowKey, ...cols, row.total.display].join(' | ')} |`);
	}
	const totalCols = colKeys.map((ck) => colTotals[ck]?.display ?? '0');
	lines.push(`| ${['Grand Total', ...totalCols, grandTotal.display].join(' | ')} |`);
	return lines.join('\n');
}

export function formatCsvPivot(
	rowHeader: string,
	colKeys: string[],
	rows: PivotRowSummary[],
	colTotals: Record<string, PivotCellMetrics>,
	grandTotal: PivotCellMetrics,
): string {
	const header = [rowHeader, ...colKeys, 'Total'].map(escapeCsvField).join(',');
	const out: string[] = [header];
	for (const row of rows) {
		const cols = colKeys.map((ck) => row.cells[ck]?.display ?? '0');
		out.push([row.rowKey, ...cols, row.total.display].map(escapeCsvField).join(','));
	}
	const totalCols = colKeys.map((ck) => colTotals[ck]?.display ?? '0');
	out.push(['Grand Total', ...totalCols, grandTotal.display].map(escapeCsvField).join(','));
	return out.join('\n');
}

export function evaluateBasesPivotMatrix(input: PivotMatrixInput): PivotMatrixReport {
	const pro = Boolean(input.isPro);
	const parsed = parseBasePivotYaml(input.baseYaml ?? '');
	const viewName = parsed.viewName || 'Pivot Matrix';
	const rowProperty = (input.rowProperty ?? parsed.rowProperty).trim() || 'category';
	const requestedSubRow = (input.rowSubProperty ?? parsed.rowSubProperty).trim();
	const colProperty = (input.colProperty ?? parsed.colProperty).trim() || 'quarter';
	const valueProperty = (input.valueProperty ?? parsed.valueProperty).trim() || 'amount';

	const requestedAggsRaw =
		input.aggregations && input.aggregations.length > 0
			? input.aggregations
			: parsed.aggregations.length > 0
				? parsed.aggregations
				: (['sum'] as PivotAggregation[]);
	const dedupedAggs: PivotAggregation[] = [];
	for (const a of requestedAggsRaw) {
		if (isAggregation(a) && !dedupedAggs.includes(a)) dedupedAggs.push(a);
	}
	const requestedAggs: PivotAggregation[] = dedupedAggs.length > 0 ? dedupedAggs : ['sum'];

	const lockedFeatures: string[] = [];
	let effectiveAggregations = requestedAggs.slice(0, pro ? PRO_MAX_AGGREGATIONS : FREE_MAX_AGGREGATIONS);
	if (!pro && requestedAggs.length > FREE_MAX_AGGREGATIONS) {
		lockedFeatures.push('multi-metric-pivots');
	}
	if (effectiveAggregations.length === 0) effectiveAggregations = ['sum'];

	let rowSubProperty = requestedSubRow;
	if (!pro && requestedSubRow) {
		rowSubProperty = '';
		if (!lockedFeatures.includes('multi-metric-pivots')) {
			lockedFeatures.push('multi-metric-pivots');
		}
	}

	const requestedPercentMode: PercentMode = input.percentMode ?? 'none';
	const requestedHeatmap = Boolean(input.heatmap);
	let effectivePercentMode: PercentMode = requestedPercentMode;
	let heatmapEnabled = requestedHeatmap;
	if (!pro && (requestedPercentMode !== 'none' || requestedHeatmap)) {
		effectivePercentMode = 'none';
		heatmapEnabled = false;
		lockedFeatures.push('conditional-heatmap');
	}

	const capLimit = pro ? PRO_MAX_RECORDS : FREE_MAX_RECORDS;
	const requestedMax = Number.isFinite(Number(input.maxRecords))
		? Math.max(1, Math.round(Number(input.maxRecords)))
		: capLimit;
	if (!pro && requestedMax > FREE_MAX_RECORDS) {
		lockedFeatures.push('large-vault-scans');
	}
	const effectiveMax = Math.min(requestedMax, capLimit);

	const scopeFolder = (input.scopeFolder ?? '').trim();
	const scopeTag = (input.scopeTag ?? '').trim();

	const records = Array.isArray(input.records) ? input.records : [];
	const matched = records.filter((r) => matchesFilters(r, parsed.filters, scopeFolder, scopeTag));
	const scanned = matched.slice(0, effectiveMax);
	const recordsCapped = matched.length > scanned.length;

	const rowKeySet = new Set<string>();
	const colKeySet = new Set<string>();
	const cellValues = new Map<string, number[]>();
	const cellCounts = new Map<string, number>();
	const rowValues = new Map<string, number[]>();
	const rowCounts = new Map<string, number>();
	const colValues = new Map<string, number[]>();
	const colCounts = new Map<string, number>();
	const allValues: number[] = [];
	const rowMeta = new Map<string, { primary: string; sub: string }>();

	for (const rec of scanned) {
		const primary = toBucketLabel(rec.properties[rowProperty]);
		const sub = rowSubProperty ? toBucketLabel(rec.properties[rowSubProperty]) : '';
		const rowKey = rowSubProperty ? `${primary} / ${sub}` : primary;
		const colKey = toBucketLabel(rec.properties[colProperty]);
		const num = toNumeric(rec.properties[valueProperty]);

		rowKeySet.add(rowKey);
		colKeySet.add(colKey);
		rowMeta.set(rowKey, { primary, sub });

		const cellId = `${rowKey}\u0000${colKey}`;
		cellCounts.set(cellId, (cellCounts.get(cellId) ?? 0) + 1);
		rowCounts.set(rowKey, (rowCounts.get(rowKey) ?? 0) + 1);
		colCounts.set(colKey, (colCounts.get(colKey) ?? 0) + 1);

		if (num !== null) {
			const cv = cellValues.get(cellId) ?? [];
			cv.push(num);
			cellValues.set(cellId, cv);

			const rv = rowValues.get(rowKey) ?? [];
			rv.push(num);
			rowValues.set(rowKey, rv);

			const kv = colValues.get(colKey) ?? [];
			kv.push(num);
			colValues.set(colKey, kv);

			allValues.push(num);
		}
	}

	const rowKeys = [...rowKeySet].sort((a, b) => a.localeCompare(b));
	const colKeys = [...colKeySet].sort((a, b) => a.localeCompare(b));
	const primaryAgg = effectiveAggregations[0] ?? 'sum';

	const grandTotal = computeCellStats('Grand Total', 'Total', allValues, scanned.length);
	const grandBase = getMetricValue(grandTotal, primaryAgg);

	const colTotals: Record<string, PivotCellMetrics> = {};
	for (const ck of colKeys) {
		const ct = computeCellStats('Grand Total', ck, colValues.get(ck) ?? [], colCounts.get(ck) ?? 0);
		const colBase = getMetricValue(ct, primaryAgg);
		ct.pctOfGrand = grandBase > 0 ? round2((colBase / grandBase) * 100) : 0;
		ct.pctOfRow = ct.pctOfGrand;
		ct.pctOfCol = colBase > 0 ? 100 : 0;
		ct.display = formatCellDisplay(ct, effectiveAggregations, effectivePercentMode);
		colTotals[ck] = ct;
	}
	grandTotal.pctOfGrand = grandBase > 0 ? 100 : 0;
	grandTotal.pctOfRow = grandTotal.pctOfGrand;
	grandTotal.pctOfCol = grandTotal.pctOfGrand;
	grandTotal.display = formatCellDisplay(grandTotal, effectiveAggregations, effectivePercentMode);

	// Collect all cell primary values for heat-map normalization
	const cellPrimaryVals: number[] = [];
	const rows: PivotRowSummary[] = [];

	for (const rk of rowKeys) {
		const meta = rowMeta.get(rk) ?? { primary: rk, sub: '' };
		const rowTotal = computeCellStats(rk, 'Total', rowValues.get(rk) ?? [], rowCounts.get(rk) ?? 0);
		const rowBase = getMetricValue(rowTotal, primaryAgg);
		rowTotal.pctOfGrand = grandBase > 0 ? round2((rowBase / grandBase) * 100) : 0;
		rowTotal.pctOfRow = rowBase > 0 ? 100 : 0;
		rowTotal.pctOfCol = rowTotal.pctOfGrand;
		rowTotal.display = formatCellDisplay(rowTotal, effectiveAggregations, effectivePercentMode);

		const cells: Record<string, PivotCellMetrics> = {};
		for (const ck of colKeys) {
			const cellId = `${rk}\u0000${ck}`;
			const cell = computeCellStats(
				rk,
				ck,
				cellValues.get(cellId) ?? [],
				cellCounts.get(cellId) ?? 0,
			);
			const val = getMetricValue(cell, primaryAgg);
			const colBase = colTotals[ck] ? getMetricValue(colTotals[ck], primaryAgg) : 0;
			cell.pctOfRow = rowBase > 0 ? round2((val / rowBase) * 100) : 0;
			cell.pctOfCol = colBase > 0 ? round2((val / colBase) * 100) : 0;
			cell.pctOfGrand = grandBase > 0 ? round2((val / grandBase) * 100) : 0;
			cellPrimaryVals.push(val);
			cells[ck] = cell;
		}
		rows.push({
			rowKey: rk,
			primaryGroup: meta.primary,
			subGroup: meta.sub,
			cells,
			total: rowTotal,
		});
	}

	const minHeat = cellPrimaryVals.length > 0 ? Math.min(...cellPrimaryVals) : 0;
	const maxHeat = cellPrimaryVals.length > 0 ? Math.max(...cellPrimaryVals) : 0;
	for (const row of rows) {
		for (const ck of colKeys) {
			const cell = row.cells[ck];
			if (!cell) continue;
			if (heatmapEnabled) {
				cell.heatLevel = computeHeatLevel(getMetricValue(cell, primaryAgg), minHeat, maxHeat);
			}
			cell.display = formatCellDisplay(cell, effectiveAggregations, effectivePercentMode);
		}
	}

	const rowHeader = rowSubProperty ? `${rowProperty} / ${rowSubProperty}` : rowProperty;
	const markdownTable = formatMarkdownPivot(
		viewName,
		rowHeader,
		colKeys,
		rows,
		colTotals,
		grandTotal,
	);
	const csvContent = formatCsvPivot(rowHeader, colKeys, rows, colTotals, grandTotal);

	return {
		viewName,
		rowProperty,
		rowSubProperty,
		colProperty,
		valueProperty,
		effectiveAggregations,
		effectivePercentMode,
		heatmapEnabled,
		totalRecords: records.length,
		matchedRecords: matched.length,
		scannedRecords: scanned.length,
		recordsCapped,
		lockedFeatures,
		rowKeys,
		colKeys,
		rows,
		colTotals,
		grandTotal,
		markdownTable,
		csvContent,
		exportBasename: sanitizeSlug(viewName),
	};
}
