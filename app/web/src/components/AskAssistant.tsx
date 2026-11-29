import NumberFlow from '@number-flow/react'
import clsx from 'clsx'
import { MessageCircle, SendHorizontal, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { runWhatIf, type WhatIfInput, type WhatIfResult } from '../data/community'
import { ASSISTANT_OPEN_EVENT, MIX_PRESETS, NO_CHANGE, askAssistant, describeMix, mixSummary, whatIf } from '../lib/assistant'
import { BRAND_NAME } from '../lib/brand'
import { inr } from '../lib/format'
import { useStore } from '../lib/store'
import { StorageChart } from './charts'
import { COUNT_TIMING, Switch } from './ui'

/*
 * "Ask JalRakShak" (resident workspace only): a floating button that opens a glass chat panel from its own
 * corner (scale 0.95 -> 1 + opacity, 220ms strong ease-out). Try a mix of actions and see how many days you
 * gain; every number comes from the existing what-if engine. Esc and outside click close it.
 */

type Msg =
  | { id: number; from: 'user'; text: string }
  | { id: number; from: 'bot'; text: string; chips?: boolean }
  | { id: number; from: 'bot'; kind: 'result'; text: string; input: WhatIfInput; result: WhatIfResult }
  | { id: number; from: 'bot'; kind: 'builder' }

let nextId = 1
const greet = (): Msg => ({ id: nextId++, from: 'bot', text: 'Pick a recommended mix to see how many extra days it buys before your first borewell fails, or build your own.', chips: true })

function ResultCard({ input, result, live, communityId }: { input: WhatIfInput; result: WhatIfResult; live?: boolean; communityId?: string }) {
  return (
    <div className="rounded-[14px] border border-line bg-canvas p-3.5" aria-live={live ? 'polite' : undefined}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="hud text-[10px] text-muted">Extra days</p>
          <p className="num font-display text-3xl font-bold leading-9 text-slate">
            <NumberFlow value={result.days_p50} prefix={result.days_p50 > 0 ? '+' : ''} {...COUNT_TIMING} />
          </p>
          <p className="num text-[13px] text-slate-2">likely {result.days_p10}–{result.days_p90} days</p>
        </div>
        <div className="text-right">
          <p className="hud text-[10px] text-muted">Total cost</p>
          <p className="num font-display text-xl font-bold text-slate">{inr(result.cost_inr)}</p>
        </div>
      </div>
      <p className="hud mt-3 text-[10px] text-muted">Tank, next 14 days · {describeMix(input)}</p>
      <StorageChart compact withTankers={input.tankers} netDraw={result.net_draw} label={describeMix(input) === 'no changes' ? 'No action' : 'With your changes'} height={120} communityId={communityId} />
      <p className="hud text-[10px] text-muted">kL stored · line = median · band = likely range{input.tankers ? ' · dots = with tankers' : ''}</p>
    </div>
  )
}

function MiniSlider({ id, label, value, display, min, max, step, onChange }: { id: string; label: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="rounded-[14px] border border-line px-3.5 py-3">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium text-slate">{label}</label>
        <span className="num text-sm font-semibold text-accent">{display}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="mt-1 w-full" />
    </div>
  )
}

function Bubble({ from, children }: { from: 'user' | 'bot'; children: ReactNode }) {
  return (
    <li className={clsx('flex animate-msgIn', from === 'user' ? 'justify-end' : 'justify-start')}>
      <div className={clsx('max-w-[92%] text-sm leading-relaxed', from === 'user' ? 'rounded-[16px] rounded-br-[6px] bg-accent/20 px-3.5 py-2.5 text-slate' : 'w-full space-y-2.5 text-slate-2')}>{children}</div>
    </li>
  )
}

export default function AskAssistant() {
  const { wells, tankersBooked, communityId } = useStore()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>(() => [greet()])
  const [mix, setMix] = useState<WhatIfInput>(NO_CHANGE)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // Instant answer from the local model; replaced by the live API's answer when it arrives (same model)
  const local = useMemo(() => runWhatIf(mix, communityId), [mix, communityId])
  const [liveResult, setLiveResult] = useState<{ key: string; r: WhatIfResult } | null>(null)
  const mixKey = `${communityId}|${JSON.stringify(mix)}`
  useEffect(() => {
    let alive = true
    const t = window.setTimeout(() => { whatIf(mix, communityId).then((r) => { if (alive) setLiveResult({ key: mixKey, r }) }) }, 250)
    return () => { alive = false; window.clearTimeout(t) }
  }, [mixKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const mixResult = liveResult?.key === mixKey ? liveResult.r : local
  const hasBuilder = msgs.some((m) => 'kind' in m && m.kind === 'builder')

  const close = useCallback(() => { setOpen(false); button.current?.focus() }, [])

  // Open from anywhere ("Try your own mix → Ask JalRakShak")
  useEffect(() => {
    const o = () => setOpen(true)
    window.addEventListener(ASSISTANT_OPEN_EVENT, o)
    return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, o)
  }, [])
  // Esc and outside click close; focus the input on open
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => input.current?.focus(), 60)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    const down = (e: PointerEvent) => {
      const n = e.target as Node
      if (!panel.current?.contains(n) && !button.current?.contains(n)) setOpen(false)
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', down)
    return () => { window.clearTimeout(t); document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', down) }
  }, [open, close])
  // Keep the newest message in view
  useEffect(() => { list.current?.lastElementChild?.scrollIntoView({ block: 'end' }) }, [msgs, open])

  const push = (...m: Msg[]) => setMsgs((xs) => [...xs, ...m])
  const pickPreset = (id: string) => {
    const p = MIX_PRESETS.find((q) => q.id === id)!
    push({ id: nextId++, from: 'user', text: p.label })
    whatIf(p.x, communityId).then((result) => push({ id: nextId++, from: 'bot', kind: 'result', text: mixSummary(p.x, result), input: p.x, result }))
  }
  const buildOwn = () => {
    if (hasBuilder) { document.getElementById('mix-builder')?.scrollIntoView({ block: 'nearest' }); return }
    push({ id: nextId++, from: 'user', text: 'Build my own' }, { id: nextId++, from: 'bot', kind: 'builder' })
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const q = text.trim()
    if (!q || busy) return
    setText('')
    push({ id: nextId++, from: 'user', text: q })
    setBusy(true)
    const r = await askAssistant(q, { wells, tankersBooked, communityId })
    setBusy(false)
    push(r.mix
      ? { id: nextId++, from: 'bot', kind: 'result', text: r.text, input: r.mix.input, result: r.mix.result }
      : { id: nextId++, from: 'bot', text: r.text, chips: r.chips })
  }

  const chips = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Recommended mixes">
      {MIX_PRESETS.map((p) => (
        <button key={p.id} onClick={() => pickPreset(p.id)} className="rounded-full border border-line px-3 py-1.5 text-[13px] font-medium text-slate-2 transition-[transform,color,border-color] duration-150 ease-out-strong hover:border-accent/50 hover:text-slate active:scale-[0.97]">{p.label}</button>
      ))}
      <button onClick={buildOwn} className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-[13px] font-medium text-slate transition-[transform,border-color] duration-150 ease-out-strong hover:border-accent/70 active:scale-[0.97]">
        <SlidersHorizontal size={13} aria-hidden /> Build my own
      </button>
    </div>
  )

  return (
    <>
      {/* Floating button. Sits above the bottom edge so it never covers page actions on phones. */}
      <button
        ref={button}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="ask-panel"
        aria-label={open ? `Close Ask ${BRAND_NAME}` : `Ask ${BRAND_NAME}`}
        className="fixed bottom-5 right-4 z-40 grid h-14 w-14 place-items-center rounded-full border border-line bg-night-2/80 text-slate ring-2 ring-accent/60 backdrop-blur-[12px] transition-transform duration-150 ease-out-strong active:scale-[0.95] sm:bottom-6 sm:right-6"
      >
        {open ? <X size={22} aria-hidden /> : <MessageCircle size={22} strokeWidth={1.75} aria-hidden />}
      </button>

      {open && (
        <div
          ref={panel}
          id="ask-panel"
          role="dialog"
          aria-label={`Ask ${BRAND_NAME}`}
          className="fixed inset-x-0 bottom-0 top-3 z-50 flex origin-bottom-right animate-chatIn flex-col overflow-hidden rounded-t-[20px] border border-line bg-night-2/95 backdrop-blur-[12px] sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[560px] sm:max-h-[calc(100vh-120px)] sm:w-[380px] sm:rounded-[20px]"
        >
          <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5">
            <div>
              <p className="font-display text-md font-bold text-slate">Ask {BRAND_NAME}</p>
              <p className="text-[13px] text-muted">Try a mix of actions and see how many days you gain.</p>
            </div>
            <button onClick={close} aria-label="Close" className="rounded-full p-1.5 text-muted transition-colors duration-150 hover:bg-white/5 hover:text-slate"><X size={18} /></button>
          </header>

          <ul ref={list} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {msgs.map((m) => {
              if (m.from === 'user') return <Bubble key={m.id} from="user">{m.text}</Bubble>
              if ('kind' in m && m.kind === 'builder') {
                return (
                  <Bubble key={m.id} from="bot">
                    <p>Set your own mix. The result updates as you change it.</p>
                    <div id="mix-builder" className="space-y-2">
                      <Switch id="ask-stagger" on={mix.stagger} onChange={(v) => setMix({ ...mix, stagger: v })} label="Stagger Borewells 2 and 3" sub="Same daily volume, free" />
                      <MiniSlider id="ask-cut" label="Cut demand" value={mix.demandCut} display={`${Math.round(mix.demandCut * 100)}%`} min={0} max={0.4} step={0.05} onChange={(v) => setMix({ ...mix, demandCut: v })} />
                      <MiniSlider id="ask-pits" label="Recharge pits" value={mix.pits} display={`${mix.pits}`} min={0} max={12} step={1} onChange={(v) => setMix({ ...mix, pits: v })} />
                      <Switch id="ask-tankers" on={mix.tankers} onChange={(v) => setMix({ ...mix, tankers: v })} label="Book 2 × 10 kL tankers" sub="Authorised band ₹1,000–1,600 per 10 kL" />
                    </div>
                    <p className="pt-1">{mixSummary(mix, mixResult)}</p>
                    <ResultCard input={mix} result={mixResult} live communityId={communityId} />
                  </Bubble>
                )
              }
              if ('kind' in m && m.kind === 'result') {
                return (
                  <Bubble key={m.id} from="bot">
                    <p>{m.text}</p>
                    <ResultCard input={m.input} result={m.result} communityId={communityId} />
                  </Bubble>
                )
              }
              return (
                <Bubble key={m.id} from="bot">
                  <p>{m.text}</p>
                  {m.chips && chips}
                </Bubble>
              )
            })}
            {busy && <li className="animate-msgIn text-sm text-muted">Working it out…</li>}
          </ul>

          <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-3">
            <label htmlFor="ask-input" className="sr-only">Ask a question</label>
            <input
              ref={input}
              id="ask-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='Try "stagger and cut 20%"'
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-slate placeholder:text-muted focus:border-accent/60 focus:outline-none"
            />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber text-night transition-[transform,opacity] duration-150 ease-out-strong active:scale-[0.95] disabled:opacity-40">
              <SendHorizontal size={18} aria-hidden />
            </button>
          </form>
        </div>
      )}
    </>
  )
}
