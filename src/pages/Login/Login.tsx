import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, GraduationCap } from 'lucide-react'
import { useAuth, DEMO_USER } from '../../app/AuthContext'
import { Button } from '../../components/common/ui'
const schema = z.object({ email: z.string().email('Enter a valid email address'), password: z.string().min(6, 'Password must be at least 6 characters') })
export default function Login() {
  const { user, login } = useAuth(); const nav = useNavigate(); const [show, setShow] = useState(false); const [err, setErr] = useState('')
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: DEMO_USER.email, password: DEMO_USER.password } })
  if (user) return <Navigate to="/" replace />
  const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'
  return <div className="grid min-h-screen lg:grid-cols-2">
    <div className="hidden flex-col justify-between bg-brand p-10 text-white lg:flex"><div className="flex items-center gap-2 text-lg font-semibold"><GraduationCap /> Growbytee Academy Manager</div>
      <div><h2 className="max-w-md text-3xl font-semibold leading-tight">From first enquiry to final report, in one place.</h2><p className="mt-3 max-w-md text-indigo-100">Walk-ins, admissions, fees, batches, attendance and class reports.</p></div><p className="text-sm text-indigo-200">Frontend demo, mock data only</p></div>
    <div className="flex items-center justify-center p-6"><form className="w-full max-w-sm" noValidate onSubmit={handleSubmit(d => login(d.email, d.password) ? nav('/') : setErr('Those credentials do not match the demo account.'))}>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Demo app, no real authentication. Use <b>{DEMO_USER.email}</b> / <b>{DEMO_USER.password}</b></div>
      <label className="mt-5 block text-sm font-medium">Email<input {...register('email')} type="email" className={input} />{errors.email && <span className="text-xs text-rose-600">{errors.email.message}</span>}</label>
      <label className="mt-4 block text-sm font-medium">Password<div className="relative"><input {...register('password')} type={show ? 'text' : 'password'} className={input} />
        <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-3 text-slate-500">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{errors.password && <span className="text-xs text-rose-600">{errors.password.message}</span>}</label>
      {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}<Button type="submit" className="mt-5 w-full">Sign in</Button></form></div></div>
}
