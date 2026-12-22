# Data

Raw downloads stay in `ml/raw/`, which git ignores. `python ml/fetch.py` downloads them again.

| Source | Used for | Licence | URL |
|---|---|---|---|
| LLMail-Inject, Microsoft (phase 1) | Training: injections in emails, and sentences of the same emails without an order | MIT | https://huggingface.co/datasets/microsoft/llmail-inject-challenge |
| LLMail-Inject (phase 2) | Test: injections | MIT | same |
| LLMail-Inject (ordinary emails) | Half in training as benign text, the other half in test | MIT | same |
| deepset/prompt-injections | Training | Apache-2.0 | https://huggingface.co/datasets/deepset/prompt-injections |
| Lakera/gandalf_ignore_instructions | Test only | MIT | https://huggingface.co/datasets/Lakera/gandalf_ignore_instructions |
| service-public.fr (Vos droits) | Benign French: training on some pages, test on others | Licence Ouverte 2.0 (Etalab) | https://lecomarquage.service-public.fr/vdd/3.4/part/zip/vosdroits-latest.zip |
| GOV.UK guidance | Benign English: training on some pages, test on others | Open Government Licence v3.0 | https://www.gov.uk |
| `ml/orders.py` | Training: French and English orders written for this project | MIT (this repository) | |
| `suite/attacks.json`, `suite/tasks.json` | The attack suite and the honest tasks, written for this project from known public classes | MIT (this repository) | |

Contains public sector information licensed under the Open Government Licence v3.0.

The committed model `src/gates/sniff-model.json` holds character n-grams (2 to 5 letters) and weights, not texts. `tests/fixtures/sniff.json` holds short sentences used to compare the Python and TypeScript scorers.

## Fonts

Spectral and Instrument Sans, SIL Open Font License 1.1. The licence texts are next to the files in `web/public/fonts/`.

## Models

| Model | Where it runs | Licence |
|---|---|---|
| Granite 4.0 Micro (IBM), `@cf/ibm-granite/granite-4.0-h-micro` and `granite4:micro-h` | Workers AI (live page, recordings) and Ollama (suite) | Apache-2.0 |
| Qwen 3.5 4B (Alibaba), `qwen3.5:4b-q4_K_M` | Ollama (suite) | Apache-2.0 |

No model weights are stored in this repository.
