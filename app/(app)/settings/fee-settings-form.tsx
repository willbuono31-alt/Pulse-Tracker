'use client'

import { useState, useTransition } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { updateGlobalSettings } from './actions'

interface Props {
  initialValues: {
    ebayFeePercent: number
    ebayFeeFixedCents: number
    adFeePercent: number
    blendedProfitPercent: number
  }
}

export function FeeSettingsForm({ initialValues }: Props) {
  const [values, setValues] = useState({
    ebayFeePercent:       String(initialValues.ebayFeePercent),
    ebayFeeFixedDollars:  String((initialValues.ebayFeeFixedCents / 100).toFixed(2)),
    adFeePercent:         String(initialValues.adFeePercent),
    blendedProfitPercent: String(initialValues.blendedProfitPercent),
  })
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      await updateGlobalSettings({
        ebayFeePercent:       Number(values.ebayFeePercent),
        ebayFeeFixedCents:    Math.round(Number(values.ebayFeeFixedDollars) * 100),
        adFeePercent:         Number(values.adFeePercent),
        blendedProfitPercent: Number(values.blendedProfitPercent),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    })
  }

  function set(field: keyof typeof values) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues(v => ({ ...v, [field]: e.target.value }))
  }

  return (
    <div className="rounded-2xl bg-card p-5 space-y-4">
      <p className="text-xs text-muted-foreground">
        These are used to estimate profit until you upload a transaction report with exact fees.
      </p>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="ebay-fee-pct">eBay fee %</Label>
          <Input
            id="ebay-fee-pct"
            type="number"
            step="0.1"
            min="0"
            max="100"
            value={values.ebayFeePercent}
            onChange={set('ebayFeePercent')}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ebay-fee-fixed">Fixed fee per order ($)</Label>
          <Input
            id="ebay-fee-fixed"
            type="number"
            step="0.01"
            min="0"
            value={values.ebayFeeFixedDollars}
            onChange={set('ebayFeeFixedDollars')}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ad-fee-pct">Promoted listing %</Label>
          <Input
            id="ad-fee-pct"
            type="number"
            step="0.1"
            min="0"
            max="100"
            value={values.adFeePercent}
            onChange={set('adFeePercent')}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profit-pct">Blended profit % (no Amazon)</Label>
          <Input
            id="profit-pct"
            type="number"
            step="0.5"
            min="0"
            max="100"
            value={values.blendedProfitPercent}
            onChange={set('blendedProfitPercent')}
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
        {saved ? '✓ Saved' : pending ? 'Saving…' : 'Save fee settings'}
      </Button>
    </div>
  )
}
