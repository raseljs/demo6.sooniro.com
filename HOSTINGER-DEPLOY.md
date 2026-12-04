# Hostinger hPanel-এ Demo 6 আপলোড করার নিয়ম

শপটা দুটো Node.js অ্যাপ নিয়ে তৈরি:

| অ্যাপ | ঠিকানা |
|---|---|
| শপ (frontend, Next.js) | `https://demo70.dreamspaceit.com` |
| API (backend, Express) | `https://api-demo70.dreamspaceit.com` |

- **ডোমেইন:** `dreamspaceit.com`-এর DNS থাকবে DreamSpaceIT-এর cPanel-এ।
- **হোস্টিং:** দুটো অ্যাপই চলবে ক্লায়েন্টের Hostinger hPanel-এ (soonrio.bd@gmail.com, **Unlimited Web Hosting** প্ল্যান)। এই প্ল্যান Business-এর সমান, তাই Node.js web app চলে। এক প্ল্যানে ৫টা পর্যন্ত Node.js অ্যাপ রাখা যায়, এখানে লাগবে ২টা। soonrio.com-এর WordPress সাইট যেমন আছে তেমনই থাকবে।

---

## ১. নিজের কম্পিউটারে প্যাকেজ বানান

backend চালু থাকা অবস্থায় নতুন একটা টার্মিনাল খুলে চালান:

```bash
cd "E:\Demo 6\backend"
npm run prepare-hostinger
```

এটা নিজে থেকেই `demo70.dreamspaceit.com` আর `api-demo70.dreamspaceit.com` ধরে প্যাকেজ বানায়। অন্য ডোমেইনের জন্য: `npm run prepare-hostinger -- https://shop.com https://api.shop.com`।

আরেকটা উপায়: `backend\scripts\hostinger.pending` নামে একটা খালি ফাইল রেখে backend রিস্টার্ট করুন। তাহলেও প্যাকেজ তৈরি হবে। কাজের অগ্রগতি `backend\scripts\prepare-hostinger.log` ফাইলে দেখা যাবে।

কাজ শেষ হলে `E:\Demo 6\deploy\hostinger\` ফোল্ডারে এই ফাইলগুলো পাবেন:

| ফাইল | কী আছে |
|---|---|
| `backend.tar.gz` | API-এর কোড আর সব প্রোডাক্টের ছবি |
| `frontend.tar.gz` | শপের সোর্স কোড (build Hostinger নিজেই করবে) |
| `shop-database.sql` | সব প্রোডাক্ট, ক্যাটাগরি, সেটিংস, অর্ডার |
| `SETTINGS.txt` | hPanel-এ যে Environment variables বসাতে হবে, নতুন secret key সহ |

> এই ফোল্ডারে পাসওয়ার্ড আর কাস্টমারের তথ্য থাকে। কাউকে পাঠাবেন না, GitHub-এও দেবেন না।

## ২. ডোমেইন: hPanel-এ যোগ করা আর cPanel-এ DNS বসানো

1. hPanel-এ অ্যাপ বানানোর সময় ডোমেইন হিসেবে **নিজের ডোমেইন** (Use an existing domain) বেছে নিন। শপের জন্য দিন `demo70.dreamspaceit.com`, API-এর জন্য `api-demo70.dreamspaceit.com`।
2. hPanel তখন জানাবে ডোমেইনটা কোন **IP**-তে পয়েন্ট করতে হবে (A record)। সাথে verification-এর জন্য কোনো **TXT** record চাইলে সেটাও লিখে রাখুন।
3. DreamSpaceIT cPanel → **Zone Editor** → `dreamspaceit.com` → **Manage**-এ গিয়ে:
   - `demo70` → **A** → hPanel-এর দেওয়া IP
   - `api-demo70` → **A** → একই IP
   - hPanel TXT record চাইলে সেটাও যোগ করুন।
4. cPanel-এ `demo70` বা `api-demo70` নামে আগে থেকে কোনো **Subdomain** বা A record থাকলে সেটা মুছে দিন। না হলে ভিজিটর cPanel সার্ভারে চলে যাবে।
5. DNS ছড়িয়ে পড়তে কয়েক মিনিট থেকে কয়েক ঘণ্টা লাগতে পারে। এরপর hPanel নিজেই SSL (https) চালু করে দেয়।

> cPanel-এ এখানে শুধু DNS record থাকবে। কোনো ফাইল বা ডাটাবেস cPanel-এ যাবে না।

## ৩. MySQL ডাটাবেস

1. hPanel → **Databases → MySQL Databases** থেকে একটা নতুন database আর user বানান।
2. **phpMyAdmin** খুলুন → database সিলেক্ট করুন → **Import** → `shop-database.sql` দিন।

> ⚠️ এই import শুধু **প্রথমবার** করবেন। পরে আবার import করলে লাইভ সাইটের অর্ডার আর কাস্টমারের তথ্য মুছে লোকাল কপি দিয়ে বদলে যাবে।

## ৪. API অ্যাপ (backend)

1. hPanel → **Websites → Add Website → Node.js web app → Upload your files**
2. `backend.tar.gz` আপলোড করুন, ডোমেইন হিসেবে `api-demo70.dreamspaceit.com` দিন।
3. Settings:
   - Framework: **Express**
   - Entry file: `server.js`
   - Node.js: **22** (20 বা 24-ও চলবে)
4. **Environment variables**-এ `SETTINGS.txt`-এর "API app" অংশ বসান:
   - `DB_USER`, `DB_PASSWORD`, `DB_NAME`: ধাপ ৩-এর তথ্য দিন।
   - `DB_HOST`: সাধারণত `localhost`। hPanel অন্য host দেখালে সেটাই দিন।
   - `UPLOADS_DIR` আর `BACKUPS_DIR`: File Manager-এ `domains/api-demo70.dreamspaceit.com/` এর ভেতরে `uploads` আর `backups` নামে দুটো ফোল্ডার বানান। তারপর তাদের পুরো path দিন (যেমন `/home/u123456789/domains/api-demo70.dreamspaceit.com/uploads`)।
5. **Deploy** চাপুন। তারপর `https://api-demo70.dreamspaceit.com/api/health` খুললে `{"ok":true}` দেখাতে হবে।

> **কেন UPLOADS_DIR লাগে:** Hostinger প্রতিবার deploy করার সময় অ্যাপের ফোল্ডার পুরো নতুন করে দেয়। অ্যাডমিন প্যানেল থেকে যে নতুন ছবি আপলোড হবে, সেগুলো ওই ফোল্ডারে থাকলে মুছে যেত। তাই নতুন ছবি অ্যাপের বাইরের এই ফোল্ডারে রাখা হয়। প্যাকেজের সাথে যাওয়া ছবিগুলো অ্যাপ থেকেই দেখায়।

## ৫. শপ অ্যাপ (frontend)

API ঠিকমতো চলার **পরে** এই ধাপ করবেন, কারণ build-এর সময় শপ API থেকে প্রোডাক্টের তথ্য নেয়।

1. hPanel → **Websites → Add Website → Node.js web app → Upload your files**
2. `frontend.tar.gz` আপলোড করুন, ডোমেইন `demo70.dreamspaceit.com`।
3. Settings:
   - Framework: **Next.js**
   - Build script: `build`
   - Output directory: `.next`
4. **Environment variables**-এ `SETTINGS.txt`-এর "Shop app" অংশ বসান।
   - দুই অ্যাপের `REVALIDATE_SECRET` হুবহু এক হতে হবে।
5. **Deploy** চাপুন। শেষ হলে সাইট খুলে দেখুন।

## ৬. লাইভ হওয়ার পর

- `https://demo70.dreamspaceit.com/login` এ লগইন করুন। লোকালের অ্যাডমিন অ্যাকাউন্টই থাকবে, তাই **পাসওয়ার্ড সাথে সাথে বদলান** (ডিফল্ট `01700000000` / `admin12345`)।
- Settings → General থেকে ফোন নম্বর, ঠিকানা, WhatsApp, Facebook লিংক ঠিক করুন।

## পরে কোড আপডেট করতে

1. আবার `npm run prepare-hostinger` চালান।
2. hPanel-এ দুই অ্যাপে নতুন `.tar.gz` দিয়ে redeploy করুন।
3. ডাটাবেস আবার import করবেন **না**। লাইভ ডাটা যেমন আছে তেমন থাকবে।

## জেনে রাখা ভালো

- অনেকক্ষণ কোনো ভিজিটর না এলে Hostinger অ্যাপ থামিয়ে রাখে। পরের প্রথম ভিজিটে অ্যাপ আবার চালু হয়, তাই সেই পেজটা একটু ধীরে খোলে। এরপর আবার দ্রুত চলে।
- Flash sale শুরু আর শেষ হওয়া ভিজিটরের রিকোয়েস্টের সাথেও চেক হয়। অ্যাপ থেমে থাকলেও সময়মতো দাম বদলায়।
- `frontend/server.js` শুধু cPanel-এর জন্য ছিল। Hostinger Next.js অ্যাপ নিজের সার্ভার দিয়ে চালায়, তাই সেটা ব্যবহার হয় না। `/api` আর `/uploads` লিংকগুলো `next.config.mjs` থেকেই API-তে চলে যায়।
