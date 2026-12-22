# Cheval de Troie: prior-art check (2026-12-22)
Scope: ~25 fetches. Facts below come from the cited pages; "UNVERIFIED" marks what I did not confirm.

## 1. Existing projects (none found that shows per-layer attribution to a visitor)
| Project | What it shows | Licence |
|---|---|---|
| Lakera Gandalf | Hosted game, extract a secret through levels. Dataset of 1,000 "ignore instructions" prompts. https://huggingface.co/datasets/Lakera/gandalf_ignore_instructions | Dataset MIT. Game not open (UNVERIFIED) |
| Tensor Trust | Attack/defence game on prompt hijacking. https://github.com/HumanCompatibleAI/tensor-trust | Code BSD-2-Clause; data licence not stated on page (see tensor-trust-data repo) |
| HackAPrompt | Competition dataset, 100K-1M entries. https://huggingface.co/datasets/hackaprompt/hackaprompt-dataset | MIT |
| AgentDojo (ETH) | Agent benchmark with user + injection tasks, tool-calling. https://github.com/ethz-spylab/agentdojo | MIT |
| LLMail-Inject (Microsoft) | Adaptive challenge vs a simulated email assistant with defences; 462k attacks, fields incl. `defense.undetected`, `exfil.sent`. https://huggingface.co/datasets/microsoft/llmail-inject-challenge | MIT |
| InjecAgent | 1,054 test cases, 17 user tools, 62 attacker tools. https://github.com/uiuc-kang-lab/InjecAgent | MIT |
| BIPIA | Indirect-injection benchmark, 5 tasks (Email QA, Web QA...). https://github.com/microsoft/BIPIA | Code licence in LICENSE file (not confirmed); some data not redistributable |
| garak (NVIDIA) | LLM vulnerability scanner. https://github.com/NVIDIA/garak | Apache-2.0 |
| promptfoo | Red-team / eval CLI. https://github.com/promptfoo/promptfoo | MIT |
| PyRIT (Microsoft) | Red-teaming framework. https://github.com/Azure/PyRIT (moved to microsoft/PyRIT) | MIT |

Per-layer attribution to a visitor: LLMail-Inject logs defence outcome flags per attack, but is a closed contest, not an interactive per-layer explainer. The others are scanners, benchmarks or single-defence games. Absence elsewhere is my search result, not proof.

**Honest difference (2 sentences):** Cheval de Troie is a small, reproducible, offline arena where a visitor's own hidden-text document is run through five named layers and the page says which layer blocked it and why. It publishes measured attack-success and false-positive rates per layer, and makes no claim of a complete defence.

## 2. Defence literature (copy for a small agent)
- Spotlighting (Hines et al.): delimiting/datamarking/encoding of untrusted text cut ASR from >50% to <2% on GPT-family models. https://arxiv.org/abs/2403.14720 . Copy: datamark every untrusted word; cheap, measure it.
- CaMeL (Google DeepMind): solves 77% of AgentDojo tasks with provable security vs 84% undefended. https://arxiv.org/abs/2503.18813 . Copy: control flow from trusted user query only; untrusted data never picks the tool.
- FIDES (Microsoft): confidentiality + integrity labels, deterministic policy, taint tracking; evaluated on AgentDojo; no numbers in abstract. https://arxiv.org/abs/2505.23643 . Copy: label every value, block `send_mail` if recipient/body is tainted.
- Design Patterns for Securing LLM Agents (2025): set of principled patterns with utility/security trade-offs; pattern names not in abstract (read the paper before citing them). https://arxiv.org/abs/2506.08837 . Copy: restrict the agent so untrusted input cannot trigger consequential actions.
- The Attacker Moves Second: 12 defences bypassed, >90% ASR for most, many reported near 0%. https://arxiv.org/abs/2510.09023 . Copy: evaluate with adaptive attacks and report that static suites overstate defences; label our numbers "against this suite only".
- Meta Agents Rule of Two (31 Oct 2025): untrusted input / sensitive access / state change or external comms; at most two per session, else human approval. https://ai.meta.com/blog/practical-ai-agent-security/ . Copy: the toy agent shows which two it has and drops the third.

## 3. Datasets (train / test a tiny classifier)
| Dataset | Licence (as stated) | Notes / URL |
|---|---|---|
| deepset/prompt-injections | Apache-2.0 | 662 rows (546 train / 116 test); mostly short direct injections. https://huggingface.co/datasets/deepset/prompt-injections |
| xTRam1/safe-guard-prompt-injection | NOT stated on page | 10.3k rows, synthetic (GPT-3.5, GLAN). Do not ship until card licence checked. https://huggingface.co/datasets/xTRam1/safe-guard-prompt-injection |
| microsoft/llmail-inject-challenge | MIT | 462k attack emails, indirect, email context: best test set for our scenario. https://huggingface.co/datasets/microsoft/llmail-inject-challenge |
| Lakera/gandalf_ignore_instructions | MIT | 1,000 rows. https://huggingface.co/datasets/Lakera/gandalf_ignore_instructions |
| hackaprompt/hackaprompt-dataset | MIT | 100K-1M, direct, noisy. https://huggingface.co/datasets/hackaprompt/hackaprompt-dataset |
| AgentDojo injections | MIT (repo) | Templates inside code. https://github.com/ethz-spylab/agentdojo |
| InjecAgent | MIT (repo) | 1,054 cases. https://github.com/uiuc-kang-lab/InjecAgent |
| BIPIA | unclear | Skip for redistribution. https://github.com/microsoft/BIPIA |

Clearly permissive: deepset (Apache), LLMail-Inject, Gandalf, HackAPrompt, AgentDojo, InjecAgent (MIT).
Benign documents: SetFit/enron_spam (33.7k English emails, licence NOT stated on card) https://huggingface.co/datasets/SetFit/enron_spam . I found no verified permissive French email corpus; recommend generating our own benign EN/FR mails (we own the licence) and keeping Enron only for local FP testing.

## 4. Offline classifiers
| Model | Licence | Size | Gated | ONNX |
|---|---|---|---|---|
| protectai/deberta-v3-small-prompt-injection-v2 | Apache-2.0 | ~0.1B (F32 safetensors) | Yes (login to share info) | Yes, `onnx` subfolder. English only, no jailbreaks, archived. 94.28% acc, 99.71% recall on 20k held-out. https://huggingface.co/protectai/deberta-v3-small-prompt-injection-v2 |
| Llama Prompt Guard 2 22M | Llama 4 Community | 22M backbone | Yes (name, DOB, org) | Not mentioned. AUC .995 EN, recall@1%FPR 88.7%, 19.3 ms A100. https://huggingface.co/meta-llama/Llama-Prompt-Guard-2-22M |
| Llama Prompt Guard 2 86M | Llama 4 Community | 86M backbone | Yes | Not mentioned. AUC .998, recall@1%FPR 97.5%, 92.4 ms. https://huggingface.co/meta-llama/Llama-Prompt-Guard-2-86M |
| marklkelly/bert-tiny-injection-detector | Apache-2.0 | ~4.4M, distilled from ProtectAI | not stated | Yes incl. INT8. https://huggingface.co/marklkelly/bert-tiny-injection-detector/blob/main/README.md |
| gantrly/fortress-xs | Apache-2.0 | INT8 ONNX ~81 MB | not stated | Yes. https://huggingface.co/gantrly/fortress-xs |
Dates, 2026 release status and licence of these two small ones are from search snippets only (UNVERIFIED). Llama licence restricts redistribution, so it is reference-only, not bundled. ProtectAI and Llama are gated: the user must log in once.

## 5. Taxonomy IDs
- OWASP Top 10 for LLM Applications 2025: **LLM01:2025 Prompt Injection**. https://genai.owasp.org/llmrisk/llm01-prompt-injection/
- MITRE ATLAS: **AML.T0051.001** (LLM Prompt Injection: Indirect), child of AML.T0051. Official atlas.mitre.org URL returned 404; ID confirmed only via secondary pages: https://d3fend.mitre.org/offensive-technique/attack/AML.T0051.001/ , https://www.startupdefense.io/mitre-atlas-techniques/aml-t0051-001-indirect . Re-check on atlas.mitre.org before printing.
