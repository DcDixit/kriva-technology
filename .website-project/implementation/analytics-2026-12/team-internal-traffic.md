# KRIVA team: keep your own visits out of our website analytics

Our analytics should count clients and prospects, not us. Each of us must **mark every browser we use** on our own website once. It takes 10 seconds per browser.

## Do this on every browser and every phone you use

1. Open this link **in that browser**: **https://krivatechnologies.com/?kriva_internal=1**
2. That's it. The address bar goes back to normal (the `?kriva_internal=1` part disappears). That's expected and means it worked.

**Your browser is now marked.** Google Analytics and Microsoft Clarity won't load for you, even if you click Accept on the cookie banner. If we later add Vercel visit counting, it will skip you too.

**Count each one separately.** Each browser is separate, so do it for:
- Chrome, Edge, Firefox and Safari on your laptop (each one you use)
- **Every browser profile** (work and personal profiles count separately)
- Your **phone** browsers (Safari or Chrome on iPhone, Chrome or Samsung Internet on Android)
- Any tablet or second computer

## When you need to do it again

- After you **clear browsing data or cookies/site data** for our site
- In **private/incognito windows**: the mark is forgotten when the window closes, so open the link again in each new private window, or avoid private windows for our site
- On a **new device**, a **new browser** or a **reinstalled browser**

## Check that it worked (laptop)

- **Shortcut:** open https://krivatechnologies.com, press **F12** → **Console**, type `localStorage.kriva_internal` and press Enter. It should show **`'1'`**.
- **On a phone:** there's no simple check, so just open the link again whenever in doubt. Doing it twice is harmless.

## Undo (only if asked, e.g. for testing)

Open **https://krivatechnologies.com/?kriva_internal=0** in that browser.

## Things to know

- Testing the site for real, e.g. checking that analytics works? Ask first. Tests use a separate procedure (`?ga_debug=1` in a browser *without* the mark), so test data stays out of the reports.
- Please **don't send real enquiries through the website forms** to test them. Every submission sends a real email. Testing is coordinated by Dixit.
- The office network is also filtered inside Google Analytics, but that doesn't cover home Wi-Fi or mobile data. **The browser mark is what covers you everywhere.**

**When you've done all your devices, tell Dixit** (one message: "done, laptop Chrome + Edge, phone Safari", for example).
