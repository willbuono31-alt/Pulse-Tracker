'use client'

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

type DataPoint = { date: string; orvello: number; brumes: number; averra: number }

const STORES = [
  { id: 'orvello', name: 'Orvello', color: '#F5A623' },
  { id: 'brumes',  name: 'Brumes',  color: '#4A90E2' },
  { id: 'averra',  name: 'Averra',  color: '#E0445A' },
] as const

export function StoreRevenueChart({ data }: { data: DataPoint[] }) {
  if (data.length === 0) return (
    <p className="text-sm text-muted-foreground text-center py-8">No data yet this month.</p>
  )

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }} barGap={3}>
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => v === 0 ? '' : `$${v}`}
          width={48}
        />
        <Tooltip
          cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
          contentStyle={{
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(v: number, name: string) => [`$${v}`, name.charAt(0).toUpperCase() + name.slice(1)]}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
          formatter={v => v.charAt(0).toUpperCase() + v.slice(1)}
        />
        {STORES.map(s => (
          <Bar key={s.id} dataKey={s.id} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={28} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
