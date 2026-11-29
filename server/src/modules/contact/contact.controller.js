import { z } from 'zod'
import { sendMail, escapeHtml } from '../../shared/utils/mailer.js'

export const contactSchema = z.object({ body: z.object({
    name: z.string().trim().min(1, 'Please enter your name').max(100, 'Name is too long'),
    email: z.string().trim().email('Please enter a valid email').max(200),
    topic: z.string().trim().max(80).optional(),
    message: z.string().trim().min(10, 'Please write at least 10 characters').max(2000, 'Please keep it under 2000 characters'),
    website: z.string().optional() // honeypot: hidden from people, filled by bots
}) })

const UNAVAILABLE = 'The contact form is unavailable right now. Please try again later.'
const oneLine = (s = '') => String(s).replace(/[\r\n]+/g, ' ').slice(0, 120)

/** Emails the visitor's message to CONTACT_EMAIL. The team's address is never sent to the browser. */
export const sendContactMessage = async (req, res) => {
    const { name, email, topic, message, website } = req.validatedData.body
    if (website) return res.status(200).json({ message: 'Message sent' }) // pretend success so bots learn nothing
    const to = process.env.CONTACT_EMAIL
    const subject = `[MICROLAUNCH contact] ${oneLine(topic || 'General question')} from ${oneLine(name)}`
    const text = `New message from the MICROLAUNCH contact form\n\nName: ${name}\nEmail: ${email}\nTopic: ${topic || 'General question'}\n\n${message}\n\n(Reply to this email to answer ${name} directly.)`
    if (!to) {
        if (process.env.NODE_ENV === 'production') { console.error('[Contact] CONTACT_EMAIL is not set'); return res.status(503).json({ message: UNAVAILABLE }) }
        console.log(`\n[Contact:DEV] CONTACT_EMAIL not set, message NOT emailed:\n${text}\n`)
        return res.status(200).json({ message: 'Message sent' })
    }
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#14213d">
<h2 style="margin:0 0 12px">New contact message</h2>
<p style="margin:0"><strong>Name:</strong> ${escapeHtml(name)}</p>
<p style="margin:4px 0"><strong>Email:</strong> ${escapeHtml(email)}</p>
<p style="margin:0 0 16px"><strong>Topic:</strong> ${escapeHtml(topic || 'General question')}</p>
<div style="background:#f7f7f2;border-left:4px solid #fca311;padding:12px 14px;border-radius:6px;white-space:pre-wrap">${escapeHtml(message)}</div>
<p style="font-size:13px;color:#6b7280">Reply to this email to answer ${escapeHtml(name)} directly.</p></div>`
    try {
        const { sent } = await sendMail({ to, subject, text, html, replyTo: email })
        if (!sent) return res.status(503).json({ message: UNAVAILABLE })
        return res.status(200).json({ message: 'Message sent' })
    } catch (error) {
        console.error('[Contact] Email failed:', error.message)
        return res.status(503).json({ message: UNAVAILABLE })
    }
}
