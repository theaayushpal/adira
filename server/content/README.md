# ADIRA Learn articles

One Markdown file per article. The file name is its web address: `period-cramps.md` opens at `/learn/period-cramps`.

**No expert has checked these articles.** ADIRA is a portfolio project, so they are published with a “Not expert-reviewed” label. Only fill in `reviewedBy` when a qualified person really has checked the article.

The top of each file holds its details:

| Line | Meaning |
|---|---|
| `type` | `article`, `myth_vs_reality`, `faq` or `tip` |
| `category` | `menstrual_health`, `ayurveda`, `history_culture`, `wellness` or `reading` |
| `tags` | Separated by commas. Articles that share a tag are shown as related. |
| `status` | `draft` (unfinished), `review_required` (ready for an expert), `reviewed` (checked, still hidden) or `published` (members can see it) |
| `updatedOn` | The day the text last changed (YYYY-MM-DD) |
| `reviewedBy`, `reviewedOn` | The reviewer's name and role, and the date (YYYY-MM-DD). Needed for `reviewed`. Without them a published article is labelled “Not expert-reviewed”. |

Every article ends with a `## Sources` list of links. Cite only pages you have opened.

Run these from the `server` folder:

- `npm run content` checks every file. It does not connect to a database.
- `npm run preview:learn` shows every article, drafts included, at http://localhost:5180/learn. It uses a temporary database that disappears when you stop it.
- `npm run content -- --save --author=<email>` saves them to the database in `server/.env`. The author must already have an ADIRA account.

Saving again updates the same articles and keeps their views and votes. Changing `status` back from `published` and saving hides an article. Deleting a file does not remove its article.
