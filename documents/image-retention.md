# Attendance image retention

Check-in and check-out images are hidden in the application after 7 days. The Cloudinary deletion job runs through the Cloudflare Worker Scheduled Trigger at 17:00 UTC (midnight in Thailand):

```text
GET /api/cron/expire-attendance-images
Authorization: Bearer <CRON_SECRET>
```

Set `CRON_SECRET` to a random secret of at least 32 bytes as a Cloudflare Worker encrypted secret. The Worker Scheduled Trigger sends it as `Authorization: Bearer <CRON_SECRET>` when invoking the cron route. Keep it in Cloudflare's secret store; do not commit its value.

The job deletes each Cloudinary asset first and then clears its URL and public ID from PostgreSQL. Failed deletions remain available for retry on the next run. Each run processes up to 300 check-in images and 300 check-out images with limited concurrency, which covers a cohort of about 250 students. If a batch fills up, the next daily run continues with remaining expired records.

The Cloudflare schedule is configured in `wrangler.jsonc`. An image can remain in Cloudinary until the next scheduled run after its 7-day expiration time, although the application hides it at the 7-day mark.

The admin attendance list and detail view show “รูปหมดอายุแล้ว” and do not link expired photos. Attendance, notes, and money records remain unchanged.

Expired legacy records without a Cloudinary public ID cannot be safely deleted automatically. The endpoint reports their count as `skippedWithoutPublicId` for separate review.
