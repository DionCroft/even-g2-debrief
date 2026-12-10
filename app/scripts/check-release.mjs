import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = readJson(join(appRoot, "app.json"));
const packageJson = readJson(join(appRoot, "package.json"));
const failures = [];
const expectedWhitelist = [
  "https://api.open-meteo.com",
  "https://air-quality-api.open-meteo.com",
  "https://api.tfl.gov.uk",
  "https://content.guardianapis.com",
  "https://api.postcodes.io"
];

check(manifest.package_id === "com.dionmiroy.debrief", "Unexpected package_id");
check(manifest.name === "Debrief", "Manifest name must be Debrief");
check(manifest.min_app_version === "2.2.10", "Debrief requires Even App 2.2.10 for the pinned SDK");
check(manifest.entrypoint === "index.html", "Manifest entrypoint must be index.html");
check(manifest.version === packageJson.version, "package.json and app.json versions differ");
check(/^\d+\.\d+\.\d+$/.test(manifest.version), "Manifest version is not semantic x.y.z");
check(
  packageJson.dependencies?.["@evenrealities/even_hub_sdk"] === manifest.min_sdk_version,
  "Pinned Even Hub SDK and min_sdk_version differ"
);

const permissions = Array.isArray(manifest.permissions) ? manifest.permissions : [];
const permissionNames = permissions.map((permission) => permission?.name);
check(
  JSON.stringify(permissionNames) === JSON.stringify(["network", "location"]),
  "Release permissions must be exactly network and location"
);
check(
  permissions.every((permission) =>
    typeof permission === "object" && typeof permission.desc === "string" && permission.desc.trim()
  ),
  "Every permission must use object form with a description"
);

const networkPermission = permissions.find((permission) => permission?.name === "network");
const whitelist = Array.isArray(networkPermission?.whitelist) ? networkPermission.whitelist : [];
check(
  JSON.stringify(whitelist) === JSON.stringify(expectedWhitelist),
  "Network whitelist must contain exactly the five approved public origins in release order"
);
for (const entry of whitelist) {
  check(typeof entry === "string" && !entry.includes("*"), `Whitelist wildcard is not allowed: ${entry}`);
  try {
    const url = new URL(entry);
    check(url.protocol === "https:", `Whitelist origin must use HTTPS: ${entry}`);
    check(url.origin === entry && url.pathname === "/" && !url.search && !url.hash, `Whitelist entry must be an origin without a path: ${entry}`);
    check(!isLocalOrPrivateHost(url.hostname), `Whitelist entry cannot be local or private: ${entry}`);
  } catch {
    check(false, `Whitelist entry is not a valid HTTPS origin: ${entry}`);
  }
}

const expectedPackageName = `debrief-${manifest.version}.ehpk`;
check(packageJson.scripts?.pack?.includes(expectedPackageName), "pack output filename has the wrong version");
check(packageJson.scripts?.["pack:check"]?.includes(expectedPackageName), "pack:check output filename has the wrong version");

const distRoot = join(appRoot, "dist");
const entrypoint = join(distRoot, manifest.entrypoint);
check(existsSync(entrypoint), "dist/index.html is missing; run npm run build first");

if (existsSync(entrypoint)) {
  const html = readFileSync(entrypoint, "utf8");
  for (const asset of html.matchAll(/(?:src|href)=["']\.\/(assets\/[^"']+)["']/g)) {
    check(existsSync(join(distRoot, asset[1])), `Built asset is missing: ${asset[1]}`);
  }
}

const builtFiles = existsSync(distRoot) ? walkFiles(distRoot) : [];
check(builtFiles.length > 1, "Production build contains no assets");
check(!builtFiles.some((file) => extname(file) === ".map"), "Source maps must not ship in the private build");

const builtText = builtFiles
  .filter((file) => [".html", ".js", ".css", ".json"].includes(extname(file)))
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");
const forbiddenMarkers = [
  "localhost:8765",
  "VITE_DEBRIEF_API_BASE_URL",
  "Check backend connection",
  "LINGUALAYER_CLIENT_TOKEN",
  "OPENAI_API_KEY",
  "/health"
];
for (const marker of forbiddenMarkers) {
  check(!builtText.includes(marker), `Forbidden backend or credential marker found in dist: ${marker}`);
}
check(!/http:\/\//i.test(builtText), "Production build contains an insecure HTTP origin");
check(
  !/https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})/i.test(builtText),
  "Production build contains a localhost or private-IP origin"
);

if (failures.length > 0) {
  console.error("Debrief release check failed:");
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}

console.log(`Debrief ${manifest.version} release check passed.`);
console.log(`Validated ${builtFiles.length} built files, ${permissionNames.length} permissions and ${whitelist.length} public origins.`);

function check(condition, message) {
  if (!condition) failures.push(message);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function walkFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walkFiles(path) : [path];
  });
}

function isLocalOrPrivateHost(hostname) {
  return hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(hostname);
}
