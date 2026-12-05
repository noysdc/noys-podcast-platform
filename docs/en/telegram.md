# Telegram bot

The Telegram bot is an optional private administration interface. Episode Markdown files in GitHub remain the source of truth; the bot uses a restricted token to access them.

To enable it, apply the Telegram-related D1 migrations, then configure the bot token, webhook secret, and administrator identifiers as Worker settings. Never commit tokens or expose private identifiers.

The bot uses a webhook and must accept updates only from the authorized administrator and private chat. Current features include draft creation, limited episode metadata editing, and reports. Live integration and access-control tests remain part of the public-release review.