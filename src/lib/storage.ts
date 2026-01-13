export const STORAGE_KEYS = {
  USERS: 'taskflow_users',
  CURRENT_USER: 'taskflow_current_user',
  USER_DATA_PREFIX: 'taskflow_data_',
} as const

export const clearCurrentUserSession = () => {
  sessionStorage.clear()
}

export const clearAllSessionData = () => {
  sessionStorage.clear()
}

export const getUserDataKey = (username: string) => {
  return `${STORAGE_KEYS.USER_DATA_PREFIX}${username}`
}

