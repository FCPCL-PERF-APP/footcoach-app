// @vitest-environment jsdom
import { it, expect, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const envoi = vi.hoisted(() => vi.fn())
vi.mock('../lib/supabase', () => ({ supabase: { auth: { resetPasswordForEmail: envoi } } }))
import SetPasswordPage from './SetPasswordPage'

async function ouvrirEtEnvoyer(email) {
  window.history.pushState({}, '', '/set-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
  const el = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(el).render(<MemoryRouter><SetPasswordPage /></MemoryRouter>))
  const champ = el.querySelector('input[type=email]')
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(champ, email)
    champ.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => el.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  return el
}

it('lien expiré : le joueur redemande un lien lui-même', async () => {
  envoi.mockResolvedValue({ error: null })
  const el = await ouvrirEtEnvoyer('Joueur@Exemple.fr')
  expect(envoi).toHaveBeenCalledWith('joueur@exemple.fr', { redirectTo: `${window.location.origin}/set-password` })
  expect(el.textContent).toContain("C'est envoyé")
  expect(el.textContent).not.toContain('Email link')
})

it("trop de demandes : le message l'explique et le formulaire reste", async () => {
  envoi.mockResolvedValue({ error: { status: 429 } })
  const el = await ouvrirEtEnvoyer('a@b.fr')
  expect(el.textContent).toContain('Trop de demandes')
  expect(el.querySelector('input[type=email]')).not.toBeNull()
})
