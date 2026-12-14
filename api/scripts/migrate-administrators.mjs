// One-off: copies dashboard admins from authorizedUsers/ (shared with the
// student app, where users can create their own doc) into administrators/,
// the dashboard's own allow-list (see api/src/lib/auth.ts). authorizedUsers/
// is left untouched — the student app still uses it.
//
// Dry run (lists every authorizedUsers doc and what would be copied):
//   node --env-file=admin/.env api/scripts/migrate-administrators.mjs
// Choose who to copy (pick one; without either, the dry run copies no one):
//   --role=admin      every doc whose Role field is "admin"
//   --uids=uid1,uid2  exactly these uids
// Apply:
//   add --write
// Docs already in administrators/ are skipped, so re-running is safe.
import { createRequire } from "node:module";

const require = createRequire(new URL("../package.json", import.meta.url));
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const args = process.argv.slice(2);
const write = args.includes("--write");
const role = args.find((a) => a.startsWith("--role="))?.slice("--role=".length);
const uids = args
  .find((a) => a.startsWith("--uids="))
  ?.slice("--uids=".length)
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

if (role && uids) {
  console.error("Pass --role or --uids, not both.");
  process.exit(1);
}

const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!base64) {
  console.error("FIREBASE_SERVICE_ACCOUNT_BASE64 is not set");
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(Buffer.from(base64, "base64").toString("utf-8"))) });
const db = getFirestore();

const [source, existing] = await Promise.all([
  db.collection("authorizedUsers").get(),
  db.collection("administrators").get(),
]);
const alreadyAdmin = new Set(existing.docs.map((d) => d.id));

const selected = (doc) => (role ? doc.get("Role") === role : uids ? uids.includes(doc.id) : false);

const batch = db.batch();
let toCopy = 0;
console.log(`authorizedUsers: ${source.size} docs, administrators: ${existing.size} docs\n`);
for (const doc of source.docs) {
  const data = doc.data();
  let email = data.studentInfo?.email ?? data.email ?? "-";
  if (selected(doc)) {
    // Role-only docs carry no email; the login account's is the useful one.
    email = (await getAuth().getUser(doc.id).catch(() => null))?.email ?? email;
  }
  let action = "skip";
  if (alreadyAdmin.has(doc.id)) action = "already admin";
  else if (selected(doc)) {
    action = "COPY";
    toCopy++;
    batch.set(db.collection("administrators").doc(doc.id), {
      email: email === "-" ? null : email,
      role: data.Role ?? null,
      addedAt: FieldValue.serverTimestamp(),
      addedBy: "migrate-administrators.mjs",
    });
  }
  console.log(`${action.padEnd(13)} ${doc.id}  ${email}  Role=${data.Role ?? "-"}`);
}

if (uids) {
  const missing = uids.filter((u) => !source.docs.some((d) => d.id === u));
  if (missing.length) console.warn(`\nNot found in authorizedUsers: ${missing.join(", ")}`);
}

if (!write) {
  console.log(`\nDry run: ${toCopy} would be copied. Add --write to apply.`);
} else if (toCopy === 0) {
  console.log("\nNothing to copy.");
} else {
  await batch.commit();
  console.log(`\nCopied ${toCopy} into administrators/.`);
}
