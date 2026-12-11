# UCC Growth+ pilot readiness and laboratory setup

The deployment remains in acceptance until institutional checks are complete. Use **System administration → Users & Access → Acceptance and Official Pilot**. Keep checkout and official award overrides disabled during rehearsal; use synthetic accounts and records for acceptance.

| Check | What the pilot team must do |
| --- | --- |
| Offerings and cohort | Record academic approval references and select the approved versions in **Select approved offerings for the pilot**. Use Catalogue audience and an approved roster to limit partner or pilot intake visibility and admission. Check what an uninvited learner can see. Refresh the scope whenever a selected version changes. |
| Learner support | Name the monitored support mailbox and staff cover. Enter `SUPPORT_EMAIL` in the service environment. Check a synthetic ticket reaches the intended team and that staff can reply from the support queue. |
| Availability and operations | Configure an external uptime alarm for `/api/health/live`. Set `MONITORING_WEBHOOK_URL` to the team's HTTPS JSON alert receiver. The application sends fixed delivery, backup or retention failure labels and timestamps. Check delivery separately. An uptime check is still needed when the service cannot send its own alerts. |
| Recovery | Export encrypted backups to the institution's approved separate storage. Keep the key separately and protect access. Restore into an isolated test system and verify the database, sample uploads, access controls and release rollback. Record the actual date and reference in **Record an offsite recovery test**. A local backup on the live disk is not offsite evidence. |
| Staff and learners | Rehearse administrator and facilitator sign-in with MFA, learner enrolment, accessibility, a complete exercise, feedback and withdrawal. Verify approved domain, signatories, transcript and certificate approval for the planned scope. Keep payments off until finance has approved them. |
| Release and on-call | Open the approved cohort only after operational and academic owners sign off. Review failures, scheduled backups and storage during the pilot. Keep the last healthy deploy available for rollback. |

## Coding and defensive practice

- Browser exercises run JavaScript or Python, including NumPy and pandas. They work without a terminal subscription and learners can download Python work as a notebook.
- Facilitator: In **Course Studio → Content**, open **Plan, build and test a learning lab**. Choose a lesson, outcome, supplied data, task and rubric. Test the browser exercise, then enable **Offer an isolated Linux terminal** if the approved service is available. Apply and save the lab; use **Preview as student** to check the saved version. Practice and completion rules remain optional.
- Learner: Open the programming workspace. Save project files to copy them into the terminal, run them at the prompt, then save the terminal evidence and submit a reflection. The facilitator marks the work. Console output and AI suggestions alone cannot grant credit.
- Use the defensive cybersecurity exercise for synthetic log analysis, detection rules and incident reasoning. Do not import organisational logs, credentials, personal records or target systems. AI help is disabled for cybersecurity and labs that count toward required completion. Facilitators may allow opt-in code explanation, revision suggestions and test ideas for ordinary programming practice. Learners review and apply suggestions themselves.

## Optional hosted terminal on Render

Keep `TERMINAL_LABS_ENABLED=false` until UCC approves the sandbox provider and its data terms, pricing and templates. Then store `E2B_API_KEY`, `TERMINAL_CODING_TEMPLATE` and, when needed, `TERMINAL_DEFENSIVE_TEMPLATE` in Render. Use approved templates with an unprivileged `user`, Python and Node, no secrets and no access to real systems. Internet egress and public traffic are disabled by the application on session creation. The defensive template must contain only approved offline exercise tools and data. Enable `TERMINAL_AI_ENABLED` only for approved programming practice. It uses the configured OpenAI key and fast course model and has separate learner and institution caps.

Run a supervised live smoke test with synthetic accounts on both templates before offering them to a cohort. Check shell connection, blocked egress and public access, two separate learner projects, session expiry, save/restore and human marking. Do not enable the terminal for a required exercise until its fallback and delivery have been rehearsed.

The initial pilot targets one application instance with persistent storage. The terminal seat guard and output buffer live in that instance. Saved projects live in SQLite; active terminals stop or expire on application restart. Move session ownership and seat limits to shared infrastructure before running multiple application instances.

Verify with `npm run pilot:check`, `npm run test:discovery`, `npm run test:labs`, `npm run test:programmes`, and the quality workflow. Monitor Render's `/api/health/live` separately from `/api/health`, which reports the operational checklist. Keep dependency advisories under review with every release.
