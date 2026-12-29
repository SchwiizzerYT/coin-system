# EduCoin

O'quv markazi uchun zamonaviy coin va motivatsiya tizimi.

## Texnologiyalar
- **Next.js (App Router)** + **React** + **TypeScript**
- **Tailwind CSS** (Inter shrifti, responsive dizayn)
- **Prisma ORM** + **SQLite** (PostgreSQL ga o'tkazish oson)
- **bcrypt** (parollar faqat hash holida saqlanadi)
- **httpOnly cookie sessiya** (DB da HMAC-SHA256 hash bilan saqlanadi)
- **zod** (kirish ma'lumotlari validatsiyasi)
- **Vitest** (avtomatik testlar)

## Ishga tushirish qadamlari

1. **Kutubxonalarni o'rnatish:**
   ```bash
   npm install
   ```

2. **Tizimni sozlash (`.env`, baza va Owner hisobini yaratish):**
   ```bash
   npm run setup
   ```
   Bu buyruq:
   - `.env` fayli yo'q bo'lsa `OWNER_LOGIN`, tasodifiy `OWNER_PASSWORD`, tasodifiy `SESSION_SECRET` va `DATABASE_URL` bilan yaratadi;
   - Prisma client ni yaratadi va SQLite bazasini sinxronlashtiradi;
   - Owner hisobini bazaga `bcrypt` hash bilan qo'shadi;
   - Boshlang'ich login/parolni terminalda bir marta ko'rsatadi.

3. **Development serverni ishga tushirish:**
   ```bash
   npm run dev
   ```
   Brauzerda `http://localhost:3000` manzilini oching.

4. **Production build:**
   ```bash
   npm run build
   npm run start
   ```

5. **Testlarni ishga tushirish:**
   ```bash
   npm test
   ```

## Konfiguratsiya
- Ilova nomi va asosiy sozlamalar: `src/config/app.ts`
- Baholash kategoriyalari va ranglari: `src/config/categories.ts`

## SQLite dan PostgreSQL ga o'tkazish
1. `prisma/schema.prisma` faylida `provider = "sqlite"` ni `provider = "postgresql"` ga o'zgartiring.
2. `.env` dagi `DATABASE_URL` ni PostgreSQL ulanish manziliga almashtiring.
3. Quyidagi buyruqni bajaring:
   ```bash
   npm run db:generate && npm run db:push
   ```

## Rollar
- **Owner:** Admin yaratish/o'chirish, Teacher/Guruh/O'quvchi yaratish, coin qo'shish/bekor qilish, baholash, reyting, profil.
- **Admin:** Teacher/Guruh/O'quvchi yaratish, o'quvchi parolini tiklash, coin qo'shish/bekor qilish, baholash, reyting, profil.
- **Teacher:** Faqat o'ziga biriktirilgan guruhni, faqat dars kuni va bugungi sanada (`Asia/Tashkent`) baholash, reyting, profil.
- **Student:** Reyting va o'z coin tarixini ko'rish, o'z parolini o'zgartirish.

> Eslatma: Tizimda o'z-o'zidan ro'yxatdan o'tish (signup/register) sahifasi va API si mavjud emas. Faqat login ishlaydi.
