---
topic: architecture
stack: template
parts: db, auth
decided: 2026-12-01
test: Docker on this computer
production: about $5 a month
---
# How Shift Meals is built

A web app with sign-in and a database.

## The parts

| Part | What it does | Test version | Production version |
|---|---|---|---|
| Database | keeps rotas and meals | Docker | Supabase |
| Sign-in | keeps each person's rota private | Docker | Supabase |
