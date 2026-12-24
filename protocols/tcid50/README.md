# TCID₅₀ — Reed–Muench documentation worksheet

A self-contained, GitHub Pages-compatible laboratory documentation worksheet for recording experiment metadata, referencing observations and independently reviewed results, and archiving records.

- [Open the interactive worksheet](./index.html) (from the published GitHub Pages site)
- [Original Reed–Muench reference calculator](https://www.virosin.org/tcid50/TCID50.html#Reed-Muench-method)

This worksheet does not calculate infectivity or specify experimental conditions. Use your institution's approved SOPs and documentation policies.

## Files

| File | Purpose |
| --- | --- |
| README.md | Documentation and deployment instructions |
| index.html | Worksheet interface |
| style.css | Responsive and printable styling |
| script.js | Record entry, browser storage, CSV export and print report |

## Add to an existing GitHub repository

1. Extract the ZIP.
2. Copy the entire `tcid50/` directory into your existing Pages publishing source, for example `protocols/tcid50/` or `docs/protocols/tcid50/`. Keep all four files together.
3. Commit and push to the branch used by your GitHub Pages deployment.
4. Open the deployed route, for example `https://USERNAME.github.io/REPOSITORY/protocols/tcid50/`.
5. Add an explicit link to that deployed route in your repository's main README.

GitHub repository file previews do not execute this HTML worksheet; open the published Pages URL. If Pages is already enabled, retain the existing build configuration. If your repo uses a Pages workflow, place the folder where that workflow copies static files into its output. No Jekyll configuration change should be necessary for a conventional static publishing source. The stylesheet and script use relative paths, so the worksheet supports project-site subdirectories.

## Use the worksheet

- Enter experiment and sample identifiers, operator, date and SOP or notebook references.
- Save references to the original observations and separately reviewed records.
- Use the documentation checklist and optional review fields to record status.
- Use **New record** and the **Saved records** selector to maintain multiple local records.
- Use **Export current record** or **Export all records** for CSV archives.
- Use **Print / save as PDF** to create a printable report of the selected record.
- Use the external reference link to access the original published calculator.

## Data storage

Records autosave in the current browser's local storage. Storage is scoped to the website origin and worksheet route. Records are not written back to GitHub, synchronized between browsers or uploaded to a server by the worksheet. Browser settings, clearing site data, private browsing, changing origins or moving the worksheet route may make local records unavailable. Browser storage is not a secure laboratory database: avoid sensitive identifiers and export records to approved storage regularly. CSV exports are UTF-8 with column headings and multiline text quoted; text that may be parsed as a spreadsheet formula is prefixed with an apostrophe. CSV export is one-way; there is no CSV import function.

For local testing, serve the directory using a static server (for example, run `python3 -m http.server 8000` from the containing directory and open `http://localhost:8000/tcid50/`). Browser persistence for pages opened directly using `file://` is not guaranteed.

## Reference

[Reed–Muench method — Virologica Sinica TCID50 resource](https://www.virosin.org/tcid50/TCID50.html#Reed-Muench-method).

## Scope

This package is a documentation aid; it is not a validated electronic laboratory notebook, an assay SOP, or an embedded calculator. The review checklist records user-entered status and does not validate an experiment.
