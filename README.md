# UCC Growth+ Learning Platform - GitHub/Render Edition

Current release: **v13.8.2**. Learners have a personal Calendar with month, week and list views for their classes, activities and final assessment deadlines. Course Studio now starts with a choice of AI or manual authoring, resumes saved drafts at their first outstanding stage, and summarises assessment and certification before submission. Choose CPD to start with verified learning hours, or Workplace training to start with private catalogue access, facilitator marking and an optional certificate. After saving, use Catalogue audience to assign approved employee groups. Administrators set fees and payer arrangements. Owners can delete their own unpublished drafts from the studios. Published courses can only be unpublished by an administrator in Course review & publishing. See the [pilot release and readiness runbook](PILOT-READINESS-2026-12.md). Certificate, payment recovery, release readiness, transcript history, course discovery and AI controls are strengthened. See [platform quality and recovery](PLATFORM-QUALITY-2026-11.md). Library searches include open textbooks and licensed educational videos alongside articles, with separate format filters. See [media search](LIBRARY-MEDIA-v13.7.1.md). The signed-in learner, facilitator and administrator portals include an Open Access Library with keyword/area search, private bookshelves and permission-controlled course reading lists. See [library setup](OPEN-LIBRARY-v13.7.0.md). The homepage Learn menu opens a five-column guide to offering types, subjects, certificates, degrees and UCC partners. Public `/explore` search and filters show programme and course details before sign-in; signed-in learners can open Explore offerings from their portal. See [learner discovery](LEARNING-DISCOVERY-v13.6.1.md). The public catalogue shows microcredentials, CPD, full certificates/diplomas and degree programmes. Optional organisation groups keep employee-specific training private. Administrators fix tuition and certificate fees and choose individual or organisation payment for each. Approved rosters, fixed organisation invoices, receipt allocation, protected fee snapshots and admitted programme checkout are included. See [catalogue and funding setup](CATALOGUE-FUNDING-v13.6.0.md) and [current validation](VALIDATION-v13.6.0.md). The existing [full programme delivery](FULL-PROGRAMMES-v13.5.0.md), [working Python labs](WORKING-LABS-v13.4.0.md), [Live AI and H5P/LTI configuration](LIVE-AI-LTI-v13.2.0.md), corporate assurance and practical skip workflows remain available. Academic approval and optional facilitator settings are retained.

This package contains dedicated learner, facilitator and system-administration portals, a public learner registration journey, a commercial outcome-led Course Studio, governed identity and assessment workflows, verifiable certificates and institution-level learning analytics. Version 13 adds saved learner work, permanent lesson routes, durable grading, course teams, intakes and cohorts, working discussions and schedules, threaded support, PDF receipts, refund tracking and UCC-to-Anovlad usage reconciliation. Existing email, pilot security and Render storage controls are retained. See [commercial release notes](docs/archive/RELEASE-NOTES-UCC-GROWTHPLUS-v13.0.0.md), [setup and acceptance](docs/archive/COMMERCIAL-DELIVERY-RUNBOOK.md) and [validation](docs/archive/VALIDATION-2026-10-07-v13.0.0.md).

Each role has a separate operational experience:

- **Learners** register with any accessible personal or professional email. UCC student status and a UCC email address are not required.
- **Facilitators** may be authorised UCC staff or approved staff from another institution. They use the professional email named in the administrator invitation.
- **System administrators** govern access, academic approval, identity review, certificate status, support and institutional monitoring. Open **Course review & publishing → Submitted → Review course** to inspect a submission, return it with feedback or record the academic approval and publish the course.

In Course Studio, open **Assessment** to add questions by hand or draft extra questions with AI using selected course outcomes. The bank keeps every saved item. **Assessment settings** controls the questions per attempt, pass mark, attempts, deadline and marking workflow. Only individually previewed and approved items can reach learners. Use **Set up graded lesson activity** for evidence uploads and practical assessment alongside the final assessment.

Role separation is enforced by both the interface and the API. Hiding a navigation item is never treated as authorisation.

## Contemporary microcredential capabilities

- A six-stage **Commercial Course Studio** covers product blueprint, course objectives, measurable outcomes, skills, syllabus sections, content, authentic activities, assessment and quality review. Draft saves use optimistic version checks and only a 100% publish-ready submission can enter academic activation.
- A facilitator can upload a complete course manual and receive an editable, section-based course proposal. The original file is retained, while extracted headings and rich content become guided learner lessons. Automatic extraction never bypasses facilitator review or academic approval.
- Learner reading progress is persisted per lesson. Required lessons unlock in sequence, each lesson ends with **Complete and continue**, and the course assessment stays locked until required learning is complete.
- Human-marked questions are never auto-awarded. Learners see an awaiting-marking state; facilitators receive a dedicated evidence, rubric, scoring, feedback and resubmission queue.
- Published courses are immutable. Facilitators edit a controlled revision while the approved version remains available to learners; an administrator-approved revision becomes the version for future enrolments. Existing enrolments retain their approved syllabus snapshot.
- Facilitator and Provost certificate signatures are managed through restricted registers and snapshotted onto newly issued credentials. Administrators may maintain both registers; a facilitator may maintain only their own signature.
- Facilitators can author text or sanitised HTML, upload protected files, or import a public link. `.PDF`, `.DOCX`, `.TXT`, `.MD`, `.HTML` and `.RTF` sources are converted to readable HTML where possible; the protected original remains available to authorised learners. Other Word, PowerPoint, image, audio and video files remain protected course attachments.
- Every learning block records its section, unit, estimated time, source/licence, accessibility review and mapped learning outcomes. The learner course view presents the same structured syllabus, objectives, outcomes and authentic evidence requirements.
- The **Learner Registration Portal** verifies an accessible email and supports starting with a basic profile and accepted privacy terms. Extended biodata can be saved and resumed. Identity evidence is reviewed before an award, or before learning when the approved course requires it.
- A private **Skills Passport** combines earned credentials, assessed practical competencies and progress towards stackable discipline pathways. Learners can export their private record as JSON.
- A **University of Cape Coast digital certificate** is issued only when the learner identity is verified, the approved requirements are met. Achievement awards require a passing assessment; participation and attendance awards use the approved attendance and learning requirements. The audit snapshot is stored with the award. Its genuine QR code opens the no-sign-in `/verify-credential` record, which checks live active, under-review, expired or revoked status.
- Facilitators receive governed **cohort intelligence** for courses they own or are assigned to, including participation, completion, average scores, pass rates and evidence queues.
- Administrators receive institution-wide analytics plus a searchable **Credential Registry** with a recorded reason for every revocation and a controlled restoration action.
- Commercial role-selection, sign-in, registration, learner, educator, administrator and verifier experiences share one responsive product design and remain usable on desktop, tablet and mobile.
- **Protocol practice** provides guided procedure rehearsal. Optional working labs provide editable code, data, calculated outputs, experiment history and evidence submission. They support introductory coding, data science, AI, defensive cybersecurity and measurement analysis.

### Learner registration and access

1. From the public portal selector, choose **Register as a learner**.
2. Create a password with at least 12 characters using any long-term email address.
3. Enter the six-digit email verification code.
4. Accept the privacy terms and start learning with a basic profile, or continue the extended profile journey.
5. Add optional biodata and learning preferences later. Saved biodata excludes passwords, identity numbers and identity images.
6. Submit identity evidence for an authorised review before an award. A course may require this review before learning instead.

The package is adapted for Render. It uses:

- Next.js on Node.js 22
- signed, HTTP-only login sessions
- salted `scrypt` password hashes
- SQLite for application records
- protected filesystem storage for uploaded course and identity files
- a Render persistent disk mounted at `/var/data`

## Commercial course design and content workflow

1. In **Facilitator Portal → Course Studio**, define the market-facing title, code, category, level, delivery pattern, expected hours, language, audience, prerequisites, accessibility commitment, enrolment mode and optional price marker.
2. Add at least two objectives and measurable outcomes. Each outcome must name its related skill and assessment method. Create one or more learner-facing syllabus sections.
3. Add learning blocks by writing/pasting text, supplying reviewed HTML, uploading a document/media file, converting a public web link, or keeping a link as a sandboxed embed. Map each block to a section and one or more outcomes.
4. Optionally add and test a working lab in Build Content. Choose **No practical activity** or **Skip practical activities** to continue without a separate practical, or add optional Colab and virtual-lab tools. Required lesson activities remain configured in Build Content. Then author scored assessment questions and map them to outcomes.
5. Save freely as a draft. The quality screen checks course identity, audience, objectives, outcomes, structure, outcome alignment, accessibility and assessment. Only a complete version can be submitted.
6. A system administrator reviews the submitted version and activates it. Learners see only active versions.

Automatic PDF extraction is best effort because PDFs may contain scanned pages, custom fonts or protected encodings. A low-text PDF is retained as the original and clearly flagged for facilitator correction or an accessible alternative. Modern `.DOCX` files can be converted; legacy binary `.DOC` files are retained as attachments and should be re-saved as `.DOCX` when readable conversion is required.

Public-link imports reject private, loopback and internal-network addresses, validate redirects, use time and size limits, remove executable markup and require the facilitator to confirm licence and attribution before publication.

## UCC certificate and QR verification lifecycle

The completion engine uses the pinned approved course design: verified learner identity, required lessons and lesson activities, the applicable final assessment, selected practical requirements and participation attendance. Additional Colab and virtual practicals are optional unless selected as award requirements. Participation and attendance awards do not require a scored final assessment. When all configured requirements pass, the enrolment is marked complete and one certificate is issued for that learner/course pair.

The certificate records the issuer, learner and course, credit value, delivery mode, requirements snapshot, issue time and live governance status. The learner can download a server-generated A4 landscape PDF directly without opening the preview. The course code becomes the filename, and the UCC crest, approved partner branding, stored signatures and verification QR are embedded into the PDF so they remain visible outside the browser. The expanded preview and print option remain available. Administrators can revoke or restore the record, and a scan always reflects the current registry status rather than a static image claim.

## 1. Upload to GitHub

1. Extract the ZIP file.
2. Create an empty repository on GitHub. Do not add a README or `.gitignore` there.
3. Open a terminal inside the extracted folder and run:

```bash
git init
git add .
git commit -m "Initial UCC microcredential platform"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

You can also use GitHub’s **Add file → Upload files** option and upload the extracted contents. Keep `Dockerfile` and `render.yaml` at the repository root.

## 2. Deploy with a Render Blueprint

1. Sign in to Render and connect your GitHub account.
2. Select **New → Blueprint**.
3. Connect the repository containing this package.
4. Render reads `render.yaml` and creates the Docker web service and persistent disk.
5. Enter `INITIAL_ADMIN_EMAIL`, the final `NEXT_PUBLIC_APP_URL`, approved email-sender settings and the monitored `SUPPORT_EMAIL` when prompted.
6. Confirm and deploy the Blueprint. Production automatic deployment is disabled, so later releases are promoted manually after GitHub checks pass.

`AUTH_SECRET` is generated by Render automatically. Do not expose or change it after users begin signing in, because changing it signs out every active session.

## 3. Create the first administrator

1. Open the deployed URL. Confirm `NEXT_PUBLIC_APP_URL` matches the active HTTPS address so authentication links and certificate QR codes point to the correct deployment.
2. Select **System administrator**.
3. Choose **First admin setup**.
4. Register using the exact `INITIAL_ADMIN_EMAIL` configured in Render.
5. Enter the emailed security code. On first successful sign-in, that email is promoted to the initial administrator.

The administrator can then create facilitator invitations from the System Administration portal. Facilitators must register/sign in with the exact invited email address.

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. The SQLite database and uploads are stored under `.data/` locally.

## Free Google Colab workflow

1. A facilitator opens **Colab coding**, chooses one of their active courses, uploads a master `.ipynb` notebook, sets instructions, rubric, deadline, marks, pass threshold and permitted attempts, then publishes the assignment.
2. An optional GitHub `.ipynb` or Google Colab URL can open the notebook directly in free Colab. Without one, the learner downloads the template and uploads it from Colab's **File → Upload notebook** menu.
3. Each enrolled learner runs the notebook using their own Google account and free Colab allocation, then submits either the completed `.ipynb` file or a Google Colab/Drive sharing link.
4. For sharing-link submissions, the learner must grant the facilitator access or set **Anyone with the link can view**.
5. The facilitator downloads or opens the evidence, records a mark and feedback, and either completes the assessment or requests resubmission. The platform updates course completion after all active Colab assignments are passed.

There is no compulsory Colab charge for ordinary CPU notebook work; learners need an internet connection and a Google account. Paid Colab is only a learner-side option when heavier GPU or compute resources are required.

On Render, notebook templates and learner notebook submissions are stored below `DATA_DIR/uploads/colab-templates/` and `DATA_DIR/uploads/colab-submissions/` on the persistent disk.

### Add Colab and virtual-lab activities while designing a programme

The Facilitator Studio includes a dedicated **Programme activities** stage between learning materials and assessment. A facilitator can add an uploaded Colab notebook or an approved interactive virtual practical directly to the course sequence, then set whether it is required, its instructions, pass mark, permitted attempts, maximum mark, deadline and grading rubric.

When an administrator activates the course, configured Colab activities are automatically published to the learner Colab workspace. Virtual practical activities open the selected simulation from the active course. Both activity types remain visible in the academic approval record and learner course outline.

## Interactive virtual laboratories

The **Virtual labs** workspace provides guided practicals in general science, physics, chemistry, biology, nursing skills, medicine and engineering. Realistic science workbenches, engineering instrumentation benches and clinical simulation rooms appear throughout the catalogue and practical runner. Learners orient themselves in the room, identify apparatus through image hotspots, operate a live instrument console or complete a step-by-step clinical station, and record observations against a response diagram. Every practical follows nine controlled stages: objectives and pre-lab briefing, safety assessment, equipment identification, interactive simulation, pause-and-answer checkpoint, data collection, practical report or supervised evidence, facilitator grading, and debriefing with a competency record.

Facilitators can search and run every practical in **Facilitator preview mode** before including it in a programme. Preview mode follows the complete learner pathway but does not create a submission, mark or competency record. The same preview is available inside the Facilitator Studio's **Programme activities** stage, where a completed review is indicated before the practical is added to the course sequence.

These simulations complement rather than replace physical laboratories, clinical placements, supervised skills demonstrations or regulatory competency assessment. The medical and nursing scenarios use fictional patients and must not be used to diagnose, treat or prescribe for a real person.

Learners may attach an optional video, image or PDF evidence file up to 25 MB. On Render, these protected files are stored below `DATA_DIR/uploads/virtual-lab-evidence/` and are available only to the learner, the facilitator responsible for the linked active course, or a system administrator.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `AUTH_SECRET` | Yes | Signs secure login cookies; use at least 32 random characters |
| `INITIAL_ADMIN_EMAIL` | Yes | Email promoted to the first system administrator |
| `NEXT_PUBLIC_APP_URL` | Yes | Current public address used by email links, payments and certificate QR codes. Use the Render URL for demonstration, then replace it with the approved UCC address |
| `PILOT_REQUIRE_OFFICIAL_DOMAIN` | Pilot | Set `false` for Render acceptance and `true` when promotion must require an approved `ucc.edu.gh` address |
| `PLATFORM_MODE` | Yes | Safe startup fallback; keep `demonstration` and use the admin switch for pilot activation |
| `DEMONSTRATION_MODE_LOCK` | Render acceptance | Keep `true` to preserve the acceptance label on Render; this no longer disables capabilities when full functionality is enabled |
| `DEMONSTRATION_FULL_FUNCTIONALITY` | Render acceptance | Enables sign-in, security codes and learning in acceptance. New checkout and official credentials require their separate explicit authorisations |
| `DEMONSTRATION_ALLOW_OFFICIAL_CREDENTIALS` | Acceptance exception | Defaults to `false`. Enable only after an explicit institutional decision to issue official credentials from acceptance |
| `DEMONSTRATION_ALLOW_PAYMENTS` | Acceptance exception | Defaults to `false`. Enable only after an explicit institutional decision to start real checkout from acceptance |
| `EMERGENCY_DEMONSTRATION_MODE` | Recovery | Set `true` in Render to override the database and immediately restore demonstration access |
| `PUBLIC_REGISTRATION_ENABLED` | Pilot | Opens or closes public learner account creation |
| `PILOT_MAX_LEARNERS` | Pilot | Controlled pilot capacity; defaults to `50` |
| `EMAIL_VERIFICATION_REQUIRED` | Pilot | Requires a six-digit email code before learner onboarding |
| `STAFF_MFA_REQUIRED` | Pilot | Requires a six-digit code for every facilitator and administrator sign-in |
| `EMAIL_PROVIDER` | Yes | Use `google_oauth` for Google OAuth 2.0 delivery |
| `GMAIL_USER` | Email | Google or Google Workspace mailbox authorised to send platform messages |
| `GOOGLE_OAUTH_CLIENT_ID` | Email | OAuth client ID stored as a Render secret |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Email | OAuth client secret stored as a Render secret |
| `GOOGLE_OAUTH_REFRESH_TOKEN` | Email | Offline refresh token for the sending mailbox, stored as a Render secret |
| `EMAIL_FROM` | Email | Sender identity, normally `UCC Growth+ <the same GMAIL_USER address>` |
| `GMAIL_APP_PASSWORD` | Optional legacy fallback | Used only when `EMAIL_PROVIDER=gmail`; it is not required for Google OAuth |
| `SUPPORT_EMAIL` | Pilot | Published and monitored support contact |
| `MONITORING_WEBHOOK_URL` | Pilot | HTTPS endpoint for privacy-minimised unhandled-error alerts |
| `PAYMENTS_ENABLED` | Pilot | Keep `false` until UCC Finance approves live payment acceptance |
| `PAYSTACK_SECRET_KEY` | Paid courses | Server-side Paystack key used only when payments are enabled |
| `DATA_DIR` | Yes on Render | Database and protected-upload directory; configured as `/var/data` |
| `SQLITE_PATH` | Yes on Render | Explicit persistent database path; configured as `/var/data/ucc-microcredentials.sqlite` |
| `AUTO_BACKUP_ENABLED` | Pilot | Runs database and upload backup maintenance from the production wrapper |
| `BACKUP_DIR` | Pilot | Dedicated backup folder below `DATA_DIR` |
| `BACKUP_INTERVAL_HOURS` | Pilot | Backup interval; defaults to `24` |
| `BACKUP_RETENTION_DAYS` | Pilot | On-disk archive retention; defaults to `14` |
| `IDENTITY_RETENTION_DAYS` | Pilot | Deletes reviewed identity images after the approved period; defaults to `90` |

## Demonstration-to-pilot control

New Render deployments start as an **Acceptance environment**. `DEMONSTRATION_FULL_FUNCTIONALITY=true` enables sign-in and learning workflows. New official certificates and new online payments are paused unless an authorised administrator explicitly enables the separate acceptance overrides. In Official Pilot mode they are available only while the readiness checks pass. Existing verified payment callbacks remain processable while new checkout is paused.

See [Platform quality and recovery](PLATFORM-QUALITY-2026-11.md) for the new payment recovery, certificate controls, academic attempt history, catalogue and library changes, and the offsite recovery procedure.

The current acceptance blueprint uses Google OAuth 2.0. Configure the Gmail or Google Workspace sending mailbox, OAuth client and refresh token in Render. Authentication codes, invitations and password-recovery messages are then delivered directly to each learner or staff address without depending on UCC DNS. Keep the refresh token and client secret out of the repository.

An administrator can open **Users & Access**, review the pilot-readiness panel and activate **Official Pilot** only when all checks pass. Activation invalidates every current session so users sign in again under the pilot security controls. The selected mode is stored in the persistent database and therefore does not require a rebuild.

For emergency recovery, set `EMERGENCY_DEMONSTRATION_MODE=true` in Render and redeploy. This deployment-level override pauses security-code-dependent operations and new credential issuance until it is removed.
| `PORT` | Render-managed | HTTP listening port; the Blueprint uses `10000` |
| `COURSE_AI_PROVIDER` | No | `auto`, `openai` or `vertex`; `auto` uses the available approved provider |
| `COURSE_AI_TIMEOUT_SECONDS` | No | Provider wait per request, from 45 to 180 seconds; defaults to `120` |
| `OPENAI_API_KEY` | For OpenAI | Server-side OpenAI API key used only by Course Studio |
| `OPENAI_COURSE_MODEL` | For OpenAI | OpenAI model used for course proposals; defaults to `gpt-5-mini` |
| `GOOGLE_CLOUD_PROJECT` | For Vertex AI | Google Cloud project containing Vertex AI |
| `GOOGLE_CLOUD_LOCATION` | For Vertex AI | Vertex region; defaults to `global` |
| `GOOGLE_VERTEX_MODEL` | For Vertex AI | Gemini model identifier used for text, YouTube, audio and video analysis |
| `GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON_BASE64` | For Vertex AI | Complete service-account JSON file encoded as one uninterrupted base64 value |

The **Course Studio entry gateway** asks the facilitator to choose **Manual design / import** or **AI-assisted design / import**. Manual mode supports a blank six-stage design and a rule-based learning-manual import without requiring an AI provider. AI mode displays provider readiness and supports a synopsis, searchable manual, public YouTube link, direct audio/video upload, or improvement of the currently open draft. Every AI result opens in a facilitator approval preview. Generated sections and selected assessment questions populate the six-stage Studio only after approval; they never publish directly. Facilitators can switch methods without publishing or deleting the current unsaved draft.

## Data persistence and backups

The Blueprint attaches a 10 GB persistent disk. The database and every uploaded identity/course file are written below `/var/data`; only files under the disk mount survive deploys and restarts.

Version 12.2.2 prepares the mounted disk at container startup, then permanently drops to the `nextjs` UID/GID 1001 before starting the server and maintenance jobs. Existing database files, uploads and backup folders are repaired without deleting their contents. The log entry `storage.ready` confirms writable storage. Keep the Docker entrypoint enabled. See `RENDER-ACCEPTANCE-DEPLOYMENT-v12.2.2.md` for the permission-error repair procedure.

This is a single-instance architecture because SQLite and a Render disk are attached to one web service. Before serving a large institution or running multiple instances, migrate the database to PostgreSQL and uploads to private S3-compatible object storage.

The production wrapper creates a consistent database-and-upload archive every 24 hours and records its checksum and SQLite integrity result. Run `npm run backup:verify` regularly. Copy a verified archive to approved encrypted storage outside the Render disk each day. A backup held only on the same disk is not a complete disaster-recovery copy.

Reviewed identity images are removed automatically after `IDENTITY_RETENTION_DAYS`. The verification decision and limited reference data remain in the audit record. UCC must approve the period before launch.

Scheduled identity cleanup runs only after a successful backup. A failed backup is recorded in `backup_runs` when the database remains writable, and the supervisor logs `maintenance.retention_skipped`.

## Security handover before public launch

- Set `NEXT_PUBLIC_APP_URL` to the current HTTPS Render address for acceptance. Replace it with the approved UCC address at production promotion so new email links and certificate QR codes use the institutional domain.
- Replace the initial administrator password after handover.
- Configure transactional email. Learner verification, password reset, facilitator invitations and staff security codes are included.
- Keep the service on a paid plan with a persistent disk; free Render web services have ephemeral filesystems.
- Restrict administrator accounts to authorised UCC personnel. Facilitators may be approved UCC or partner-institution staff.
- Confirm the approved retention and deletion rules for national-ID and selfie evidence.
- Review third-party learning materials, licences and transcripts before publication.
- File signatures are checked and executable binaries are rejected. Add managed malware scanning before high-volume public use.
- Migrate SQLite and filesystem uploads to managed PostgreSQL and private object storage before multi-instance or high-volume operation.

Use `OFFICIAL-PILOT-CHECKLIST.md` and `PILOT-OPERATIONS-RUNBOOK.md` for the formal release, daily checks, backup verification and restore rehearsal.

`render-staging.yaml` provides a separate, closed-registration staging service. Use separate email, AI and future payment credentials. Never copy live identity evidence into staging.

## Important service limitation

YouTube transcript extraction works only when YouTube exposes a usable caption track. Facilitators can always paste or upload `.TXT`, `.SRT` or `.VTT`, review it, and decide whether learners see the transcript.

## Useful Render documentation

- [Docker deployments](https://render.com/docs/docker)
- [Blueprint specification](https://render.com/docs/blueprint-spec)
- [Persistent disks](https://render.com/docs/disks)
Render uses `/api/health/live` as its deployment liveness probe. It returns `200` when the application can access its database, allowing the instance to become live. `/api/health` remains the stricter configuration-readiness diagnostic and can report `503 configuration_required` when mandatory operational setup—such as the support mailbox, monitoring endpoint or an active administrator—is incomplete.

When upgrading by browser upload, replace the complete repository contents. The compatibility file at `src/lib/manual-course-import.ts` overwrites an obsolete implementation from earlier releases; the maintained manual-import implementation is `src/app/api/course-design/from-manual/route.ts` and includes the certificate credit-value field through `defaultCourseDesign()`.
