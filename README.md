# Xabarchi — 1-bosqich
1. supabase.com da loyiha oching → SQL Editor → `supabase/schema.sql` ni ishga tushiring.
2. Supabase > Authentication > Providers > Email: "Confirm email" ni O'CHIRING.
3. Kodni GitHub'ga yuklang. Netlify > Add site > Import from Git.
4. Netlify > Site settings > Environment variables: VITE_SUPABASE_URL va VITE_SUPABASE_ANON_KEY (Supabase > Project Settings > API).
5. Deploy. Mahalliy: `cp .env.example .env && npm i && npm run dev`
