# AI Evaluation

## Evaluation Dimensions
Intent accuracy, tool accuracy, parameter accuracy, retrieval quality, factuality, safety, refusal/confirmation behavior, latency and cost.

## Dataset
Maintain versioned representative tasks with expected outcomes.

## Metrics
Tool-call success, unauthorized-action rate, false-success rate, retrieval precision/recall, task completion, user correction rate and latency.

## Release Gate
No model/prompt change should ship if it causes unacceptable regression in safety or core task success.
