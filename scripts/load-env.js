/**
 * Loads .env without overriding variables already set in the process.
 *
 * CommonJS on purpose: app.config.js requires it, and every Expo config reader
 * (local CLI and the EAS build worker) loads plain CommonJS the same way.
 */
const fs = require("fs");
const path = require("path");

const profile = process.env.EAS_BUILD_PROFILE?.trim();
const envPaths = [
  profile && path.resolve(process.cwd(), `.env.${profile}.local`),
  path.resolve(process.cwd(), ".env"),
].filter(Boolean);

for (const envPath of envPaths) {
  if (!fs.existsSync(envPath)) continue;
  const envContent = fs.readFileSync(envPath, "utf8");
  const lines = envContent.split("\n");

  lines.forEach((line) => {
    // Skip comments and empty lines
    if (!line || line.trim().startsWith("#")) return;

    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim().replace(/^['\"]|['\"]$/g, ""); // Remove quotes

      // Only set if not already defined in the system or a higher-priority file
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  });
}

// Map system variables to Expo public variables
const mappings = {
  API_BASE_URL: "EXPO_PUBLIC_API_BASE_URL",
};

for (const [systemVar, expoVar] of Object.entries(mappings)) {
  if (process.env[systemVar] && !process.env[expoVar]) {
    process.env[expoVar] = process.env[systemVar];
  }
}
