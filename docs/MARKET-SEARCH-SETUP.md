# Connecting market search (Google Shopping prices, free)

Pool Shed's **Check market price** (on sales order lines, a product's Prices tab, and Reports › Market check) searches
Google Shopping in the UK through SerpApi. SerpApi's free plan gives 250 searches a month (up to 50 an hour) with no
card and no fee. The same search again within an hour is free, and Pool Shed keeps each result for 30 days, so
searches are only used when someone presses the button. **Open in Google Shopping** works without any account.

The key is never typed into Pool Shed or sent in chat: it goes straight into Vercel.

1. Go to serpapi.com and sign up for the **Free** plan with the business email.
2. Confirm the email, then open **Your account › API key** (serpapi.com/manage-api-key) and copy the key.
3. Vercel › the-pool-shed › Settings › Environment Variables, for **Production**: add `SERPAPI_KEY` with the key.
4. Redeploy (Deployments › latest › Redeploy) so the setting is picked up.
5. In Pool Shed: Reports › Overview › **Market check**. An Admin ticks **Market price check on** and sets the minimum
   margin (25% to start). The page should say "Market search connected" and show the searches left this month.

Using it: press **Check market price**, check the search words (brand plus part number works best), tick the
results that are the same item (same part, size and pack), then **Save market price**.

To stop it: untick **Market price check on**, or remove `SERPAPI_KEY` from Vercel.
