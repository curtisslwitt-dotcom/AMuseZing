# AMuseZing

**A free tool for any business owner: find out what Muse can do for your business, design your first agent, and take the setup plan home — in about 20 minutes, with no account and no download.**

Open AMuseZing: https://amusezing.curtiss-l-witt.chatgpt.site/

GitHub Pages edition: https://curtisslwitt-dotcom.github.io/AMuseZing/

Muse is Meta's personal AI agent. AMuseZing answers the question every small business owner asks first — "what can it actually do for *my* business?" — with real, documented cases, not promises.

## The three rooms

1. **Discover — "What can Muse do for you?"** Type your industry and what you specialize in. The tool matches you to real Muse use cases from businesses like yours — what Muse actually did, as reported, with the evidence shown on every card. You leave with your top 3 Muse jobs, ranked.
2. **Design — "Your first agent."** Pick your top job and design the agent the process-mapping way: what goes in, the steps in order, what comes out, who approves what, and what good looks like. You leave with a one-page agent blueprint.
3. **Execute — "Your setup plan."** The plan to run that agent: what it watches, what it does, what it must never do without you, and the one number that tells you it worked. You decide; the agent executes the approved plan.

Each room hands its answer to the next, so nothing is typed twice. The visit ends in one printable report: your top 3 jobs, your blueprint, your setup plan — and one invitation at the bottom.

## Screenshots

![AMuseZing agent planner](docs/screenshots/dashboard.png)

![The final report — top 3 jobs with the real cases behind them](docs/screenshots/report.png)

![The grocer worked example — a real reported case](docs/screenshots/example-grocer.png)

## Run a visit in 20 minutes

Enter an industry on the welcome screen and choose **Show me examples**. Browse the results immediately, or use **Refine by task** to focus on a business function. Star relevant examples to make a shortlist. Owners who want a setup plan can continue through Design and Execute, then print or save their report. Your work is saved in your browser, so you can stop and resume. The grocer’s worked example opens from the photo on the welcome screen if you want to see what "done" looks like first.

Use **Workspace** to export or restore a JSON draft. Existing drafts from the original planner are supported on the same browser and site address. The final report also offers a print/PDF layout and a Markdown jobs download. To move between the hosted editions or devices, download your work and open that JSON file in the other edition. Case details expand on demand.

## The evidence, in plain words

Every match card shows its evidence label, because a case is only as strong as its evidence:

- **Named business** — a real business, named in the source, doing this with Muse (strongest)
- **Independent test** — an independent party scored or tested it
- **Community-reported** — an owner reported it themselves; not independently measured
- **Independent guide** — an independent guide describing the work
- **Meta capability** — Meta says Muse can do this; not a named business doing it
- **Meta-sponsored** — the numbers are the business's own claims in a sponsored piece, not independent proof
- **Suggested prompt** — a guide's suggested prompt; nobody is documented doing this yet (weakest — and it never outranks a real case)

Results are shown **as reported** by the source, never as a promise about your business. Where the file reports a time, the card shows it as reported. Where it does not, the card says "no time reported." The tool never invents hours saved, and never guarantees an outcome.

## The eight business functions

The 55 documented cases fall into eight functions — the "what eats your time" picks in Room 1:

| Function | Cases |
|---|---|
| Lead generation and sales | 11 |
| Content and social media | 8 |
| Customer follow-up and communication | 7 |
| Email, calendar and daily operations | 7 |
| Research and decision-making | 7 |
| Automations and delegated helpers | 6 |
| Customer service | 5 |
| Spaces / small apps built in Muse | 4 |

## How to run it locally

Download and unzip the source package, then open `index.html` in a browser. That is all — there is no build step, no server, and nothing to install. Your work is saved in your browser's local storage only; no data is sent to any server.

## How the data stays honest

The cases ship in `data/use-cases.json`, built from `muse-business-use-cases-facts.xlsx` (the "Use cases" sheet, 55 rows) by `data/build-cases.py`. To update the cases, update the spreadsheet and re-run the script — the tool never edits cases by hand in code. Industry tags live in the build script as a hand-checked mapping, because the file has no industry column.

## How to contribute

Star and fork. Good first issues:

- A new industry tag set (add tags for an industry the file covers thinly)
- A new worked example from another Named business case in the file
- A translation of the screens

Please keep the honesty rules: no invented cases, results, or hours; every new case needs a source URL and an evidence label.

## License

MIT — free to use, share, and fork, with credit. See [LICENSE](LICENSE).

## About

Built by The Black Friday Agency for owners who do the work and want hours back. AMuseZing is the front door to the Muse deal: free training first, then a free Strategy Session where your first agent gets set up.

---

**Found a job Muse could take off your plate? [Book a free Strategy Session](https://calendly.com/upp-moat) and we will set up your first agent together.**
