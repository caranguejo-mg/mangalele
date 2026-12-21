import type { ComponentProps } from 'react'
import { cn } from './utils'
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn('field w-full min-w-0 disabled:opacity-50 focus-visible:ring-2', className)}
      {...props}
    />
  )
}
