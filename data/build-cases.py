#!/usr/bin/env python3
"""Build data/use-cases.json from the Muse business use cases facts file.

Source of truth: muse-business-use-cases-facts.xlsx ("Use cases" sheet, 55 rows).
This script never invents cases: every row in the spreadsheet becomes one case
in the JSON. Industry tags are derived from the business description at build
time, in the fixed mapping below, reviewed by hand -- the file has no industry
column, so the mapping lives here and is checked, not guessed at run time.

Rows that are limits/cautions rather than jobs (the Reuters checkout test, the
"what Muse does NOT do" guide, the Spaces limits note, and the third-party
connector caution) are kept in the file with kind "limit": the matcher never
ranks them as jobs, and the tool shows them under "Honest limits" instead.

Usage: python3 data/build-cases.py [path-to-xlsx]
Output: data/use-cases.json (same directory as this script).
"""

import json
import re
import sys
from pathlib import Path

import openpyxl

HERE = Path(__file__).resolve().parent
DEFAULT_XLSX = Path(
    "/home/hatch/workspace/your_files/muse-use-cases-data/"
    "muse-business-use-cases-facts.xlsx"
)

EVIDENCE_RANK = {
    "Named business": 1,
    "Independent test": 2,
    "Community-reported": 3,
    "Independent guide": 4,
    "Meta capability": 5,
    "Meta-sponsored": 6,
    "Suggested prompt": 7,
}

EVIDENCE_PLAIN = {
    "Named business": "Named business — a real business, named in the source, doing this with Muse",
    "Independent test": "Independent test — an independent party scored or tested it",
    "Community-reported": "Community-reported — an owner reported it themselves; not independently measured",
    "Independent guide": "Independent guide — an independent guide describing the work",
    "Meta capability": "Meta capability — Meta says Muse can do this; not a named business doing it",
    "Meta-sponsored": "Meta-sponsored — the numbers are the business's own claims in a sponsored piece, not independent proof",
    "Suggested prompt": "Suggested prompt — a guide's suggested prompt; nobody is documented doing this yet",
}

# Hand-checked mapping, keyed by the exact use-case title in the spreadsheet.
# tags: industry tags used by the matcher. group: business group id -- rows
# with the same group are shown as ONE business card, strongest-evidence row
# first, the rest linked beneath. kind: "job" (default) or "limit".
TAGS = {
    "Audit email automations, stop double-emailing customers": {
        "tags": ["retail", "fashion", "ecommerce"], "group": "jaeluxe",
        "groupLabel": "JaeLuxe Shoetique — April Polk, Columbus, OH"},
    "Revamp brand guidelines + build UGC-influencer campaign": {
        "tags": ["retail", "fashion", "ecommerce"], "group": "jaeluxe",
        "groupLabel": "JaeLuxe Shoetique — April Polk, Columbus, OH"},
    "Morning inbox triage + day briefing": {
        "tags": ["beauty", "salon", "services"], "group": "beautimarx",
        "groupLabel": "BeautiMarx Studio — Stacee Russell, Knoxville, TN"},
    "Rescue an unread $25,000 trip email": {
        "tags": ["travel", "services"], "group": "tyesha",
        "groupLabel": "Travel agency owner (Tyesha)"},
    "Alert to connection opportunities + draft responses": {
        "tags": ["general"], "group": "alert-opportunities",
        "groupLabel": "Meta's stated capability (not a named business)"},
    "Find unreplied enquiries + draft follow-ups; Friday 90-day check-in list": {
        "tags": ["general"], "group": "unreplied-enquiries",
        "groupLabel": "Community prompt pattern (suggested, not a named case)"},
    "Catalogue photos turned into social ads in 15 minutes": {
        "tags": ["grocery", "retail"], "group": "mulholland",
        "groupLabel": "Mulholland Grocery — Tom Mulholland, Malvern, IA"},
    "Facebook Page work — independent scored test": {
        "tags": ["general"], "group": "fb-page-test",
        "groupLabel": "Independent test — AI Agents Library, Oct 10, 2026, free plan"},
    "Analyse Instagram comments, reels and stories for content ideas": {
        "tags": ["creator"], "group": "kirx",
        "groupLabel": "Creator Kirx Diaz"},
    "Find trending topics + unaddressed audience pain points": {
        "tags": ["agency", "creator"], "group": "adley",
        "groupLabel": "Adley, CEO of a viral-brands agency"},
    "461 raw ideas turned into a six-page content plan": {
        "tags": ["creator"], "group": "tc",
        "groupLabel": "Creator 'TC'"},
    "Auto cross-post top 20 Reels to other platforms": {
        "tags": ["creator"], "group": "careese",
        "groupLabel": "Creator Careese ('kwin')"},
    "Analyse content + create promotional campaigns": {
        "tags": ["general"], "group": "analyse-content",
        "groupLabel": "Meta's stated capability (not a named business)"},
    "Photograph time cards to total payroll": {
        "tags": ["grocery", "retail"], "group": "mulholland",
        "groupLabel": "Mulholland Grocery — Tom Mulholland, Malvern, IA"},
    "Handle ~80% of a $42,000/year assistant's work": {
        "tags": ["general"], "group": "shannon",
        "groupLabel": "Shannon Kin (her Muse is named 'Jeeves')"},
    "Track invoices, dashboards, map 308 saved locations, book tickets": {
        "tags": ["photography", "creator"], "group": "rube",
        "groupLabel": "Photography business ('Rube')"},
    "Audit over a million Drive files in under five minutes; bank read-only via Plaid": {
        "tags": ["creator", "music"], "group": "mickey",
        "groupLabel": "Singer-songwriter Mickey Shiloh"},
    "Run two businesses around the clock as a solo owner": {
        "tags": ["salon", "beauty", "food", "retail"], "group": "coco",
        "groupLabel": "'Coco' — nail salon + yogurt store, solo owner"},
    "'I'm underwater' triage prompt": {
        "tags": ["general"], "group": "underwater",
        "groupLabel": "Meta starter prompt (official)"},
    "Clear two months of admin backlog in one day": {
        "tags": ["general"], "group": "backlog",
        "groupLabel": "Community pattern (owner not named)"},
    "Turn 87,000 customer reviews into a SWOT in minutes": {
        "tags": ["ecommerce", "retail", "beauty"], "group": "livebearded",
        "groupLabel": "Live Bearded — Nathan Daggett, Phoenix, AZ"},
    "Frost data + food-safety compliance paperwork": {
        "tags": ["farm", "agriculture", "food"], "group": "bennett",
        "groupLabel": "Bennett Orchards — Henry Bennett, Frankford, DE"},
    "Growth plan + monthly financial review prompts": {
        "tags": ["general"], "group": "growth-prompts",
        "groupLabel": "Meta starter prompts (official)"},
    "Research a company before a call; research competitors and suppliers": {
        "tags": ["general"], "group": "research-prompts",
        "groupLabel": "Community pattern (suggested prompts, not named cases)"},
    "Research underpriced land, businesses for sale, car arbitrage": {
        "tags": ["general"], "group": "reddit-research",
        "groupLabel": "Reddit user, r/MuseAgent (Oct 12, 2026)"},
    "Scan local Facebook groups for roofing/service leads, daily report": {
        "tags": ["roofing", "contractor", "trades", "home-services"],
        "group": "roofing",
        "groupLabel": "Roofing companies — Contractor Dynamics / NAILED IT podcast"},
    "Facebook group leads turned into a scheduled meeting": {
        "tags": ["roofing", "contractor", "agency", "home-services"],
        "group": "fb-group-meeting",
        "groupLabel": "Reddit user (via Built With Muse)"},
    "Research 50 prospects + draft outreach in 3 minutes": {
        "tags": ["general"], "group": "fifty-prospects",
        "groupLabel": "Community (owner not named)"},
    "Write a full 14-page lead-generation strategy": {
        "tags": ["agency"], "group": "leadgen-strategy",
        "groupLabel": "Community (agency, owner not named)"},
    "Marketplace rental listing — rented in 14 days at full asking rent": {
        "tags": ["rental", "property", "real-estate"], "group": "rental-owner",
        "groupLabel": "Community (rental property owner, not named)"},
    "Watch Marketplace for furniture flips under $150": {
        "tags": ["retail", "ecommerce", "resale"], "group": "lilly",
        "groupLabel": "Furniture flipper 'Lilly'"},
    "'Find new customers' goal + Stripe revenue help": {
        "tags": ["general"], "group": "find-customers",
        "groupLabel": "Meta's stated capability (not a named business)"},
    "Third-party prospecting prompts need a custom connector — not native Muse": {
        "tags": ["general"], "group": "prospecting-caution", "kind": "limit",
        "groupLabel": "Caution — SuperAgnt prompts 26–30 (staging test, Nov 3, 2026)"},
    "Draft-only customer replies — no autonomous customer service": {
        "tags": ["general"], "group": "draft-replies",
        "groupLabel": "Meta's stated capability (not a named business)"},
    "Rental inquiries answered + viewings scheduled by Muse": {
        "tags": ["rental", "property", "real-estate"], "group": "rental-owner",
        "groupLabel": "Community (rental property owner, not named)"},
    "Reply to UGC-influencer applicants + send contracts": {
        "tags": ["retail", "fashion", "ecommerce"], "group": "jaeluxe",
        "groupLabel": "JaeLuxe Shoetique — April Polk, Columbus, OH"},
    "What Muse does NOT do in customer service": {
        "tags": ["general"], "group": "cs-limits", "kind": "limit",
        "groupLabel": "Independent guide — GetMuseHelp"},
    "Draft replies to bad reviews, thank-yous, weekly review checks": {
        "tags": ["general"], "group": "review-replies",
        "groupLabel": "Suggested prompts (not a named case)"},
    "Weekday 7 a.m. daily brief (recurring task)": {
        "tags": ["general"], "group": "daily-brief",
        "groupLabel": "Recurring-task pattern (Meta help on recurring tasks)"},
    "Standing daily lead scans of Facebook groups": {
        "tags": ["roofing", "contractor", "trades", "home-services"],
        "group": "roofing",
        "groupLabel": "Roofing companies — Contractor Dynamics / NAILED IT podcast"},
    "Standing auto cross-posting of every future Reel": {
        "tags": ["creator"], "group": "careese",
        "groupLabel": "Creator Careese ('kwin')"},
    "Standing morning Marketplace watch alerts": {
        "tags": ["retail", "ecommerce", "resale"], "group": "lilly",
        "groupLabel": "Furniture flipper 'Lilly'"},
    "Named delegated helpers with standing jobs": {
        "tags": ["general"], "group": "named-helpers",
        "groupLabel": "Pattern across community cases"},
    "Muse Mail — Muse's own @muse.ai address": {
        "tags": ["general"], "group": "muse-mail",
        "groupLabel": "Muse Mail (Meta feature)"},
    "Order tracker / client hub Spaces": {
        "tags": ["general"], "group": "spaces-examples",
        "groupLabel": "Meta's official examples (Nov 6, 2026 — no named business yet documented using one)"},
    "Order tracker / client hub prompts": {
        "tags": ["general"], "group": "spaces-prompts",
        "groupLabel": "Suggested prompts (independent guides, not named cases)"},
    "Build working apps via the Lovable connector": {
        "tags": ["general"], "group": "lovable",
        "groupLabel": "Meta's stated capability (not a named business)"},
    "Spaces limits — personal only, no sharing yet": {
        "tags": ["general"], "group": "spaces-limits", "kind": "limit",
        "groupLabel": "Meta (Nov 6, 2026)"},
    "JaeLuxe — updated numbers in Meta-sponsored re-publication": {
        "tags": ["retail", "fashion", "ecommerce"], "group": "jaeluxe",
        "groupLabel": "JaeLuxe Shoetique — April Polk, Columbus, OH"},
    "Mulholland Grocery — re-surfaced in a guide updated Dec 2": {
        "tags": ["grocery", "retail"], "group": "mulholland",
        "groupLabel": "Mulholland Grocery — Tom Mulholland, Malvern, IA"},
    "Bennett Orchards — website revised in minutes; frost logs compiled": {
        "tags": ["farm", "agriculture", "food"], "group": "bennett",
        "groupLabel": "Bennett Orchards — Henry Bennett, Frankford, DE"},
    "Poppy businesses — BYLT, Mercury, Hertz": {
        "tags": ["general"], "group": "poppy",
        "groupLabel": "BYLT / Mercury / Hertz (Poppy v1.0, Nov 13, 2026)"},
    "Loblaw connector — first Canadian retailer": {
        "tags": ["grocery", "retail"], "group": "loblaw",
        "groupLabel": "Loblaw (retailer, not an SMB)"},
    "Reuters holiday-shopping test — agent checkout reliability": {
        "tags": ["general"], "group": "reuters-test", "kind": "limit",
        "groupLabel": "Independent test — Reuters, published Nov 30, 2026"},
    "Bygga field test — weekly newsletter research on the free plan": {
        "tags": ["creator", "agency"], "group": "bygga",
        "groupLabel": "Independent test — Bygga, published Nov 25, 2026"},
}


def main() -> None:
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    wb = openpyxl.load_workbook(xlsx, data_only=True)
    ws = wb["Use cases"]
    rows = list(ws.iter_rows(values_only=True))
    header = [str(c).strip() for c in rows[0]]
    assert header[:9] == [
        "Use case", "Business function", "Named business / creator",
        "What they do with Muse",
        "Result or number (as reported by the source, not verified)",
        "Evidence", "Source URL", "Verified", "Top 10 rank",
    ], f"Unexpected header: {header}"

    cases = []
    used = set()
    for i, r in enumerate(rows[1:], start=1):
        title = (r[0] or "").strip()
        if title not in TAGS:
            raise SystemExit(f"Row {i}: no tag mapping for use case: {title!r}")
        used.add(title)
        m = TAGS[title]
        evidence = (r[5] or "").strip()
        if evidence not in EVIDENCE_RANK:
            raise SystemExit(f"Row {i}: unknown evidence label: {evidence!r}")
        cases.append({
            "caseId": f"c{i:02d}",
            "useCase": title,
            "function": (r[1] or "").strip(),
            "business": (r[2] or "").strip(),
            "whatTheyDo": (r[3] or "").strip(),
            "resultAsReported": (r[4] or "").strip(),
            "evidence": evidence,
            "evidenceRank": EVIDENCE_RANK[evidence],
            "evidencePlain": EVIDENCE_PLAIN[evidence],
            "sourceUrl": (r[6] or "").strip(),
            "verified": str(r[7]) if r[7] is not None else "",
            "top10": r[8] if isinstance(r[8], int) else None,
            "industryTags": m["tags"],
            "group": m["group"],
            "groupLabel": m["groupLabel"],
            "kind": m.get("kind", "job"),
        })
    unused = set(TAGS) - used
    if unused:
        raise SystemExit(f"Mapping entries with no spreadsheet row: {sorted(unused)}")

    out = {
        "source": "muse-business-use-cases-facts.xlsx — 'Use cases' sheet",
        "builtFrom": str(xlsx),
        "caseCount": len(cases),
        "note": "Results are as reported by the source, not verified. "
                "Evidence labels are shown on every card. Rows with kind "
                "'limit' are honest limits, not jobs, and are never ranked "
                "as matches.",
        "cases": cases,
    }
    out_path = HERE / "use-cases.json"
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    # Ship the same rows in the offline package and the hosted application.
    page = HERE.parent / "index.html"
    embedded = json.dumps(out, indent=2, ensure_ascii=False).replace("<", r"\u003c")
    html, count = re.subn(
        r'(<script id="cases-data" type="application/json">).*?(</script>)',
        lambda match: match[1] + embedded + match[2],
        page.read_text(encoding="utf-8"), flags=re.S,
    )
    if count != 1:
        raise ValueError("Expected one embedded case library in index.html")
    page.write_text(html, encoding="utf-8")
    from collections import Counter
    print(f"Wrote {out_path} — {len(cases)} cases")
    print("Evidence:", dict(Counter(c["evidence"] for c in cases)))
    print("Kind:", dict(Counter(c["kind"] for c in cases)))
    print("Groups:", len({c["group"] for c in cases}))


if __name__ == "__main__":
    main()
