# Backup and recovery

Source code and podcast text metadata are stored in GitHub. Operational data lives in Cloudflare D1 and should be exported to SQL regularly.

The backup workflow requires a Cloudflare API token and account ID. Store these values only as GitHub Actions secrets.

## Recovery

1. Download the required workflow artifact and extract the ZIP file.
2. Place `podcast-d1.sql` in a `backup` directory at the repository root.
3. Preferably create a new, empty D1 database so that an existing destination is not overwritten accidentally.
4. Update the database name and ID in `worker/wrangler.toml` to match the new destination.
5. From the repository root, run:

   ```bash
   npx wrangler d1 execute podcast-platform-db --remote --config worker/wrangler.toml --file backup/podcast-d1.sql --yes
   ```

   If you changed the database name, replace `podcast-platform-db` with the new name.
6. Verify tables, indexes, and core records.
7. Test service health, the RSS feed, and an audio HEAD request.

Restoration can overwrite destination data. Do not treat this guide as a verified operational procedure until an independent restore test has passed on a test database.