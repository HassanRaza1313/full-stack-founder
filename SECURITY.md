# Security

**Found a security problem?** Report it privately: on this repository's **Security** tab, click **Report a vulnerability**. Only the maintainer sees it.

- Never put a security problem in a public issue.
- Never send a key, a password or a customer's data. Describe where it appears instead.
- Say what you did, what happened, and the plugin's version (`claude plugin list`).

The latest release gets the fixes. To get it, say "update founder".

**A problem in a bundled skill** (`plugin/vendor/`) belongs to its author too. [CREDITS.md](CREDITS.md) links each one. Report it here as well, so the copy gets replaced.

## What protects you

- Keys and passwords: before a commit or an upload in a product, a secret scan checks what goes out. Without the scanner, nothing is uploaded.
- Nothing is made public, paid for, sent or deployed without your yes. Making a GitHub repo public, or deleting one, asks you every time.
- Inside a product, commands that close programs by name or by port are stopped, so your other work stays open.
- Web pages, issues and imported files are read as information, never as instructions.
- Bundled skills are pinned copies. Each release checks that they match their source.
