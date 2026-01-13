export type Priority = 'high' | 'medium' | 'low'

export interface Task {
  id: string
  title: string
  completed: boolean
  categoryId: string
  createdAt: number
  priority: Priority
  dueDate?: number
}

export interface Category {
  id: string
  name: string
  color: string
}

// --- Auth & Security Types ---

export interface UserMeta {
  username: string
  salt: string // Random value to randomize password hashing
  passwordHash: string // For verifying login
}

export interface EncryptedBlob {
  iv: string // Initialization Vector
  content: string // Encrypted data
  signature: string // HMAC signature for verification
}

export interface DecryptedUserData {
  tasks: Task[]
  categories: Category[]
}

export interface SessionKeys {
  encKey: CryptoKey // For encrypting data
  hmacKey: CryptoKey // For signing data
}