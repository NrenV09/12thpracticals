# LabBench 3D

Interactive 3D simulator for Class 12 Chemistry and Physics board practicals.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run lint
npm run build
```

## Automatic GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml`, which automatically type-checks, builds, and deploys `dist/` to GitHub Pages on every push to `main`.

1. Push this project to a GitHub repository.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or trigger **Deploy to GitHub Pages** manually from the **Actions** tab).

`vite.config.ts` reads `VITE_BASE_PATH` automatically from GitHub Pages, so the app works on both `https://<username>.github.io/<repo>/` and custom domains.
