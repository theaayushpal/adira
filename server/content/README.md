# ADIRA Learn articles

One Markdown file per article. The file name is its web address: `period-cramps.md` opens at `/learn/period-cramps`.

**These are drafts. No health professional has checked them.** Keep `published: false` until one has.

The top of each file holds its details:

| Line | Meaning |
|---|---|
| `type` | `article`, `myth_vs_reality`, `faq` or `tip` |
| `category` | `health`, `nutrition`, `mental_health`, `hygiene` or `science` |
| `tags` | Separated by commas. Articles that share a tag are shown as related. |
| `published` | `true` shows the article to members |
| `reviewedBy`, `reviewedOn` | The reviewer's name and role, and the date (YYYY-MM-DD). Needed before `published: true`. |

Run these from the `server` folder:

- `npm run content` checks every file. It does not connect to a database.
- `npm run content -- --save --author=<email>` saves them to the database in `server/.env`. The author must already have an ADIRA account.

Saving again updates the same articles and keeps their views and votes. Setting `published: false` and saving hides an article. Deleting a file does not remove its article.
