# NETWORK B2B — GitHub setup

1. Sign in to GitHub.
2. Create a **new private repository** named `network-b2b` (or your chosen repository name).
3. Leave **Add a README**, **Add .gitignore**, and **Choose a license** unchecked. Create an empty repository.
4. Extract this source ZIP and open Terminal in the extracted project folder.
5. Run `./PUSH-TO-GITHUB.command` and paste the HTTPS or SSH URL shown by GitHub.
6. Review the staged file list. Confirm no credentials, databases, `node_modules`, or build output are present.
7. Confirm the push. Authenticate with GitHub's browser sign-in or SSH key. Never paste a token into the source code.
8. Open the repository's Actions tab. The `NETWORK B2B CI` workflow runs API tests and the frontend build.

After the first push, Hostinger can be connected to the repository's `main` branch for deployment. Keep runtime environment variables in Hostinger's environment-variable settings, not in GitHub.
