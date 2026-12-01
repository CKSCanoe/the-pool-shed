# Connecting Google Merchant Center (optional, needs an online shop)

Not needed for market prices today: those come from market search (docs/MARKET-SEARCH-SETUP.md). This is for later,
if products are listed on Google Shopping through a web shop.

Pool Shed's market price check (Reports › Market check, and the Market prices card on sales orders) reads Google
Merchant Center's free price reports. Google only gives a market price for products you list on Google Shopping that
have a barcode (GTIN) in Merchant Center, and only where enough other shops sell the same item.

Everything below is free. Keys are never typed into Pool Shed or sent in chat: they go straight into Vercel.

## 1. Merchant Center and your products
1. Go to merchants.google.com and sign in with the business Google account. Create the Merchant Center account if
   there isn't one, for the UK.
2. Get products into it. The easiest way is the **Google & YouTube** app in Shopify: it sends your Shopify products to
   Merchant Center and keeps them up to date.
3. Make sure each product in Shopify has its **barcode** (GTIN) and **brand** filled in. Without a barcode Google cannot
   compare the price with other shops. If the Shopify **SKU** is the same as the Pool Shed SKU, matching is easier.
4. Note the Merchant Center **account number** (top right of Merchant Center).

## 2. A key for Pool Shed to read the reports
1. Go to console.cloud.google.com and create a project (for example "Pool Shed prices").
2. In **APIs & Services › Library**, find **Merchant API** and press **Enable**.
3. In **IAM & Admin › Service accounts**, press **Create service account** (for example "pool-shed-prices"). It needs
   no Google Cloud roles. Copy its email address (it ends in `iam.gserviceaccount.com`).
4. Open the service account, go to **Keys › Add key › Create new key › JSON**. A file downloads: keep it private.
5. Back in Merchant Center: **Settings › People and access › Add person**, paste the service account email, and give
   it **Standard** access with **Performance and insights** (reporting) ticked.

## 3. Put it into Vercel
1. Vercel › the-pool-shed › Settings › Environment Variables, for **Production**:
   - `GOOGLE_MERCHANT_ACCOUNT_ID` = the Merchant Center account number
   - `GOOGLE_MERCHANT_SERVICE_ACCOUNT` = the whole contents of the JSON key file (paste it as it is)
2. Redeploy (Deployments › latest › Redeploy) so the new settings are picked up.
3. Delete the downloaded JSON file from your computer once it is in Vercel.

## 4. Switch it on
1. In Pool Shed, Reports › Overview › **Market check**. The page should say "Google Merchant Center connected".
2. An Admin ticks **Market price check on**, sets the minimum margin (25% to start), then presses **Check prices now**.
3. Google listings Pool Shed could not match are listed at the bottom: **Link to a product** once and it is remembered.
4. After that it checks once a day when Pool Shed is opened, and posts to the bell when products are well above the
   market.

Google's price report can take a few days to fill in after products are first listed.

To stop it: untick **Market price check on**, or remove the two Vercel settings.
