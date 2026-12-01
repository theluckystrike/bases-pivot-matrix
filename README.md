# Bases Pivot Matrix

Bases Pivot Matrix brings Excel-style pivot tables, cross-tab groupings, and numeric aggregations straight into Obsidian Bases `.base` views and note frontmatter. You can slice any folder or tag by row and column properties with sum, average, count, minimum, and maximum rollups. Every calculation runs locally in memory with zero cloud syncing and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/bases-pivot-matrix/HEAD/docs/bases-pivot-matrix.gif" alt="Bases Pivot Matrix workbench calculating cross-tab pivot tables, nested row groups, heat-map percentages, and CSV vault export" width="720">

## Features

### Cross-tab pivot tables from Bases views and frontmatter

<img src="https://raw.githubusercontent.com/theluckystrike/bases-pivot-matrix/HEAD/docs/pivot-matrix-workbench.png" alt="Bases Pivot Matrix workbench showing a Revenue by Quarter cross-tab table with row totals, column totals, and grand total" width="720">

Flat property lists work well for entering data, yet comparing totals across categories and quarters forces you to export notes into a spreadsheet. Switching tools breaks your focus and creates stale copies of vault data.

Bases Pivot Matrix reads your `.base` YAML filters or folder and tag scopes directly inside Obsidian. It groups matching notes into sorted rows and columns, calculates row totals, column totals, and the grand total, and updates live as you change properties.

The Free MIT core supports single-metric sum, avg, count, min, and max cross-tab tables across up to 150 notes, live `bases-pivot` code block embeds, and one-click Markdown table copy.

### Multi-metric cells and nested row groupings

<img src="https://raw.githubusercontent.com/theluckystrike/bases-pivot-matrix/HEAD/docs/multi-metric-nested-rows.png" alt="Multi-metric pivot matrix showing nested Category and Region rows with sum, average, and count values in every cell" width="720">

A single total rarely tells the whole story when you review budgets, project hours, or experiment logs. You often want to compare sum, average, count, minimum, and maximum side by side without rebuilding five separate tables.

NoteMods Pro unlocks multi-metric cells that combine up to five aggregations at once and adds two-level nested row groupings such as `category / region`. Pro also expands local dataset scans from 150 notes up to 5,000 frontmatter records in one pass.

### Percentage normalization, heat-map shading, and vault CSV export

<img src="https://raw.githubusercontent.com/theluckystrike/bases-pivot-matrix/HEAD/docs/heatmap-csv-vault-export.png" alt="Pivot matrix with grand-total percentages, visual heat-map cell shading, and exported Markdown and CSV files in the Pivots folder" width="720">

Raw numbers can hide which cells dominate a table until you see their share of each row, column, or grand total. Scanning dense grids takes longer without visual contrast.

Pro adds row, column, and grand-total percentage normalization alongside theme-aware heat-map intensity tiers. When you need a permanent snapshot for a review or spreadsheet import, Pro writes both the formatted Markdown table and an RFC-4180 `.csv` file directly into your configured vault export folder.

## Install

Install from Obsidian Community plugins by opening Settings, choosing Community plugins, selecting Browse, searching for Bases Pivot Matrix, and enabling it.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release. Copy those three files into `<your-vault>/.obsidian/plugins/bases-pivot-matrix/`, reload Obsidian, and enable the plugin.

## Usage

Open the command palette and run Open pivot matrix workbench, or click the table icon in the left ribbon. Choose your row property, column property, numeric value property, and aggregation function to compute a live cross-tab immediately. If your active file is a `.base` view, the workbench loads its filters and view name automatically.

You can also embed a live pivot table inside any Markdown note with a `bases-pivot` fenced code block.

```bases-pivot
filters:
  - file.inFolder("Finance")
  - amount >= 100
views:
  - name: Quarterly Revenue
    rowProperty: category
    colProperty: quarter
    valueProperty: amount
    aggregations: [sum]
```

Run Copy pivot matrix markdown to copy the rendered table to your clipboard, or run Export pivot matrix markdown and CSV to vault in Pro to save both `.md` and `.csv` snapshots.

## Settings

Open Settings and select Bases Pivot Matrix to adjust your defaults.

- Row group property and Column group property choose the frontmatter fields used for table axes.
- Nested row sub-property sets an optional second-level row grouping unlocked in Pro.
- Numeric value property and Default aggregation pick the field and rollup function (sum, average, count, minimum, or maximum).
- Percentage mode and Heat-map cell shading control Pro normalization and visual cell contrast.
- Scope folder, Scope tag, and Export folder filter vault notes and set where Pro writes Markdown and CSV snapshots.

## FAQ

### Does Bases Pivot Matrix modify my notes or `.base` files?

No. Reading `.base` YAML views and note frontmatter is strictly read-only. The plugin only creates or updates files when you explicitly run the Pro vault export command.

### How does the plugin handle missing or non-numeric frontmatter values?

Notes missing a row or column field are grouped under `(none)` so nothing vanishes silently. Non-numeric values are skipped during numeric math without producing `NaN` errors, while still counting toward row totals.

### Can I use Bases Pivot Matrix on mobile and offline?

Yes. Every calculation runs locally in memory with zero external scripts, zero cloud storage, and full support for desktop and mobile vaults.

## Support

Report bugs, request new aggregations, or share sample `.base` views on the GitHub issue tracker at `https://github.com/theluckystrike/bases-pivot-matrix/issues`. Documentation and guides live at `https://notemods.com/docs/bases-pivot-matrix/`.

## License

MIT License. See [LICENSE](LICENSE).

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $5 a month or more, or $15 once. A total payment of $15 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=bases-pivot-matrix&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Bases Pivot Matrix makes no network requests. Sign in uses the GitHub device flow. Bases Pivot Matrix sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Bases Pivot Matrix sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.
