import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Reveal, StoryNav, StoryPage } from '../components/story'
import { BRAND_NAME } from '../lib/brand'
import { ROLES } from '../lib/roles'
import { useStore } from '../lib/store'

/** /login: one-click role workspaces (DESIGN.md §7 "/login"). No email, no password. */
export default function RolePicker() {
  const { setRole } = useStore()
  const nav = useNavigate()
  return (
    <StoryPage glow="full">
      <StoryNav
        trailing={
          <Link
            to="/"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[15px] font-medium text-ink-2 transition-[transform,color] duration-150 ease-out-strong active:scale-[0.97] can-hover:hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden /> Back
          </Link>
        }
      />
      <div className="mx-auto flex min-h-svh max-w-[1200px] flex-col px-4 pb-6 pt-[124px] sm:px-8 md:pt-36">
        <main className="flex flex-1 flex-col justify-center py-16">
          <Reveal className="text-center">
            <p className="hud text-aqua">{BRAND_NAME} workspaces</p>
            <h1 className="display mt-5 text-[clamp(40px,6vw,88px)] text-ink">Choose your workspace</h1>
            <p className="mt-5 text-lg text-ink-2">Pick your role. One click and you're in.</p>
          </Reveal>

          <div className="mt-12 grid gap-4 md:mt-16 md:grid-cols-3 md:gap-5">
            {ROLES.map((r, i) => (
              <Reveal key={r.id} i={i + 1}>
                <button
                  onClick={() => { setRole(r.id); nav(r.home) }}
                  className="glass-card group relative flex h-full w-full flex-col overflow-hidden p-7 text-left transition-[transform,border-color] duration-200 ease-out-strong active:scale-[0.97] can-hover:hover:border-aqua/40"
                >
                  {/* Static aqua glow; only its opacity changes on hover */}
                  <span aria-hidden className="glow-card pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 ease-out-strong can-hover:group-hover:opacity-100" />
                  <span className="relative grid h-11 w-11 place-items-center rounded-[12px] border border-aqua/25 bg-aqua/10 text-aqua">
                    <r.icon size={20} strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="relative mt-6 font-display text-2xl font-bold text-ink">{r.label}</span>
                  <span className="relative mt-3 flex-1 text-md text-ink-2">“{r.question}”</span>
                  <span className="relative hud mt-6 text-ink-3">{r.account}</span>
                  <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-aqua">
                    Enter workspace
                    <ArrowRight size={16} aria-hidden className="transition-transform duration-150 ease-out-strong can-hover:group-hover:translate-x-0.5" />
                  </span>
                </button>
              </Reveal>
            ))}
          </div>
        </main>
      </div>
    </StoryPage>
  )
}
