# unified-mcp

Multi-agent MCP system with swarm intelligence.
Run a local AI agent that can search the web, manage files,
interact with GitHub, check weather, and execute code.

## Install

```bash
npm i unified-mcp
```

## Usage

```bash
npx unified-mcp          # start
npx unified-mcp reset    # reset API keys
npx unified-mcp update   # update to latest
npx unified-mcp stop     # stop all processes
```

## Requirements

- Node.js 18+
- Python 3.8+

## What it can do

- Web search via DuckDuckGo
- Read/write files in local sandbox
- GitHub repo management
- Weather for any city
- Run Python code snippets
- System info

## API Keys needed

- Groq (free at console.groq.com)
- GitHub PAT (optional)
