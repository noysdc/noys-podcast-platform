# Architecture

The platform has three primary components:

- **GitHub** stores podcast configuration, episode Markdown, and application source.
- **Cloudflare Workers** serves prebuilt RSS feeds and public podcast and audio routes.
- **Cloudflare D1** stores structured application data and request aggregates.

Each podcast has its own `podcasts/{slug}/` directory. Episode Markdown files remain the source of truth. An automated workflow builds `episodes.json` as a compact read index and `feed.xml` as the finished RSS feed. The Worker serves the prebuilt feed; YAML parsing and RSS generation happen during publishing, not on feed requests. Podcast IDs and episode GUIDs must remain stable.

## Public routes

- `/{podcast-slug}/feed.xml` — RSS feed
- `/{podcast-slug}/audio/{episode-id}` — stable audio route
- `/{podcast-slug}/e/{episode-id}` — episode route
- `/{podcast-slug}/chapters/{episode-id}.json` — chapter metadata when available
- `/feed.xml` — primary podcast feed alias
- `/health` — service health

## Limitations

GitHub Releases is currently used for audio storage. It is not yet a guaranteed podcast CDN. Server analytics measure requests, not unique listeners or verified plays.