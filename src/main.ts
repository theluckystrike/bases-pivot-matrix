import { Modal, Notice, Plugin, TFile, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	evaluateBasesPivotMatrix,
	type PivotFrontmatterRecord,
	type PivotMatrixReport,
} from './engine';
import { BasesPivotMatrixModal, renderPivotTableElement } from './modal';
import {
	EXPORT_VAULT_PRO_LEAD,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
	bindPro,
	bindWhatPro,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
} from './pro';
import {
	BasesPivotMatrixSettingTab,
	DEFAULT_SETTINGS,
	normalizeSettings,
	type BasesPivotMatrixSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import WHATS_NEW from './whats-new.json';

const PRO_TICK_MS = 6 * 60 * 60 * 1000;

export default class BasesPivotMatrixPlugin extends Plugin {
	settings: BasesPivotMatrixSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: BasesPivotMatrixSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	trackModal(modal: Modal): void {
		this.openModals.add(modal);
	}

	untrackModal(modal: Modal): void {
		this.openModals.delete(modal);
	}

	async onload(): Promise<void> {
		this.hello = setupHello(this, WHATS_NEW);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new BasesPivotMatrixSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('table', 'Open pivot matrix workbench', () => {
			void this.openPivotModal();
		});

		this.addCommand({
			id: 'open-bases-pivot-matrix',
			name: 'Open pivot matrix workbench',
			callback: () => {
				void this.openPivotModal();
			},
		});

		this.addCommand({
			id: 'copy-bases-pivot-markdown',
			name: 'Copy pivot matrix markdown',
			callback: () => {
				void this.copyCurrentPivotMarkdown();
			},
		});

		this.addCommand({
			id: 'export-bases-pivot-matrix',
			name: 'Export pivot matrix markdown and CSV to vault',
			callback: () => {
				const report = this.evaluateCurrentVault();
				void this.exportPivotToVault(report);
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => this.openWhatPro(),
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.registerMarkdownCodeBlockProcessor('bases-pivot', (source, el) => {
			const container = el.createDiv({ cls: 'bpm-embed' });
			const report = evaluateBasesPivotMatrix({
				records: this.collectVaultRecords(),
				baseYaml: source,
				rowProperty: this.settings.rowProperty,
				rowSubProperty: this.settings.rowSubProperty,
				colProperty: this.settings.colProperty,
				valueProperty: this.settings.valueProperty,
				aggregations: [this.settings.defaultAggregation],
				percentMode: this.settings.percentMode,
				heatmap: this.settings.heatmap,
				maxRecords: this.settings.maxRecords,
				isPro: isPro(),
			});
			renderPivotTableElement(container, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void pro.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
	}

	async openPivotModal(): Promise<void> {
		let baseYaml = '';
		const active = this.app.workspace.getActiveFile();
		if (active && active.extension === 'base') {
			baseYaml = await this.app.vault.cachedRead(active);
		}
		new BasesPivotMatrixModal(this.app, this, baseYaml).open();
	}

	openWhatPro(): void {
		openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
	}

	collectVaultRecords(): PivotFrontmatterRecord[] {
		const files = this.app.vault.getMarkdownFiles();
		return files.map((file) => {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<
				string,
				string | number | boolean | null | undefined
			>;
			const tags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			const fmTags = fm.tags;
			if (typeof fmTags === 'string') {
				tags.push(fmTags.replace(/^#/, ''));
			} else if (Array.isArray(fmTags)) {
				for (const item of fmTags) {
					if (typeof item === 'string') tags.push(item.replace(/^#/, ''));
				}
			}
			const folder = file.parent ? file.parent.path : '';
			return {
				path: file.path,
				basename: file.basename,
				folder,
				tags,
				properties: fm,
			};
		});
	}

	evaluateCurrentVault(): PivotMatrixReport {
		return evaluateBasesPivotMatrix({
			records: this.collectVaultRecords(),
			rowProperty: this.settings.rowProperty,
			rowSubProperty: this.settings.rowSubProperty,
			colProperty: this.settings.colProperty,
			valueProperty: this.settings.valueProperty,
			aggregations: [this.settings.defaultAggregation],
			percentMode: this.settings.percentMode,
			heatmap: this.settings.heatmap,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			maxRecords: this.settings.maxRecords,
			isPro: isPro(),
		});
	}

	async copyCurrentPivotMarkdown(): Promise<void> {
		const report = this.evaluateCurrentVault();
		await navigator.clipboard?.writeText(report.markdownTable);
		new Notice(`Copied pivot table for ${report.scannedRecords} notes.`);
	}

	async exportPivotToVault(report: PivotMatrixReport): Promise<void> {
		if (!isPro()) { proNotice(EXPORT_VAULT_PRO_LEAD); return; }
		const folder = normalizePath(this.settings.exportFolder || 'Pivots');
		await this.ensureFolder(folder);

		const mdPath = normalizePath(`${folder}/${report.exportBasename}.md`);
		const csvPath = normalizePath(`${folder}/${report.exportBasename}.csv`);
		await this.upsertFile(mdPath, report.markdownTable);
		await this.upsertFile(csvPath, report.csvContent);
		new Notice(`Exported ${report.exportBasename}.md and ${report.exportBasename}.csv to ${folder}.`);
	}

	private async ensureFolder(folderPath: string): Promise<void> {
		if (!this.app.vault.getAbstractFileByPath(folderPath)) {
			await this.app.vault.createFolder(folderPath);
		}
	}

	private async upsertFile(filePath: string, content: string): Promise<void> {
		const existing = this.app.vault.getAbstractFileByPath(filePath);
		if (existing instanceof TFile) {
			await this.app.vault.modify(existing, content);
		} else {
			await this.app.vault.create(filePath, content);
		}
	}

	async loadSettings(): Promise<void> {
		const raw = (await this.loadData()) as Partial<BasesPivotMatrixSettings> | null;
		this.settings = normalizeSettings(raw);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
