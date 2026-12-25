# qPCR ΔΔCt calculator

A standalone, browser-based relative-expression calculator for Hugo / GitHub Pages. No dependencies or persistent data storage.

## Install in Hugo

Copy the complete `qpcr/` folder into `static/protocols/qpcr/` in the Hugo source repository. Run `hugo server` and open `/protocols/qpcr/` under the local site base URL. Commit the source folder and push to the existing Pages deployment branch. The CSS and JavaScript use relative paths.

## Input

Paste comma-separated or tab-separated data, or import a text file. Exact column order is required; the header is optional.

| Format | Columns | Replicate interpretation |
| --- | --- | --- |
| 5 columns (default) | Group, Sample, Gene, Target Ct, Reference Ct | Same group/sample/gene ID identifies technical repeats, which are averaged before analysis |
| 4 columns | Group, Gene, Target Ct, Reference Ct | Each row is an independent biological observation; use technical means |

Use one stable reference assay throughout. Target and reference Ct values must be matched to the same biological sample. Missing or nonnumeric values are rejected; no missing-Ct imputation is performed. Each gene needs observations in the chosen calibrator group.

## Methods and outputs

The Livak calculation uses a mean ΔCt across biological samples per group and gene, subtracts the corresponding calibrator mean ΔCt, and transforms the result into fold change and log2 fold change. The calibrator estimate equals 1. Sample SD is in ΔCt space with an n−1 denominator; it is not calculated for n=1. The lower and upper range transforms ΔΔCt ± group SD while holding the calibrator fixed. It is descriptive, not a propagated uncertainty interval or hypothesis test.

Optional Pfaffl ratios use measured target-specific amplification efficiency percentages and a shared measured reference assay efficiency. The output includes point estimates only for Pfaffl. At 100% efficiency for every assay the two methods agree.

The page exports group-level results and biological sample means as CSV, and a log2 fold-change plot as PNG. Calculations run entirely client-side.

## References

- Livak KJ and Schmittgen TD (2001). Methods 25, 402–408. [DOI](https://doi.org/10.1006/meth.2001.1262)
- Pfaffl MW (2001). Nucleic Acids Research 29, e45. [DOI](https://doi.org/10.1093/nar/29.9.e45)
- [LabCanvas qPCR calculator](https://www.labcanvas.com/tools/qpcr-calculator) (functionality reference; independent interface and implementation).
