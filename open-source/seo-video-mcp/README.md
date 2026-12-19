# SEO and video helper (free MCP server)

A small, free tool that plugs into AI assistants (Claude, Cursor and any app that supports MCP) and does four jobs:

- **check_page_seo**: checks one web page for basic search problems and lists fixes in plain words.
- **make_youtube_chapters**: turns a timed transcript into a YouTube chapter list that follows YouTube's rules.
- **youtube_title_ideas**: ten title patterns for a topic, written the way people search.
- **list_products**: the SEO Web and Video catalogue and prices, read from https://seowebandvideo.com/pricing.json.

One Python file. No packages to install. MIT licence.

## Install

1. Download `server.py` from https://seowebandvideo.com/open-source/seo-video-mcp/server.py
2. Add it to your AI app's MCP settings, for example in Claude Desktop's `claude_desktop_config.json`:

```json
{ "mcpServers": { "seo-video-helper": { "command": "python3", "args": ["/full/path/to/server.py"] } } }
```

3. Restart the app and ask: "Check https://example.com for SEO problems."

## Made by

SEO Web and Video, part of Evolve Earth. Free guides: https://seowebandvideo.com/guides/
