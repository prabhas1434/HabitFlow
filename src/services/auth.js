import { supabase } from './supabase.js'

export async function signUp(email, password) {
  return await supabase.auth.signUp({
    email,
    password
  })
}

export async function signIn(email, password) {
  return await supabase.auth.signInWithPassword({
    email,
    password
  })
}

export async function signOut() {
  return await supabase.auth.signOut()
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return data.user
}