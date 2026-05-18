'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ROUTES } from '@/lib/routes'
import { prisma } from '@/lib/prisma'

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const fullName = formData.get('fullName') as string

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        role: 'EMPLOYEE',
      }
    }
  })

  if (error) {
    return { error: error.message }
  }

  if (data.user) {
    try {
      await prisma.user.create({
        data: {
          id: data.user.id,
          email: email,
          fullName: fullName,
          role: 'EMPLOYEE',
        }
      })
    } catch (err) {
      console.error('Failed to create prisma user:', err)
      return { error: 'Failed to complete registration profile.' }
    }
  }

  revalidatePath('/', 'layout')
  redirect(ROUTES.dashboard)
}
