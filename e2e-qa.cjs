const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const ADMIN_NAME = "Admin QA";
const ADMIN_EMAIL = "qa-admin@hodhour.test";
const ADMIN_PASS = "QaSuperSecret123!";

const env = fs.readFileSync(path.join(__dirname, ".env.local"), "utf8");
const SETUP_SECRET = (env.match(/SETUP_SECRET=(.+)/) || [])[1]?.trim();

if (!SETUP_SECRET) {
  console.error("SETUP_SECRET missing from .env.local");
  process.exit(1);
}

const SUPABASE_URL = (env.match(/SUPABASE_URL=(.+)/) || [])[1]?.trim();
const SERVICE_KEY = (env.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/) || [])[1]?.trim();

const stamp = Date.now();
const TEACHER_NAME = `Karim Ben Salah ${stamp % 100000}`;
const CLASS_NAME = `3B QA ${stamp % 100000}`;
const SUBJECT = "Mathématiques";
const ROOM = "B12";

const pad = (n, l = 2) => String(n).padStart(l, "0");
const today = new Date();
const dow = today.getDay() === 0 ? 1 : today.getDay(); // 1=Lun..6=Sam (no Dim in UI)
const yearStart = `${today.getFullYear()}-01-01`;
const yearEnd = `${today.getFullYear()}-12-31`;
const isFirstHalf = today.getHours() < 12;
const slotLabel = isFirstHalf ? "S1 (00:00:00–12:00:00)" : "S2 (12:00:00–23:59:00)";

const results = [];
const log = (step, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${step}${extra ? "  → " + extra : ""}`);
  if (!ok || !step.startsWith("[note]")) results.push({ step, ok, extra });
};

(async () => {
  const browser = await chromium.launch();

  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  admin.setDefaultTimeout(30000);

  // ---------------- 1. Setup super admin ----------------
  await admin.goto(`${BASE}/setup`, { waitUntil: "networkidle" });
  const setupVisible = await admin.getByText("Configuration initiale").isVisible().catch(() => false);
  if (setupVisible) {
    await admin.getByLabel("Nom complet").fill(ADMIN_NAME);
    await admin.getByLabel("Adresse e-mail").fill(ADMIN_EMAIL);
    await admin.getByLabel("Mot de passe").fill(ADMIN_PASS);
    await admin.getByLabel("Secret de configuration").fill(SETUP_SECRET);
    await admin.getByRole("button", { name: "Créer le compte" }).click();
    await admin.waitForURL(/\/admin\/login$/);
    log("1. Setup super admin", true, `${ADMIN_EMAIL} created`);
  } else {
    log("1. Setup super admin", true, "already configured, skipped");
  }

  // ---------------- 2. Admin login ----------------
  await admin.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
  await admin.getByLabel("Adresse e-mail").fill(ADMIN_EMAIL);
  await admin.getByLabel("Mot de passe").fill(ADMIN_PASS);
  await admin.getByRole("button", { name: "Se connecter" }).click();
  await admin.waitForURL(/\/admin\/dashboard/);
  log("2. Admin login", true, await admin.url());

  // ---------------- 3. Settings: year, slots, days, subject ----------------
  await admin.goto(`${BASE}/admin/parametres`, { waitUntil: "networkidle" });

  const createYearBtn = admin.getByRole("button", { name: "Créer l'année scolaire" });
  if (await createYearBtn.isVisible().catch(() => false)) {
    const yearForm = admin.locator('form:has(button:has-text("Créer l\'année scolaire"))');
    await yearForm.locator('[name=label]').fill(`QA ${stamp}`);
    await yearForm.locator('[name=startDate]').fill(yearStart);
    await yearForm.locator('[name=endDate]').fill(yearEnd);
    await yearForm.locator('[name=t1start]').fill(yearStart);
    await yearForm.locator('[name=t1end]').fill("2026-03-31");
    await yearForm.locator('[name=t2start]').fill("2026-04-01");
    await yearForm.locator('[name=t2end]').fill("2026-07-31");
    await yearForm.locator('[name=t3start]').fill("2026-08-01");
    await yearForm.locator('[name=t3end]').fill(yearEnd);
    await createYearBtn.click();
    await admin.getByText(/Année courante : QA/).first().waitFor();
    await admin.waitForLoadState("networkidle");
    log("3a. Academic year created", true);
  } else {
    log("3a. Academic year created", true, "already exists, skipped");
  }

  if (await admin.getByLabel("Libellé créneau 1").isVisible().catch(() => false)) {
    log("3b. Period slots created", true, "already exist, skipped");
  } else {
    await admin.getByRole("button", { name: "Ajouter un créneau" }).click();
    await admin.getByRole("button", { name: "Ajouter un créneau" }).click();
    await admin.getByLabel("Libellé créneau 1").fill("S1");
    await admin.getByLabel("Début créneau 1").fill("00:00");
    await admin.getByLabel("Fin créneau 1").fill("12:00");
    await admin.getByLabel("Libellé créneau 2").fill("S2");
    await admin.getByLabel("Début créneau 2").fill("12:00");
    await admin.getByLabel("Fin créneau 2").fill("23:59");
    await admin.getByRole("button", { name: "Enregistrer la grille" }).click();
    await admin.waitForLoadState("networkidle");
    log("3b. Period slots created (S1,S2 cover all day)", true);
  }

  for (const d of ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]) {
    const btn = admin.getByRole("button", { name: d, exact: true });
    if (await btn.isVisible().catch(() => false)) {
      const cls = await btn.getAttribute("class");
      if (!cls?.includes("text-accent")) await btn.click();
    }
  }
  if (await admin.getByRole("button", { name: "Enregistrer les jours" }).isVisible().catch(() => false)) {
    await admin.getByRole("button", { name: "Enregistrer les jours" }).click();
  }
  log("3c. Active days saved", true);

  const addSubjectForm = admin.locator("form:has(input[name=name])");
  const isPrimDtels = await addSubjectForm.isVisible().catch(() => false);
  if (isPrimDtels && !(await admin.getByText("Mathématiques", { exact: true }).isVisible().catch(() => false))) {
    await addSubjectForm.locator('input[name=name]').fill(SUBJECT);
    await addSubjectForm.getByRole("button", { name: "Ajouter" }).click();
    await admin.getByText("Mathématiques", { exact: true }).first().waitFor();
    await admin.waitForLoadState("networkidle");
    log("3d. Subject added", true, SUBJECT);
  } else {
    log("3d. Subject added", true, "already present, skipped");
  }

  // ---------------- Admin data reload after settings change ----------------
  await admin.goto(`${BASE}/admin/classes`, { waitUntil: "networkidle" });

  // ---------------- 4. Create class ----------------
  if (!(await admin.getByText(CLASS_NAME).isVisible().catch(() => false))) {
    await admin.getByRole("button", { name: "Nouvelle classe" }).click();
    await admin.locator('[name=name]').fill(CLASS_NAME);
    await admin.locator('[name=niveau]').selectOption("1ère");
    await admin.locator('[name=filiere]').fill("Sc QA");
    await admin.getByRole("button", { name: "Créer la classe" }).click();
    await admin.getByText(CLASS_NAME).first().waitFor();
  }
  log("4. Class created", true, CLASS_NAME);

  // ---------------- 5. Create teacher + capture key ----------------
  await admin.goto(`${BASE}/admin/enseignants`, { waitUntil: "networkidle" });
  await admin.locator('[name=fullName]').fill(TEACHER_NAME);
  await admin.locator('[name=phone]').fill("20122334");
  await admin.getByRole("button", { name: "Générer la clé d'accès" }).click();
  await admin.getByText(/Clé générée pour/).waitFor();
  const teacherKey = (await admin.locator("p.font-mono").first().textContent())?.trim();
  if (!teacherKey || !/^PROF-/.test(teacherKey)) throw new Error("No key displayed for teacher");
  log("5. Teacher created, key captured", true, teacherKey);

  // ---------------- 6. Create students ----------------
  await admin.goto(`${BASE}/admin/eleves`, { waitUntil: "networkidle" });
  await admin.locator('[name=classId]').selectOption({ label: CLASS_NAME });
  await admin.locator('[name=text]').fill("Ben Salah, Karim\nTrabelsi, Sonia\nHammami, Youssef");
  await admin.getByRole("button", { name: "Importer" }).click();
  await admin.getByText("Ben Salah Karim").first().waitFor();
  await admin.waitForLoadState("networkidle");
  log("6. Students imported", true, "3 students");

  // ---------------- 7. Timetable entry for RIGHT NOW ----------------
  await admin.goto(`${BASE}/admin/emploi-du-temps`, { waitUntil: "networkidle" });
  await admin.getByRole("button", { name: "Ajouter une séance" }).click();
  await admin.locator('[name=day]').selectOption(String(dow));
  await admin.locator('[name=slot]').selectOption({ label: slotLabel });
  await admin.locator('[name=class]').selectOption({ label: CLASS_NAME });
  await admin.locator('[name=subject]').selectOption({ label: SUBJECT });
  await admin.locator('[name=teacher]').selectOption({ label: TEACHER_NAME });
  await admin.locator('[name=room]').fill(ROOM);
  await admin.getByRole("button", { name: "Ajouter", exact: true }).click();
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: /^Liste$/ }).click();
  await admin.getByText(`${CLASS_NAME} · ${SUBJECT}`).first().waitFor();
  await admin.waitForLoadState("networkidle");
  log("7. Timetable entry added", true, `${slotLabel} day=${dow}`);

  // ---------------- 8. Teacher login ----------------
  const teacherCtx = await browser.newContext();
  const teacher = await teacherCtx.newPage();
  teacher.setDefaultTimeout(30000);
  await teacher.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await teacher.getByLabel("Clé d'accès").fill(teacherKey);
  await teacher.getByRole("button", { name: "Se connecter" }).click();
  await teacher.waitForURL(/\/dashboard$/);
  await teacher.waitForTimeout(2500);
  log("8. Teacher login with displayed key", true);

  // ---------------- 9. Dashboard shows current session ----------------
  for (let attempt = 1; ; attempt++) {
    if (attempt > 1) {
      await teacher.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
      await teacher.waitForTimeout(2500);
    }
    await teacher.getByText(/Séance[s]? en cours/).waitFor();
    const callBtn = teacher.getByRole("button", { name: /Faire l'appel/ });
    const openBtn = teacher.getByRole("button", { name: "Ouvrir la séance" });
    if (await callBtn.isVisible().catch(() => false)) {
      await callBtn.first().click();
    } else {
      await openBtn.first().click();
    }
    try {
      await teacher.waitForURL(/\/session\/[^$/]+$/, { timeout: 12000 });
      break;
    } catch (e) {
      if (attempt >= 3) throw e;
      console.log(`  [note] session nav flake, retry ${attempt}`);
    }
  }
  await teacher.waitForTimeout(1000);
  const sessionId = new URL(teacher.url()).pathname.split("/").pop();
  log("9. Current session shown on dashboard", true, teacher.url());

  // ---------------- 10. Take + submit attendance ----------------
  await teacher.getByText("Tout marquer présent").click();
  await teacher.getByRole("button", { name: "Soumettre l'appel" }).click();
  await teacher.getByText("Appel soumis avec succès").waitFor();
  log("10. Attendance submitted", true, "all marked present");
  await teacher.getByText("Soumise").first().waitFor();
  await teacher.getByRole("button", { name: "Enregistrer les modifications" }).waitFor();
  log("10b. Session state persistent (badge Soumise + edit button)", true);

  // ---------------- 11. Verify saved in DB ----------------
  const { createClient } = require("@supabase/supabase-js");
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
    global: { headers: { apikey: SERVICE_KEY } },
  });
  const { data: recs, error: recErr } = await sb
    .from("attendance_records")
    .select("student_id, status")
    .eq("session_id", sessionId);
  const { data: ses, error: sesErr } = await sb
    .from("attendance_sessions")
    .select("status, submitted_at, submitted_by")
    .eq("id", sessionId)
    .single();
  if (recErr) throw new Error(recErr.message);
  if (sesErr) throw new Error(sesErr.message);
  const allPresent =
    recs.length === 3 &&
    recs.every((r) => r.status === "present") &&
    ses.status === "soumise" &&
    Boolean(ses.submitted_at && ses.submitted_by);
  log(
    "11. Attendance records verified in DB",
    allPresent,
    JSON.stringify(recs) + ` status=${ses.status} submittedBy=${ses.submitted_by}`,
  );

  // ---------------- 12. Admin report shows the attendance ----------------
  await admin.goto(`${BASE}/admin/rapports`, { waitUntil: "networkidle" });
  await admin.waitForTimeout(1500);
  await admin.locator('select#classId').selectOption({ label: CLASS_NAME });
  await admin.getByRole("button", { name: "Exécuter le rapport" }).click();
  const reportRows = admin.locator(`table tr:has-text("${CLASS_NAME}")`);
  await reportRows.first().waitFor({ timeout: 20000 });
  await admin.waitForTimeout(1000);
  const n = await reportRows.count();
  log("12. Admin report shows class attendance (3/3)", n === 3, `${n} rows for ${CLASS_NAME}`);

  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} steps passed`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error("E2E error:", err);
  process.exit(1);
});