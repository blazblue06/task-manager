import { CheckCircle, Sparkle } from '@phosphor-icons/react'

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative mb-6">
        <CheckCircle
          size={80}
          weight="thin"
          className="text-primary/20"
        />
        <Sparkle
          size={32}
          weight="fill"
          className="text-accent absolute -top-2 -right-2"
        />
      </div>
      <h3 className="text-2xl font-semibold mb-2">All clear!</h3>
      <p className="text-muted-foreground max-w-md">
        You don't have any tasks yet. Add your first task above to get started organizing your day.
      </p>
    </div>
  )
}
