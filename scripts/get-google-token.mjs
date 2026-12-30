#!/usr/bin/env node
/**
 * One-time helper script to obtain a Google Drive OAuth2 Refresh Token for your personal account.
 *
 * Usage:
 *   1. In Google Cloud Console -> APIs & Services -> Enable "Google Drive API"
 *   2. Configure OAuth Consent Screen (External -> Publish / Production so refresh token does not expire in 7 days)
 *   3. Create OAuth 2.0 Client ID (type: Web application) with Authorized redirect URI:
 *        http://localhost:3333/oauth2callback
 *   4. Run:
 *        GOOGLE_CLIENT_ID="xxx" GOOGLE_CLIENT_SECRET="yyy" node scripts/get-google-token.mjs
 */

import http from "node:http";

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const redirectUri = "http://localhost:3333/oauth2callback";
const scope = "https://www.googleapis.com/auth/drive.file";

if (!clientId || !clientSecret) {
  console.error("Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET.");
  console.error(
    'Ví dụ PowerShell:\n  $env:GOOGLE_CLIENT_ID="..."; $env:GOOGLE_CLIENT_SECRET="..."; node scripts/get-google-token.mjs'
  );
  process.exit(1);
}

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.searchParams.set("client_id", clientId);
authUrl.searchParams.set("redirect_uri", redirectUri);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", scope);
authUrl.searchParams.set("access_type", "offline");
authUrl.searchParams.set("prompt", "consent");

console.log("\n1. Mở đường dẫn dưới đây trong trình duyệt và đăng nhập tài khoản Google Drive của bạn:\n");
console.log(authUrl.toString());
console.log("\n2. Đang chờ Google chuyển hướng về http://localhost:3333/oauth2callback ...\n");

const server = http.createServer(async (req, res) => {
  if (!req.url?.startsWith("/oauth2callback")) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const url = new URL(req.url, "http://localhost:3333");
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error || !code) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`Lỗi xác thực Google: ${error || "Không nhận được mã code"}`);
    server.close();
    process.exit(1);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const data = await tokenRes.json();

    if (!tokenRes.ok || !data.refresh_token) {
      console.error("Không lấy được refresh_token:", data);
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Không lấy được refresh_token. Xem chi tiết trong terminal.");
      server.close();
      process.exit(1);
    }

    console.log("========================================");
    console.log("THÀNH CÔNG! Thêm các dòng sau vào .env.local và Vercel:");
    console.log("========================================");
    console.log(`GOOGLE_CLIENT_ID=${clientId}`);
    console.log(`GOOGLE_CLIENT_SECRET=${clientSecret}`);
    console.log(`GOOGLE_REFRESH_TOKEN=${data.refresh_token}`);
    console.log("========================================\n");

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      "<h2>Thành công!</h2><p>Bạn có thể đóng tab này và quay lại terminal để sao chép GOOGLE_REFRESH_TOKEN.</p>"
    );
    server.close();
  } catch (err) {
    console.error(err);
    res.writeHead(500);
    res.end("Internal error");
    server.close();
    process.exit(1);
  }
});

server.listen(3333);
