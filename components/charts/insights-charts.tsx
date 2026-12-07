'use client'

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts'

type DowPoint = { name: string; revenue: number; count: number }
type MonthPoint = { month: string; revenue: number; count: number }

const TOOLTIP_STYLE = {
  background: '#1a1a1a',
  border: '1px solid #333',
  borderRadius: 8,
  fontSize: 12,
  color: '#fff',
}

export function DayOfWeekChart({ data }: { data: DowPoint[] }) {
  const max = Math.max(...data.map(d => d.revenue))
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#888' }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 10, fill: '#888' }} tickLine={false} axisLine={false} tickFormatter={v => v === 0 ? '' : `$${v}`} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: '#aaa' }}
          formatter={(v: number, _: string, props: any) => [
            `$${v} · ${props.payload.count} orders`,
            'Revenue',
          ]}
        />
        <Bar dataKey="revenue" radius={[4, 4, 0, 0]} fill="#a3e635"
          label={false}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function MonthlyBarChart({ data }: { data: MonthPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#888' }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 10, fill: '#888' }} tickLine={false} axisLine={false} tickFormatter={v => v === 0 ? '' : `$${v}`} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: '#aaa' }}
          formatter={(v: number, _: string, props: any) => [
            `$${v} · ${props.payload.count} orders`,
            'Revenue',
          ]}
        />
        <Bar dataKey="revenue" radius={[4, 4, 0, 0]} fill="#4C8DF6" />
      </BarChart>
    </ResponsiveContainer>
  )
}
