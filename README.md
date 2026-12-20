This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## The /ai-letter page

`/ai-letter` takes a ZIP code and shows a ready-to-send letter to the visitor's representative and both senators in the 120th Congress. It cannot send anything: each button copies the letter and opens the member's official contact form (or an email, where an office publishes an address for constituent mail).

Where things live:

- `app/ai-letter/config.ts`: bill numbers, dates and links. **Edit this after the bill is reintroduced** (set `reintroduced`) and it flows into every letter.
- `app/ai-letter/letter.ts`: the wording of the letters. `LetterApp.tsx` is the page's interactive part.
- `data/congress/members.json`: the member list (House Clerk member-elect list plus congress-legislators, with 2026 Senate winners from `senate-2026.json`).
- `data/congress/contacts.json`: one verified contact entry per member, with the evidence for it. This is the file to review and edit by hand.
- `public/ai-letter/members/` and `public/ai-letter/zip/`: what the browser downloads. Both are generated; don't edit them. The ZIP lookup is split by the first three digits so a visitor's full ZIP never leaves their browser.

### Page views

The page counts how many times it is opened, and nothing else: `app/ai-letter/hit/route.ts` files one empty record per view in Netlify Blobs, with no ZIP code and nothing about the visitor. See the totals at `/ai-letter/stats?key=...`, where the key is the `AI_LETTER_STATS_KEY` environment variable on Netlify. Without the key the page is a 404. Counting only works on the deployed site.

### Refreshing the data

Run this after January 3, when new members get official websites, and again whenever seats change:

```bash
npm run congress:refresh
```

It re-downloads the member list, looks up unverified members in the official House and Senate directories, scans any new sites for a message form, checks that every verified link still loads, and rebuilds the public files. It never marks anything verified by itself. Candidates go to `data/congress/refresh-report.json`; open each page, confirm it is that member's constituent message form (not casework, scheduling, press or a predecessor's site), then accept them:

```bash
npm run congress:refresh -- --accept ME02,ME-SEN-JACKSON   # or --accept all
```

Other commands: `npm run congress:members` (member list only), `npm run congress:public` (rebuild the public member files after editing `contacts.json`), `npm run congress:zip` (rebuild the ZIP lookup; downloads about 2 GB of Census files into `.cache/`, needed only if district maps change), and `node scripts/congress/check-contacts.mjs` (load every contact page and check it names the member). For a large batch, `scripts/congress/contact-swarm.workflow.js` is the Claude Code workflow that built the first dataset: finder agents per batch, then a fresh verifier that tries to prove each entry wrong.

After January 3, also remove the winners from `data/congress/senate-2026.json` once congress-legislators lists the new Senate, and update `contactsChecked` in `config.ts`.
