# Custom Domain Setup for Handy

Your Handy app is deployed on Cloudflare Pages at `https://handy-6on.pages.dev`. To use a custom domain (e.g., `https://handytools.app`):

## Step 1: Add Domain in Cloudflare Dashboard

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Go to **Workers & Pages** → **Handy** project
3. Click **Custom domains** → **Add a domain**
4. Enter your domain (e.g., `handytools.app`)
5. Follow the DNS configuration instructions Cloudflare provides

## Step 2: Configure DNS

Cloudflare will show you DNS records to add (typically a CNAME or A record). Add them at your domain registrar.

## Step 3: Update `wrangler.toml` (Optional)

If you want to commit the custom domain to your build configuration, add it to `wrangler.toml`:

```toml
[pages]
custom_domains = ["handytools.app", "www.handytools.app"]
```

## Step 4: Check the Gumroad settings

Gumroad checkout stays hosted on Gumroad, so changing Handy's custom domain does not change the product URL. Confirm the Cloudflare Pages variables still contain the correct `GUMROAD_PRODUCT_URL` and product ID, then follow [GUMROAD_SETUP.md](./GUMROAD_SETUP.md) to verify billing configuration.

## Step 5: Verify SSL

Cloudflare automatically provisions SSL certificates for custom domains. Ensure your site loads over HTTPS before sharing payment links.