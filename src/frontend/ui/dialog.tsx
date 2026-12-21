import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from './utils'
export function Modal({
  title,
  close,
  children,
  bare = false,
  wide = false,
}: {
  title: ReactNode
  close?: () => void
  children: ReactNode
  bare?: boolean
  wide?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close?.()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay data-slot="dialog-overlay" className="veil" />
        <Dialog.Content
          data-slot="dialog-content"
          aria-describedby={undefined}
          className={cn('modal', bare && 'bare', wide && 'wide', !close && 'result')}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement)?.focus()
          }}
        >
          <Dialog.Title className={bare ? 'sr-only' : 'headline'}>{title}</Dialog.Title>
          {children}
          {close && (
            <Dialog.Close className="close" aria-label="Fechar">
              <X size={21} strokeWidth={3} />
            </Dialog.Close>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
