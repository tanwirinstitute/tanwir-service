import { createRequire } from "node:module";

const require = createRequire(new URL("../package.json", import.meta.url));
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const FULL_YEAR_PRODUCT_ID = "6a89fdc7fedd481785054aa3";
const ACADEMIC_YEAR = "2026-2027";

const write = process.argv.includes("--write");
const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!base64) {
  console.error("FIREBASE_SERVICE_ACCOUNT_BASE64 is not set");
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(Buffer.from(base64, "base64").toString("utf-8"))) });
const db = getFirestore();

const snapshot = await db.collectionGroup("courses").get();
const batch = db.batch();
let changed = 0;
for (const doc of snapshot.docs) {
  const course = doc.data();
  if (course.productId !== FULL_YEAR_PRODUCT_ID || course.semester === "Full Year") continue;
  console.log(`${doc.ref.path}: ${course.productName} | ${course.semester} ${course.academicYear} -> Full Year ${ACADEMIC_YEAR}`);
  batch.update(doc.ref, { semester: "Full Year", academicYear: ACADEMIC_YEAR });
  changed++;
}

if (write && changed > 0) {
  await batch.commit();
  console.log(`Updated ${changed} course doc(s).`);
} else {
  console.log(`${changed} course doc(s) to update.${write ? "" : " Dry run: rerun with --write to apply."}`);
}
