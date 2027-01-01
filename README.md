# ระบบบันทึกการฝึกอาชีพ

เว็บแอปสำหรับศูนย์การเรียนปัญญาภิวัฒน์ขอนแก่น ใช้บันทึกเวลาและข้อมูลประกอบการฝึกอาชีพ โดยมีพื้นที่ใช้งานสำหรับนักศึกษาและเจ้าหน้าที่ผู้ดูแล

## ภาพรวม

นักศึกษาใช้ระบบบันทึกการฝึกงาน ส่วนเจ้าหน้าที่จัดการข้อมูลและติดตามภาพรวม

- เช็กอิน/เช็กเอาท์พร้อมรูปถ่าย
- บันทึกเงินเข้า–ออกประกอบการลงเวลา
- แจ้งลาและวันหยุด
- จัดการบัญชีและข้อมูลภาคเรียน
- ตรวจสอบรายการและดู/ส่งออกรายงาน

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript 5
- Prisma 7 และ PostgreSQL
- Tailwind CSS 4
- Cloudflare Workers ผ่าน OpenNext (สำหรับ deployment ตาม config ของโปรเจกต์)

## สิ่งที่ต้องติดตั้งก่อน

- Git, Node.js และ npm
- PostgreSQL ที่ใช้สำหรับ development และมีสิทธิ์สร้าง/เปลี่ยน schema
- บัญชี Cloudinary และ credentials หากต้องการทดสอบการอัปโหลดรูป

เวอร์ชัน Node.js/npm ไม่ได้ pin ไว้ใน `package.json` หรือ lockfile

## Setup ในเครื่อง

Clone โปรเจกต์และติดตั้ง dependencies:

```bash
git clone https://github.com/sonpasavee/panyapiwat-time-attendance.git
cd panyapiwat-time-attendance
npm ci
```

สร้างไฟล์ `.env` ที่ root ของโปรเจกต์ (repository ไม่มี `.env.example`) แล้วกำหนดค่าอย่างน้อย `DATABASE_URL` ให้ชี้ไปยัง PostgreSQL สำหรับ development ของคุณ ตัวอย่างรูปแบบ:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/attendance_dev?schema=public"
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"
CRON_SECRET="replace-with-a-local-random-secret"
```

ใช้ข้อมูล Cloudinary ของ development เท่านั้น และอย่า commit `.env` หรือใส่ค่าจริงลงเอกสาร/โค้ด

ใช้ migration ที่มีอยู่กับฐานข้อมูล development ที่เลือกไว้ใน `DATABASE_URL` จากนั้นเริ่ม dev server:

```bash
npx prisma migrate deploy
npm run dev
```

เปิด `http://localhost:3000` ในเบราว์เซอร์ การมีฐานข้อมูลว่างไม่ได้สร้างบัญชี ADMIN ให้อัตโนมัติ; โปรเจกต์ไม่มี seed/bootstrap script สำหรับบัญชีแรก

## Environment variables

| ชื่อ | ใช้ทำอะไร | จำเป็นไหม | ตัวอย่างค่า |
| --- | --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string; ใช้โดยแอปในเครื่องและ Prisma CLI | จำเป็น | `postgresql://USER:PASSWORD@localhost:5432/attendance_dev?schema=public` |
| `CLOUDINARY_CLOUD_NAME` | ระบุ Cloudinary cloud สำหรับรูปลงเวลา | จำเป็นเมื่อใช้ฟีเจอร์รูป | `your-cloud-name` |
| `CLOUDINARY_API_KEY` | ยืนยันคำขอ Cloudinary ฝั่ง server | จำเป็นเมื่อใช้ฟีเจอร์รูป | `your-api-key` |
| `CLOUDINARY_API_SECRET` | ลงลายเซ็นคำขอ Cloudinary ฝั่ง server | จำเป็นเมื่อใช้ฟีเจอร์รูป | `your-api-secret` |
| `CRON_SECRET` | Bearer secret ที่ใช้ป้องกัน endpoint ลบรูปหมดอายุและ scheduled job | จำเป็นเมื่อเปิดงาน cron | `local-random-secret` |

อย่าใช้ production connection string สำหรับการพัฒนา ให้ตั้งฐานข้อมูล development แยกใน `.env` และตรวจให้แน่ใจว่า `DATABASE_URL` ชี้ไปยังฐานข้อมูลนั้นก่อน migrate *(ค่าตัวอย่างด้านบนเป็น placeholder ไม่ใช่ credential จริง)*

## คำสั่งที่ใช้บ่อย

Development:

```bash
npm run dev
```

Build, tests และ lint:

```bash
npm run build
npm test
npm run lint
```

รัน production build บน Node.js:

```bash
npm run start
```

คำสั่ง Cloudflare Worker:

```bash
npm run cf:build
npm run cf:preview
npm run cf:deploy
```

คำสั่ง migrate ใช้กับฐานข้อมูลที่ `DATABASE_URL` ชี้อยู่เท่านั้น ตรวจค่าให้เป็นฐานข้อมูล development ก่อนรัน:

```bash
npx prisma migrate deploy
```

## โครงสร้างโปรเจกต์

```text
app/                 หน้าเว็บ, API routes และ UI components
controllers/         ตัวควบคุม request
services/            business logic
repositories/        การเข้าถึงข้อมูล
validators/          schema สำหรับตรวจข้อมูล
lib/                 auth, database และ utilities
prisma/              schema และ database migrations
tests/               automated tests
docs/                เอกสาร setup/deployment
documents/           คู่มือและเอกสาร API
```

## เอกสารที่เกี่ยวข้อง

- [คู่มือผู้ใช้](./docs/user-manual.md)
- [Cloudflare deployment](./docs/cloudflare-deploy.md)
- [Cloudflare production deployment](./docs/cloudflare-production-deploy.md)
- [Prisma schema](./prisma/schema.prisma)
- [Database migrations](./prisma/migrations/)
- [API overview](./documents/API.md)
