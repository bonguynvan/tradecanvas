# Security policy

## Supported versions

Fixes go into the latest release of each `@tradecanvas/*` package. Please check that a problem still happens on the latest version before you report it.

| Packages | Supported |
|---|---|
| The latest 3.x release of `chart`, `core`, `commons`, `analytics` and `mcp` | Yes |
| The latest 0.x release of `script` | Yes |
| The latest 2.0.x release of `react`, `vue` and `svelte` | Yes |
| Earlier releases (2.x of `chart`, `core`, `commons`, `analytics` and `mcp`, and 1.x) | No, please upgrade |

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately through GitHub instead:

1. Open the repository's [Security tab](https://github.com/bonguynvan/tradecanvas/security).
2. Choose **Report a vulnerability** and describe the problem, the versions it affects, and how to reproduce it.

You'll get a reply within a week. Once a fix is released, the advisory is published with credit to you, unless you'd rather stay anonymous.

## Scope

TradeCanvas runs in the browser and draws data it's given. Reports we're most interested in:

- script injection through data, symbol names, drawing text, news items or any other string the library renders;
- data adapters sending requests or credentials somewhere they shouldn't;
- layouts or saved state that run code when loaded.
- the MCP server (`@tradecanvas/mcp`) reading or writing anything beyond its own catalog.

The demo site and its sample data feeds are in scope only where they show a flaw in the packages themselves.
