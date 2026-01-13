import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardContent, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { UserMeta, SessionKeys } from '@/lib/types'
import { generateSalt, deriveKeys, hashPassword } from '@/lib/crypto'
import { clearCurrentUserSession } from '@/lib/storage'
import { LockKey, UserPlus, SignIn } from '@phosphor-icons/react'

interface AuthProps {
    users: Record<string, UserMeta>
    onRegister: (user: UserMeta, keys: SessionKeys) => void
    onLogin: (user: UserMeta, keys: SessionKeys) => void
}

export function Auth({ users, onRegister, onLogin }: AuthProps) {
    const [isRegistering, setIsRegistering] = useState(false)
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!username || !password) {
            toast.error('Please fill in all fields')
            return
        }

        setLoading(true)

        // Clear any previous session data before authenticating
        clearCurrentUserSession()

        try {
            if (isRegistering) {
                // Handle case where users might be undefined or null
                if (users && users[username]) {
                    toast.error('Username already exists')
                    setLoading(false)
                    return
                }

                const salt = generateSalt()
                const keys = await deriveKeys(password, salt)
                const passwordHash = await hashPassword(password, salt)

                const newUser: UserMeta = { username, salt, passwordHash }
                onRegister(newUser, keys)
                toast.success('Account created!')
            } else {
                // Handle case where users might be undefined or null
                const user = users ? users[username] : undefined
                if (!user) {
                    toast.error('User not found')
                    setLoading(false)
                    return
                }

                const computedHash = await hashPassword(password, user.salt)
                if (computedHash !== user.passwordHash) {
                    toast.error('Invalid password')
                    setLoading(false)
                    return
                }

                const keys = await deriveKeys(password, user.salt)
                onLogin(user, keys)
                toast.success('Welcome back!')
            }
        } catch (err) {
            console.error('Authentication error:', err)
            toast.error('Authentication failed: ' + (err instanceof Error ? err.message : 'Unknown error'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
            <Card className="w-full max-w-md shadow-lg">
                <CardHeader className="space-y-1">
                    <div className="flex justify-center mb-4">
                        <div className="p-3 rounded-full bg-primary/10 text-primary">
                            <LockKey size={32} weight="duotone" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl text-center">
                        {isRegistering ? 'Create Secure Vault' : 'Unlock TaskFlow'}
                    </CardTitle>
                    <CardDescription className="text-center">
                        {isRegistering
                            ? 'Your data will be encrypted with your password.'
                            : 'Enter your credentials to decrypt your tasks.'}
                    </CardDescription>
                </CardHeader>
                <form onSubmit={handleSubmit}>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="username">Username</Label>
                            <Input
                                id="username"
                                placeholder="johndoe"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                disabled={loading}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                disabled={loading}
                            />
                        </div>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-4">
                        <Button className="w-full" type="submit" disabled={loading}>
                            {loading ? 'Processing...' : isRegistering ? (
                                <span className="flex items-center gap-2"><UserPlus /> Create Account</span>
                            ) : (
                                <span className="flex items-center gap-2"><SignIn /> Sign In</span>
                            )}
                        </Button>
                        <Button
                            variant="link"
                            type="button"
                            className="w-full"
                            onClick={() => setIsRegistering(!isRegistering)}
                        >
                            {isRegistering
                                ? 'Already have an account? Sign in'
                                : "Don't have an account? Sign up"}
                        </Button>
                    </CardFooter>
                </form>
            </Card>
        </div>
    )
}