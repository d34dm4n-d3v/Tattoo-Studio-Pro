# Tattoo Studio Pro — Google Play Store Listing & Release Guide

## 1. Google Play Store Metadata

- **App Name (<= 30 chars):** `Tattoo Studio Pro`
- **Category:** Art & Design
- **Tags:** Tattoo Design, Flash Art, AI Art Generator, Stencil Reference
- **App Icon (512x512 PNG):** `/public/pwa-512x512.png` (generated from `/public/assets/aistudio/Tattoo-Studio-Pro-Logo-1_df41ca5e.jpg`)
- **Maskable / Adaptive Icon:** `/public/pwa-maskable-512x512.png`

### Short Description (78 / 80 characters)
```
AI tattoo flash art studio with 15 ink styles, reference sketches & gallery.
```

### Full Description (Google Play Store)
```
Design custom, stencil-ready tattoo flash art in seconds with Tattoo Studio Pro — built for tattoo artists, apprentices, and clients exploring original ink concepts.

CRAFT CUSTOM TATTOO FLASH FROM TEXT OR REFERENCE IMAGES
Describe your concept in plain language or attach a photo, sketch, or saved flash piece as a reference guide. Tattoo Studio Pro synthesizes crisp, high-contrast studio flash in 1K, 2K, or 4K resolutions across multiple sheet ratios (1:1, 3:4, 4:3, 9:16), complete with Dark Matte and Light Table preview modes.

15 AUTHENTIC TATTOO FLASH STYLE CATEGORIES
Choose any style with one tap:
• American Traditional / Old School
• Neo Traditional
• New School
• Black and Grey
• Realism
• Japanese (Irezumi)
• Tribal
• Script / Lettering
• Watercolor
• Geometric
• Fine Line / Minimalist
• Dotwork / Stipple
• Blackwork / Ornamental
• Chicano
• Cyber Sigilism / Biomechanical

SURPRISE ME & AI PROMPT ENHANCER
Out of inspiration? Tap "Surprise Me" to generate an unexpected, studio-curated tattoo flash concept automatically, or use "Enhance Prompt" to expand a quick idea into detailed tattoo flash directions.

STUDIO AI CONSULTANT
Chat with specialized tattoo consultation assistants for placement planning, cover-up contrast layering, line-weight longevity, and multi-session sleeve structure.

PERSONAL VERIFIED FLASH VAULT
Register with a verified email and SMS phone number to save your favorite flash designs to your private cloud gallery, rename pieces, download high-resolution sheets, or reuse any saved piece as a new style reference.

FLEXIBLE CREDITS, PRO SUBSCRIPTION & REWARDED ADS
• 10 Free Flash Generations upon verified registration
• Watch 3 Google Rewarded Ads to earn +1 free flash generation credit whenever you run out of credits
• Pay-Per-Art Single Credits ($1.00 per generation)
• Pro Studio Monthly ($9.99/month) — unlimited flash generations and 100% ad-free experience while subscribed

IMPORTANT NOTICE
Tattoo Studio Pro creates synthetic visual flash concepts for artistic exploration only and does not provide medical, dermatological, or licensed tattooing advice. Users must accept the in-app Terms & Liability Waiver before entering the studio.
```

---

## 2. Packaging & Publishing to Google Play Store (Trusted Web Activity)

Because AI Studio Build does not hold your Google Play Developer Console keystore or Play Developer API credentials, complete these steps from your workstation after exporting/downloading the app:

1. **Configure Production Google Ads (`.env`)**
   Set your live Google AdSense / Ad Manager IDs in your deployment environment:
   - `VITE_ADSENSE_CLIENT_ID` & `VITE_ADSENSE_BANNER_SLOT_ID` (or `VITE_GPT_BANNER_AD_UNIT_PATH`)
   - `VITE_GPT_REWARDED_AD_UNIT_PATH`
2. **Generate the Signed Android App Bundle (`.aab`) via Bubblewrap TWA**
   ```bash
   npm i -g @bubblewrap/cli
   bubblewrap init --manifest=https://<YOUR-DEPLOYED-DOMAIN>/manifest.webmanifest
   bubblewrap build
   ```
   Bubblewrap generates `app-release-bundle.aab` and prints your signing key SHA-256 fingerprint.
3. **Host Digital Asset Links (`/.well-known/assetlinks.json`)**
   Add your package name and SHA-256 fingerprint to `public/.well-known/assetlinks.json` so the Android app launches full-screen without a browser URL bar.
4. **Upload to Google Play Console**
   Upload `app-release-bundle.aab`, `/public/pwa-512x512.png`, and the store description above into Google Play Console, complete the Data Safety / Ads declaration (`Contains ads: Yes`), and submit for review.
