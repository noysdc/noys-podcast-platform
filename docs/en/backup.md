# Backup and recovery

Source code and podcast text metadata are stored in GitHub. Operational data lives in Cloudflare D1 and should be exported to SQL regularly.

The backup workflow requires a Cloudflare API token and account ID. Store these values only as GitHub Actions secrets.

## Recovery

1. Download the required SQL artifact from the workflow run.
2. Verify the destination database before executing anything.
3. To avoid accidental overwrites, preferably create a new, empty D1 database and verify its name and ID separately.\n4. From the `worker` directory, execute the file against the destination database:\n\n   ```bash\n   npx wrangler d1 execute YOUR_DATABASE_NAME --remote --file ../backup/podcast-d1.sql\n   ```\n\n   Replace `YOUR_DATABASE_NAME` with the actual destination name.
4. Verify tables, indexes, and core records.
5. Test service health, the RSS feed, and an audio HEAD request.

Restoration can overwrite destination data. Do not treat this guide as a verified operational procedure until an independent restore test has passed.