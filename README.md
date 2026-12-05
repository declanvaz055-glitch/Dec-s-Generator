# Holly & Cheer — Secret Santa

A responsive Christmas-themed Secret Santa app built with React, Vite and Tailwind CSS. It supports participant setup, exclusion-aware draws, pass-around reveal, multi-store wishlists, buyer-only purchase checkboxes, local autosave, GitHub avatars and optional encrypted GitHub Gist sync.

## Features

- Derangement-style draw with backtracking and two-way exclusion rules.
- Minimum three participants; duplicate or blank names are rejected.
- Pass-around reveal: each person selects their name, unwraps their match, then locks the screen.
- Wishlists with store tags, estimated prices, budget warnings, product links and notes.
- Buyer view groups the recipient's wishlist by store; purchased flags are hidden in the recipient-facing wishlist UI.
- GitHub avatar images from public profile usernames.
- Local `localStorage` autosave and optional AES-GCM encrypted private Gist sync.
- Responsive layout, animated snowfall and celebration effects.

## Run locally

Requires Node.js 20+ and npm.

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
cd YOUR-REPOSITORY
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview
```

The production site is generated in `dist/`.

## Deploy to GitHub Pages

1. Create a new GitHub repository and push this project to its `main` branch.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **GitHub Actions** as the source.
4. The included `.github/workflows/deploy.yml` builds and deploys on every push to `main`.
5. Wait for the Actions workflow to finish. Your site URL will appear in **Settings → Pages**.

The workflow sets Vite's base path to `/<repository-name>/`, which is required for GitHub Pages project sites. For a custom domain or a root-domain deployment, adjust `VITE_BASE` in the workflow to `/`.

## Deploy to Vercel

Import the GitHub repository into Vercel. Use the Vite preset, build command `npm run build`, and output directory `dist`. Vercel can use the default root base path.

## GitHub Gist cloud sync

Gist sync is optional. The app encrypts the full group JSON in the browser with AES-GCM before writing it to a **private (unlisted) GitHub Gist**.

1. Create a GitHub Personal Access Token. A classic token needs the `gist` scope. A fine-grained token needs Gists access that permits creating, reading and updating Gists.
2. In the app, paste the token into **Connect with GitHub** and choose **Create private Gist**.
3. Copy the generated share URL. It contains the Gist ID in the query string and the encryption key in the URL fragment.
4. On another device, open the share URL, enter a token that has access to that private Gist, and choose **Load shared group**.
5. After editing a wishlist, sync again to update the Gist.

**Important limitations and security notes**

- GitHub's Gist API requires authentication to read or update a private Gist. Each device/person who needs to sync changes must provide a GitHub token with Gist access. A token is not embedded in the share URL and is held in app memory only; refreshes require entering it again.
- A private Gist is unlisted, not an access-control system. Anyone who obtains the share URL (including its fragment key) and a token with access to the Gist can decrypt its contents. Share it only with trusted participants.
- The AES-GCM encryption protects the Gist contents at rest from casual public viewing; it does not provide per-participant permissions. Every participant with the shared key can decrypt the full draw and all wishlists. The pass-around reveal is a privacy courtesy, not a security boundary.
- This static app does not provide server push or automatic multi-device real-time updates. Sync is manual: load the latest Gist and sync after edits. Concurrent edits can overwrite each other; coordinate updates or refresh before syncing.
- Browser-only storage is local to each browser. Clearing site data removes the local copy.
- GitHub avatar URLs are public profile images and require an internet connection.

## Project structure

```text
secret-santa-christmas/
├── .github/workflows/deploy.yml
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .gitignore
├── README.md
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    │   └── Snow.jsx
    └── utils/
        ├── draw.js
        ├── gist.js
        └── storage.js
```

## Privacy note

This project is a client-side static website. Do not use it for highly sensitive information. The browser UI hides the recipient's purchased flags from their own wishlist panel, but the complete shared dataset is available to anyone who can decrypt the shared Gist.
