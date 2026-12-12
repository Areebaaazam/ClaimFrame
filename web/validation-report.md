# ClaimFrame: 12-paper validation

Tested on the published prototype on 12 December 2026. The corpus used 12 distinct abstracts fetched from the DataCite registry, each with an arXiv DOI. The selected claim was whether text-to-image evaluation should check spatial relations, attribute binding and object counting separately. This was a workflow and retrieval spot check, not a systematic review or an estimate of model accuracy.

## Verified behavior
- Browser: imported all 12 papers, opened 12 review cards, excluded and restored GenEval, then verified the evidence report downloaded.
- API: grouped two cards under GenEval, removed both at once, and restored the original counts exactly. Excluding all seven labelled groups retained the four unlabelled papers without counting them as separate benchmark groups.
- Validation: a 13th source was rejected. An arXiv PDF and DOI for the same paper were detected as a duplicate. Every returned passage matched its recorded span exactly.

## Excluding GenEval (12 → 10 papers retained)

| Claim aspect | Papers marked as support before → after | Labelled groups with support before → after |
| --- | --- | --- |
| Spatial relations | 4 → 3 | 4 → 3 |
| Attribute binding | 3 → 2 | 2 → 1 |
| Object counting | 4 → 3 | 3 → 2 |

These counts use test review decisions, not automatic truth labels. The second GenEval record was the [Stable Diffusion 3 paper](https://arxiv.org/html/2403.03206), which also uses other benchmarks. For this test it was assigned to GenEval only, to exercise the shared-group feature. The prototype cannot yet remove only one dataset’s results from a multi-benchmark paper.

## Passage retrieval spot check

| Aspect | Directly useful results / suggestions returned |
| --- | --- |
| Spatial relations | 4 / 4 |
| Attribute binding | 3 / 5 |
| Object counting | 4 / 5 |

The three less-specific results were generic attribute or relationship statements, or a spatial-relations passage retrieved for counting on the shared term “object”. One useful binding result from Attend-and-Excite was missed during the first manual relevance labeling and counted after inspection. The same reviewer supplied these labels and checked the suggestions, so this is only a diagnostic. The coverage counts above apply to the chosen excerpts and labels, not to all results in each paper.

## Sources
- [GenEval: An Object-Focused Framework for Evaluating Text-to-Image Alignment](https://doi.org/10.48550/arXiv.2310.11513)
- [T2I-CompBench++: An Enhanced and Comprehensive Benchmark for Compositional Text-to-image Generation](https://doi.org/10.48550/arXiv.2307.06350)
- [GenAI-Bench: Evaluating and Improving Compositional Text-to-Visual Generation](https://doi.org/10.48550/arXiv.2406.13743)
- [Benchmarking Spatial Relationships in Text-to-Image Generation](https://doi.org/10.48550/arXiv.2212.10015)
- [TIFA: Accurate and Interpretable Text-to-Image Faithfulness Evaluation with Question Answering](https://doi.org/10.48550/arXiv.2303.11897)
- [Make It Count: Text-to-Image Generation with an Accurate Number of Objects](https://doi.org/10.48550/arXiv.2406.10210)
- [Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://doi.org/10.48550/arXiv.2403.03206)
- [ELLA: Equip Diffusion Models with LLM for Enhanced Semantic Alignment](https://doi.org/10.48550/arXiv.2403.05135)
- [Attend-and-Excite: Attention-Based Semantic Guidance for Text-to-Image Diffusion Models](https://doi.org/10.48550/arXiv.2301.13826)
- [Photorealistic Text-to-Image Diffusion Models with Deep Language Understanding](https://doi.org/10.48550/arXiv.2205.11487)
- [CLIPScore: A Reference-free Evaluation Metric for Image Captioning](https://doi.org/10.48550/arXiv.2104.08718)
- [GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium](https://doi.org/10.48550/arXiv.1706.08500)
