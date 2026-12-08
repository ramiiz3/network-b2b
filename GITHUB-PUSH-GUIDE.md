# Push NETWORK B2B V3.1 to GitHub

## Repository recommendation

- Repository: `network-b2b`
- Visibility: **Private** during development
- Default branch: `main`
- Create an **empty** repository. Do not initialise it with a README, license, or .gitignore; this source already includes those project files.

## 1. Prepare the source

Extract the release ZIP. Open Terminal in the extracted `network-b2b` folder and verify Node 22 is available:

```bash
node -v
git --version
```

## 2. Initialise and review

```bash
git init
git branch -M main
git add .
git status --short
```

Before committing, confirm the staged list does **not** contain:

- `.env` or any real credentials
- `node_modules/` or `dist/`
- `*.sqlite`, `*.sqlite3`, `*.db`, SQLite WAL/SHM files
- personal exports, uploads or backups

The `.env.example` and `.env.production.example` templates are safe to commit; they contain placeholders only.

## 3. Commit and push

After creating an empty private repository on GitHub, replace `YOUR-GITHUB-USERNAME` below with your GitHub username or organisation:

```bash
git commit -m "Initial NETWORK B2B V3.1 source"
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/network-b2b.git
git push -u origin main
```

Authenticate using GitHub's browser sign-in / credential manager. Never put a Personal Access Token into source code, `.env.example`, or a commit.

### GitHub CLI alternative

If `gh` is installed and authenticated:

```bash
gh auth login
gh repo create network-b2b --private --source=. --remote=origin --push
```

## 4. CI after push

GitHub Actions runs:

- API regression tests: `npm run test:api`
- Frontend TypeScript/Vite build: `npm run build`

Open the repository's **Actions** tab and wait for `NETWORK B2B CI` to finish. Do not connect Hostinger auto-deploy until CI is green.

## 5. Hostinger connection

In Hostinger hPanel, connect the Node.js application to this repository/branch if the Git deployment option is available for your plan, otherwise upload the same tested source archive. Set runtime variables in Hostinger's environment-variable panel, not in GitHub source. Follow `HOSTINGER-DEPLOY-V3.1.md` and `HOSTINGER-APP-SETTINGS.txt`.

## 6. Future updates

```bash
git add .
git status --short
git commit -m "Describe the change"
git push
```

Always review `git status` before committing. Keep `.env`, local database files and user uploads out of GitHub.
