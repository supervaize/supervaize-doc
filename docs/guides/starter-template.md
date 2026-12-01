---
title: Starter template and readiness check
sidebar_label: Starter template
sidebar_position: 5
description: An agent that already meets the Supervaize requirements, ready for your logic, and a script that checks it is ready.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Starter template and readiness check

The template is a working agent that already meets the eight requirements of the [I already have an agent](./make-your-agent-supervaize-ready) guide. It requires Python 3.12 or later and Supervaizer 1.13.0 or later.

**[Get the template on GitHub](https://github.com/supervaize/supervaize-agent-template)**: select **Use this template** to make your own copy, or clone it (code in English, README in English and French).

[Download ZIP](https://github.com/supervaize/supervaize-agent-template/archive/refs/heads/main.zip) · [Template changelog](https://github.com/supervaize/supervaize-agent-template/blob/main/CHANGELOG.md)

## What it contains

| File | Role |
|---|---|
| `agent.py` | **Your logic**: `list_items()` turns the form into items to process, `process_item()` processes one item and returns its output and cost. |
| `controller.py` | The generic controller: form, idempotent start, background work, `job.sync`, `job.stop`, human review, isolation between Studio workspaces. It does not depend on the SDK. |
| `supervaizer_control.py` | The SDK wiring: name, presentation in Studio, parameters, registration. |
| `verify_agent.py` | The readiness check (see below). |
| `tests/` | Tests that call the controller the way Studio does. |
| `.env.example`, `requirements.txt`, `pyproject.toml`, `.gitignore` | Configuration, ready for a host such as Render (see step 8 of the [express guide](./express-guide)). |

The template organizes the work like this: one **job** per run, a **Run** case that follows the run and ends with human review, and one case per processed **item**, with its step and cost. The job total counts each item charge once. The Run summary step costs zero. If this mapping does not fit your agent, adapt it (see [Missions, Jobs, Cases, Steps](/docs/supervaizer-controller/core-concepts)).

## Get started

<Tabs groupId="os">
<TabItem value="mac" label="Mac">

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[dev]'
python -m pytest -q
supervaizer start --local
```

</TabItem>
<TabItem value="linux" label="Linux">

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[dev]'
python -m pytest -q
supervaizer start --local
```

</TabItem>
<TabItem value="windows" label="Windows (PowerShell)">

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e '.[dev]'
python -m pytest -q
supervaizer start --local
```

</TabItem>
</Tabs>

Run these commands from the agent folder, without Studio workspace authorization settings for the local test. The tests exercise the v2 actions. To call the running controller, use `/a2a`.

The demo runs without a provider key. To use a workspace-specific key, follow the [encrypted parameters guide](/docs/supervaizer-controller/parameters).

Then customize three places:

1. `supervaizer_control.py`: `AGENT_NAME`, `AGENT_SLUG` (the name in lowercase, with dashes), `CATALOG` (bump at every form change), the presentation and the parameters.
2. `controller.py`, functions `start_fields()` and `read_inputs()`: your start form and its server-side validation.
3. `agent.py`: your logic.

Then connect the agent following [I already have an agent](./make-your-agent-supervaize-ready), from step 5.

## The readiness check

From the agent's folder, `verify_agent.py` checks what makes most connections fail, and tells you plainly what is missing. It never prints a secret value. It also works with an agent not built from the template: just copy the file into its folder.

```bash
python verify_agent.py
python verify_agent.py --url https://your-agent.example.com
```

| What it checks | Example message |
|---|---|
| Python version and Supervaizer install | `Python 3.11 found, 3.12 or later required` |
| `supervaizer_control.py`, `pyproject.toml` and `.gitignore` | `.env is not ignored by git` |
| Variables written by `supervaizer login` | `SUPERVAIZE_API_KEY missing: run supervaizer login` |
| Addresses (format, hidden spaces) | `must be a full https:// address without spaces` |
| `SUPERVAIZER_SERVER_ID` | `not set: a new agent identity at every restart` |
| The workspace verification address (JWKS) | `HTTP 404, no keys` |
| The agent's public address | `unreachable: is the agent or the tunnel running?` |

The script returns 0 when everything required is in order: you can add it to your deployment pipeline.

*Written for Supervaizer 1.13.0 (December 2026).*
