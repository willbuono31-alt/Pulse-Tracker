'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

type DataPoint = { date: string; orvello: number; brumes: number; averra: number }

const STORES = [
  { id: 'orvello', name: 'Orvello', color: '#E8B84A' },
  { id: 'brumes',  name: 'Brumes',  color: '#4C8DF6' },
  { id: 'averra',  name: 'Averra',  color: '#D04A63' },
] as const

export function StoreRevenueChart({ data }: { data: DataPoint[] }) {
  if (data.length === 0) return null

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => v === 0 ? '' : `$${v}`}
        />
        <Tooltip
          contentStyle={{
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: 8,
            fontSize: 12,
          }}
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
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
