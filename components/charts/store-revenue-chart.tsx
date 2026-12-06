'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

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
      <LineChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10, fill: '#888' }}
          tickLine={false}
          axisLine={false}
          interval={4}
        />
        <YAxis
          tick={{ fontSize: 10, fill: '#888' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => v === 0 ? '' : `$${v}`}
          width={40}
        />
        <Tooltip
          contentStyle={{
            background: '#1a1a1a',
            border: '1px solid #333',
            borderRadius: 8,
            fontSize: 12,
            color: '#fff',
          }}
          labelStyle={{ color: '#aaa' }}
          formatter={(v: number, name: string) => [`$${v}`, name.charAt(0).toUpperCase() + name.slice(1)]}
          labelFormatter={l => `Day ${l}`}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
          formatter={v => v.charAt(0).toUpperCase() + v.slice(1)}
        />
        {STORES.map(s => (
          <Line
            key={s.id}
            type="monotone"
            dataKey={s.id}
            stroke={s.color}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
