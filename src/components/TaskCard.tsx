import { useState } from 'react'
import { motion } from 'framer-motion'
import { Trash, Check, Calendar, PencilSimple, X, Clock } from '@phosphor-icons/react'
import { Task, Priority, Category } from '@/lib/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar as CalendarComponent } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'
import { format, isPast, isToday, isTomorrow } from 'date-fns'

interface TaskCardProps {
  task: Task
  categories: Category[]
  onToggle: () => void
  onDelete: () => void
  onUpdate: (updates: Partial<Task>) => void
}

const HOURS = Array.from({ length: 12 }, (_, i) => (i + 1).toString())
const MINUTES = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0'))

const PRIORITY_CONFIG: Record<Priority, { label: string; className: string }> = {
  high: {
    label: 'High',
    className: 'bg-destructive/15 text-destructive border-destructive/30 hover:bg-destructive/20',
  },
  medium: {
    label: 'Medium',
    className: 'bg-[oklch(0.75_0.15_60)]/15 text-[oklch(0.55_0.15_60)] border-[oklch(0.75_0.15_60)]/30 hover:bg-[oklch(0.75_0.15_60)]/20',
  },
  low: {
    label: 'Low',
    className: 'bg-muted text-muted-foreground border-border hover:bg-muted',
  },
}

export function TaskCard({ task, categories, onToggle, onDelete, onUpdate }: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(task.title)
  const [editPriority, setEditPriority] = useState<Priority>(task.priority)
  const [editCategory, setEditCategory] = useState(task.categoryId)
  const [editDueDate, setEditDueDate] = useState<Date | undefined>(
      task.dueDate ? new Date(task.dueDate) : undefined
  )
  const [editTime, setEditTime] = useState({ hour: '12', minute: '00', period: 'PM' })

  const priorityConfig = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium

  const getDueDateInfo = () => {
    if (!task.dueDate) return null

    const dueDate = new Date(task.dueDate)
    const now = new Date()
    const isOverdue = isPast(dueDate) && !isToday(dueDate) && !task.completed

    // Check if time is set (non-zero) or just check general formatting
    // We'll always show time for better context
    const timeStr = format(dueDate, 'h:mm a')

    let label = `${format(dueDate, 'MMM dd')}, ${timeStr}`
    let className = 'bg-muted text-muted-foreground border-border'

    if (isToday(dueDate)) {
      label = `Today, ${timeStr}`
      className = 'bg-[oklch(0.75_0.15_210)]/15 text-[oklch(0.55_0.15_210)] border-[oklch(0.75_0.15_210)]/30'
    } else if (isTomorrow(dueDate)) {
      label = `Tomorrow, ${timeStr}`
      className = 'bg-[oklch(0.75_0.15_210)]/15 text-[oklch(0.55_0.15_210)] border-[oklch(0.75_0.15_210)]/30'
    } else if (isOverdue) {
      label = `Overdue (${format(dueDate, 'MMM dd')})`
      className = 'bg-destructive/15 text-destructive border-destructive/30'
    }

    return { label, className, isOverdue }
  }

  const dueDateInfo = getDueDateInfo()

  const handleStartEdit = () => {
    setEditTitle(task.title)
    setEditPriority(task.priority)
    setEditCategory(task.categoryId)

    if (task.dueDate) {
      const date = new Date(task.dueDate)
      setEditDueDate(date)
      setEditTime({
        hour: format(date, 'h'),
        minute: format(date, 'mm'),
        period: format(date, 'a') as string,
      })
    } else {
      setEditDueDate(undefined)
      setEditTime({ hour: '12', minute: '00', period: 'PM' })
    }

    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
  }

  const handleSaveEdit = () => {
    if (!editTitle.trim()) return

    let finalDueDate: number | undefined = undefined
    if (editDueDate) {
      const date = new Date(editDueDate)
      let hours = parseInt(editTime.hour)
      if (editTime.period === 'PM' && hours !== 12) hours += 12
      if (editTime.period === 'AM' && hours === 12) hours = 0
      date.setHours(hours, parseInt(editTime.minute))
      finalDueDate = date.getTime()
    }

    onUpdate({
      title: editTitle.trim(),
      priority: editPriority,
      categoryId: editCategory,
      dueDate: finalDueDate,
    })
    setIsEditing(false)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveEdit()
    } else if (e.key === 'Escape') {
      handleCancelEdit()
    }
  }

  if (isEditing) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        >
          <Card className="p-4 border-2 border-accent">
            <div className="space-y-3">
              <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="Task title"
                  className="font-medium"
                  autoFocus
              />
              <div className="flex gap-2 flex-wrap">
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={editPriority} onValueChange={(value) => setEditPriority(value as Priority)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High Priority</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low Priority</SelectItem>
                  </SelectContent>
                </Select>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        className={cn(
                            "w-48 justify-start text-left font-normal",
                            !editDueDate && "text-muted-foreground"
                        )}
                    >
                      <Calendar weight="bold" className="mr-2" size={16} />
                      {editDueDate ? (
                          <span>
                        {format(editDueDate, "MMM dd")}
                            <span className="ml-1 text-muted-foreground">
                          {editTime.hour}:{editTime.minute} {editTime.period}
                        </span>
                      </span>
                      ) : "Due date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                        mode="single"
                        selected={editDueDate}
                        onSelect={setEditDueDate}
                        initialFocus
                        disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                    />
                    {editDueDate && (
                        <div className="p-4 border-t space-y-3">
                          <div className="flex items-center gap-2">
                            <Clock className="text-muted-foreground" size={16} />
                            <span className="text-sm font-medium">Time due</span>
                          </div>
                          <div className="flex gap-1">
                            <Select value={editTime.hour} onValueChange={(v) => setEditTime({...editTime, hour: v})}>
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent position="popper" className="max-h-[200px]">
                                {HOURS.map((h) => (
                                    <SelectItem key={h} value={h}>{h}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <div className="flex items-center text-muted-foreground">:</div>
                            <Select value={editTime.minute} onValueChange={(v) => setEditTime({...editTime, minute: v})}>
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent position="popper" className="max-h-[200px]">
                                {MINUTES.map((m) => (
                                    <SelectItem key={m} value={m}>{m}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select value={editTime.period} onValueChange={(v) => setEditTime({...editTime, period: v})}>
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent position="popper">
                                <SelectItem value="AM">AM</SelectItem>
                                <SelectItem value="PM">PM</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditDueDate(undefined)}
                              className="w-full mt-2"
                          >
                            Clear date
                          </Button>
                        </div>
                    )}
                  </PopoverContent>
                </Popover>
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                    onClick={handleCancelEdit}
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                >
                  <X weight="bold" size={16} />
                  Cancel
                </Button>
                <Button
                    onClick={handleSaveEdit}
                    size="sm"
                    className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
                    disabled={!editTitle.trim()}
                >
                  <Check weight="bold" size={16} />
                  Save
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
    )
  }

  return (
      <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      >
        <Card
            className={cn(
                'p-4 transition-all hover:shadow-md group',
                task.completed && 'opacity-60'
            )}
        >
          <div className="flex items-center gap-4">
            <button
                onClick={onToggle}
                className={cn(
                    'flex items-center justify-center w-6 h-6 rounded-md border-2 transition-all shrink-0',
                    'hover:scale-110 active:scale-95',
                    task.completed
                        ? 'bg-[var(--completion-color)] border-[var(--completion-color)]'
                        : 'border-primary hover:border-primary/70'
                )}
            >
              {task.completed && (
                  <motion.div
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  >
                    <Check weight="bold" size={16} className="text-white" />
                  </motion.div>
              )}
            </button>

            <div className="flex-1 flex flex-col gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <p
                    className={cn(
                        'text-base transition-all',
                        task.completed && 'line-through text-muted-foreground'
                    )}
                >
                  {task.title}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge
                      variant="outline"
                      className={cn(
                          'text-xs font-medium px-2 py-0.5',
                          priorityConfig.className
                      )}
                  >
                    {priorityConfig.label}
                  </Badge>
                  {dueDateInfo && (
                      <Badge
                          variant="outline"
                          className={cn(
                              'text-xs font-medium px-2 py-0.5 gap-1',
                              dueDateInfo.className
                          )}
                      >
                        <Calendar weight="bold" size={12} />
                        {dueDateInfo.label}
                      </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                  onClick={handleStartEdit}
                  variant="ghost"
                  size="icon"
                  className="text-primary hover:text-primary hover:bg-primary/10"
              >
                <PencilSimple weight="bold" size={18} />
              </Button>
              <Button
                  onClick={onDelete}
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash weight="bold" size={18} />
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
  )
}