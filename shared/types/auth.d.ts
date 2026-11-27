import type { Role } from '../utils/roles'

declare module '#auth-utils' {
  interface User {
    id: number
    name: string
    email: string
    color: string
    hair: number
    skin: number
    hairStyle: number
    outfit: number
    accessory: number
    pet: number
    petStyle: number
    role: Role
    companyId: number
  }
}

export {}
