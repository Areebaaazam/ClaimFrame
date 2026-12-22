<p align="center"><img src="web/claimframe.svg" alt="ClaimFrame emblem" width="84"></p>
<h1 align="center">ClaimFrame</h1>
<p align="center"><em>Remove a benchmark. See what your evidence still supports.</em></p>
<p align="center">A research workbench for checking how much a claim depends on shared benchmarks.</p>
<p align="center"><a href="https://areebaaazam.github.io/ClaimFrame/">Live prototype</a> · <a href="https://areebaaazam.github.io/ClaimFrame/#lab">Interactive demo</a> · <a href="docs/ARCHITECTURE.md">Architecture</a> · <a href="#12-paper-validation">Results</a> · <a href="#run-locally">Run locally</a></p>

[![ClaimFrame homepage and interactive 3D evidence stack](docs/assets/homepage.webp)](https://areebaaazam.github.io/ClaimFrame/)

## The problem

A literature review might cite several papers that use the same benchmark, or several papers that measure different parts of a claim. A citation count tells you how many papers are in the list. It does not tell you which parts of the claim remain supported if you remove their shared benchmark.

## The solution

ClaimFrame connects **claim aspects → source passages → reviewer decisions → benchmark groups**. It ranks passages by relevance, lets a reviewer decide what the passages show, and recalculates coverage when a benchmark group is excluded. The report records the source links and decisions so someone else can inspect the result.

| Inspect the benchmark removal | See the real-paper test |
| --- | --- |
| [![Fictional walkthrough after benchmark removal](docs/assets/benchmark-removal.webp)](docs/assets/benchmark-removal.webp) | [![Validation results for 12 real paper abstracts](docs/assets/validation.webp)](docs/assets/validation.webp) |
| Removing VisionBench A leaves **1 of 4** fictional source cards. | Removing GenEval leaves **10 of 12** real paper cards in the validation case. |

## System architecture

```mermaid
flowchart LR
    R["Reviewer"] --> W["Browser workbench"]
    W --> D["Browser-local draft"]
    W -->|DOI or arXiv ID only| I["DataCite / Crossref"]
    W -->|Claim, aspects, excerpts| A["Analyze API"]
    A --> V["Validate and deduplicate"]
    V --> T["TF–IDF passage retrieval"]
    T -->|Verbatim spans and matched terms| W
    W -->|Reviewer decisions and excluded groups| S["Stress API"]
    S --> E["Deterministic coverage counts"]
    E -->|Before / after| W
    W --> X["Canvas stack and export"]
```

| Layer | Responsibility | Implementation |
| --- | --- | --- |
| Workbench | Source intake, passage review, local drafts, and report export | [web/workspace.js](web/workspace.js) |
| Citation lookup | DOI or arXiv registry lookup with missing-abstract handling | [worker/lookup.mjs](worker/lookup.mjs) and browser registry calls |
| API and validation | Input limits, duplicate detection, deterministic exclusions | [worker/core.mjs](worker/core.mjs) |
| Retrieval | Per-aspect TF–IDF on supplied passages, with verbatim offsets | [worker/ranker.mjs](worker/ranker.mjs) |
| Presentation | Fictional walkthrough and animated 3D benchmark stack | [web/app.js](web/app.js), [web/frame.js](web/frame.js) |
| Hosting | Bundled Worker, application assets, and HTTP responses | [worker/serve.mjs](worker/serve.mjs), [scripts/build.mjs](scripts/build.mjs) |

## Benchmark removal workflow

```mermaid
flowchart TD
    A["Enter a claim and up to five aspects"] --> B["Add up to 12 papers"]
    B --> C["Rank candidate passages"]
    C --> D["Review: supports, contradicts, context, or pending"]
    D --> E["Count baseline coverage"]
    E --> F["Exclude or restore a benchmark"]
    F --> G["Recalculate coverage of retained sources"]
    G --> H["Inspect the changes or download the report"]
```

**A search match is not evidence.** Only reviewer decisions contribute to support or contradiction counts. Unlabelled papers stay separate from labelled groups; different labels do not prove dataset independence.

## 12-paper validation

Validated on the public prototype using 12 distinct text-to-image paper abstracts. Excluding GenEval removed both source cards assigned to it; restoring it brought all 12 back. All three aspects still had some marked support, but the number of labelled groups contributing support changed.

| Measured item | Before exclusion | After excluding GenEval |
| --- | ---: | ---: |
| Paper cards retained | 12 | 10 |
| Labelled groups with support for spatial relations | 4 | 3 |
| Labelled groups with support for attribute binding | 2 | 1 |
| Labelled groups with support for object counting | 3 | 2 |

The workflow also rejected a thirteenth source and detected a duplicate represented by an arXiv PDF link and a DOI. A spot check found **11 of 14** suggested passages directly useful in this one case. That number is a diagnostic, not an accuracy estimate.

[Protocol, paper-level counts, and all 12 sources](web/validation-report.md) · [Public validation section](https://areebaaazam.github.io/ClaimFrame/#validation)

## Run locally

Use **Node.js 24** and npm. No application packages, API keys, or database are required.

```sh
git clone https://github.com/Areebaaazam/ClaimFrame.git
cd ClaimFrame
npm test
npm run dev
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Use `npm.cmd` in PowerShell if it blocks `npm.ps1`. `npm run build` emits an ES module at `dist/server/index.js`; `scripts/preview.mjs` wraps it in a local HTTP server. GitHub Pages publishes the standalone browser version from the `gh-pages` branch. The local development server uses the Worker implementation described above.

## Project structure

```text
ClaimFrame/
├── web/                   # Workbench, demo, Canvas model, styles and validation report
├── worker/
│   ├── core.mjs           # API validation and deterministic coverage
│   ├── lookup.mjs         # Fixed-origin DOI and arXiv lookup
│   ├── ranker.mjs         # Passage retrieval and textual provenance
│   └── serve.mjs          # Worker routing and asset responses
├── scripts/              # Build and local preview
├── docs/                 # Architecture notes and verified screenshots
├── test.cjs              # Demo and stack geometry regression checks
└── test-worker.mjs       # Worker routing, limits and evidence logic checks
```

## Project boundaries

- **Not a fact checker:** results describe the evidence supplied and marked. They do not estimate a claim’s truth or verify statistical independence.
- **One benchmark label per paper:** a multi-benchmark paper is currently excluded as one card, not one dataset result at a time.
- **Limited retrieval:** TF–IDF can miss paraphrases and overrank generic terms. The current workspace handles abstracts and text excerpts, not PDF extraction.
- **Public prototype:** drafts stay in browser storage. On GitHub Pages, passage ranking and coverage calculations run in the browser. The local Worker version processes excerpts through its API. Neither version has a server-side database. Use public or non-confidential excerpts only.

## About Areeba

Areeba Azam is an Abu Dhabi–based developer and AI researcher interested in where AI systems fail and how we can evaluate them more reliably. While working on a survey of text-to-image generation at Rabdan Academy, she saw how easily a list of citations could hide differences in what the papers actually tested. That question inspired ClaimFrame.

[Portfolio](https://areebaaazam.github.io/areeba-portfolio/) · [LinkedIn](https://www.linkedin.com/in/areeba-azam-aa76ab358)

## Copyright and reuse

© 2026 Areeba Azam. All rights reserved for the portions she owns. No open-source license is granted. Outside rights provided by applicable law or GitHub’s Terms of Service, please obtain written permission before copying, modifying, redistributing, or reusing the code. Third-party materials remain subject to their respective terms.

### Security boundaries

Run the development server on 127.0.0.1 only. It checks the Host header and browser origin for mutation requests. The public browser version has no analysis server or account login; its Content Security Policy allows local scripts and fixed DOI/arXiv registry endpoints. Registry reads have an explicit response-size and timeout budget, and redirects are refused. Public pages sharing this GitHub Pages origin also share browser-storage access, so never enter confidential research or credentials here. Clear site storage yourself when appropriate. No security review can guarantee immunity from attack.
