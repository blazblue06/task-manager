import { useState } from 'react'
import { Category, Task } from '@/lib/types'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Trash, PencilSimple } from '@phosphor-icons/react'
import { toast } from 'sonner'

interface CategoryManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  onUpdateCategories: (updater: (current: Category[]) => Category[]) => void
  tasks: Task[]
  onUpdateTasks: (updater: (current: Task[]) => Task[]) => void
}

const CATEGORY_COLORS = [
  'oklch(0.55 0.12 200)',
  'oklch(0.65 0.15 290)',
  'oklch(0.70 0.15 25)',
  'oklch(0.60 0.20 140)',
  'oklch(0.70 0.18 60)',
  'oklch(0.50 0.15 310)',
]

export function CategoryManager({
  open,
  onOpenChange,
  categories,
  onUpdateCategories,
  tasks,
  onUpdateTasks,
}: CategoryManagerProps) {
  const [newCategoryName, setNewCategoryName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const addCategory = () => {
    if (!newCategoryName.trim()) {
      toast.error('Please enter a category name')
      return
    }

    const normalizedName = newCategoryName.trim().toLowerCase()
    const exists = categories.some(
      (cat) => cat.name.toLowerCase() === normalizedName
    )

    if (exists) {
      toast.error('A category with this name already exists')
      return
    }

    const newCategory: Category = {
      id: `cat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: newCategoryName.trim(),
      color: CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length],
    }

    onUpdateCategories((current) => [...current, newCategory])
    setNewCategoryName('')
    toast.success('Category added!')
  }

  const startEditing = (category: Category) => {
    setEditingId(category.id)
    setEditingName(category.name)
  }

  const saveEdit = () => {
    if (!editingName.trim()) {
      toast.error('Please enter a category name')
      return
    }

    const normalizedName = editingName.trim().toLowerCase()
    const exists = categories.some(
      (cat) => cat.id !== editingId && cat.name.toLowerCase() === normalizedName
    )

    if (exists) {
      toast.error('A category with this name already exists')
      return
    }

    onUpdateCategories((current) =>
      current.map((cat) =>
        cat.id === editingId ? { ...cat, name: editingName.trim() } : cat
      )
    )
    setEditingId(null)
    setEditingName('')
    toast.success('Category updated!')
  }

  const deleteCategory = (categoryId: string) => {
    const category = categories.find((cat) => cat.id === categoryId)
    const tasksInCategory = tasks.filter((task) => task.categoryId === categoryId)

    if (tasksInCategory.length > 0) {
      toast.error(`Cannot delete "${category?.name}": it contains ${tasksInCategory.length} task(s). Please move or delete them first.`)
      return
    }

    onUpdateCategories((current) => current.filter((cat) => cat.id !== categoryId))
    toast.success('Category deleted!')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-2xl">Manage Categories</DialogTitle>
          <DialogDescription>
            Add, edit, or remove categories to organize your tasks.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-3">
            <Label htmlFor="new-category">Add New Category</Label>
            <div className="flex gap-2">
              <Input
                id="new-category"
                placeholder="Category name"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addCategory()}
              />
              <Button onClick={addCategory} className="gap-2">
                <Plus weight="bold" />
                Add
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <Label>Your Categories</Label>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No categories yet. Add one above!
                </p>
              ) : (
                categories.map((category) => {
                  const taskCount = tasks.filter(
                    (task) => task.categoryId === category.id
                  ).length

                  return (
                    <div
                      key={category.id}
                      className="flex items-center gap-3 p-3 rounded-lg border bg-card"
                    >
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: category.color }}
                      />
                      {editingId === category.id ? (
                        <>
                          <Input
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && saveEdit()}
                            className="flex-1 h-8"
                            autoFocus
                          />
                          <Button
                            onClick={saveEdit}
                            size="sm"
                            variant="ghost"
                          >
                            Save
                          </Button>
                          <Button
                            onClick={() => setEditingId(null)}
                            size="sm"
                            variant="ghost"
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 font-medium">
                            {category.name}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                          </span>
                          <Button
                            onClick={() => startEditing(category)}
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                          >
                            <PencilSimple weight="bold" size={16} />
                          </Button>
                          <Button
                            onClick={() => deleteCategory(category.id)}
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash weight="bold" size={16} />
                          </Button>
                        </>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
