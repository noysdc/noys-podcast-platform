# Publishing episodes

Each episode is described by a Markdown file with YAML front matter. Start from `podcasts/{slug}/episodes/_template.md`.

## Workflow

1. Copy the template and complete the title, description, status, and publication metadata.
2. Upload the audio file to a GitHub Release using the exact filename declared in the metadata.
3. Keep the episode in draft status initially.
4. Run the publishing workflow to verify audio metadata and write generated technical fields back to the Markdown file.
5. Review the result, then schedule or publish the episode.

Draft and archived episodes are excluded from the public feed. Do not change a published episode GUID without a planned migration.