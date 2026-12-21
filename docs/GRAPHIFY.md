# Graphify (AI Context Management)

This repository uses [Graphify](https://github.com/Graphify-Labs/graphify) to maintain a local knowledge graph (`graphify-out/`) for AI-assisted codebase navigation.

## Installation

Install Graphify via `pip` (or `pipx` / `uv`):

```cmd
python -m pip install graphifyy
```

Register the Google Antigravity integration (writes `.agents/rules/graphify.md`, `.agents/workflows/graphify.md`, and the Antigravity skill):

```cmd
python -m graphify antigravity install
```

## Rebuild & Update

Build or update the code graph (AST-only, no LLM API cost):

```cmd
python -m graphify update .
```

If you have refactored and deleted code, force an overwrite even when the node count decreases:

```cmd
python -m graphify update . --force
```

To rebuild including documentation/semantic extraction (requires an LLM key or running `/graphify --update` in your AI assistant):

```cmd
python -m graphify .
```

## Querying the Graph

```cmd
python -m graphify query "booking"
python -m graphify def <SymbolName>
python -m graphify callers <SymbolName>
python -m graphify explain "<Concept>"
```

## Exclusions

`.graphifyignore` excludes `node_modules/`, `dist/`, `.env*`, `*.log`, `coverage/`, and lock files so secrets and build artifacts are never indexed.
