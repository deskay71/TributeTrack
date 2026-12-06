import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  Download,
  BarChart3,
  BatteryCharging,
  FileSpreadsheet,
  History,
  MonitorPlay,
  Printer,
  ShieldCheck,
  Smartphone,
  UsersRound,
  Wallet,
} from 'lucide-react'
import { Logo, LogoMark } from '../components/Logo'
import { Button, LiveDot } from '../components/ui'
import { ReceiptPreview } from '../components/Receipt'
import { useAuth } from '../lib/auth'
import { useInstallPrompt } from '../lib/pwa'
import { useEffect, useState } from 'react'

const demoMemorial = {
  deceased_name: 'Emmanuel Kwesi Asante',
  title_line: 'The Entire Family Of The Late',
  age: 68,
  photo_path: '/demo/portrait.jpg',
  secondary_photo_path: '/demo/young.jpg',
  receipt_message: 'May God Bless You For Your Kind Contributions',
  currency: 'GHS',
}
const demoDonation = {
  receipt_no: 128,
  donor_name: 'Ghana Water Ltd. Staff Welfare',
  recipient_type: 'family',
  recipient_name: null,
  amount: 1500,
  method: 'momo' as const,
  provider: 'MTN MoMo',
  account_number: '0244 123 456',
  transaction_id: '51829364071',
  created_at: new Date().toISOString(),
  rep_name: 'Akosua Asante',
  status: 'valid' as const,
}

function useWidth(max: number) {
  const [w, setW] = useState(() => Math.min(max, window.innerWidth - 48))
  useEffect(() => {
    const h = () => setW(Math.min(max, window.innerWidth - 48))
    window.addEventListener('resize', h)
    return () => window.removeEventListener('resize', h)
  }, [max])
  return w
}

const features = [
  { icon: BarChart3, title: 'Live donation dashboard', body: 'Family heads see every contribution the moment it is recorded, with totals by day, method and recipient.' },
  { icon: Wallet, title: 'Cash, MoMo and bank', body: 'Record cash, Mobile Money and bank transfers. Transaction IDs and sending account numbers are captured for every non-cash gift.' },
  { icon: Printer, title: 'Portable A7 receipts', body: 'Print a personalised acknowledgement card with the portrait of your loved one on a battery-powered portable printer.' },
  { icon: UsersRound, title: 'Controlled family access', body: 'Representatives sign in to the booth with their own PIN. Only one person records at a time, and every action is logged.' },
  { icon: MonitorPlay, title: 'Mirror to any screen', body: 'Share a private live display link so other family members can follow collections on a TV, laptop or phone.' },
  { icon: FileSpreadsheet, title: 'Reports and thank-you lists', body: 'Generate a final financial report and an Excel file of donors and their phone numbers so the family can call to say thank you.' },
]

const steps = [
  { n: '01', title: 'Create a family account', body: 'Choose a username and password. No email address required.' },
  { n: '02', title: 'Add the memorial', body: 'Enter the name, age, burial date or dates, and upload a portrait. Our team reviews and approves it.' },
  { n: '03', title: 'Set up the booth', body: 'Add the representatives who will receive donations and give each one a private PIN.' },
  { n: '04', title: 'Receive, print, report', body: 'Record each contribution, print the receipt, then close with a complete financial report.' },
]

export default function Landing() {
  const { profile } = useAuth()
  const receiptW = useWidth(520)
  const { canInstall, promptInstall } = useInstallPrompt()
  const dash = profile ? (profile.role === 'admin' ? '/admin' : '/app') : null

  return (
    <div className="min-h-screen bg-ivory">
      {/* nav */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-ivory/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link to="/">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-stone-600 md:flex">
            <a href="#features" className="hover:text-maroon-800">Features</a>
            <a href="#how" className="hover:text-maroon-800">How it works</a>
            <a href="#receipts" className="hover:text-maroon-800">Receipts</a>
          </nav>
          <div className="flex items-center gap-2">
            {dash ? (
              <Link to={dash}>
                <Button icon={<ArrowRight className="h-4 w-4" />}>Open dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:block">
                  <Button variant="ghost">Sign in</Button>
                </Link>
                <Link to="/register">
                  <Button>Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(50% 60% at 85% 20%, rgba(201,162,74,0.16) 0%, rgba(250,247,242,0) 70%), radial-gradient(40% 50% at 10% 90%, rgba(143,29,38,0.08) 0%, rgba(250,247,242,0) 70%)' }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pt-14 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-28">
          <div className="tt-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-maroon-200 bg-white px-3 py-1 text-xs font-semibold text-maroon-800 shadow-sm">
              <LiveDot className="h-2 w-2" /> Funeral donation management for Ghanaian families
            </span>
            <h1 className="mt-6 font-display text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-stone-900 sm:text-[3.4rem] lg:text-[3.9rem]">
              Every contribution.
              <br />
              <span className="font-serif font-medium text-maroon-800 italic">Accounted for.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-stone-600">
              TributeTrack records funeral donations as they arrive, prints a personalised acknowledgement for every supporter, and gives family heads live, transparent visibility of every cedi received and spent.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={dash || '/register'}>
                <Button size="lg" icon={<ArrowRight className="h-4.5 w-4.5" />}>
                  {dash ? 'Go to dashboard' : 'Create a family account'}
                </Button>
              </Link>
              <a href="#how">
                <Button size="lg" variant="secondary">See how it works</Button>
              </a>
              {canInstall && (
                <Button size="lg" variant="secondary" icon={<Download className="h-4.5 w-4.5" />} onClick={promptInstall}>
                  Install the app
                </Button>
              )}
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-stone-200 pt-6">
              {[
                ['Live', 'dashboard updates'],
                ['A7', 'portable receipts'],
                ['100%', 'audit trail'],
              ].map(([a, b]) => (
                <div key={a}>
                  <dt className="font-display text-2xl font-bold text-maroon-800">{a}</dt>
                  <dd className="mt-0.5 text-[13px] text-stone-500">{b}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div className="relative">
              <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-maroon-900/10 via-transparent to-gold-500/20 blur-2xl" />
              <div className="rotate-[-2deg] transition duration-500 hover:rotate-0">
                <ReceiptPreview width={receiptW} memorial={demoMemorial} donation={demoDonation} />
              </div>
              <div className="tt-card absolute -bottom-10 left-2 w-60 rotate-[1.5deg] p-4 sm:-left-10">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">Collected today</p>
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-green-700">
                    <LiveDot className="h-2 w-2" /> Live
                  </span>
                </div>
                <p className="mt-1 font-display text-2xl font-bold text-stone-900 tabular-nums">GH&#8373;48,250.00</p>
                <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <div className="w-[52%] bg-maroon-700" />
                  <div className="w-[34%] bg-gold-500" />
                  <div className="w-[14%] bg-sky-600" />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-stone-500">
                  <span>Cash</span>
                  <span>MoMo</span>
                  <span>Bank</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* features */}
      <section id="features" className="border-y border-stone-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wider text-gold-700 uppercase">Built for the funeral grounds</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Transparency the whole family can trust</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-stone-600">From the first donation at the booth to the final accounts meeting, every cedi is recorded, receipted and reported.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="group rounded-2xl border border-stone-200 bg-ivory/50 p-6 transition hover:border-maroon-200 hover:bg-white hover:shadow-lg hover:shadow-maroon-900/5">
                <div className="inline-flex rounded-xl bg-maroon-800 p-2.5 text-gold-300 shadow-sm">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-[17px] font-bold text-stone-900">{f.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-stone-600">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* how */}
      <section id="how" className="py-20">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wider text-gold-700 uppercase">How it works</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Ready before the burial day</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-stone-200 bg-white p-6">
                <span className="font-serif text-4xl text-maroon-800/25">{s.n}</span>
                <h3 className="mt-3 font-display text-[17px] font-bold text-stone-900">{s.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-stone-600">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* receipts / portable */}
      <section id="receipts" className="relative overflow-hidden bg-maroon-950 py-20 text-white">
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(45% 60% at 15% 30%, rgba(143,29,38,0.55) 0%, rgba(35,5,7,0) 70%)' }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold tracking-wider text-gold-400 uppercase">Designed for low-power settings</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Runs on a phone or tablet. Prints on battery.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-white/75">
              No generator or mains power needed at the booth. TributeTrack works in the browser of any phone or tablet and prints true-size A7 acknowledgement cards on portable Bluetooth or USB printers, with a monochrome mode for thermal printers.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                [BatteryCharging, 'Battery friendly', 'Lightweight pages and a high-contrast booth screen designed for long burial days.'],
                [Smartphone, 'Any device', 'Install it on the home screen of an Android phone, iPhone or tablet.'],
                [ShieldCheck, 'Secure by design', 'Every record is protected and every action is written to an audit log.'],
                [History, 'Nothing gets lost', 'Receipts are numbered automatically and voids require a reason.'],
              ].map(([Icon, t, b]) => {
                const I = Icon as typeof BatteryCharging
                return (
                  <li key={t as string} className="flex gap-4">
                    <span className="mt-0.5 rounded-lg bg-white/10 p-2 text-gold-300">
                      <I className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-semibold">{t as string}</p>
                      <p className="mt-0.5 text-sm text-white/65">{b as string}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="flex justify-center">
            <div className="rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
              <ReceiptPreview width={Math.min(receiptW, 460)} memorial={demoMemorial} donation={{ ...demoDonation, receipt_no: 129, donor_name: 'Mr. and Mrs. Kwame Boateng', method: 'cash', provider: null, account_number: null, transaction_id: null, amount: 500 }} />
              <p className="mt-4 text-center text-xs text-white/60">Actual print size: 105 mm x 74 mm (A7 landscape)</p>
            </div>
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-5 text-center">
          <LogoMark size={56} className="mx-auto" />
          <h2 className="mt-6 font-display text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Honour them with clarity</h2>
          <p className="mx-auto mt-4 max-w-xl text-[16px] text-stone-600">Set up your memorial in minutes. Our team reviews every profile before it goes live.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={dash || '/register'}>
              <Button size="lg" icon={<BadgeCheck className="h-4.5 w-4.5" />}>{dash ? 'Go to dashboard' : 'Get started'}</Button>
            </Link>
            {!dash && (
              <Link to="/login">
                <Button size="lg" variant="secondary">Sign in</Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-stone-500 sm:flex-row">
          <Logo size={28} />
          <p>&copy; {new Date().getFullYear()} TributeTrack. Every contribution. Accounted for.</p>
        </div>
      </footer>
    </div>
  )
}
