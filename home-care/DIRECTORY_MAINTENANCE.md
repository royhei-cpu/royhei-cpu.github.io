# Independent site maintenance — November 13, 2026

The user's latest correction overrides the November 12 shared-template redesign. Homecare, China Toy Atlas and Luggage Atlas MUST stay separate at their existing public URLs, with each site's ORIGINAL aesthetic, artwork, photographs, navigation and assets. Never replace them with one shared interface or a cross-site navigation bar.

Keep search, product details, saved selections, comparison, CSV/photo exports and sourced daily news. 24 November correction: remove the duplicate White-label recommendations navigation tab and retain Target inspiration. Preserve underlying recommendation evidence and competitor reference products; do not recreate the removed tab during daily maintenance. Do not restore planograms, virtual aisles, Blender/3D prototyping, BOM or design workshop controls. Retired workshop links redirect into the relevant site. Research photographs remain available.

The November 24 cleanup removes repeated headings, platform controls and evidence summaries from the retained white-label view. The Brands & factories directory is retired; its old URL redirects to the product catalog. Do not restore its navigation entry, including in the Insights menu or product toolbar. Verify this removal on the deployed site after publication. Preserve company evidence in product records and exports. Target inspiration uses the retained Home Care recommendation renderer; legacy opportunities and workshop links resolve to that same view. Do not wire Target inspiration to the retired Open Story travel renderer.

Remove the Merchant review section from product Details. Do not restore it during refreshes; preserve underlying product records and evidence.

## Build

`publish.yml` builds Homecare's original UI via `npm ci --prefix home-care/ui-src`, `npm run build --prefix home-care/ui-src`, then optimizes the STAGED `_site/home-care/index.html`. Never optimize the canonical source index in place. China Toy Atlas retains its app, simple-navigation, original styles, character photos and comparison. Luggage Atlas retains its travel artwork, original app, feature finder, product gallery and comparison.

`.github/scripts/pages/build-directories.py` creates normalized evidence payloads and daily-news-data.js ONLY. It must never overwrite original HTML, controllers or styles. `prepare-distinct-sites.py` excludes retired development modules, redirects old workshop bookmarks and versions assets. `release.py` checks canonical records and the original public app scripts.

## Daily research

Keep every stable ID, exact offer, retained observation, source, original currency and photo scope. Distinguish launch, retailer listing, catalog addition and check dates. Never invent prices, stock, sales, rankings or factories. Missing data remains unverified. A build is not new research. Only advance review dates after completed source checks. Preserve last working data on failure. Update directory-news.json with factual sourced events; also keep the original weekly/retailer-story evidence current. White-label recommendations in Homecare remain evidence-scoped hypotheses; do not declare unverified assortment gaps.

## Tutorial and verification

Homecare tutorial narration must be short and navigation-only: where to click, search, filter, open details, compare, export and switch views. No research explanations, evidence caveats or commentary about removed features.

Each website has its OWN updated tutorial. Homecare: videos/homecare-guide.mp4. Toys: tutorial/China_Toy_Atlas_Tutorial.mp4. Luggage: tutorial/luggage-guide.mp4. Keep each guide aligned with its site's controls and original visual identity. Do not restore the common tutorial or regenerate for routine data updates.

Run the publish staging steps, directory.test.cjs, relevant data tests and release catalog validation. Check desktop/mobile search, filtering, source details, selections, comparison, CSV, daily news and video. Homecare requires working Target inspiration navigation and no duplicate White-label recommendations tab. Publish to the existing GitHub Pages workflow and follow through successful deployment/public-byte verification.

## Target assortment exclusions — 24 November 2026

Hide brands/items verified as carried by Target from product discovery, Target inspiration reference products, saved comparison and exports. Maintain source-linked rules and aliases in site/target-assortment-exclusions.json; check this file on every research pass. Keep all canonical observations/photos unchanged; the build filters the visible ITEMS and byId only. Never claim remaining brands are absent from Target: assortment checking is partial. Exact item exclusions may be added using stable IDs or exact URLs. Do not restore excluded brands through international references or stored selections.

25 November correction supersedes the strict default-deny policy: apply confirmed brand/item exclusions uniformly to EVERY retailer and retained/new item. Do not hide all unresolved records or restrict discovery to three private labels. Keep requireClearance false. Never describe visible records as proven absent from Target. Continue source-backed Target.com checks, including Target Plus, and maintain exact brand aliases and item rules. Exclusions override all clearances, selections and international references. Preserve canonical records/photos. Restoring visibility is not a new product addition, launch, price check or completed assortment review. Keep the incomplete-review notice visible.

## Insights evidence refresh

Keep site/trend-review.json and trend-review.js current through actual primary-source checks, not date-only edits. The panel is shared by Sales & analysis and Target inspiration. Review all seven areas and explain justified priority changes. Original price/sales snapshots remain separate. Update evidence status when an announcement gains verified direct offers; never transfer that availability to Amazon/TikTok. Preserve source and event dates. Update trend review only after its stated scope is complete; label further concepts and exhaustive retailer checks separately.

## Marketplace access recovery — 25 November 2026

A blocked retailer homepage does not establish site-wide inaccessibility. Before classifying a retailer as blocked, try its retained exact PDPs, indexed exact product URLs, direct seller storefronts and official brand outbound retailer links. Record each route and result separately. TikTok's AzunaFresh store 7496162220799920767 and PDPs 1731082971818267263 / 1732217727330194047 were readable while the US entry page returned a security check. Cached pages support scoped identity evidence, not current price/sales/stock snapshots. Never bypass security challenges or use search silence as Target clearance. Keep unresolved candidates out of verified additions until identity, exact pack/variant, seller and photograph are matched. Preserve original records; do not replace broad references with unmatched exact variants.

## Home Care daily white space opportunities · 29 December 2026

The Home dashboard opens Daily white space at /home-care/?edit=daily. Preserve the four views, native controls, selection bar, category watches, dates, and links in Sales & analysis and Target inspiration. No separate recommendations navigation tab. Review meaningful competitor changes daily, including newly found formats, price and pack shifts, and credible guest friction. Check dated primary sources and compare against Target and Target Plus, including Target’s brand portfolio. Separate familiar pack economics from a product feature. Only propose a difference tied to a customer task, an existing offer and a practical decision test. Give source limitations. No inferred demand, exclusivity or launch dates.

Keep site/daily-opportunities.json as append-only editorial history (one issue per Shenzhen date, merge corrections if rerunning the same date). Only record work performed. Use the existing reviewed issue as the schema. Each idea needs a decision, title, signal, difference, test, context, limitation, eligible competitor references with exact ID, original listing URL, verified URL, label, checkedAt and Target benchmark links with dates. Reopen both sides, record the scope and preserve original price and event dates. Do not put an excluded product in any selectable reference or state an unproven absence. Source checks, unresolved Target searches and aliases still go into the normal dated audits. The build removes the whole idea if an underlying record is hidden or has changed identity.

On a completed review with no material change, record status "no-change", a specific scope, empty ideas and a checks list of reviewed URLs with label and checkedAt, including at least one from that day. Never manufacture a new recommendation or increment the review date after a failed check. Preserve prior dates, show the last published review if research is pending and report access failures. Keep the full ledger. White space history retains all issued reviews, including no-change days. Preserve the dated links and dated evidence. Hide ineligible references from every historical view and report withheld counts. Never backdate a new issue. Validate with the Home Care tests, inspect the deployed daily view, its archive selector and links, and verify the ledger and app bytes. Retain comprehensive Monday research and the seven-area trend review.


## Home Care product references and tutorial (29 December 2026)

Keep US-003 (9 Elements Eucalyptus, U.S. 18 fl oz) accessible as a separate factual reference via /home-care/?view=catalog&reference=US-003#hc-cleaner and relevant searches. Retain its original Walmart observation and photo. Keep the separately dated Kroger check distinct from Walmart availability. The Target brand rule still applies to every competitive listing, selection, recommendation and export. The detergent evidence does not establish an exact spray match.

Keep the 44-second navigation guide in sync with the native controls. Update its MP4, poster, captions, transcript, chapters, guide verification and help copy together. Test /home-care/tutorial.html#quick-tour on Pages after publishing.

For daily updates, follow WHITESPACE_QUALIFICATION.md. Include emerging market products with exact item photos, dated rationale and a decision. Preserve the separate market log. The merchant label is White space.
