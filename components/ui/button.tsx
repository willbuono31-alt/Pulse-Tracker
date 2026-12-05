import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-2xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:     'bg-foreground text-background hover:opacity-90',
        lime:        'bg-lime text-lime-foreground hover:opacity-90',
        outline:     'border border-border bg-transparent hover:bg-muted text-foreground',
        ghost:       'hover:bg-muted text-foreground',
        destructive: 'bg-refund-red text-white hover:opacity-90',
        hero:        'bg-hero text-hero-foreground hover:opacity-90',
      },
      size: {
        default: 'h-12 px-6 text-base',
        sm:      'h-9 px-4 text-sm',
        lg:      'h-14 px-8 text-lg',
        icon:    'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
