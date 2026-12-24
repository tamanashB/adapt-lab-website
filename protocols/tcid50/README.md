# TCID₅₀ — Reed–Muench and Improved Kärber calculator

A standalone browser calculator for previously collected observations. No record logging, local storage, or external dependencies.

## Installation in Hugo

Copy the entire folder to `static/protocols/tcid50/` in your Hugo project, replacing the previous calculator files. Keep all files together. Run `hugo server` and open the published route `/protocols/tcid50/`. Commit the folder to the source branch of your GitHub Pages deployment.

## Files

| File | Purpose |
| --- | --- |
| index.html | Input and output interface |
| style.css | Responsive styling |
| script.js | Calculation, validation and table updates |
| README.md | Installation and scope |

## Scope

Select Reed–Muench, Improved Kärber, or Both methods. Both estimates use the same entered observations. Improved Kärber includes the normal-approximation 95% confidence interval and standard error, as reported in equations 4–6 of the linked paper. Inputs represent a constant dilution factor, initial log dilution, recorded volume, and positive and total observations. The reference's equal-total assumption is enforced. Reed–Muench requires a unique 50% cumulative endpoint. Improved Kärber requires observed responses that bracket 50% and the first row to have the highest observed response; an estimate outside the observed range is not reported. A nonzero final response or zero calculated standard error is flagged for interpretation. Increasing observed positive counts prompt a review warning. No assay procedure or experimental conditions are prescribed.

## Reference

Lei C, Yang J, Hu J, Sun X. On the Calculation of TCID50 for Quantitation of Virus Infectivity. Virologica Sinica 36, 141–144 (2021). [DOI](https://doi.org/10.1007/s12250-020-00230-5).

The article attributes the improved method to Sun (1963), despite the website heading listing 1931.

[Original reference calculator](https://www.virosin.org/tcid50/TCID50.html#Reed-Muench-method).
