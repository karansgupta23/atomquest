'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getDefaultRouteForRole, ROUTES } from '@/lib/routes'
import { prisma } from '@/lib/prisma'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { data: authData, error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return { error: 'Invalid email or password.' }
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { id: authData.user.id },
        { email: authData.user.email ?? data.email },
      ],
    },
    select: { role: true },
  })

  if (!user) {
    await supabase.auth.signOut()
    return { error: 'No application profile found for this account.' }
  }

  revalidatePath('/', 'layout')
  redirect(getDefaultRouteForRole(user.role))
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  
  revalidatePath('/', 'layout')
  redirect(ROUTES.login)
}
