# MobileDock · Self-hosted source

Pachora used-phone store and doorstep repair booking app. Customer site, owner dashboard, all editable frontend/backend files, catalogue images and independent owner login are included. This is a fresh installation. Existing shop data from the ChatGPT Sites instance is not copied.

## 1. Windows par pehle app chalao

Install Node.js 24.x. ZIP extract karo, phir jis MobileDock folder mein package.json hai usmein PowerShell kholo.

~~~powershell
node -v
Copy-Item .env.example .env
notepad .env
~~~

ADMIN_PASSWORD ke saamne apna unique long password likho (minimum 16 characters). Local test ke liye Supabase fields blank reh sakte hain. File save karo.

~~~powershell
npm start
~~~

Open http://localhost:3000. Footer mein **Shop dashboard** kholkar apne password se sign in karo. Local data, including photos, data/mobiledock.sqlite mein save hota hai. App dependencies sirf Node.js built-ins hain. Automated test alag temporary database use karta hai: npm test.

## 2. Files ko apne GitHub repo mein rakho

GitHub par empty private repo banao. Extracted MobileDock folder ko VS Code mein kholo. Source Control → Initialize Repository → Commit → Publish Branch, ya terminal mein apne remote ko use karo. Repo root par package.json, public, src, api, render.yaml aur vercel.json visibly check karo. .env aur data/ ko private rakho; .gitignore included hai.

## 3A. Render (recommended for one shop)

1. Render Dashboard → New → Blueprint. GitHub repo select karo. Included render.yaml ek paid Node web service aur 1 GB persistent disk configure karta hai. Price aur plan review karke apne account se confirm karo.
2. ADMIN_PASSWORD set karo (16+ characters), phir deploy karo. Build command npm run build aur start command npm start hai.
3. Manual option: New → Web Service → Node, same build/start commands, Node 24.x. **Paid persistent disk ko /var/data par mount karo aur DATA_DIR=/var/data set karo.** SQLite aur photos us disk par store hote hain. Single service instance use karo.
4. Render ka HTTPS URL kholo. Shop dashboard mein login karke initial shop setup complete karo. Browser geolocation ke liye hosted site HTTPS se kholo.
5. External database prefer karte ho to Render par bhi neeche wala Supabase setup use kar sakte ho. Dono Supabase environment variables set karne par backend PostgreSQL use karta hai; is mode mein local disk ki dependency khatam hoti hai.

Render default filesystem redeploy/restart par reset hota hai. Client ke records ke liye persistent disk ya external database choose karo. Storage capacity aur provider backups monitor karo. SQLite ki manual file copy ke liye pehle app stop karo aur poora data folder copy karo (WAL files included).

## 3B. Vercel + Supabase

1. Supabase mein project banao. SQL Editor mein repo ki **supabase.sql** poori run karo. Settings mein Data API enable ho aur public schema exposed ho. Script table par RLS enable karti hai aur anonymous/authenticated roles ki access revoke karti hai. Text records aur compressed image payloads private PostgreSQL table mein store hote hain.
2. Project URL aur server-side secret key (sb_secret_... or legacy service_role JWT) lo. Vercel → New Project → GitHub repo import. Root Directory package.json wala folder; framework **Other**, Node **24.x**. Build command **npm run build**, output **public**. Included api/service.mjs and vercel.json provide same-origin API routes.
3. Vercel Environment Variables mein ADMIN_PASSWORD, SUPABASE_URL aur SUPABASE_SECRET_KEY set karo. Secrets ko public client variable prefixes mat do. Production ke actual shop credentials sirf Production environment mein rakho. Preview ke liye alag DB use kar sakte ho.
4. Deploy karo aur Vercel ka HTTPS link kholo. Values badalne ke baad redeploy karo. Commercial client shop ke liye commercial-use-eligible Vercel plan choose karo.
5. Database aur photos ki usage Supabase account mein monitor karo. Is build mein uploaded photos database storage consume karti hain.

## 4. Shop launch

1. Dashboard → Shop settings: actual shop name, WhatsApp number including country code, actual shop pin, and combined pickup + return charge in rupees.
2. Phones → Add a phone: add photos, set cover image, price, variant, condition and status. Sample catalogue automatically gives way to shop inventory after first listing.
3. Mobile se test booking karo. Customer pickup pin check karo, owner dashboard se Maps aur Call buttons test karo, estimate phone par approve karke status update karo.
4. Domain connect karna ho to apne hosting dashboard ka Custom Domain option use karo. Provider ke dikhaye exact DNS records apne domain registrar mein add karo.

## Code map

- public/ — responsive interface, map picker, photos and styling
- src/shop.js — listings, shop settings, service area and repairs
- src/storage.js — SQLite and Supabase PostgreSQL persistence
- src/http.js — private owner session, API and Node HTTP adapter
- server.mjs — Render / local server
- api/service.mjs and vercel.json — Vercel gateway and routes
- scripts/smoke.mjs — end-to-end test with temporary storage
- render.yaml — Render deployment Blueprint

## Provider documentation

- https://render.com/docs/disks
- https://render.com/docs/deploy-node-express-app
- https://vercel.com/docs/project-configuration/vercel-json
- https://vercel.com/docs/functions/limitations
- https://vercel.com/docs/limits/fair-use-guidelines
- https://supabase.com/docs/guides/getting-started/api-keys
