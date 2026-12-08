#!/bin/bash
set -euo pipefail

printf '\nNETWORK B2B — GitHub first push\n'
printf '%s\n' '--------------------------------'

if ! command -v git >/dev/null 2>&1; then
  echo 'Git is not installed. Install Xcode Command Line Tools with: xcode-select --install'
  exit 1
fi

read -r -p 'Paste the empty GitHub repository URL (HTTPS or SSH): ' REPO_URL
case "$REPO_URL" in
  https://github.com/*/*.git|git@github.com:*/*.git) ;;
  https://github.com/*/*|git@github.com:*/*) ;;
  *) echo 'That does not look like a GitHub repository URL.'; exit 1 ;;
esac

if [ ! -f package.json ] || [ ! -d src ] || [ ! -d api-server ]; then
  echo 'Run this script from the NETWORK B2B project root.'
  exit 1
fi

if [ ! -d .git ]; then
  git init
fi
git branch -M main
git add -A

# Block secrets and local state even if an ignore rule is accidentally changed.
STAGED="$(git diff --cached --name-only)"
UNSAFE=0
while IFS= read -r PATH_NAME; do
  case "$PATH_NAME" in
    .env|.env.*|*/.env|*/.env.*)
      if [ "$PATH_NAME" != ".env.example" ] && [ "$PATH_NAME" != ".env.production.example" ]; then UNSAFE=1; fi
      ;;
    node_modules/*|*/node_modules/*|dist/*|*/dist/*|api-server/data/*|*.sqlite|*.sqlite3|*.db|*.sqlite-shm|*.sqlite-wal)
      UNSAFE=1
      ;;
  esac
done <<< "$STAGED"
if [ "$UNSAFE" -eq 1 ]; then
  echo 'Unsafe file detected in the Git staging area. Review .gitignore and unstage private/local files before pushing.'
  git status --short
  exit 1
fi

printf '\nFiles staged for the initial commit:\n'
git status --short
printf '\nRepository target: %s\n' "$REPO_URL"
read -r -p 'Proceed with initial commit and push to main? [y/N] ' CONFIRM
case "$CONFIRM" in
  y|Y|yes|YES) ;;
  *) echo 'Cancelled. No commit or push performed.'; exit 0 ;;
esac

if ! git config user.name >/dev/null || ! git config user.email >/dev/null; then
  echo 'Set your Git author first:'
  echo '  git config --global user.name "Your Name"'
  echo '  git config --global user.email "you@example.com"'
  exit 1
fi

git commit -m 'Initial NETWORK B2B V3.1 source'
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

git push -u origin main
printf '\nPush complete. Open the GitHub repository Actions tab and check NETWORK B2B CI.\n'
