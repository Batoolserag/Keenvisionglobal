# Remaining items: how to do them

Items marked DONE are built into the site. The rest need an account, your own content, or a professional.

## Done in the site
- FAQ and help page (`/help/`)
- Find my booking (`/bookings/`): reference plus email, no account needed
- Cancellation wording on every holiday and tour
- Star-rating filter on packages
- Footer links to help, booking lookup, terms and privacy

## Reviews
Only add reviews from real customers. Options:
1. Ask each customer for a review after their trip (WhatsApp message with a short form link, for example Google Forms).
2. Create a Google Business Profile for KeenVision Global and show the link on the site. Google handles verification.
3. Later, store reviews in a `reviews` table that only shows approved rows, with an admin screen to approve them.

## Live prices from several sites
Comparison pages already show prices on each site. To show prices on your own site you need an API agreement:
- Flights: Duffel (needs business verification for live fares) or a similar aggregator.
- Hotels: a provider contract (Booking.com partner programme, RateHawk, Hotelbeds). Each needs an application.
Once you have a key, add it in Vercel's environment variables and tell the team, and the provider code can be switched on.

## Payments
1. Open a merchant account with a Saudi gateway such as Moyasar, HyperPay or Tap. They ask for your commercial registration (CR), licence, bank details and identity documents.
2. Receive test keys and live keys from the gateway's dashboard.
3. Store the secret key in Vercel environment variables only.
4. Ask us to add the checkout step. The gateway hosts the card form, so card details never touch your site.

## Live currency rates
1. Sign up with a rates provider such as Open Exchange Rates or Fixer, which have free tiers.
2. Store the API key in Vercel environment variables.
3. Ask us to replace `data/fx.json` with a daily update. Until then, the indicative rates are used and labelled as such.

## Analytics
Vercel Analytics (in the Vercel dashboard, Analytics tab) or Google Analytics 4 (create a property at analytics.google.com and send us the measurement ID). Analytics stores visitor data, so it needs a cookie notice (see below).

## Cookie notice
Needed as soon as you add analytics. Ask us to add a consent banner that loads analytics only after the visitor agrees.

## Newsletter
1. Create a free account with Mailchimp or Brevo.
2. Create a sign-up form there and copy its embed code or API key.
3. Send us the key, and we'll connect the form to the homepage footer.

## Social media links
Create the accounts (Instagram, TikTok, X, Snapchat as needed), then send us the web addresses. We add them to the footer. Do not add links until the accounts exist.

## Destination guides
Write one page per destination: what to see, when to go, local tips, and getting around. Send us the text and photos and we'll add a page for each, with a link from the destination cards.

## Photos
Drop images into `assets/img/destinations/` and `assets/img/tours/` using the file names in `assets/img/README.md`. For the hero, send us the photo and we'll place it.

## Legal review
Have a lawyer review the Terms and Refunds and Privacy pages, including the Saudi Personal Data Protection Law. Send us the final text and we'll update the pages.

## Domain email
The contact address is info@keenvisionglobal.com, but the website domain is keenvisionglobal.com. To receive email on keenvision.com, buy that domain (or confirm you own it), then set up a mailbox with Google Workspace or Microsoft 365, or use email forwarding through your domain registrar.

## WhatsApp number
The WhatsApp button uses a placeholder number. Send us your business WhatsApp number and we'll update the button and the contact links.
