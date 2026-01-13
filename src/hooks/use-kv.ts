import { useState, useEffect, useCallback, useRef } from 'react'

/**
 * A localStorage-based key-value hook that replaces @github/spark's useKV
 * This provides persistent storage that works in any browser environment
 */
export function useKV<T = string>(
  key: string,
  initialValue?: T
): readonly [T | undefined, (newValue: T | ((oldValue?: T) => T)) => void, () => void] {
  const storageKey = `taskflow_kv_${key}`

  // Use a ref to track if this is the first render
  const isInitialized = useRef(false)

  // Initialize state from localStorage
  const [value, setValueState] = useState<T | undefined>(() => {
    if (typeof window === 'undefined') return initialValue

    try {
      const stored = localStorage.getItem(storageKey)
      if (stored !== null) {
        return JSON.parse(stored) as T
      }
    } catch (e) {
      console.error(`Failed to parse localStorage key "${storageKey}":`, e)
    }
    return initialValue
  })

  // Sync to localStorage when value changes (after initialization)
  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true
      return
    }

    if (typeof window === 'undefined') return

    try {
      if (value === undefined) {
        localStorage.removeItem(storageKey)
      } else {
        localStorage.setItem(storageKey, JSON.stringify(value))
      }
    } catch (e) {
      console.error(`Failed to save to localStorage key "${storageKey}":`, e)
    }
  }, [value, storageKey])

  // Listen for storage events from other tabs/windows
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue !== null) {
        try {
          setValueState(JSON.parse(e.newValue) as T)
        } catch (err) {
          console.error(`Failed to parse storage event for key "${storageKey}":`, err)
        }
      } else if (e.key === storageKey && e.newValue === null) {
        setValueState(initialValue)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [storageKey, initialValue])

  // Setter function that supports both value and updater function
  const setValue = useCallback((newValue: T | ((oldValue?: T) => T)) => {
    setValueState(prev => {
      if (typeof newValue === 'function') {
        return (newValue as (oldValue?: T) => T)(prev)
      }
      return newValue
    })
  }, [])

  // Delete function to remove the key
  const deleteValue = useCallback(() => {
    setValueState(undefined)
    try {
      localStorage.removeItem(storageKey)
    } catch (e) {
      console.error(`Failed to remove localStorage key "${storageKey}":`, e)
    }
  }, [storageKey])

  return [value, setValue, deleteValue] as const
}

