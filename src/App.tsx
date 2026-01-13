import { useState, useEffect, useRef, useMemo } from 'react'
import { useKV } from '@/hooks/use-kv'
import { Task, Category, Priority, UserMeta, SessionKeys, DecryptedUserData, EncryptedBlob } from '@/lib/types'
import { encryptData, decryptData } from '@/lib/crypto'
import { clearCurrentUserSession } from '@/lib/storage'
import { Auth } from '@/components/Auth'
import { Plus, Calendar, MagnifyingGlass, Clock, SignOut } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar as CalendarComponent } from '@/components/ui/calendar'
import { TaskCard } from '@/components/TaskCard'
import { CategoryManager } from '@/components/CategoryManager'
import { EmptyState } from '@/components/EmptyState'
import { SearchFilter, FilterOptions } from '@/components/SearchFilter'
import { toast } from 'sonner'
import { format, isToday, isThisWeek, startOfDay } from 'date-fns'
import { cn } from '@/lib/utils'

// --- Constants ---
const DEFAULT_CATEGORIES: Category[] = [
  { id: 'work', name: 'Work', color: 'oklch(0.55 0.12 200)' },
  { id: 'personal', name: 'Personal', color: 'oklch(0.65 0.15 290)' },
  { id: 'shopping', name: 'Shopping', color: 'oklch(0.70 0.15 25)' },
]
const HOURS = Array.from({ length: 12 }, (_, i) => (i + 1).toString())
const MINUTES = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0'))

// --- Sub-component: The Authenticated Task App ---
interface TaskDashboardProps {
  initialData: DecryptedUserData
  onSave: (data: DecryptedUserData) => void
  onLogout: () => void
  username: string
}

function TaskDashboard({ initialData, onSave, onLogout, username }: TaskDashboardProps) {
  // We use local state here, and sync to parent via onSave
  const [tasks, setTasks] = useState<Task[]>(initialData.tasks)
  const [categories, setCategories] = useState<Category[]>(initialData.categories)

  // FIX 1: Track if this is the first render to prevent infinite save loops
  const isFirstRender = useRef(true)

  // Propagate changes to parent for encryption/storage
  useEffect(() => {
    // Skip the initial save on mount, as data matches initialData
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    onSave({ tasks, categories })
  }, [tasks, categories])

  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>((categories || [])[0]?.id || '')
  const [selectedPriority, setSelectedPriority] = useState<Priority>('medium')
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
  const [timeValue, setTimeValue] = useState({ hour: '12', minute: '00', period: 'PM' })
  const [managerOpen, setManagerOpen] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [filters, setFilters] = useState<FilterOptions>({
    priorities: [],
    categories: [],
    completionStatus: 'all',
    dueDateFilter: 'all',
  })

  const safeTasks = tasks
  const safeCategories = categories

  const filteredTasks = useMemo(() => {
    let filtered = [...safeTasks]

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(task =>
          task.title.toLowerCase().includes(query)
      )
    }
    if (filters.priorities.length > 0) {
      filtered = filtered.filter(task => filters.priorities.includes(task.priority))
    }
    if (filters.categories.length > 0) {
      filtered = filtered.filter(task => filters.categories.includes(task.categoryId))
    }
    if (filters.completionStatus !== 'all') {
      filtered = filtered.filter(task =>
          filters.completionStatus === 'completed' ? task.completed : !task.completed
      )
    }
    if (filters.dueDateFilter !== 'all') {
      const now = new Date()
      const todayStart = startOfDay(now)
      filtered = filtered.filter(task => {
        if (!task.dueDate) return false
        const dueDate = new Date(task.dueDate)
        switch (filters.dueDateFilter) {
          case 'overdue': return dueDate < todayStart && !task.completed
          case 'today': return isToday(dueDate)
          case 'week': return isThisWeek(dueDate, { weekStartsOn: 0 })
          default: return true
        }
      })
    }
    return filtered
  }, [safeTasks, searchQuery, filters])

  const addTask = () => {
    if (!newTaskTitle.trim()) {
      toast.error('Please enter a task title')
      return
    }
    if (!selectedCategory) {
      toast.error('Please select a category')
      return
    }
    let finalDueDate: number | undefined = undefined
    if (selectedDate) {
      const date = new Date(selectedDate)
      let hours = parseInt(timeValue.hour)
      if (timeValue.period === 'PM' && hours !== 12) hours += 12
      if (timeValue.period === 'AM' && hours === 12) hours = 0
      date.setHours(hours, parseInt(timeValue.minute))
      finalDueDate = date.getTime()
    }

    const newTask: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: newTaskTitle.trim(),
      completed: false,
      categoryId: selectedCategory,
      createdAt: Date.now(),
      priority: selectedPriority,
      dueDate: finalDueDate,
    }

    setTasks(prev => [...prev, newTask])
    setNewTaskTitle('')
    setSelectedPriority('medium')
    setSelectedDate(undefined)
    setTimeValue({ hour: '12', minute: '00', period: 'PM' })
    toast.success('Task added!')
  }

  const toggleTask = (taskId: string) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t))
  }
  const deleteTask = (taskId: string) => {
    setTasks(prev => prev.filter(t => t.id !== taskId))
    toast.success('Task deleted')
  }
  const updateTask = (taskId: string, updates: Partial<Task>) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...updates } : t))
    toast.success('Task updated')
  }

  // Notification System
  const notifiedTasks = useRef(new Set<string>())
  useEffect(() => {
    const checkUpcomingTasks = () => {
      const now = Date.now()
      const ONE_HOUR = 60 * 60 * 1000
      safeTasks.forEach(task => {
        if (task.completed || !task.dueDate) return
        const timeUntilDue = task.dueDate - now
        if (timeUntilDue > 0 && timeUntilDue <= ONE_HOUR) {
          if (!notifiedTasks.current.has(task.id)) {
            toast(`Task Due Soon: ${task.title}`, {
              description: `Due in ${Math.ceil(timeUntilDue / (60 * 1000))} minutes.`,
              action: { label: 'Mark Complete', onClick: () => toggleTask(task.id) },
            })
            notifiedTasks.current.add(task.id)
          }
        }
      })
    }
    checkUpcomingTasks()
    const intervalId = setInterval(checkUpcomingTasks, 60 * 1000)
    return () => clearInterval(intervalId)
  }, [safeTasks])

  const handleKeyPress = (e: React.KeyboardEvent) => { if (e.key === 'Enter') addTask() }
  const getTasksByCategory = (categoryId: string) => filteredTasks.filter((t) => t.categoryId === categoryId)

  const incompleteTasks = safeTasks.filter(t => !t.completed).length
  const completedTasks = safeTasks.filter(t => t.completed).length
  const filteredCount = filteredTasks.length
  const isFiltering = searchQuery.trim() || filters.priorities.length > 0 || filters.categories.length > 0 || filters.completionStatus !== 'all' || filters.dueDateFilter !== 'all'

  return (
      <div className="min-h-screen bg-background">
        <div className="max-w-5xl mx-auto px-6 py-8 md:px-8 md:py-12">
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">TaskFlow</h1>
                  <span className="bg-primary/10 text-primary text-xs px-2 py-1 rounded-full border border-primary/20">
                  {username}
                </span>
                </div>
                <p className="text-muted-foreground text-sm md:text-base">
                  {incompleteTasks} active · {completedTasks} completed
                  {isFiltering && ` · ${filteredCount} matching`}
                </p>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => setManagerOpen(true)} variant="outline" className="gap-2">
                  <Plus weight="bold" /> Manage Categories
                </Button>
                <Button onClick={onLogout} variant="ghost" className="gap-2 text-muted-foreground">
                  <SignOut weight="bold" /> Logout
                </Button>
              </div>
            </div>

            <div className="space-y-4 mb-6">
              <SearchFilter
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  filters={filters}
                  onFiltersChange={setFilters}
                  availableCategories={safeCategories}
              />
              <div className="flex gap-3 flex-col lg:flex-row">
                <Input
                    id="new-task-input"
                    placeholder="What needs to be done?"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    onKeyPress={handleKeyPress}
                    className="flex-1 h-12 text-base"
                />
                <div className="flex gap-3 flex-col sm:flex-row">
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-full sm:w-44 h-12">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {safeCategories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={selectedPriority} onValueChange={(v) => setSelectedPriority(v as Priority)}>
                    <SelectTrigger className="w-full sm:w-36 h-12">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High Priority</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low Priority</SelectItem>
                    </SelectContent>
                  </Select>

                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full sm:w-52 h-12 justify-start text-left font-normal", !selectedDate && "text-muted-foreground")}>
                        <Calendar weight="bold" className="mr-2" size={18} />
                        {selectedDate ? (
                            <span>{format(selectedDate, "MMM dd")} <span className="text-muted-foreground ml-1">{timeValue.hour}:{timeValue.minute} {timeValue.period}</span></span>
                        ) : "Due date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent mode="single" selected={selectedDate} onSelect={setSelectedDate} initialFocus disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))} />
                      {selectedDate && (
                          <div className="p-4 border-t space-y-3">
                            <div className="flex items-center gap-2">
                              <Clock className="text-muted-foreground" size={16} />
                              <span className="text-sm font-medium">Time due</span>
                            </div>
                            <div className="flex gap-1">
                              <Select value={timeValue.hour} onValueChange={(v) => setTimeValue({...timeValue, hour: v})}>
                                <SelectTrigger className="h-8"><SelectValue placeholder="12" /></SelectTrigger>
                                <SelectContent position="popper" className="max-h-[200px]">{HOURS.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                              </Select>
                              <div className="flex items-center text-muted-foreground">:</div>
                              <Select value={timeValue.minute} onValueChange={(v) => setTimeValue({...timeValue, minute: v})}>
                                <SelectTrigger className="h-8"><SelectValue placeholder="00" /></SelectTrigger>
                                <SelectContent position="popper" className="max-h-[200px]">{MINUTES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                              </Select>
                              <Select value={timeValue.period} onValueChange={(v) => setTimeValue({...timeValue, period: v})}>
                                <SelectTrigger className="h-8"><SelectValue placeholder="PM" /></SelectTrigger>
                                <SelectContent position="popper"><SelectItem value="AM">AM</SelectItem><SelectItem value="PM">PM</SelectItem></SelectContent>
                              </Select>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedDate(undefined); setTimeValue({ hour: '12', minute: '00', period: 'PM' }) }} className="w-full mt-2">Clear date</Button>
                          </div>
                      )}
                    </PopoverContent>
                  </Popover>
                  <Button onClick={addTask} className="h-12 px-6 gap-2 bg-accent text-accent-foreground hover:bg-accent/90">
                    <Plus weight="bold" size={20} /> Add Task
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {safeTasks.length === 0 ? <EmptyState /> : filteredTasks.length === 0 ? (
              <div className="text-center py-16">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4"><MagnifyingGlass size={32} weight="bold" className="text-muted-foreground" /></div>
                <h3 className="text-xl font-semibold mb-2">No tasks found</h3>
                <p className="text-muted-foreground mb-6">Try adjusting your search or filters</p>
                <Button variant="outline" onClick={() => { setSearchQuery(''); setFilters({ priorities: [], categories: [], completionStatus: 'all', dueDateFilter: 'all' }) }}>Clear all filters</Button>
              </div>
          ) : (
              <div className="space-y-8">
                {safeCategories.map((category) => {
                  const categoryTasks = getTasksByCategory(category.id)
                  if (categoryTasks.length === 0) return null
                  return (
                      <div key={category.id}>
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-1 h-6 rounded-full" style={{ backgroundColor: category.color }} />
                          <h2 className="text-xl font-semibold tracking-tight">{category.name}</h2>
                          <span className="text-sm text-muted-foreground">({categoryTasks.length})</span>
                        </div>
                        <div className="space-y-2">
                          {categoryTasks.map((task) => (
                              <TaskCard key={task.id} task={task} categories={safeCategories} onToggle={() => toggleTask(task.id)} onDelete={() => deleteTask(task.id)} onUpdate={(updates) => updateTask(task.id, updates)} />
                          ))}
                        </div>
                      </div>
                  )
                })}
              </div>
          )}
        </div>

        <CategoryManager
            open={managerOpen}
            onOpenChange={setManagerOpen}
            categories={safeCategories}
            onUpdateCategories={setCategories}
            tasks={safeTasks}
            onUpdateTasks={setTasks}
        />
      </div>
  )
}

// --- Main App Component (Orchestrator) ---

function App() {
  const [users, setUsers] = useKV<Record<string, UserMeta>>('users', {})
  const [session, setSession] = useState<{ user: UserMeta, keys: SessionKeys } | null>(null)

  // Store ALL user encrypted data in a single KV entry, keyed by username
  // This avoids the useKV dynamic key bug where changing keys doesn't refetch
  const [allEncryptedData, setAllEncryptedData] = useKV<Record<string, EncryptedBlob>>('allUserData', {})

  const [decryptedData, setDecryptedData] = useState<DecryptedUserData | null>(null)
  const [loading, setLoading] = useState(false)

  // Track which user's data we've loaded to prevent unnecessary re-decryption
  const [loadedForUser, setLoadedForUser] = useState<string | null>(null)

  // Get the current user's encrypted blob from the shared storage
  const encryptedBlob = session && allEncryptedData ? allEncryptedData[session.user.username] : null

  // Decrypt data on login or when data changes
  useEffect(() => {
    async function loadData() {
      if (!session) {
        setDecryptedData(null)
        setLoadedForUser(null)
        return
      }

      const currentUsername = session.user.username

      // Skip if already loaded for this user
      if (loadedForUser === currentUsername && decryptedData) {
        return
      }

      // If no data exists yet for this user, initialize default
      if (!encryptedBlob) {
        setLoadedForUser(currentUsername)
        setDecryptedData({ tasks: [], categories: DEFAULT_CATEGORIES })
        setLoading(false)
        return
      }

      setLoading(true)

      try {
        const data = await decryptData(encryptedBlob, session.keys)

        if (data) {
          setLoadedForUser(currentUsername)
          setDecryptedData(data)
        } else {
          // Decryption failed - data might be corrupted
          console.error('Failed to decrypt data for user:', currentUsername)
          toast.error('Failed to decrypt data. Your data may be corrupted.')
          setLoadedForUser(currentUsername)
          setDecryptedData({ tasks: [], categories: DEFAULT_CATEGORIES })
        }
      } catch (err) {
        console.error('Decryption error:', err)
        toast.error('Decryption error')
        setLoadedForUser(currentUsername)
        setDecryptedData({ tasks: [], categories: DEFAULT_CATEGORIES })
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [session, encryptedBlob])

  // Save handler - update the user's entry in the shared storage
  const handleSave = async (newData: DecryptedUserData) => {
    if (!session) return
    try {
      const blob = await encryptData(newData, session.keys)
      // Update decryptedData immediately so we don't re-decrypt our own save
      setDecryptedData(newData)
      // Update the shared storage with this user's new encrypted data
      setAllEncryptedData(prev => ({
        ...prev,
        [session.user.username]: blob
      }))
    } catch (e) {
      console.error('Failed to save', e)
      toast.error('Failed to save changes')
    }
  }

  const handleRegister = (user: UserMeta, keys: SessionKeys) => {
    // Clear previous user's decrypted data
    setDecryptedData(null)
    setLoadedForUser(null)
    clearCurrentUserSession()
    setUsers(prev => ({ ...prev, [user.username]: user }))
    setSession({ user, keys })
  }

  const handleLogin = (user: UserMeta, keys: SessionKeys) => {
    // Clear previous user's decrypted data
    setDecryptedData(null)
    setLoadedForUser(null)
    clearCurrentUserSession()
    setSession({ user, keys })
  }

  const handleLogout = () => {
    // Clear decrypted data from memory
    setDecryptedData(null)
    setLoadedForUser(null)
    clearCurrentUserSession()
    setSession(null)
  }

  if (!session) {
    return <Auth users={users || {}} onRegister={handleRegister} onLogin={handleLogin} />
  }

  if (loading || !decryptedData) {
    return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
    )
  }

  return (
      <TaskDashboard
          initialData={decryptedData}
          onSave={handleSave}
          username={session.user.username}
          onLogout={handleLogout}
      />
  )
}

export default App