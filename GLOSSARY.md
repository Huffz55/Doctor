# Specialist Clinic Platform

Domain language for a single-tenant personal medical practice showcase, appointment request workflow, optional pre-visit patient intake, and clinician-only decision support system.

## Clinical Practice & Blueprint

**Specialist Clinic**:
An independent medical practice owned and operated around a single lead physician with its own isolated website, database, and domain.
_Avoid_: Tenant, workspace, org, clinic account

**Golden Blueprint**:
The reusable, domain-configurable repository cloned per specialist clinic to launch a new physician's independent site without sharing infrastructure or data.
_Avoid_: SaaS template, multi-tenant core, platform instance

**Pilot Practice**:
The first live specialist clinic configured from the Golden Blueprint: Baku-based dermatologist Dr. Pərviz Dadaşov (`dermatoloqparviz.az`).
_Avoid_: Demo tenant, default client

**Medical Specialty**:
A primary clinical discipline offered by the specialist (for the pilot: Dermatologiya, Trixologiya, Venerologiya, Dermatocərrahiyyə, Lazer dermatologiyası, Kosmetologiya), each with its own dedicated public page and linked intake shortcut.
_Avoid_: Service category, department, vertical

**Clinical Condition**:
A diagnosable disease, symptom pattern, or skin/hair/mucosa disorder listed in the searchable patient guide and linked to one or more medical specialties.
_Avoid_: Illness tag, pathology entry

**Clinical Procedure**:
A diagnostic, surgical, laser, or aesthetic intervention performed by the specialist.
_Avoid_: Treatment SKU, service item

**Clinical Device**:
A medical instrument, diagnostic tool, or laser platform used in the practice and optionally highlighted on the public site.
_Avoid_: Equipment card, hardware asset

**Credential Record**:
An education degree, board certification, international congress participation, or professional society membership displayed on the specialist's profile.
_Avoid_: Badge, achievement

**Practice Milestone**:
A year-anchored entry on the specialist's career and academic timeline.
_Avoid_: Bio bullet, resume item

**Medical Disclaimer**:
The mandatory plain-language legal notice stating that public educational content is informational only and does not replace an in-person clinical examination.
_Avoid_: Footnote, legal banner

## Scheduling & Locations

**Practice Location**:
A physical hospital, regional clinic, or virtual consultation channel where the specialist accepts patients.
_Avoid_: Branch, office, site

**Primary Clinic**:
The specialist's main weekday practice location (for the pilot: Məlhəm Beynəlxalq Hospital, Baku, Monday–Friday 09:00–16:00).
_Avoid_: Headquarters, main branch

**Regional Visit**:
A dated out-of-city clinical acceptance day in a scheduled regional city (for the pilot: Saturday in Lənkəran or Şəki; Sunday in Gəncə or Salyan).
_Avoid_: Roadshow, mobile clinic, outreach day

**Consultation Type**:
The delivery mode chosen by a patient when requesting a visit: `in_clinic` (primary clinic), `regional` (regional visit), or `online` (feature-flagged remote consultation).
_Avoid_: Visit kind, booking channel

**Appointment Request**:
A patient-submitted booking intent capturing minimal contact details, consultation type, location, and preferred date/time window; awaits clinic confirmation rather than locking a live calendar slot in Phase 1.
_Avoid_: Reservation, confirmed booking, ticket

**Preferred Time Window**:
A coarse period of the day selected by the patient (morning, midday, afternoon, or any available time) when submitting an appointment request.
_Avoid_: Time slot, exact slot

**Reference Code**:
A short human-readable identifier (e.g., `PRV-482910`) returned upon submitting an appointment request so the patient or clinic staff can reference or attach an optional pre-visit intake.
_Avoid_: Booking ID, tracking number, order code

## Patient Intake & Privacy

**Pre-Visit Intake**:
An optional, multi-step medical history questionnaire completed by a patient either immediately after an appointment request or independently prior to a phone/WhatsApp visit.
_Avoid_: Anamnesis form, survey, medical form

**Intake Schema**:
A specialty-specific structured definition of questionnaire steps, fields, and validation rules that allows each cloned specialist clinic to ask branch-relevant clinical questions.
_Avoid_: Form template, survey config

**Explicit Consent**:
A patient's affirmative, recorded agreement to health data processing, retention terms, and non-diagnostic pre-visit review before submitting a pre-visit intake.
_Avoid_: Terms checkbox, GDPR tick

**Consent Version**:
An immutable identifier (e.g., `2026-12-v1`) recording the exact legal text and privacy notice version accepted by the patient at submission time.
_Avoid_: Policy number

**Retention Horizon**:
The computed expiration timestamp (`retention_expires_at`) after which stored patient appointment and intake records are eligible for scheduled deletion under the clinic's data minimization policy.
_Avoid_: TTL, expiry cache

**Sensitive Clinical Media**:
Before-and-after clinical photography depicting dermatological conditions or procedures that requires privacy controls before display.
_Avoid_: Graphic image, gallery photo

**Reveal Gate**:
The default light blur overlay and explicit visitor confirmation action ("Show image") protecting sensitive clinical media from unintended viewing.
_Avoid_: Blur wall, NSFW cover

## Clinician Decision Support

**Clinical Brief**:
A clinician-only structured pre-visit review generated from an anonymized clinical snapshot containing a concise summary, differential considerations, red flags, and suggested examination questions; never displayed to patients.
_Avoid_: AI diagnosis, patient report, triage result

**Anonymized Clinical Snapshot**:
The strictly allowlisted, identity-free clinical payload derived from a pre-visit intake (age band, symptom duration, allergies, medications, clinical answers) after removing all personal identifiers.
_Avoid_: Redacted prompt, masked record

**Differential Consideration**:
A non-diagnostic clinical hypothesis highlighted in a clinical brief for the physician to consider during the in-person examination.
_Avoid_: Diagnosis, prediction

**Red Flag**:
An urgent clinical warning sign surfaced in a clinical brief that merits prioritized physician attention during intake review or examination.
_Avoid_: Alert, critical error

## Public Showcase & Trust

**Verified Patient Review**:
A published patient testimonial and rating record curated by the clinic alongside its aggregate public rating summary.
_Avoid_: Comment, feedback item

**Before-and-After Case**:
A documented clinical outcome pair with specialty classification, brief clinical context, patient publication consent record, and mandatory reveal gate.
_Avoid_: Transformation, portfolio item

**Patient Guide**:
An educational medical article authored or reviewed by the specialist to explain conditions, preparation steps, or post-procedure care.
_Avoid_: Blog post, news item

**Media Appearance**:
An embedded or linked television interview, YouTube talk, or press feature featuring the specialist.
_Avoid_: Video card, press clip

**Plug-and-Play Section**:
A public page section governed jointly by a clinic configuration flag and published data availability so that disabling the flag or leaving its dataset empty removes the section with zero layout shift.
_Avoid_: Optional widget, feature card
