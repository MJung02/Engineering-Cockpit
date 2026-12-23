"""Englische Fassung der Rechtstexte (Website-Prüfung von Paddle, Kunden außerhalb des deutschen Sprachraums).

Sorgfältige Übersetzung der deutschen Vorlagen in recht.py, inhaltlich gleich und mit demselben Satz Platzhalter [[NAME]]
(Betreiberangaben aus COCKPIT_BETREIBER_NAME … füllen sie wie bei den deutschen Texten). Verbindlich ist die deutsche Fassung;
das sagt jede englische Rechtsseite ganz oben (HINWEIS_UEBERSETZUNG). Preise und Grenzen stehen nur in tarife.py und werden hier eingesetzt.
Reine Daten ohne Datenbank- und Server-Importe (nur tarife.py), damit entwurf/build_pages.py sie ohne Installation lesen kann.
Text-Format wie bei den deutschen Texten: Leerzeile = Absatz, „# “ = Überschrift, „## “ = Unterüberschrift, „- “ = Aufzählung.
"""
import tarife

HINWEIS_UEBERSETZUNG = 'This English version is provided for convenience. In case of discrepancies the German version prevails.'
ENTWURF_TITEL = 'Draft – legal review required before publication'
VERALTET = 'The German version was updated; see {link} for the current text.'
VERALTET_LINK = 'the German version'

TITEL = {'impressum': 'Legal Notice (Imprint)', 'datenschutz': 'Privacy Policy', 'nutzungsbedingungen': 'Terms of Service',
         'widerruf': 'Refund Policy and Right of Withdrawal', 'avv': 'Data Processing Agreement (DPA)'}

VORLAGE_IMPRESSUM = """# Legal Notice (Imprint)

Information pursuant to section 5 of the German Digital Services Act (DDG)

[[BETREIBER_NAME]]
[[BETREIBER_STRASSE]]
[[BETREIBER_PLZ_ORT]]
[[BETREIBER_LAND]]

## Contact
Email: [[KONTAKT_EMAIL]]
Phone: [[KONTAKT_TELEFON]]

## Represented by
[[VERTRETEN_DURCH]]

## Commercial register
[[REGISTER_EINTRAG]]

## VAT ID
[[UST_IDNR]]

## Responsible for the content
[[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]]

## Consumer dispute resolution
We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.
"""

VORLAGE_DATENSCHUTZ = """# Privacy Policy

## At a glance
- We store what you need for your work in the Cockpit: your account and the content you create. Nothing more.
- No advertising, no tracking, no analytics cookies, no sale of data.
- Servers and database are located in the EU (Frankfurt am Main, or an EU data center).
- The AI functions run on our own server. Your content does not train any AI model.
- Private account: we are responsible for your data. Company account: your company is responsible for the work content, and we process it on its behalf (data processing agreement at /en/dpa).
- You can download your data at any time under Profile › My data; you can also delete your account there.

## 1. Who is responsible
The provider of Engineering Cockpit is [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], email [[KONTAKT_EMAIL]] (see the Legal Notice).
Data protection officer, if appointed: [[DATENSCHUTZBEAUFTRAGTER]]

Who is responsible for which data depends on how you use the Cockpit:
- Private account (Free, Pro, Pro Plus, without a company): we are the controller within the meaning of the GDPR for all data of your account and your projects.
- Company account (Business, trial period and every company in the Cockpit): your company is responsible for the work content – projects, tasks, comments, files, absences, times. We process it only on its instructions as a processor (Art. 28 GDPR). It is best to direct questions about this data to your company; if they reach us, we pass them on.
- Regardless of the plan, we are ourselves responsible for the data we need for operation and the contract: login data, billing, support requests, security logs and this website.

## 2. Which data we process
### What you give us
- Account and profile: name, email address, password (only as a secure hash, never in plain text), initials, profile picture (optional), profile details such as role, location, weekly working time, skills and settings.
- Content: projects, tasks, appointments, comments, files, messages, absences and everything else you create in the Cockpit.
- Consent: the time at which you agreed to this policy and the Terms of Service.
- Support and feedback: what you write to us, and your contact details for the reply.
- Billing (paid plans only): plan, number of seats (Business), term, payment status, and the customer and subscription number at Paddle. Paddle itself collects the billing address, VAT ID and payment data (card, PayPal); we never see payment data.

### What arises automatically
- Login: a session cookie. Without “Stay signed in” the session ends with the browser, after 12 hours at the latest; with the checkbox after 14 days. When you sign out, it becomes invalid immediately.
- Protection against abuse: the IP address for login, registration and password requests, only in the server's working memory and for one hour at most.
- Technical logs: time, the interface called and error messages, to resolve faults ([[LOG_TAGE]] days).
- History: changes to tasks and projects with time and person, so that your team can trace who changed what.
- Change log: who administered what in a company and when (members, roles, settings, project lead, archiving or deleting projects, API keys, data export, departures), with time, person and object name, without the content of tasks or projects and without IP addresses. Purpose: traceability and security; only company admins of the own company can see it. Retention: 365 days.
- My account activity: your sign-ins (with sign-in method), API keys, data exports, password changes and changes to your company membership, so you can spot misuse of your account. Only you can see this, including private accounts without an admin. Retention: 365 days.

### What we receive from others
- Other users: whoever invites you or assigns you a task gives us your name and your email address or initials.
- Sign-in with Google, Apple, Facebook or Microsoft (only if you choose it): identifier, name and email address at the respective provider.
- Connected services (only if you or your admin set them up):
- Git services (GitHub, GitLab): commits, branches and pull requests that contain a task identifier.
- Google Calendar: read access to import absences. We store an encrypted access key and only take over the period and type of events that look like absences. You can disconnect at any time. The use and transfer of information we receive from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements: we use this data only for the described absence import, do not pass it on, do not use it for advertising and do not use it to train AI models.
- Desktop app: reads appointments and – only if you switch on “AI help with Outlook” – unread emails from Outlook, as well as absences from Outlook or Apple Calendar on your computer. Only what you take over, or for which you request a draft, is sent to us.

## 3. Purposes and legal bases
- Providing the service, maintaining the account, storing content and syncing it with your team, sending notifications, giving support, billing the plan: contract (Art. 6(1)(b) GDPR).
- Security, protection against abuse, fault resolution, proof of consents, improving the service based on error logs: legitimate interest (Art. 6(1)(f) GDPR).
- Connected services (calendar, Outlook emails, sign-in through third parties): your consent (Art. 6(1)(a) GDPR), which you can withdraw by disconnecting.
- Retaining invoices, answering requests from authorities: legal obligation (Art. 6(1)(c) GDPR).
- For company accounts we process the work content on your company's instructions (Art. 28 GDPR); your company determines its legal basis.
We send advertising by email only with your express consent.

## 4. Company accounts: what your company sees and controls
- You become a member of a company when its admin invites you or when you sign in through the company login (e.g. Microsoft with a company domain).
- Company admins see the member list, roles, teams, absences and the company's projects. Among other things they decide who gives approvals, whether absences are entered and whether the AI is used, and they can remove members from the company.
- Tasks you mark as private are seen by nobody but you – not even an admin. Colleagues and supervisors see only “private” and the duration there.
- If you leave the company, your contributions to the company projects remain; your private account remains.

## 5. AI functions
Summaries, minutes, suggestions and draft replies are created by a language model on our own server. Content is not sent to third-party AI providers for this and is not used to train a model. Companies can switch the AI off for their employees. AI results are suggestions: you decide what is adopted or sent.

## 6. Who receives data
- Other users: members of your projects and your company see your name, your initials, your profile picture (if you upload one) and your contributions there. You decide whom you invite.
- Service providers (processors under Art. 28 GDPR):
- Render Services, Inc. – operation of the application, data center in Frankfurt am Main.
- Neon Inc. – database, data center in the EU.
- [[EMAIL_DIENST]] – sending of invitations, password links and notifications.
- GitHub, Inc. – provision of the installation files of the desktop app (without account data).
We announce new service providers to company customers at least 30 days in advance (see the DPA).
- Paddle.com Market Ltd, London (United Kingdom, with an adequacy decision of the EU Commission): paid plans are sold by Paddle as our reseller (Merchant of Record). Paddle is itself responsible for the order, payment, invoice and VAT and collects name, email address, billing address, VAT ID and payment data for this; Paddle's privacy policy applies. We transmit to Paddle only the identifier of your account or your company so that the booking is assigned correctly.
- Services you connect: if a project lead sets up notifications to Microsoft Teams, Slack, Discord, Google Chat or a custom webhook, we send the chosen events there (e.g. task title, identifier, comment text, name of the acting person, release notes). You initiate this transfer yourselves; the terms of the target service apply.
- Authorities: only if a law obliges us to. We inform company customers about this as far as permitted.
- Business transfer: in a sale or merger, data is transferred only while preserving this policy; we inform you beforehand.
We do not sell data and do not pass it on for advertising.

## 7. Transfers outside the EU
Our service providers Render, Neon and GitHub are based in the USA. The data is stored in the EU, but access from the USA cannot be ruled out. We rely on the EU-US Data Privacy Framework (Art. 45 GDPR) and additionally on the EU Standard Contractual Clauses (Art. 46 GDPR).

## 8. Security
Connections are encrypted (HTTPS). We store passwords only as a hash and access keys to connected services encrypted. The server checks on every request, based on project role and company, which data someone may see and change. Logins are protected against brute-force attempts. Details are in the technical and organizational measures (Annex 2 of the DPA). Nobody can guarantee absolute security on the internet; we report security incidents within the statutory deadlines.

## 9. How long we store data
- Account and content (private account): as long as your account exists. If you delete it, we remove your private data immediately. What you shared with others remains in their project; your name is replaced there by “Deleted person”.
- Paid plans (Pro, Pro Plus, Business): after the contract ends, projects shared with others remain readable and exportable for 30 days; after that we may delete them. Paddle retains billing data in accordance with the retention obligations of commercial and tax law.
- Backups: are overwritten after [[BACKUP_TAGE]] days; until then deleted data is still contained there but no longer in use.
- Deleted tasks and projects: stay in the recycle bin for [[PAPIERKORB_TAGE]] days and can be restored; after that they are permanently deleted.
- Invoices and accounting records: 10 years (section 147 German Fiscal Code, section 257 German Commercial Code).
- IP addresses for protection against abuse: 1 hour at most; technical logs: [[LOG_TAGE]] days.
- Change log and account activity: 365 days, then deleted automatically. If you delete your account, your account activity is deleted at once; in your company's change log your name is then shown as “Deleted person”.

## 10. Your rights and choices
You have the right of access, rectification, erasure, restriction of processing, data portability and objection (Art. 15–21 GDPR).
- Do it yourself: under Profile › My data you download all your data as a file and delete your account. You disconnect connected services where you connected them.
- You can withdraw consents at any time with effect for the future.
- You can object to processing based on legitimate interest on grounds relating to your particular situation.
- For company accounts, your company decides about the work content; please contact it first. We support it in doing so.
- You can lodge a complaint with a data protection supervisory authority, e.g. [[AUFSICHTSBEHOERDE]].
We reply within one month. The rights of other persons can limit access in individual cases.

## 11. Cookies
We set only technically necessary cookies: the login (session) and, during a sign-in through third parties or the calendar connection, a short-lived verification value. There are no advertising, analytics or tracking cookies, which is why we do not ask you for cookie consent.

## 12. Children
The Cockpit is aimed at persons aged 16 and over. If we learn that a younger child has created an account, we delete it.

## 13. Changes to this policy
We tell you about material changes beforehand by email or in the app. The current version is available at /en/privacy.

## 14. Contact
Questions about data protection and the exercise of your rights: [[DATENSCHUTZ_EMAIL]]

Last updated: [[STAND_DATUM]]
"""


def _euro(n):
    return ('%d' % n if float(n) == int(n) else ('%.2f' % n)) + ' €'


def _vorlage_nutzung():
    g, e = tarife.GRENZEN, tarife.EURO
    mb = g['frei']['speicher'] // tarife.MB
    return """# Terms of Service

## 1. Provider and scope
The provider of Engineering Cockpit is [[BETREIBER_NAME]] (see the Legal Notice). These terms apply to private individuals (consumers) and companies (businesses) who use the Cockpit in the browser or as a desktop app. For companies, the data processing agreement (/en/dpa) also applies.

## 2. Service
- The Cockpit is a tool for projects, tasks, appointments and collaboration, including across company boundaries.
- We keep developing the Cockpit. Features may change; we announce material restrictions of paid features at least 4 weeks in advance.

## 3. Plans
- Free (0 €): for private individuals; working alone, scope as stated on the pricing page (currently up to %(frei_projekte)d own projects, %(frei_mb)d MB). No guarantee of any particular availability.
- Pro (%(pro)s per month) and Pro Plus (%(proplus)s per month): for private individuals and self-employed persons. Pro with one additional person in your projects, Pro Plus with a team of up to %(proplus_personen)d invited persons who pay nothing for it. Further services as stated on the pricing page.
- Business (%(business)s per user and month): for companies only (businesses within the meaning of section 14 of the German Civil Code). Any number of people, including from other companies, plus sign-in through the company account (SSO). A seat is one person of the company.
- Annual subscriptions cost %(jahr_monate)d monthly payments. Prices for Free, Pro and Pro Plus include, and for Business exclude, statutory VAT.
- Trial period: every new company can try Business free of charge for %(testtage)d days. The trial period ends automatically and becomes a paid plan only if a company admin expressly orders it.
- Ordering and billing: you buy paid plans from Paddle.com Market Ltd (Paddle), our reseller and Merchant of Record. When you buy, Paddle is your seller: Paddle issues the invoice, collects the payment, remits the VAT and handles refunds. We provide the service. In addition, Paddle's terms for buyers apply to the purchase; the checkout shows them to you before payment. Billing is in advance for the chosen period; a change of plan or number of seats is charged pro rata immediately.
- If a plan is no longer sufficient (e.g. after it expires), projects shared with others remain readable and exportable but read-only until you book again or persons are removed.

## 4. Account
- You need an account with a real email address. Keep your password secret and do not use “Stay signed in” on third-party or shared computers. You are responsible for actions taken through your account.
- Company admins manage the accounts of their company and are responsible for invitations and permissions in their company.

## 5. Your content
- What you create remains yours or your company's. You grant us only the rights we need to store it, sync it and show it to the people you share it with.
- We do not use your content to train AI models or for advertising.
- No unlawful content, no malware, no spying on other people's accounts, no automated overloading of the service.
- You can download your data at any time under Profile › My data.

## 6. Consumers: right of withdrawal
If you order Pro or Pro Plus as a consumer, you can withdraw from the contract within 14 days without giving any reason. The withdrawal and the refund are handled through Paddle as the seller. The full withdrawal instructions, the model withdrawal form and our refund rules are at /en/refund. Business is for businesses only; no statutory right of withdrawal applies to it.

## 7. Term, cancellation and data after the contract ends
- Free: you end your use at any time by deleting your account.
- Pro, Pro Plus and Business: monthly subscriptions can be cancelled to the end of the month, annual subscriptions to the end of the contract year; without cancellation they renew for the same period. After the first term, consumers can cancel at any time with one month's notice. You can cancel in the Cockpit under Profile › Subscription › “Invoices, payment method, cancel”.
- After the contract ends, Free applies, or for the company the own plan of its people. Projects shared with others remain readable and exportable for 30 days, but read-only; after that we may delete them. Your own projects remain.
- We may block or terminate accounts in the event of a serious breach of these terms; as a rule after a prior warning.

## 8. Liability
We are liable without limitation for intent, gross negligence and injury to life, body or health, and under the German Product Liability Act. In cases of slight negligence we are liable only for the breach of essential contractual obligations, limited to the foreseeable damage typical for this type of contract; towards businesses additionally limited to the fees of the last 12 months. Also back up important data through the export.

## 9. Data protection
How we handle data is described in the Privacy Policy (/en/privacy), and for companies additionally in the data processing agreement (/en/dpa).

## 10. Final provisions
German law applies; mandatory consumer protection provisions of your country of residence remain unaffected. The place of jurisdiction for businesses is [[GERICHTSSTAND_ORT]]. We announce changes to these terms by email at least 4 weeks in advance. Material changes (e.g. to price or scope of services) apply only with your consent; if you do not agree, you can cancel as of the effective date of the change.

Last updated: [[STAND_DATUM]]
""" % {'frei_projekte': g['frei']['projekte'], 'frei_mb': mb, 'pro': _euro(e['pro']), 'proplus': _euro(e['proplus']),
       'proplus_personen': g['proplus']['personen'], 'business': _euro(e['business']), 'jahr_monate': tarife.JAHR_MONATE,
       'testtage': tarife.TESTTAGE}


VORLAGE_WIDERRUF = """# Refund Policy and Right of Withdrawal

Last updated: [[STAND_DATUM]]

## At a glance
- As a consumer in the EU you can withdraw from Pro or Pro Plus within 14 days of purchase without giving any reason (14-day right of withdrawal).
- We refund the price paid within 14 days of receiving your withdrawal, using the same means of payment. The refund is processed through Paddle, our reseller.
- Free costs nothing and needs no withdrawal. The trial period for companies costs nothing and ends by itself.
- You can cancel at any time under Profile › Subscription. This ends the subscription at the end of the paid term.

## 1. Who sells
You buy paid plans from Paddle.com Market Ltd (Paddle). Paddle is the reseller and Merchant of Record: Paddle concludes the purchase contract with you, collects the payment, issues the invoice and pays out refunds. The service itself (Engineering Cockpit) is provided by [[BETREIBER_NAME]]. Paddle's contact details are in your order confirmation and invoice and at paddle.net.

## 2. Right of withdrawal for consumers
A consumer is a person who buys the plan for purposes that cannot predominantly be attributed to their commercial or self-employed professional activity. This mainly concerns Pro and Pro Plus.

### Withdrawal instructions
You have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal period is 14 days from the day the contract is concluded, that is, from the purchase.

To exercise your right of withdrawal, you must inform us or Paddle of your decision to withdraw from this contract by an unequivocal statement (e.g. a letter or an email):
- By email to [[KONTAKT_EMAIL]]. We forward your withdrawal to Paddle and confirm receipt to you.
- Or directly with Paddle at paddle.net, stating the order number from your invoice.
- Or by post to [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], [[BETREIBER_LAND]].
You may use the model withdrawal form below, but it is not mandatory. To meet the withdrawal deadline, it is sufficient that you send the communication concerning your exercise of the right of withdrawal before the withdrawal period has expired.

### Effects of withdrawal
If you withdraw from this contract, we will reimburse all payments we have received from you without undue delay and at the latest within 14 days from the day on which we receive the notification of your withdrawal. For this repayment we use the same means of payment that you used for the original transaction; you will not be charged any fees because of this repayment. Paddle initiates the repayment.

If you have requested that the service begin during the withdrawal period, you must pay us a reasonable amount corresponding to the proportion of the services already provided up to the time you inform us of the exercise of the right of withdrawal, compared with the total scope of the services provided for in the contract. The amount is deducted from the refund.

This applies only if you have expressly requested that we begin the service before the withdrawal period has expired. Otherwise you get the full price back.

### Model withdrawal form
If you want to withdraw from the contract, you can fill out this form and send it back:
- To: [[BETREIBER_NAME]], [[BETREIBER_STRASSE]], [[BETREIBER_PLZ_ORT]], email [[KONTAKT_EMAIL]]
- I/We (*) hereby withdraw from the contract concluded by me/us (*) for the purchase of the following service: subscription to Engineering Cockpit, plan (Pro / Pro Plus), order number
- Ordered on (*)
- Name of consumer(s)
- Address of consumer(s)
- Signature of consumer(s) (only if notified on paper)
- Date
(*) Delete as appropriate.

## 3. Refunds at a glance
- Monthly and annual subscription, consumers: withdrawal within 14 days of the first purchase, refund as above. This also applies to the first purchase of an annual subscription.
- Renewals: your subscription renews for the same period unless you cancel beforehand. We do not refund a running term pro rata if you cancel in the middle of the period; you continue to use the subscription until the end of the paid term.
- Plan changes and additional seats: the additional price is charged pro rata immediately (see the Terms of Service).
- Duplicate or incorrect charge: write to us or Paddle; we always refund amounts paid in excess.
- Business (for businesses only): there is no statutory right of withdrawal. Cancelled subscriptions run until the end of the paid term. Refunds are a goodwill gesture in individual cases: [[KULANZ_ERSTATTUNG_UNTERNEHMER]]
- Trial period (companies): free of charge, never turns into a paid plan automatically. There is nothing to refund.

## 4. What happens after the refund
After a withdrawal or refund the paid subscription ends and your account switches to Free. Your own projects remain. Projects shared with others remain readable and exportable for 30 days, but read-only (see the Terms of Service). You can export your data at any time under Profile › My data.

## 5. Contact
Questions about withdrawal and refunds: [[KONTAKT_EMAIL]]. Paddle also answers questions about payment and invoices (paddle.net).
"""

VORLAGE_AVV = """# Data Processing Agreement (DPA)

pursuant to Art. 28 GDPR between the company that uses Engineering Cockpit (controller, “Customer”) and [[BETREIBER_NAME]] (processor, “Provider”).

The agreement applies to every company in the Cockpit and is part of the Terms of Service. It is concluded when the company is created or a plan is ordered. On request we provide a signed version: [[KONTAKT_EMAIL]].

## 1. Subject matter and duration
The Provider processes personal data that the Customer and its users store in the Cockpit exclusively to provide the Cockpit. The agreement lasts as long as the Customer uses the Cockpit, including the export period after the end of the contract (No. 8).

## 2. Instructions
The Provider processes the data only on documented instructions from the Customer. Instructions are this agreement, the Terms of Service and the settings the Customer makes in the Cockpit (e.g. permissions, AI on or off, deletion). If the Provider considers an instruction unlawful, it informs the Customer without delay. Processing for its own purposes – such as advertising or the training of AI models – does not take place.

## 3. Confidentiality
Persons who have access to Customer data at the Provider are bound to confidentiality. Only persons who need access for operation or support receive it, and only to the extent necessary.

## 4. Security
The Provider takes the technical and organizational measures set out in Annex 2 and adapts them to the state of the art. Changes must not lower the level of protection.

## 5. Sub-processors
The Customer consents to the sub-processors in Annex 3. The Provider announces new sub-processors at least 30 days in advance by email to the company admins. Within this period the Customer may object for an important data protection reason; if the parties find no solution, the Customer may terminate the affected plan extraordinarily in order to switch. The Provider contractually obliges every sub-processor to the same data protection obligations.

## 6. Assistance
The Provider assists the Customer with requests from data subjects (access, rectification, erasure, export), with data protection impact assessments and with requests from the supervisory authority. The Customer handles many requests itself through the admin and export functions. If a request from a data subject or an authority reaches the Provider, it forwards it to the Customer as far as legally permitted.

## 7. Personal data breaches
The Provider notifies the Customer of a personal data breach without undue delay, at the latest within 48 hours after becoming aware of it, with the information the Customer needs for its own notification (72 hours, Art. 33 GDPR). It takes immediate measures for containment and clarification.

## 8. Deletion and return
During the term the Customer can export and delete its data in the Cockpit at any time. After the contract ends, the data remains available for export for 30 days and is deleted afterwards. Backups are overwritten within [[BACKUP_TAGE]] days. Data that the Provider must retain by law is blocked and not processed further.

## 9. Evidence and audits
The Provider makes available the information needed for verification (in particular Annex 2 and, on request, further information). On-site audits are possible by arrangement with reasonable advance notice (as a rule 30 days) and at most once a year, except after a data breach or on the order of an authority. The Customer bears its own costs.

## 10. Place of processing
The data is stored in data centers in the EU. A transfer to third countries, including by access, takes place only in accordance with Art. 44 et seq. GDPR (adequacy decision, in particular the EU-US Data Privacy Framework, or EU Standard Contractual Clauses).

## 11. Liability and final provisions
Art. 82 GDPR applies; otherwise the liability rules of the Terms of Service. In case of conflict this agreement takes precedence over the Terms of Service as far as the protection of personal data is concerned. German law applies.

## Annex 1: Description of the processing
- Data subjects: users of the Customer (employees, externals, guests) and persons whose data users record in the Cockpit (e.g. customer and supplier contacts, stakeholders).
- Types of data: name, email address, initials, role, team, profile details (e.g. weekly working time, skills), absences, times, projects, tasks, comments, files, messages, change history, company change log (time, person, action, object name; 365 days), links to Git services.
- Special categories (Art. 9 GDPR): not intended. Absences are recorded only by type (e.g. “Sick”) without a diagnosis. The Customer ensures that users do not write health data or other special categories into free text unless permitted.
- Nature and purpose: storing, syncing, displaying, notifying, evaluating (e.g. utilization), AI summaries on our own server, export and deletion – to provide the Cockpit.
- Frequency: continuous.

## Annex 2: Technical and organizational measures
- Physical access and security: operation in certified data centers of the service providers (Annex 3).
- Access control: sign-in with password (stored as a hash) or company sign-in (SSO); protection against brute-force attempts; sessions expire and end immediately on sign-out; admin access only for named persons.
- Authorization: permission check on the server for every request by company, project role and approvals; private tasks visible only to the person themselves; data separation between companies.
- Transfer: transport encryption (HTTPS/TLS); access keys to connected services stored encrypted; no transfer to third-party AI providers.
- Input control: history of all changes with time and person; company change log for its company admins (administration actions, no content, 365 days).
- Availability: regular backups; restore tested [[WIEDERHERSTELLUNG_TEST_INTERVALL]].
- Separation: data of different companies is logically separated (tenant identifier, checked on the server).
- Review: automated tests for permissions, tenant separation and sign-in with every change of the software; review of these measures at least once a year.

## Annex 3: Sub-processors
- Render Services, Inc., San Francisco (USA) – operation of the application – data center in Frankfurt am Main (EU)
- Neon Inc., San Francisco (USA) – database (PostgreSQL) – data center in the EU
- [[EMAIL_DIENST]] – sending of notifications – [[EMAIL_DIENST_ORT]]

Last updated: [[STAND_DATUM]]
"""

VORLAGEN = {'impressum': VORLAGE_IMPRESSUM, 'datenschutz': VORLAGE_DATENSCHUTZ, 'nutzungsbedingungen': _vorlage_nutzung(),
            'widerruf': VORLAGE_WIDERRUF, 'avv': VORLAGE_AVV}
