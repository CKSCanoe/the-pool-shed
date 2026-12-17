# Quote system: review and ideas (December 2026, after v1.171)

A part-by-part look at the Pool Shed quote system, compared with the leading quote and proposal tools: Qwilr, PandaDoc, Proposify, Better Proposals, Salesforce CPQ, ServiceTitan, Jobber, Buildertrend, Houzz Pro, and pool-design tools such as Pool Studio.

Where we already lead: few of those tools combine a branded brochure, a live 3D pool that changes with each choice, choices that show and hide by package, customer signing, change requests after acceptance, and a straight hand-off into sales orders and purchase orders.

Ideas are grouped by part of the system and marked **Effort**: S (a day or less), M (a few days), L (a release of its own). Courier labels, pay-now links, invoice and shipped emails, and Xero are on hold and are not repeated here.

## Done in v1.172 (Quotes that close)

- Prices that follow the pool's size (per m², per metre round, length or width, plus a fixed part).
- Needs a nudge, with what the customer looked at in plain words, and Extend 14 days.
- Mark as lost with a reason, Reopen, and the Report tab (win rate, values, days to sign, by template and person, why lost, what customers choose).
- Compare side by side, Send me samples, the cover savings calculator, the made-to-measure note and "Prices held until".
- Cover clashes in Quote checks, and Start from a past quote.

Still to do from the list below: share with a partner, save a favourite, quantities the customer can change, revised total after changes, handover pack, quick ballpark, site survey on a phone, good/better/best in one click and supplier price lists.

## Top five to do next

1. **Prices that follow the pool's size.** Covers, liners and site lining are all priced by size. Today staff type each price by hand. Add price rules ("£ per m² of water", "£ per metre of perimeter", "£ fixed + £ per m²") to any choice, worked out from the pool layout the quote already holds. This is the "price rules" idea from Salesforce CPQ, made for pools. **M**
2. **Follow-up nudges for staff.** Better Proposals flags quotes as "sent, not opened", "opened, not signed" and "signed, not paid"; Jobber puts quote follow-ups on the calendar. We already record opens and time on each section. Add a daily "Needs a nudge" list in Quotes: not opened after 2 days, price viewed 3+ times but not signed, expiring in 5 days, a question not answered. These are in-app only, not emails. **S–M**
3. **Cover running-cost calculator.** Using the pool's size and the customer's heating type, show an estimated yearly saving and payback with a cover. The makers' own figures support it: up to 70% less heating and chemicals and up to 90% less evaporation. It turns a cover from a cost into a saving, which is how the best tools present tiers. **M**
4. **Win/loss and what customers choose.** Add a short list of reasons when a quote is lost (price, timing, went elsewhere, no longer going ahead), plus a report on: win rate by template and by staff member, average days to accept, the most-chosen options (cover colour, liner design), and what is in the pipeline. ServiceTitan treats close rate and average quote value as the two numbers that matter. **M**
5. **Compare side by side.** For package choices (Coverstar or Roldeck, bag liner or site lining), add a "Compare" view: one table of the key differences, prices and warranties. ServiceTitan shows its options side by side, and its own advice warns that too many options without a clear comparison stalls customers. **S**

## Building a quote (staff)

- **Choices that clash, flagged for staff too.** The customer page now points out cover choices that don't go together. Add the same checks to Quote checks before sending, as warnings staff can dismiss. This is what CPQ "alert rules" do. **S**
- **Good, better, best in one click.** A "make three packages" helper that copies a choice group into three priced tiers with "Most popular" on the middle one. ServiceTitan's help pages say customers pick the middle option most often. **M**
- **Supplier price lists.** Keep Coverstar, Roldeck and liner supplier prices (cost and our sell price) in the Product Hub so a quote's choices pick up today's price and margin, and so purchase orders use the staff ordering code already saved on each choice. **M**
- **Site survey on a phone.** A survey page for whoever visits: pool length, width and depths, shape, roller-end space, power, and photos straight into the quote's pool layout and documents. It saves typing, and price rules would then work at once. **M**
- **Reuse a past quote.** "Start from a past quote": copy a won quote for a similar pool, then swap the customer. **S**

## The customer's brochure

- **Order samples.** A "Send me samples" button on colour and finish groups (fabric, slats, decking, liner) that drops a request in Questions with the colours chosen. **S**
- **Share with a partner.** "Share with someone at home" gives a second view-only link, so a partner can look without the customer forwarding emails. Both names are shown when signing. **M**
- **Save a favourite.** Let customers star two or three combinations (for example navy cover with decking lid, or charcoal with trays) and switch between them before choosing. **M**
- **Made-to-measure timing.** Show "Made to measure: about N weeks from survey" on cover and liner quotes, taken from supplier lead times we already store, so the customer knows when to expect it. **S**
- **Quantities the customer can change**, where it makes sense, such as extra lights or steps. PandaDoc and Proposify both allow it. **S**

## Engagement (after sending)

- **Show what they looked at.** We already record seconds per section. Show it in plain words on the quote, for example "Spent 4 minutes on covers, looked at the price 3 times, has not opened Terms". Qwilr and Better Proposals lead with this. **S**
- **Expiry that helps.** A gentle "Your prices are held until …" banner in the last week, and a one-click "Extend 14 days" for staff. **S**

## Accepting, and afterwards

- **Deposit and stage plan shown at signing.** This is already in the engine; check it is just as clear on phones. **S**
- **Revised total after changes.** Buildertrend shows the original price, each approved change, and the new total in one place. Show that on the customer's page once there are accepted extras. **S**
- **Handover pack.** After a cover is fitted: care guide, warranty dates, service reminder date and the maker's homeowner guide, on the same customer link. **M**

## Speed

- **Quick ballpark.** Response time is one of the strongest predictors of winning a job; vendor research says firms that reply fastest book far more estimates. Add a "ballpark" quote: one screen of type, size and finish, which gives a price range and a short brochure the same day, with the full proposal after the survey. **M**

## More ideas (added with v1.172)

- **Ask for the reason when a customer declines.** The customer's own Decline button could offer the same short reasons as Mark as lost, so the Report fills itself. **S**
- **"Still thinking?" note on the customer page.** After 7 quiet days, the proposal opens with a short line from the salesperson and a "Book a call back" button that drops a request into Questions. **S**
- **Call list on My Hub.** Show the top three "Needs a nudge" quotes on each person's Hub each morning, with Mark as called. **S**
- **Price rules for liners and fitting.** Use the new price-by-size on bag liners (per m² of floor and walls, using the depths) and on site lining labour, so a reline quote prices itself from three measurements. **M**
- **Template win rates beside "Start from".** Show each template's win rate in the New quote form so the team starts from what wins. **S**
- **Minimum price and rounding.** A floor price per choice and rounding to the nearest £10 or £50, so a small pool never prices below cost. **S**
- **Seasonal offer end date.** An optional offer ("Order by 31 March for April fitting") shown beside "Prices held until". **S**
- **Photo of the customer's own pool in the 3D view.** Let staff upload the site-survey photo as the background behind the cover or liner preview. **M**

## Covers: what was decided in v1.171

- Customers see the maker names Coverstar and Roldeck (your choice), and staff see ordering codes. Certikin and Fluidra are never named to customers.
- Choosing a cover shows only that cover's colours, ways of fitting, finish over the roller, extras and what is included; only its price counts.
- The 3D pool shows the cover closed, half open or open, in the chosen colour, with the roller, housings, consoles, lid, decking or panels as chosen.
- Choices that don't go together are pointed out but never blocked: a slatted cover without straps, Easy Cover limits on size and slat type, under-coping guides on a shaped pool, and a lid that doesn't match the fitting.
- Every price starts at nothing. Add your prices to the cover choices, and to any fitting, finish or extra that costs more.
- Photos come from the makers' brochures. Photos the brochures credit to other pool companies are not used.

## Sources

- [Qwilr vs PandaDoc, 2026 comparison (ZoomInfo)](https://pipeline.zoominfo.com/sales/qwilr-vs-pandadoc)
- [Best quote and proposal software 2026 (The Digital Project Manager)](https://thedigitalprojectmanager.com/tools/best-quote-and-proposal-software/)
- [Proposify on quoting software](https://www.proposify.com/blog/quoting-software)
- [ServiceTitan: good, better, best proposals](https://www.servicetitan.com/blog/good-better-best-hvac-proposal)
- [ServiceTitan help: build estimates and close sales](https://help.servicetitan.com/docs/build-estimates-close-sales-2)
- [Jobber help: quote basics](https://help.getjobber.com/en/articles/quote-basics/)
- [Jobber: win jobs](https://www.getjobber.com/solutions/win-jobs/)
- [Better Proposals: follow-up shouldn't be on autopilot](https://betterproposals.io/blog/follow-up-shouldnt-be-on-autopilot/)
- [Better Proposals: document activity tracking](https://betterproposals.io/blog/document-activity-tracking/)
- [Salesforce Trailhead: product and price rules](https://trailhead.salesforce.com/en/content/learn/modules/salesforce-cpq-features/product-and-price-rules)
- [Buildertrend: selections and allowances](https://buildertrend.com/help-article/selections-and-allowances-overview/)
- [Houzz Pro: project dashboard for clients](https://pro.houzz.com/pro-help/r/how-to-use-your-project-dashboard-for-clients)
- [Structure Studios: Pool Studio](https://www.structurestudios.com/poolstudio)
- [Cylindo: anatomy of a high-converting product configurator](https://blog.cylindo.com/the-anatomy-of-a-high-converting-product-configurator)
- [Valve+Meter: speed-to-lead study (PDF)](https://valveandmeter.com/wp-content/uploads/2024/03/VM_Speed2Lead.pdf)
