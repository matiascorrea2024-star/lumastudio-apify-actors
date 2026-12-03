import { Actor } from 'apify';
import { safeFetch } from './safe_net.js';

const SIGNATURES = [
  // Ecommerce
  { name: 'Shopify', category: 'ecommerce', test: (h, b) => Boolean(h['x-shopify-stage'] || h['x-sorting-hat-shopid'] || /cdn\.shopify\.com|Shopify\.theme/i.test(b)) },
  { name: 'Shopify Plus', category: 'ecommerce', test: (_h, b) => /Shopify\.Checkout\.isPlus|checkout\.shopify\.com\/.*\/plus/i.test(b) },
  { name: 'WooCommerce', category: 'ecommerce', test: (_h, b) => /\/wp-content\/plugins\/woocommerce\/|woocommerce-page|wc-block-|woocommerce_params/i.test(b) },
  { name: 'BigCommerce', category: 'ecommerce', test: (h, b) => Boolean(h['x-bc-storefront-type'] || /cdn\d*\.bigcommerce\.com|bigcommerce\.com\/s-/i.test(b)) },
  { name: 'Magento / Adobe Commerce', category: 'ecommerce', test: (h, b) => Boolean(h['x-magento-vary'] || /\/static\/version\d+\/frontend\/|Magento_Ui\/js/i.test(b)) },
  { name: 'PrestaShop', category: 'ecommerce', test: (_h, b) => /content=["']PrestaShop["']|var prestashop\s*=/i.test(b) },
  { name: 'Square Online / Weebly', category: 'ecommerce', test: (_h, b) => /cdn\d*\.editmysite\.com|square\.site/i.test(b) },

  // CMS & Builders
  { name: 'WordPress', category: 'cms', test: (h, b) => Boolean(/wp-json/i.test(h['link'] || '') || /\/wp-content\/(?:themes|plugins)\/|\/wp-includes\/js\//i.test(b)) },
  { name: 'Webflow', category: 'cms', test: (_h, b) => /assets\.website-files\.com|cdn\.prod\.website-files\.com|data-wf-site=/i.test(b) },
  { name: 'Wix', category: 'cms', test: (h, b) => Boolean(h['x-wix-request-id'] || /static\.wixstatic\.com|static\.parastorage\.com/i.test(b)) },
  { name: 'Squarespace', category: 'cms', test: (h, b) => Boolean(/squarespace/i.test(h['x-servedby'] || '') || /static\d*\.squarespace\.com|<!-- This is Squarespace\. -->/i.test(b)) },
  { name: 'Ghost', category: 'cms', test: (h, b) => Boolean(/ghost/i.test(h['x-powered-by'] || '') || /<meta[^>]+name=["']generator["'][^>]+content=["']Ghost/i.test(b)) },
  { name: 'Drupal', category: 'cms', test: (h, b) => Boolean(h['x-drupal-cache'] || /drupal/i.test(h['x-generator'] || '') || /\/sites\/default\/files\/|drupalSettings/i.test(b)) },
  { name: 'Framer', category: 'cms', test: (_h, b) => /framerusercontent\.com|data-framer-hydrate-v2/i.test(b) },
  { name: 'Contentful', category: 'cms', test: (_h, b) => /images\.ctfassets\.net|cdn\.contentful\.com/i.test(b) },
  { name: 'Sanity', category: 'cms', test: (_h, b) => /cdn\.sanity\.io/i.test(b) },

  // Frontend Frameworks
  { name: 'Next.js', category: 'frontend', test: (h, b) => Boolean(/next\.js/i.test(h['x-powered-by'] || '') || /id=["']__NEXT_DATA__["']|\/_next\/static\//i.test(b)) },
  { name: 'Nuxt.js', category: 'frontend', test: (_h, b) => /id=["']__NUXT__["']|\/_nuxt\//i.test(b) },
  { name: 'Astro', category: 'frontend', test: (_h, b) => /<meta[^>]+name=["']generator["'][^>]+content=["']Astro|astro-island/i.test(b) },
  { name: 'Remix', category: 'frontend', test: (_h, b) => /window\.__remixContext/i.test(b) },
  { name: 'Gatsby', category: 'frontend', test: (_h, b) => /id=["']___gatsby["']|<meta[^>]+name=["']generator["'][^>]+content=["']Gatsby/i.test(b) },
  { name: 'React', category: 'frontend', test: (_h, b) => /data-reactroot|__REACT_DEVTOOLS_GLOBAL_HOOK__|react-dom(?:\.production)?\.min\.js/i.test(b) },
  { name: 'Vue.js', category: 'frontend', test: (_h, b) => /data-v-[a-f0-9]{6,}|(?:\/|["'])\bvue(?:\.runtime)?(?:\.global)?(?:\.prod)?(?:\.min)?\.js/i.test(b) },
  { name: 'Svelte / SvelteKit', category: 'frontend', test: (_h, b) => /__sveltekit_|svelte-[a-z0-9]{5,}/i.test(b) },
  { name: 'Tailwind CSS', category: 'frontend', test: (_h, b) => /cdn\.tailwindcss\.com|--tw-ring-offset-shadow|--tw-translate-x/i.test(b) },
  { name: 'Bootstrap', category: 'frontend', test: (_h, b) => /(?:\/|["'])bootstrap(?:\.bundle)?(?:\.min)?\.(?:css|js)/i.test(b) },
  { name: 'jQuery', category: 'frontend', test: (_h, b) => /(?:\/|["'])jquery(?:-\d+\.\d+\.\d+)?(?:\.min)?\.js/i.test(b) },

  // Analytics & Tag Management
  { name: 'Google Analytics 4', category: 'analytics', test: (_h, b) => /googletagmanager\.com\/gtag\/js\?id=G-[A-Z0-9]+/i.test(b) || /['"]G-[A-Z0-9]{8,12}['"]/.test(b) },
  { name: 'Google Tag Manager', category: 'analytics', test: (_h, b) => /googletagmanager\.com\/gtm\.js\?id=GTM-/i.test(b) },
  { name: 'Meta Pixel', category: 'analytics', test: (_h, b) => /connect\.facebook\.net\/[^"']*fbevents\.js|fbq\(['"]init['"]/i.test(b) },
  { name: 'TikTok Pixel', category: 'analytics', test: (_h, b) => /analytics\.tiktok\.com\/i18n\/pixel\/events\.js/i.test(b) },
  { name: 'Pinterest Tag', category: 'analytics', test: (_h, b) => /s\.pinimg\.com\/ct\/core\.js|pintrk\(/i.test(b) },
  { name: 'LinkedIn Insight Tag', category: 'analytics', test: (_h, b) => /snap\.licdn\.com\/li\.lms-analytics\/insight\.min\.js/i.test(b) },
  { name: 'PostHog', category: 'analytics', test: (_h, b) => /us\.i\.posthog\.com|eu\.i\.posthog\.com|app\.posthog\.com\/static\/array\.js/i.test(b) },
  { name: 'Segment', category: 'analytics', test: (_h, b) => /cdn\.segment\.com\/analytics\.js/i.test(b) },
  { name: 'Mixpanel', category: 'analytics', test: (_h, b) => /cdn\.mxpnl\.com\/libs\/mixpanel/i.test(b) },
  { name: 'Hotjar', category: 'analytics', test: (_h, b) => /static\.hotjar\.com\/c\/hotjar-/i.test(b) },
  { name: 'Microsoft Clarity', category: 'analytics', test: (_h, b) => /clarity\.ms\/tag\//i.test(b) },
  { name: 'Plausible Analytics', category: 'analytics', test: (_h, b) => /plausible\.io\/js\/script/i.test(b) },
  { name: 'Amplitude', category: 'analytics', test: (_h, b) => /cdn\.amplitude\.com\/libs\/amplitude/i.test(b) },

  // Email & Marketing Automation
  { name: 'Klaviyo', category: 'marketing', test: (_h, b) => /static\.klaviyo\.com\/onsite\/js\/klaviyo\.js/i.test(b) },
  { name: 'HubSpot', category: 'marketing', test: (_h, b) => /js(?:-eu1)?\.hs-scripts\.com\/|js\.hsforms\.net/i.test(b) },
  { name: 'Mailchimp', category: 'marketing', test: (_h, b) => /chimpstatic\.com\/mcjs-connected|list-manage\.com\/subscribe/i.test(b) },
  { name: 'Omnisend', category: 'marketing', test: (_h, b) => /omnisnippet1\.com\/inshop\/launcher/i.test(b) },
  { name: 'Attentive', category: 'marketing', test: (_h, b) => /cdn\.attn\.tv\//i.test(b) },
  { name: 'Privy', category: 'marketing', test: (_h, b) => /widget\.privy\.com\/assets\/widget\.js/i.test(b) },
  { name: 'ActiveCampaign', category: 'marketing', test: (_h, b) => /diffuser-cdn\.app-us1\.com\/diffuser\/diffuser\.js/i.test(b) },

  // Payments & BNPL
  { name: 'Stripe', category: 'payments', test: (_h, b) => /js\.stripe\.com\/v3/i.test(b) },
  { name: 'PayPal', category: 'payments', test: (_h, b) => /paypal\.com\/sdk\/js|paypalobjects\.com/i.test(b) },
  { name: 'Shop Pay', category: 'payments', test: (_h, b) => /shop\.app\/pay|shopify-accelerated-checkout-button/i.test(b) },
  { name: 'Klarna', category: 'payments', test: (_h, b) => /x\.klarnacdn\.net\/kp\/lib\/|js\.klarna\.com/i.test(b) },
  { name: 'Afterpay / Clearpay', category: 'payments', test: (_h, b) => /js\.afterpay\.com|static\.afterpay\.com/i.test(b) },
  { name: 'Paddle', category: 'payments', test: (_h, b) => /cdn\.paddle\.com\/paddle/i.test(b) },
  { name: 'Lemon Squeezy', category: 'payments', test: (_h, b) => /assets\.lemonsqueezy\.com\/lemon\.js/i.test(b) },
  { name: 'Gumroad', category: 'payments', test: (_h, b) => /gumroad\.com\/js\/gumroad\.js|\.gumroad\.com\/l\//i.test(b) },

  // CDN & Cloud Hosting
  { name: 'Cloudflare', category: 'cdn_hosting', test: (h) => Boolean(h['cf-ray'] || /cloudflare/i.test(h['server'] || '')) },
  { name: 'Vercel', category: 'cdn_hosting', test: (h) => Boolean(h['x-vercel-id'] || /vercel/i.test(h['server'] || '')) },
  { name: 'Netlify', category: 'cdn_hosting', test: (h) => Boolean(h['x-nf-request-id'] || /netlify/i.test(h['server'] || '')) },
  { name: 'Fastly', category: 'cdn_hosting', test: (h) => Boolean(h['x-fastly-request-id'] || /fastly/i.test(h['via'] || '')) },
  { name: 'AWS CloudFront', category: 'cdn_hosting', test: (h) => Boolean(h['x-amz-cf-id'] || /cloudfront/i.test(h['via'] || '')) },
  { name: 'GitHub Pages', category: 'cdn_hosting', test: (h) => Boolean(h['x-github-request-id'] || /github\.com/i.test(h['server'] || '')) },
  { name: 'Akamai', category: 'cdn_hosting', test: (h) => Boolean(h['x-akamai-transformed'] || /akamaighost/i.test(h['server'] || '')) },
  { name: 'Fly.io', category: 'cdn_hosting', test: (h) => Boolean(h['fly-request-id']) },
  { name: 'Nginx', category: 'cdn_hosting', test: (h) => /nginx/i.test(h['server'] || '') },

  // Reviews, Support & Chat
  { name: 'Judge.me', category: 'reviews_support', test: (_h, b) => /cdn\.judge\.me\/widget|jdgm-widget/i.test(b) },
  { name: 'Yotpo', category: 'reviews_support', test: (_h, b) => /staticw2\.yotpo\.com\//i.test(b) },
  { name: 'Okendo', category: 'reviews_support', test: (_h, b) => /cdn-static\.okendo\.io\//i.test(b) },
  { name: 'Loox', category: 'reviews_support', test: (_h, b) => /loox\.io\/widget\//i.test(b) },
  { name: 'Trustpilot', category: 'reviews_support', test: (_h, b) => /widget\.trustpilot\.com\/bootstrap/i.test(b) },
  { name: 'Gorgias', category: 'reviews_support', test: (_h, b) => /config\.gorgias\.chat\/gorgias-chat-bundle/i.test(b) },
  { name: 'Intercom', category: 'reviews_support', test: (_h, b) => /widget\.intercom\.io\/widget\//i.test(b) },
  { name: 'Zendesk', category: 'reviews_support', test: (_h, b) => /static\.zdassets\.com\/ekr\/snippet\.js/i.test(b) },
  { name: 'Crisp Chat', category: 'reviews_support', test: (_h, b) => /client\.crisp\.chat\/l\.js/i.test(b) },
  { name: 'Tidio', category: 'reviews_support', test: (_h, b) => /code\.tidio\.co\//i.test(b) },

  // Consent / CMP
  { name: 'OneTrust', category: 'consent_cmp', test: (_h, b) => /cdn\.cookielaw\.org\/scripttemplates\/otSDKStub\.js/i.test(b) },
  { name: 'Cookiebot', category: 'consent_cmp', test: (_h, b) => /consent\.cookiebot\.com\/uc\.js/i.test(b) },
  { name: 'CookieYes', category: 'consent_cmp', test: (_h, b) => /cdn-cookieyes\.com\/client_data\//i.test(b) },
  { name: 'Usercentrics', category: 'consent_cmp', test: (_h, b) => /app\.usercentrics\.eu\/browser-ui/i.test(b) },
  { name: 'Pandectes', category: 'consent_cmp', test: (_h, b) => /pandectes-rules\.js|pandectes-gdpr/i.test(b) },
];

async function detectSite(rawUrl, timeoutMs) {
  const res = await safeFetch(rawUrl, { timeoutMs, maxBytes: 1_500_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} fetching target URL`);
  }

  const headers = {};
  if (res.resp?.headers) {
    for (const [k, v] of res.resp.headers.entries()) {
      headers[k.toLowerCase()] = v;
    }
  }
  const body = res.text || '';

  const detected = [];
  const byCategory = {};
  for (const sig of SIGNATURES) {
    if (sig.test(headers, body)) {
      detected.push({ name: sig.name, category: sig.category });
      if (!byCategory[sig.category]) byCategory[sig.category] = [];
      byCategory[sig.category].push(sig.name);
    }
  }

  return {
    url: rawUrl,
    finalUrl: res.finalUrl,
    httpStatus: status,
    ok: true,
    techCount: detected.length,
    technologies: detected.map((d) => d.name),
    byCategory,
    serverHeader: headers['server'] || null,
    poweredByHeader: headers['x-powered-by'] || null,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls.filter((u) => typeof u === 'string' && u.trim()) : [];
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 8, 1), 20);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!urls.length) {
  await Actor.fail('Input "urls" must be a non-empty array of HTTP/HTTPS website URLs.');
}

const results = [];
let idx = 0;

async function worker() {
  while (idx < urls.length) {
    const cur = urls[idx++];
    let row;
    try {
      row = await detectSite(cur, timeoutMs);
    } catch (err) {
      row = {
        url: cur,
        finalUrl: null,
        httpStatus: 0,
        ok: false,
        techCount: 0,
        technologies: [],
        byCategory: {},
        serverHeader: null,
        poweredByHeader: null,
        error: String(err?.message || err),
      };
    }
    results.push(row);
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'site-fingerprinted', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, urls.length) }, () => worker()));
await Actor.setValue('OUTPUT', {
  total: results.length,
  succeeded: results.filter((r) => r.ok).length,
});
await Actor.exit();
