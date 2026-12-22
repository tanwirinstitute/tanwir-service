import { createRequire } from "node:module";

const require = createRequire(new URL("../package.json", import.meta.url));
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const write = process.argv.includes("--write");
const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!base64) {
  console.error("FIREBASE_SERVICE_ACCOUNT_BASE64 is not set");
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(Buffer.from(base64, "base64").toString("utf-8"))) });
const db = getFirestore();

function fullYearAcademicYear(purchasedOn) {
  const date = new Date(purchasedOn);
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const start = month >= 5 ? year : year - 1;
  return `${start}-${start + 1}`;
}

const snapshot = await db.collectionGroup("courses").get();
let changed = 0;
const batch = db.batch();
for (const doc of snapshot.docs) {
  const course = doc.data();
  if (!/^\s*associates program\b/i.test(course.productName ?? "")) continue;
  if (course.semester === "Full Year") continue;
  const academicYear = fullYearAcademicYear(course.purchasedOn);
  console.log(`${doc.ref.path}: ${course.productName} | ${course.semester} ${course.academicYear} -> Full Year ${academicYear}`);
  batch.update(doc.ref, { semester: "Full Year", academicYear });
  changed++;
}

if (changed > 500) {
  console.error(`${changed} docs exceeds one batch (500); split the run before using --write.`);
  process.exit(1);
}
if (write && changed > 0) {
  await batch.commit();
  console.log(`Updated ${changed} course doc(s).`);
} else {
  console.log(`${changed} course doc(s) to update.${write ? "" : " Dry run: rerun with --write to apply."}`);
}
