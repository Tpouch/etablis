import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { uploadImage } from '../../lib/upload-image'
import { ProjectEditor, type ProjectEditorProps } from './project-editor'
import { projectsFixture } from './test-site'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('../../lib/upload-image', () => ({ uploadImage: vi.fn() }))

const [project] = projectsFixture
if (project === undefined) throw new Error('The fixture has no project')
const saved = { error: null, data: project }
const failed = { error: "L'enregistrement a échoué." }

const save = vi.fn<ProjectEditorProps['save']>()
const remove = vi.fn<ProjectEditorProps['remove']>()
const removePhoto = vi.fn<ProjectEditorProps['removePhoto']>()
const renderEditor = (edited: ProjectEditorProps['project'] = project) =>
  render(<ProjectEditor project={edited} save={save} remove={remove} removePhoto={removePhoto} />)

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const alert = async () => (await screen.findByRole('alert')).textContent

beforeEach(() => {
  vi.resetAllMocks()
})

describe('ProjectEditor', () => {
  it('saves the changes, publication included', async () => {
    save.mockResolvedValue(saved)
    const { container } = renderEditor()
    expect(document.activeElement?.textContent).toBe(`Modifier ${project.title}`)

    await userEvent.type(field('Titre'), ' massif')
    await userEvent.click(screen.getByRole('switch', { name: /Publiée sur le site/ }))
    await click('Enregistrer')

    expect(await screen.findByText('Réalisation enregistrée')).toBeTruthy()
    const { title, category, city, year, description } = project
    expect(save).toHaveBeenCalledWith({
      title: `${title} massif`,
      category,
      city,
      year,
      description,
      published: true,
    })
    expect((await axe(container)).violations).toEqual([])
  })

  it('starts a new project as a draft, without photos yet', async () => {
    save.mockResolvedValue(saved)
    renderEditor(null)

    expect(screen.queryByText(/^Photos/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull()
    await userEvent.type(field('Titre'), 'Bibliothèque')
    await userEvent.type(field('Catégorie'), 'Agencement')
    await userEvent.type(field('Commune'), 'Annecy')
    await click('Enregistrer')

    expect(save.mock.lastCall?.[0]).toMatchObject({ title: 'Bibliothèque', published: false })
  })

  it.each([
    ['Titre', ''],
    ['Année', 'hier'],
  ])('sends nothing when the field %s is invalid', async (name, value) => {
    renderEditor()

    await userEvent.clear(field(name))
    if (value !== '') await userEvent.type(field(name), value)
    await click('Enregistrer')

    expect(save).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(field(name))
  })

  it('keeps the draft when the save fails', async () => {
    save.mockResolvedValue(failed)
    renderEditor()

    await userEvent.type(field('Titre'), ' massif')
    await click('Enregistrer')

    expect(await alert()).toBe(failed.error)
    expect(field('Titre').value).toBe(`${project.title} massif`)
  })

  it('deletes only once confirmed', async () => {
    remove.mockResolvedValue(failed)
    const { container } = renderEditor()

    await click('Supprimer')
    expect(document.activeElement?.textContent).toContain('Supprimer cette réalisation')
    expect((await axe(container)).violations).toEqual([])
    await click('Garder')
    expect(remove).not.toHaveBeenCalled()

    await click('Supprimer')
    await click('Supprimer définitivement')
    expect(remove).toHaveBeenCalledTimes(1)
    expect(await alert()).toBe(failed.error)
  })
})

describe('the photos of a project', () => {
  const photo = new File(['photo'], 'apres.jpg', { type: 'image/jpeg' })

  it('are sent as soon as they are picked, with their role', async () => {
    vi.mocked(uploadImage).mockResolvedValue(null)
    renderEditor()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Rôle/ }), 'Après')
    await userEvent.upload(screen.getByLabelText('Ajouter une photo'), photo)

    expect(await screen.findByText('Photo ajoutée')).toBeTruthy()
    const [path, name, file, , fields] = vi.mocked(uploadImage).mock.lastCall ?? []
    expect([path, name, file, fields]).toEqual([
      `/api/app/projects/${project.id}/photos`,
      'photo',
      photo,
      { role: 'after' },
    ])
    expect(refresh).toHaveBeenCalled()
  })

  it('say why one was refused', async () => {
    vi.mocked(uploadImage).mockResolvedValue('Trop lourde.')
    renderEditor()

    await userEvent.upload(screen.getByLabelText('Ajouter une photo'), photo)

    expect(await alert()).toBe('Trop lourde.')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('can be deleted', async () => {
    removePhoto.mockResolvedValue(saved)
    renderEditor()

    await click('Supprimer la photo 1')

    expect(await screen.findByText('Photo supprimée')).toBeTruthy()
    expect(removePhoto).toHaveBeenCalledWith(project.photos[0]?.id)
    expect(document.activeElement?.textContent).toMatch(/^Photos/)
  })
})
