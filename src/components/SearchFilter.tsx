import { useState } from 'react'
import { MagnifyingGlass, Funnel, X } from '@phosphor-icons/react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Priority } from '@/lib/types'

export interface FilterOptions {
  priorities: Priority[]
  categories: string[]
  completionStatus: 'all' | 'active' | 'completed'
  dueDateFilter: 'all' | 'overdue' | 'today' | 'week'
}

interface SearchFilterProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  filters: FilterOptions
  onFiltersChange: (filters: FilterOptions) => void
  availableCategories: { id: string; name: string; color: string }[]
}

export function SearchFilter({
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  availableCategories,
}: SearchFilterProps) {
  const [filterOpen, setFilterOpen] = useState(false)

  const activeFilterCount = 
    filters.priorities.length +
    filters.categories.length +
    (filters.completionStatus !== 'all' ? 1 : 0) +
    (filters.dueDateFilter !== 'all' ? 1 : 0)

  const togglePriority = (priority: Priority) => {
    const newPriorities = filters.priorities.includes(priority)
      ? filters.priorities.filter(p => p !== priority)
      : [...filters.priorities, priority]
    onFiltersChange({ ...filters, priorities: newPriorities })
  }

  const toggleCategory = (categoryId: string) => {
    const newCategories = filters.categories.includes(categoryId)
      ? filters.categories.filter(c => c !== categoryId)
      : [...filters.categories, categoryId]
    onFiltersChange({ ...filters, categories: newCategories })
  }

  const clearFilters = () => {
    onFiltersChange({
      priorities: [],
      categories: [],
      completionStatus: 'all',
      dueDateFilter: 'all',
    })
  }

  const clearSearch = () => {
    onSearchChange('')
  }

  return (
    <div className="flex gap-3 items-center">
      <div className="relative flex-1">
        <MagnifyingGlass
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          size={20}
          weight="bold"
        />
        <Input
          id="search-tasks"
          placeholder="Search tasks..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 pr-10 h-11"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearSearch}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0"
          >
            <X size={16} weight="bold" />
          </Button>
        )}
      </div>

      <Popover open={filterOpen} onOpenChange={setFilterOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="gap-2 h-11 relative">
            <Funnel weight="bold" size={18} />
            Filters
            {activeFilterCount > 0 && (
              <Badge 
                variant="secondary" 
                className="ml-1 px-1.5 py-0 h-5 min-w-5 flex items-center justify-center bg-accent text-accent-foreground"
              >
                {activeFilterCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80" align="end">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Filter Tasks</h3>
              {activeFilterCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="h-8 text-xs"
                >
                  Clear all
                </Button>
              )}
            </div>

            <Separator />

            <div>
              <label className="text-sm font-medium mb-3 block">Priority</label>
              <div className="flex gap-2 flex-wrap">
                <Badge
                  variant={filters.priorities.includes('high') ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => togglePriority('high')}
                  style={
                    filters.priorities.includes('high')
                      ? undefined
                      : { backgroundColor: 'transparent', color: 'inherit' }
                  }
                >
                  High
                </Badge>
                <Badge
                  variant={filters.priorities.includes('medium') ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => togglePriority('medium')}
                  style={
                    filters.priorities.includes('medium')
                      ? undefined
                      : { backgroundColor: 'transparent', color: 'inherit' }
                  }
                >
                  Medium
                </Badge>
                <Badge
                  variant={filters.priorities.includes('low') ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                  onClick={() => togglePriority('low')}
                  style={
                    filters.priorities.includes('low')
                      ? undefined
                      : { backgroundColor: 'transparent', color: 'inherit' }
                  }
                >
                  Low
                </Badge>
              </div>
            </div>

            <Separator />

            <div>
              <label className="text-sm font-medium mb-3 block">Category</label>
              <div className="flex gap-2 flex-wrap">
                {availableCategories.map((category) => (
                  <Badge
                    key={category.id}
                    variant={filters.categories.includes(category.id) ? 'default' : 'outline'}
                    className="cursor-pointer px-3 py-1.5"
                    onClick={() => toggleCategory(category.id)}
                    style={
                      filters.categories.includes(category.id)
                        ? { backgroundColor: category.color, color: 'white' }
                        : undefined
                    }
                  >
                    {category.name}
                  </Badge>
                ))}
              </div>
            </div>

            <Separator />

            <div>
              <label className="text-sm font-medium mb-3 block">Status</label>
              <div className="flex gap-2 flex-wrap">
                <Badge
                  variant={filters.completionStatus === 'all' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, completionStatus: 'all' })}
                >
                  All
                </Badge>
                <Badge
                  variant={filters.completionStatus === 'active' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, completionStatus: 'active' })}
                >
                  Active
                </Badge>
                <Badge
                  variant={filters.completionStatus === 'completed' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, completionStatus: 'completed' })}
                >
                  Completed
                </Badge>
              </div>
            </div>

            <Separator />

            <div>
              <label className="text-sm font-medium mb-3 block">Due Date</label>
              <div className="flex gap-2 flex-wrap">
                <Badge
                  variant={filters.dueDateFilter === 'all' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, dueDateFilter: 'all' })}
                >
                  All
                </Badge>
                <Badge
                  variant={filters.dueDateFilter === 'overdue' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, dueDateFilter: 'overdue' })}
                >
                  Overdue
                </Badge>
                <Badge
                  variant={filters.dueDateFilter === 'today' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, dueDateFilter: 'today' })}
                >
                  Today
                </Badge>
                <Badge
                  variant={filters.dueDateFilter === 'week' ? 'default' : 'outline'}
                  className="cursor-pointer px-3 py-1.5"
                  onClick={() => onFiltersChange({ ...filters, dueDateFilter: 'week' })}
                >
                  This Week
                </Badge>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
