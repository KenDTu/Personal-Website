# kendtu.com

Ken Tu's personal website (`index.html`), as plain static files for GitHub Pages.

## Put it online with GitHub Pages
1. On GitHub, create a public repository named `KenDTu.github.io`.
2. Upload everything in this folder (keep `CNAME` and `.nojekyll`).
3. Repository Settings > Pages: deploy from the `main` branch, root folder. Custom domain: `kendtu.com`, then Save.
4. At your domain registrar, add these DNS records for kendtu.com:
   - A records for `@`: 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153
   - CNAME record for `www`: `kendtu.github.io`
5. Back in Settings > Pages, tick Enforce HTTPS once it becomes available (can take up to 24 hours).
