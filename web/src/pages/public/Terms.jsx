import { Link } from 'react-router-dom'
import { PublicLayout } from '../../components/layout/PublicLayout'

const LAST_UPDATED = 'November 29, 2026'

const SECTIONS = [
  ['About these terms', [
    'These Terms of Service ("Terms") govern your use of MICROLAUNCH (the "Service"), a website operated by the MICROLAUNCH team ("we", "us"). The Service recommends side-hustle opportunities, lets you apply to them, and helps you track your income.',
    'By creating an account or using the Service, you agree to these Terms. If you do not agree, do not use the Service.'
  ]],
  ['Who can use MICROLAUNCH', [
    'You must be at least 18 years old, or have the permission of a parent or guardian who agrees to these Terms on your behalf.',
    'You may only create one account, and it must be for yourself.'
  ]],
  ['Your account', [
    'You must give accurate information when you register and keep your profile up to date. You must verify your email address before you can log in.',
    'You are responsible for keeping your password secret and for everything done with your account. Tell us right away through the Contact page if you think someone else has accessed it. We will never ask for your password.'
  ]],
  ['Recommendations', [
    'Match scores and recommendations are suggestions based on the information in your profile. They do not guarantee that you will be accepted for a side-hustle or that you will earn a particular amount.'
  ]],
  ['Listings and applications', [
    'Side-hustle listings are posted by employers whose business our administrators have verified. Administrators can suspend a listing that looks fraudulent or exploitative. We try to keep listings accurate but cannot guarantee every detail, such as pay, schedule, or availability.',
    'Employers review applications and may approve or reject them. Either way, you receive their message explaining the decision. Approval of an application does not make MICROLAUNCH your employer, and the working arrangement is between you and the employer.',
    'Files you attach to an application, such as a resume or certificate, are shared only with the employer who owns that listing and with our administrators if a problem is reported.'
  ]],
  ['ID verification', [
    'Before you can apply, you must verify your account by uploading a valid ID or supporting document, such as a PWD ID, Senior Citizen ID, or School ID. The system reads a photo of the ID automatically and approves it when the ID type and your account name match. Anything it cannot confirm is checked by an administrator.',
    'Your PWD, Senior Citizen or Student group only affects your recommendations once the matching ID is approved.',
    'Submitting false or altered documents is not allowed and may lead to your account being suspended. Your documents are visible only to you and our administrators. Employers never see them.'
  ]],
  ['Employers', [
    'Employers must submit proof of their business or identity and be verified by an administrator before they can post listings, review applicants, or pay workers.',
    'Employers must describe work and pay honestly, must not ask workers to pay a fee to be hired, and must explain their decisions to applicants. We may suspend an employer or a listing that breaks these rules.'
  ]],
  ['Reports and disputes', [
    'If something goes wrong, such as unpaid work, a misleading listing, or an unfair decision, you can report it from Report a Problem. An administrator reviews the report and tells you the outcome.'
  ]],
  ['Work, payments and income tracking', [
    'After you finish an approved job, you submit proof of the work. The employer verifies it, or asks for changes, and then starts the payment. MICROLAUNCH tracks the payment and confirms it.',
    'When a payment is confirmed, the amount is added to your Income Tracker automatically. You may also add your own entries; these are labelled as self-reported and you are responsible for their accuracy.',
    'Payment processing in the current version of MICROLAUNCH runs through test (sandbox) or simulated gateways for demonstration purposes. No real money is transferred unless we clearly state otherwise.'
  ]],
  ['Acceptable use', [
    'You agree not to: give false information; impersonate another person; upload files that contain malware or that you have no right to share; harass other people; try to access other users’ accounts or data; interfere with the Service or its security; or use the Service for anything illegal.'
  ]],
  ['Your content', [
    'You keep ownership of the content you submit, such as your profile, messages, and files. You allow us to store and display it as needed to run the Service, for example to show your application to an administrator.'
  ]],
  ['Privacy and your data', [
    'We collect the information you give us (such as your name, email, profile, applications, uploaded files, and income records) and use it only to provide and improve the Service. We do not sell your personal information.',
    'We handle personal information in line with the Data Privacy Act of 2012 (Republic Act No. 10173). You may ask to access, correct, or delete your personal information by contacting us.'
  ]],
  ['Suspension and termination', [
    'We may suspend or close an account that breaks these Terms or puts other users or the Service at risk. You may stop using the Service at any time and ask us to delete your account through the Contact page.'
  ]],
  ['Disclaimers and limitation of liability', [
    'The Service is provided "as is" and "as available". We do not promise that it will always be available or free of errors.',
    'To the extent allowed by law, we are not responsible for losses that result from your use of the Service, from decisions you make based on recommendations, or from your dealings with any side-hustle you find through it.'
  ]],
  ['Changes to these terms', [
    'We may update these Terms from time to time. When we do, we will change the "Last updated" date on this page. If you keep using the Service after an update, you accept the new Terms.'
  ]],
  ['Governing law', [
    'These Terms are governed by the laws of the Republic of the Philippines.'
  ]]
]
const id = (title) => title.toLowerCase().replace(/[^a-z]+/g, '-')

const Terms = () => (
  <PublicLayout>
    <article className="mx-auto max-w-3xl px-5 py-14 md:py-20">
      <p className="text-sm font-semibold uppercase tracking-wide text-amber-500">Legal</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink-900">Terms of Service</h1>
      <p className="mt-3 text-sm text-ink-muted">Last updated: {LAST_UPDATED}</p>

      <nav aria-label="Contents" className="mt-8 rounded-2xl border border-ink-faint/15 bg-surface p-5">
        <p className="text-sm font-semibold text-ink-900">Contents</p>
        <ol className="mt-3 grid list-decimal gap-x-8 gap-y-1.5 pl-5 text-sm text-ink-muted sm:grid-cols-2">
          {SECTIONS.map(([title]) => <li key={title}><a href={`#${id(title)}`} className="hover:text-ink-900 hover:underline">{title}</a></li>)}
          <li><a href="#contact-us" className="hover:text-ink-900 hover:underline">Contact us</a></li>
        </ol>
      </nav>

      <div className="mt-10 space-y-10">
        {SECTIONS.map(([title, paragraphs], i) => (
          <section key={title} id={id(title)} className="scroll-mt-24">
            <h2 className="font-display text-xl font-semibold text-ink-900">{i + 1}. {title}</h2>
            {paragraphs.map((t) => <p key={t.slice(0, 40)} className="mt-3 leading-relaxed text-ink-900/85">{t}</p>)}
          </section>
        ))}
        <section id="contact-us" className="scroll-mt-24">
          <h2 className="font-display text-xl font-semibold text-ink-900">{SECTIONS.length + 1}. Contact us</h2>
          <p className="mt-3 leading-relaxed text-ink-900/85">Questions about these Terms or your data? <Link to="/contact" className="font-medium underline">Send us a message</Link>.</p>
        </section>
      </div>
    </article>
  </PublicLayout>
)
export default Terms
