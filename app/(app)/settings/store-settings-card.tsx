'use client'

import { useState, useTransition } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { updateStore, updateGoal } from './actions'

const PRESET_COLORS = [
  '#E8B84A', '#4C8DF6', '#D04A63',
  '#10B981', '#8B5CF6', '#F59E0B',
  '#EF4444', '#06B6D4', '#84CC16',
]

interface Props {
  store: { id: string; name: string; color: string }
  goalCents: number
  periodStart: string
}

export function StoreSettingsCard({ store, goalCents, periodStart }: Props) {
  const [name, setName] = useState(store.name)
  const [color, setColor] = useState(store.color)
  const [goal, setGoal] = useState((goalCents / 100).toFixed(0))
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      await Promise.all([
        updateStore(store.id, name, color),
        updateGoal(store.id, periodStart, Number(goal)),
      ])
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    })
  }

  return (
    <div className="rounded-2xl bg-card p-5 space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
        <p className="font-bold text-foreground">{store.name}</p>
        <span className="text-xs text-muted-foreground">({store.id})</span>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={`name-${store.id}`}>Store name</Label>
          <Input
            id={`name-${store.id}`}
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2">
            {PRESET_COLORS.map(c => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className="w-8 h-8 rounded-full border-2 transition-all"
                style={{
                  background: c,
                  borderColor: color === c ? '#C6F432' : 'transparent',
                  transform: color === c ? 'scale(1.15)' : 'scale(1)',
                }}
                aria-label={c}
              />
            ))}
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={color}
                onChange={e => setColor(e.target.value)}
                className="w-8 h-8 rounded-full cursor-pointer border-0 p-0 bg-transparent"
                title="Custom color"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`goal-${store.id}`}>Monthly goal ($)</Label>
          <Input
            id={`goal-${store.id}`}
            type="number"
            min="0"
            step="100"
            value={goal}
            onChange={e => setGoal(e.target.value)}
          />
        </div>
      </div>

      <Button
        onClick={handleSave}
        disabled={pending}
        variant={saved ? 'lime' : 'default'}
        className="w-full"
        size="sm"
      >
        {saved ? '✓ Saved' : pending ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  )
}
