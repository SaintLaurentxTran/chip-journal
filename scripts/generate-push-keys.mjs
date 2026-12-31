#!/usr/bin/env node
/**
 * One-time helper script to generate VAPID keys (for Web Push) and CRON_SECRET (for Vercel Cron).
 * Usage:
 *   node scripts/generate-push-keys.mjs
 */

import crypto from "node:crypto";
import { generateVAPIDKeys } from "web-push";

const vapid = generateVAPIDKeys();
const cronSecret = crypto.randomBytes(24).toString("hex");

console.log("\n========================================");
console.log("Thêm các dòng sau vào .env.local và Vercel Environment Variables:");
console.log("========================================");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapid.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapid.privateKey}`);
console.log(`CRON_SECRET=${cronSecret}`);
console.log("========================================");
console.log(
  "Đừng quên thêm cả SUPABASE_SERVICE_ROLE_KEY (lấy trong Supabase -> Project Settings -> API -> service_role).\n"
);
