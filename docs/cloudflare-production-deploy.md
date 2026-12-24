# Production Deployment บน Cloudflare Workers

เอกสารนี้สรุปขั้นตอนย้ายจาก Development Worker ที่ใช้งานได้แล้ว ไปยัง
Production โดยแยก Worker, Database, Hyperdrive และ Secrets ออกจากกัน

> ห้ามใส่ค่าใน `.env`, connection string, password หรือ secret จริงลงใน Git
> หรือเอกสารที่ commit เข้า repository

## สถานะ Development ปัจจุบัน

Development ใช้ค่าประมาณนี้:

- Worker: `pat-kk-dev`
- Git branch: `dev-cf`
- Database: Development PostgreSQL/Supabase
- Hyperdrive: Development configuration
- Wrangler config: [`wrangler.jsonc`](../wrangler.jsonc)

อย่าเปลี่ยน Hyperdrive ของ Development ให้ชี้ไป Production

## สิ่งที่ต้องแยกสำหรับ Production

| รายการ | Development | Production |
|---|---|---|
| Worker | `pat-kk-dev` | `pat-kk-prod` |
| Git branch | `dev-cf` | `main` |
| Database | Dev DB | Production DB |
| Hyperdrive | Dev Hyperdrive ID | สร้างใหม่สำหรับ Prod DB |
| `AUTH_SECRET` | Dev secret | สร้างใหม่ |
| Cloudinary | Dev values | Production values |

## 1. สร้าง Hyperdrive สำหรับ Production

ใน Cloudflare Dashboard:

1. ไปที่ **Hyperdrive → Create configuration**
2. เลือก **Connect to public database**
3. เลือก **PostgreSQL**
4. ใส่ connection string ของ Production PostgreSQL
5. ตั้งชื่อ เช่น `pat-kk-prod-db`
6. สร้าง configuration
7. เปิด configuration ที่สร้าง
8. ตั้ง **Caching: Disabled**
9. คัดลอก Hyperdrive Configuration ID

ระบบ Attendance ต้องอ่านข้อมูลล่าสุดหลังเช็กเข้า/เช็กเอาต์ทันที จึงควรปิด
query caching สำหรับ configuration นี้

## 2. สร้าง Wrangler config สำหรับ Production

สร้างไฟล์ `wrangler.production.jsonc` แยกจาก Development:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "pat-kk-prod",
  "main": ".open-next/worker.js",
  "compatibility_date": "2024-12-30",
  "compatibility_flags": [
    "nodejs_compat",
    "global_fetch_strictly_public",
    "no_handle_cross_request_promise_resolution"
  ],
  "assets": {
    "directory": ".open-next/assets",
    "binding": "ASSETS"
  },
  "hyperdrive": [
    {
      "binding": "HYPERDRIVE",
      "id": "PRODUCTION_HYPERDRIVE_ID",
      "remote": true
    }
  ],
  "services": [
    {
      "binding": "WORKER_SELF_REFERENCE",
      "service": "pat-kk-prod"
    }
  ]
}
```

เปลี่ยน `PRODUCTION_HYPERDRIVE_ID` เป็น ID จริงของ Production Hyperdrive
เท่านั้น ห้ามใช้ ID ของ Dev

## 3. ตั้งค่า Production Variables และ Secrets

ไปที่:

**Workers & Pages → pat-kk-prod → Settings**

### Runtime Secrets

เพิ่มเป็นแบบ **Secret/Encrypted**:

```text
DATABASE_URL
AUTH_SECRET
CLOUDINARY_API_SECRET
CRON_SECRET
```

ค่า `DATABASE_URL` ต้องเป็น Production PostgreSQL URL

### Runtime Variables

เพิ่มเป็นแบบ Variable:

```text
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
```

### Build Secret

ในหน้า **Build variables and secrets** เพิ่ม:

```text
CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE
```

ค่าให้ใช้ Production `DATABASE_URL` เดียวกัน โดยเก็บเป็น Secret

ตัวแปรนี้ช่วยให้ Wrangler ผ่านขั้นตอนจำลอง Hyperdrive ระหว่าง Build/Deploy
แต่ Runtime จริงจะใช้ Hyperdrive binding

## 4. Apply Database Migration

สำรองข้อมูลหรือยืนยันว่า Supabase เปิด backup/PITR แล้ว จากนั้นรัน migration
ด้วย Production URL ใน environment ที่ควบคุมได้:

```bash
DATABASE_URL='PRODUCTION_DATABASE_URL' npx prisma migrate status
DATABASE_URL='PRODUCTION_DATABASE_URL' npx prisma migrate deploy
```

ตรวจว่าไม่มี migration ค้างก่อน deploy Worker

ห้ามใช้คำสั่งนี้กับ Production:

```bash
npx prisma migrate reset
```

## 5. ตั้งค่า Workers Builds

สร้าง Worker ใหม่จาก GitHub repository:

```text
Project name: pat-kk-prod
Production branch: main
Build command: npm run cf:build
Deploy command: npx wrangler deploy --config wrangler.production.jsonc
Preview command: npx wrangler preview --config wrangler.production.jsonc
Root directory: /
Build output directory: เว้นว่าง
```

ควรเปิด Preview deployments สำหรับ Pull Request หากต้องการทดสอบก่อน merge

## 6. Production Checklist ก่อนเปิดใช้งาน

- [ ] Worker ใช้ชื่อ `pat-kk-prod`
- [ ] Production branch เป็น `main`
- [ ] Hyperdrive เป็น configuration ของ Production DB
- [ ] Hyperdrive caching ปิดอยู่
- [ ] Runtime Secrets เป็นค่าของ Production
- [ ] `AUTH_SECRET` เป็นค่าคนละชุดกับ Dev
- [ ] Production DB apply migration ครบแล้ว
- [ ] Login admin สำเร็จ
- [ ] เปิด `/admin` ได้หลายครั้งต่อเนื่อง
- [ ] Import นักศึกษาได้
- [ ] เช็กเข้าได้
- [ ] เช็กเอาต์ได้
- [ ] คำนวณเวลาถูกต้อง
- [ ] รายงานและ Export ทำงาน
- [ ] Upload รูปทำงาน
- [ ] ตรวจ Cloudflare Runtime Logs
- [ ] ตั้ง Custom Domain และ HTTPS
- [ ] ทดสอบ rollback อย่างน้อยหนึ่งครั้ง

## 7. Cron และงานเบื้องหลัง

โปรเจกต์นี้มี Cron จริงใน [`vercel.json`](../vercel.json):

```text
Endpoint: /api/cron/expire-attendance-images
Schedule: 0 17 * * * (17:00 UTC = 00:00 น. เวลาไทย)
```

งานนี้จะค้นหารูปเช็กเข้า/เช็กเอาต์ที่เกิน 7 วัน ลบรูปจาก Cloudinary และล้าง
URL ของรูปออกจากฐานข้อมูล โดย endpoint ต้องได้รับ header นี้:

```http
Authorization: Bearer <CRON_SECRET>
```

ค่า cron ใน `vercel.json` จะไม่ถูกเรียกอัตโนมัติเมื่อย้ายมา Cloudflare Workers
ดังนั้นต้องย้ายงานก่อนยกเลิก Vercel โดยมี 2 ทางเลือก:

### ทางเลือก A: ใช้ External Scheduler (แนะนำสำหรับการย้ายครั้งแรก)

ตั้ง scheduler ภายนอกให้เรียก:

```text
GET https://<production-domain>/api/cron/expire-attendance-images
```

ทุกวันเวลา `17:00 UTC` พร้อม header:

```http
Authorization: Bearer <ค่า CRON_SECRET ของ Production>
```

ตัว scheduler อาจเป็น GitHub Actions, cron-job.org หรือระบบ scheduler ที่ทีม
ใช้อยู่แล้ว ต้องเก็บ `CRON_SECRET` เป็น secret และห้ามใส่ใน URL

ก่อนยกเลิก Vercel ให้ทดสอบ endpoint ด้วยบัญชี Production และตรวจว่า:

- ได้ HTTP 200
- รูปเก่าถูกลบจาก Cloudinary
- URL ในฐานข้อมูลถูกล้าง
- Runtime Logs ไม่มีรายการ `Attendance image expiration job failed`

### ทางเลือก B: ใช้ Cloudflare Scheduled Trigger

ต้องเพิ่ม `scheduled()` handler ให้ Worker แล้วเรียกงาน
`expireAttendanceImages()` โดยตรง จากนั้นตั้ง Cron Trigger เป็น:

```text
0 17 * * *
```

วิธีนี้ไม่ต้องเรียก HTTP endpoint แต่ต้องปรับ Worker entrypoint/OpenNext และ
ทดสอบแยกต่างหาก จึงควรทำเป็นงานถัดไปหลัง Production HTTP deployment ทำงานแล้ว

อย่ายกเลิก Vercel Cron จนกว่าจะยืนยันว่า Scheduler ใหม่ทำงานสำเร็จอย่างน้อย
หนึ่งรอบ

## 8. แนวทางหลัง Production เปิดใช้

- แยก Dev และ Production database credentials เสมอ
- ห้ามรัน `migrate reset` กับ Production
- สำรองฐานข้อมูลก่อน migration ที่เปลี่ยน schema หรือ constraint
- ตรวจ Runtime Logs หลัง deploy ทุกครั้ง
- เก็บ Hyperdrive ID และ deployment version ไว้ในเอกสารทีม
- ห้ามนำ secret จริงมาใส่ใน issue, commit, screenshot หรือเอกสาร
