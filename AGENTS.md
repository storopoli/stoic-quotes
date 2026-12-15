# Rules

| Rule | Enforced by |
| --- | --- |
| A quote's author is a name in `ROSTER_AUTHORS` | `findRosterAuthorErrors` in `scripts/validate.mjs`, called from `npm test` and `npm run build` |
| One wording per quote in `data/quotes.json` | `findQuoteDuplicates` in `scripts/validate.mjs`, called from `npm test` and `npm run build` |
