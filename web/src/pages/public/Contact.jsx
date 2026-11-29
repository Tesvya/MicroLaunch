import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { LuMail, LuClock, LuCircleCheck, LuShieldCheck } from 'react-icons/lu'
import { PublicLayout } from '../../components/layout/PublicLayout'
import { sendContactMessage } from '../../services/contact.service'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../components/ui/Input'

const TOPICS = ['General question', 'Account or login help', 'Applications', 'Payouts', 'PWD verification', 'Partnership or listing a side-hustle', 'Other']

const Contact = () => {
  const [sent, setSent] = useState(false)
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({ defaultValues: { topic: TOPICS[0] } })
  const message = watch('message') || ''

  const onSubmit = async (data) => {
    setServerError(''); setIsSubmitting(true)
    try { await sendContactMessage(data); setSent(true); reset() }
    catch (e) { setServerError(e?.response?.data?.message || 'Your message could not be sent. Please try again later.') }
    finally { setIsSubmitting(false) }
  }

  return (
    <PublicLayout>
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-14 md:grid-cols-5 md:py-20">
        <div className="md:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-amber-500">Contact us</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink-900">We&rsquo;d love to hear from you</h1>
          <p className="mt-4 text-ink-muted">Questions about your account, an application, or a payout? Want to list a side-hustle? Send us a message and we&rsquo;ll reply by email.</p>
          <ul className="mt-8 space-y-4 text-sm">
            <li className="flex gap-3"><LuMail className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" /><span className="text-ink-muted"><span className="font-medium text-ink-900">Replies go to your email.</span> Use an address you can check.</span></li>
            <li className="flex gap-3"><LuClock className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" /><span className="text-ink-muted"><span className="font-medium text-ink-900">We usually reply within a few days.</span></span></li>
            <li className="flex gap-3"><LuShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" /><span className="text-ink-muted"><span className="font-medium text-ink-900">Never send your password.</span> We will never ask for it.</span></li>
          </ul>
          <p className="mt-8 text-sm text-ink-muted">Forgot your password? <Link to="/forgot-password" className="font-medium text-ink-900 underline">Reset it here</Link>.</p>
        </div>

        <div className="md:col-span-3">
          <div className="rounded-2xl border border-ink-faint/15 bg-surface p-6 shadow-sm sm:p-8">
            {sent ? (
              <div className="py-8 text-center" role="status">
                <LuCircleCheck className="mx-auto mb-3 h-12 w-12 text-success-600" />
                <h2 className="text-xl font-semibold text-ink-900">Message sent</h2>
                <p className="mt-2 text-sm text-ink-muted">Thanks for reaching out. We&rsquo;ll reply to the email you gave us.</p>
                <Button variant="ghost" className="mt-6 border border-ink-faint/30" onClick={() => setSent(false)}>Send another message</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {serverError ? <div role="alert" className="rounded-xl bg-danger-100 px-3.5 py-2.5 text-sm text-danger-600">{serverError}</div> : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" error={errors.name?.message}><Input autoComplete="name" error={errors.name} {...register('name', { required: 'Please enter your name', maxLength: { value: 100, message: 'Name is too long' } })} /></Field>
                  <Field label="Your email" error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} {...register('email', { required: 'Please enter your email', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Please enter a valid email' } })} /></Field>
                </div>
                <Field label="Topic"><Select {...register('topic')}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</Select></Field>
                <Field label="Message" error={errors.message?.message} hint={`${message.length}/2000`}>
                  <Textarea rows={6} error={errors.message} placeholder="How can we help?" {...register('message', { required: 'Please write a message', minLength: { value: 10, message: 'Please write at least 10 characters' }, maxLength: { value: 2000, message: 'Please keep it under 2000 characters' } })} />
                </Field>
                {/* Hidden from people; bots that fill every field are ignored by the server */}
                <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" {...register('website')} />
                <p className="text-xs text-ink-muted">By sending this message you agree to our <Link to="/terms" className="underline">Terms of Service</Link>.</p>
                <Button type="submit" variant="accent" className="w-full sm:w-auto" isLoading={isSubmitting}>Send message</Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
export default Contact
