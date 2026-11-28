import clsx from 'clsx'
import { Check, Minus, UserPlus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Badge, Button, Card, DataKind, PageHeader, Segmented, Toast, td, th } from '../../components/ui'
import { ROLES } from '../../lib/roles'
import type { Role } from '../../data/types'

const USERS: { name: string; org: string; role: Role; scope: string; last: string; status: 'Active' | 'Invited' }[] = [
  { name: 'RWA Secretary', org: 'Green Meadows RWA', role: 'rwa', scope: 'GM-014', last: '19:40 yesterday', status: 'Active' },
  { name: 'Planning Officer', org: 'HMWSSB', role: 'board', scope: 'All of GHMC', last: '07:12 today', status: 'Active' },
  { name: 'Hydrogeologist', org: 'Groundwater Department', role: 'board', scope: 'All of GHMC', last: '06:58 today', status: 'Active' },
  { name: 'Fleet Manager', org: 'Sai Ram Water Carriers', role: 'tanker', scope: 'Division totals', last: '07:20 today', status: 'Active' },
  { name: 'Research Analyst', org: 'Urban water research group', role: 'research', scope: 'Aggregates', last: '2 days ago', status: 'Active' },
  { name: 'RWA Treasurer', org: 'Lakeview Residency', role: 'rwa', scope: 'LV-031', last: '—', status: 'Invited' },
  { name: 'Administrator', org: 'NGDT platform team', role: 'admin', scope: 'Everything, audited', last: 'now', status: 'Active' },
]

const SHORT: Record<Role, string> = { rwa: 'Residents', board: 'Water Board', tanker: 'Tankers', research: 'Research', admin: 'Admin' }

// Who sees what (spec §13.2)
const MATRIX: [string, Record<Role, boolean | string>][] = [
  ['Contact details of members', { rwa: 'Own', board: false, research: false, tanker: false, admin: true }],
  ['Well-level data (depth, risk)', { rwa: 'Own', board: 'On logged request', research: false, tanker: false, admin: true }],
  ['Community water cover', { rwa: 'Own', board: true, research: 'Anonymised', tanker: false, admin: true }],
  ['Hex forecasts and priority', { rwa: true, board: true, research: true, tanker: true, admin: true }],
  ['Division tanker forecasts', { rwa: true, board: true, research: true, tanker: true, admin: true }],
  ['Publish advisories', { rwa: false, board: true, research: false, tanker: false, admin: false }],
]

export default function AdminUsers() {
  const [filter, setFilter] = useState<'all' | Role>('all')
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const rows = USERS.filter((u) => filter === 'all' || u.role === filter)
  const label = (r: Role) => ROLES.find((x) => x.id === r)!.label

  return (
    <div>
      <PageHeader eyebrow="Users & Roles" title="Who can see what" meta={<DataKind kind="Illustrative" />} actions={<Button variant="primary" icon={UserPlus} onClick={() => setToast('Invite flow is not part of this demo.')}>Invite user</Button>}>
        Access is enforced in the database with row-level security, not only in the interface. Every well-level read by a non-owner is logged.
      </PageHeader>

      <Card title={`${rows.length} users`} action={<Segmented label="Filter by role" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...ROLES.map((r) => ({ value: r.id, label: SHORT[r.id] }))]} />} bodyClass="!px-0 !pb-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>User</th><th className={th}>Role</th><th className={th}>Data scope</th><th className={th}>Last active</th><th className={clsx(th, 'pr-6 text-right')}>Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((u) => (
                <tr key={u.name + u.org}>
                  <td className={clsx(td, 'pl-6')}><span className="font-medium">{u.name}</span><span className="block text-[13px] text-muted">{u.org}</span></td>
                  <td className={td}>{label(u.role)}</td>
                  <td className={clsx(td, 'text-slate-2')}>{u.scope}</td>
                  <td className={clsx(td, 'text-slate-2')}>{u.last}</td>
                  <td className={clsx(td, 'pr-6 text-right')}><Badge tone={u.status === 'Active' ? 'green' : 'neutral'}>{u.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-5" title="Role permissions" subtitle="Spec §13.2 · borewell data is sensitive, so it stays with the owning community" bodyClass="!px-0 !pb-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Data or action</th>{ROLES.map((r) => <th key={r.id} className={clsx(th, 'text-center')}>{r.label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {MATRIX.map(([k, v]) => (
                <tr key={k}>
                  <td className={clsx(td, 'pl-6 font-medium')}>{k}</td>
                  {ROLES.map((r) => {
                    const val = v[r.id]
                    return (
                      <td key={r.id} className={clsx(td, 'text-center')}>
                        {val === true ? <Check size={18} className="mx-auto text-risk-low" aria-label="Yes" /> : val === false ? <Minus size={18} className="mx-auto text-muted/60" aria-label="No" /> : <span className="text-[13px] text-slate-2">{val}</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
