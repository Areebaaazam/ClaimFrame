# ClaimFrame architecture

## Boundaries

The fictional walkthrough in `web/app.js` runs entirely in the browser. The researcher workbench in `web/workspace.js` sends bounded JSON to the Worker. The prototype stores no server-side workspace or review history; importing or exporting JSON lets the owner move a draft.

| API | Input | Output |
| --- | --- | --- |
| `GET /api/health` | None | Service status and API version |
| `POST /api/source` | `{ id }`: DOI or arXiv ID | Registry metadata and an abstract when available |
| `POST /api/analyze` | Claim, aspects and source cards | Normalized workspace, baseline comparison, and candidate spans |
| `POST /api/stress` | Same workspace with benchmark exclusions | Retained cards and before/after coverage |

## Data model

| Object | Fields | Invariants |
| --- | --- | --- |
| Workspace | Claim, aspects, sources, excluded group keys | Up to 5 distinct aspects and 12 source cards |
| Source card | Title, HTTPS URL, excerpt, location, benchmark, review decisions | One card per canonical source link; one benchmark label per card |
| Passage candidate | Source index, original excerpt offsets, matched terms, score | Returned span is verbatim from the supplied excerpt |
| Review decision | Pending, supports, contradicts, context | One decision per card and aspect; no automatic support decision |
| Coverage | Supporting papers, labelled support groups, unlabelled support, contradictions, pending | Baseline scans all cards; scenario scans only retained cards |

## Logic

1. The Worker validates links and normalizes supported DOI/arXiv URL variants. It groups cards by normalized user-declared benchmark labels.
2. The ranker tokenizes supplied sentences and computes corpus-local TF–IDF. It combines aspect similarity with a small claim-context component, returns up to five candidates per aspect, and includes at most one passage per source per aspect.
3. The user reviews support, contradiction, or context. A rank score measures text similarity only.
4. Stress-testing removes cards whose declared label is excluded. Both counts use the same review decisions; reporting unlabelled papers separately avoids treating missing labels as proof of independence.
5. The Canvas stack is a visual representation. It does not calculate evidence coverage. Reduced motion can pause the model; HTML counts remain available.

## Data handling

Registry requests use fixed DataCite and Crossref origins and transmit the identifier, not the claim or notes. The service imposes body and field limits. The browser stores drafts locally, and workspace exports include submitted excerpts and review decisions; share them only when appropriate.
