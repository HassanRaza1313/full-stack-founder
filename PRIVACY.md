# Privacy

**Full Stack Founder has no server and collects nothing.** It has no analytics and no account. It runs in your Claude Code, on your computer.

## What goes where

| Who | What they get | When |
|---|---|---|
| **Anthropic** | What you type, and the files Claude reads for the job | Always: it's how Claude Code works, under your own plan and its terms |
| **GitHub** | Your workspace and your products, in your own account, private by default | When you set up, save or upload. "Only on this computer" is also a choice |
| **Websites** | Searches and page visits, like in a browser | During research, design and name checks |
| **Hosts and services** (Cloudflare, Vercel, Supabase, Stripe and others) | Your product and its data | Only if you choose them and say yes |

Each has its own privacy terms.

## On your computer

- Your ideas, notes and products are in your workspace and products folders.
- A small settings folder keeps your choices and how long past jobs took.
- Keys go in a settings file (`.env`) that is never uploaded. You paste them yourself. Never paste a key into the chat.

## Your choices

- **Update check:** once a day it asks GitHub if there's a newer version. To turn it off, set `"updateCheck": false` in `studio.config.json`.
- **Remove it:** `claude plugin uninstall founder@full-stack-founder`. Your workspace and your products stay: they're yours. Delete them, and their GitHub copies, yourself if you want them gone.

Your product needs its own privacy page for its customers. The plugin can draft one; a lawyer should check it.
