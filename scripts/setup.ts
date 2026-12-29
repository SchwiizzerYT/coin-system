import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import bcrypt from "bcrypt";

const ENV_PATH = path.resolve(process.cwd(), ".env");

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#%-_";
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
    symbols[crypto.randomInt(0, symbols.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function parseEnvFile(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

async function main() {
  let createdEnv = false;
  let generatedOwnerPassword = "";

  if (!fs.existsSync(ENV_PATH)) {
    generatedOwnerPassword = generateStrongPassword(16);
    const sessionSecret = crypto.randomBytes(32).toString("hex");
    const envContent = [
      'DATABASE_URL="file:./dev.db"',
      'OWNER_LOGIN="owner"',
      `OWNER_PASSWORD="${generatedOwnerPassword}"`,
      `SESSION_SECRET="${sessionSecret}"`,
      "",
    ].join("\n");

    fs.writeFileSync(ENV_PATH, envContent, "utf8");
    createdEnv = true;
    console.log("✔ .env fayli yaratildi.");
  } else {
    console.log("ℹ .env fayli allaqachon mavjud, o'zgartirilmadi.");
  }

  const envVars = parseEnvFile(fs.readFileSync(ENV_PATH, "utf8"));
  for (const [k, v] of Object.entries(envVars)) {
    if (!process.env[k]) {
      process.env[k] = v;
    }
  }

  console.log("⏳ Prisma client yaratilmoqda va baza tayyorlanmoqda...");
  execSync("npx prisma generate", { stdio: "inherit" });
  execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });

  const ownerLogin = (process.env.OWNER_LOGIN || "owner").trim().toLowerCase();
  const ownerPassword = process.env.OWNER_PASSWORD;

  if (!ownerPassword) {
    throw new Error(".env faylida OWNER_PASSWORD topilmadi!");
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const existingOwner = await prisma.user.findUnique({
      where: { login: ownerLogin },
    });

    if (existingOwner) {
      console.log(`ℹ Owner (${ownerLogin}) allaqachon bazada mavjud.`);
    } else {
      const passwordHash = await bcrypt.hash(ownerPassword, 10);
      await prisma.user.create({
        data: {
          login: ownerLogin,
          fullName: "Tizim Egasi",
          passwordHash,
          role: "OWNER",
        },
      });
      console.log(`✔ Owner hisobi yaratildi: @${ownerLogin}`);
    }
  } finally {
    await prisma.$disconnect();
  }

  if (createdEnv) {
    console.log("\n==========================================");
    console.log("  Boshlang'ich Owner kirish ma'lumotlari:");
    console.log(`  Login: ${ownerLogin}`);
    console.log(`  Parol: ${generatedOwnerPassword}`);
    console.log("  (Parol .env faylida ham saqlandi)");
    console.log("==========================================\n");
  }
}

main().catch((err) => {
  console.error("Setup xatoligi:", err);
  process.exit(1);
});
