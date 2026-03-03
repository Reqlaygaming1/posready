# Contributing / Dev discipline

## First setup checklist
- [ ] Install Node (LTS) and PostgreSQL
- [ ] Set `DATABASE_URL` (see `.env.example`)
- [ ] Run `npm install` + `npm run install:all`
- [ ] Run `npm run db:migrate`
- [ ] Run `npm run dev:all`

## Git workflow (recommended)
- `main` = stable
- `dev` = active development
- Feature branches: `feat/<name>`

## Commit convention (simple)
- `feat:` new feature
- `fix:` bugfix
- `refactor:` code changes without feature changes
- `docs:` documentation updates
- `chore:` tooling / deps

Example:
- `feat: add ticket add-line endpoint`
