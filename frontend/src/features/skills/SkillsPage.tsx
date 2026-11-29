import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { skillsApi } from '@/api/endpoints'
import { keys, useSkills } from '@/api/queries'
import type { Skill } from '@/api/types'
import { Button, Card, ErrorNotice, PageHeader, Spinner, TextArea, TextField } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import { saveText } from '@/lib/download'
import shared from '../shared.module.css'

/** Routines every orb can follow. Orbs read them with the use_skill tool. */
export function SkillsPage() {
  const { t } = useTranslation()
  const skills = useSkills()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: keys.skills })
  const [editing, setEditing] = useState<Skill | null>(null)

  const importFile = useMutation({
    mutationFn: async (file: File) => skillsApi.import(await file.text()),
    onSuccess: () => void refresh(),
  })

  return (
    <>
      <PageHeader title={t('nav.skills.label')} subtitle={t('skills.subtitle')} />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <Card>
          {skills.isPending && <Spinner />}
          <ErrorNotice error={skills.error} />
          {skills.data?.length === 0 && <p className={shared.muted}>{t('skills.empty')}</p>}
          <ul className={shared.list} aria-label={t('nav.skills.label')}>
            {skills.data?.map((s) => (
              <SkillRow key={s.id} skill={s} onEdit={() => setEditing(s)} onChange={refresh} />
            ))}
          </ul>
        </Card>

        <SkillForm
          key={editing?.id ?? 'new'}
          skill={editing}
          onDone={() => {
            setEditing(null)
            void refresh()
          }}
        />

        <Card>
          <div className={shared.stack}>
            <h2>{t('skills.import')}</h2>
            <label className={shared.muted}>
              {t('skills.importHint')}{' '}
              <input
                type="file"
                aria-label={t('skills.file')}
                accept=".md,.markdown,text/markdown"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) importFile.mutate(file)
                  e.target.value = ''
                }}
              />
            </label>
            {importFile.isSuccess && (
              <p className={shared.muted}>{t('skills.imported', { name: importFile.data.name })}</p>
            )}
            <ErrorNotice error={importFile.error} />
          </div>
        </Card>
      </div>
    </>
  )
}

function SkillRow({ skill, onEdit, onChange }: { skill: Skill; onEdit: () => void; onChange: () => void }) {
  const { t } = useTranslation()
  const remove = useMutation({ mutationFn: () => skillsApi.remove(skill.id), onSuccess: onChange })
  const download = useMutation({
    mutationFn: () => skillsApi.export(skill.id),
    onSuccess: (text) => saveText(`${skill.name}.SKILL.md`, text, 'text/markdown'),
  })
  return (
    <li className={shared.row}>
      <span className={shared.rowText}>
        <strong className="mono">{skill.name}</strong>
        <span className={shared.muted}>{skill.description}</span>
        <ErrorNotice error={remove.error ?? download.error} />
      </span>
      <Button small onClick={onEdit}>
        {t('common.edit')}
      </Button>
      <Button small variant="ghost" onClick={() => download.mutate()} disabled={download.isPending}>
        {t('skills.export')}
      </Button>
      <Button
        small
        variant="ghost"
        aria-label={t('skills.delete', { name: skill.name })}
        onClick={() => remove.mutate()}
      >
        <Icon name="trash" />
      </Button>
    </li>
  )
}

function SkillForm({ skill, onDone }: { skill: Skill | null; onDone: () => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState(skill?.name ?? '')
  const [description, setDescription] = useState(skill?.description ?? '')
  const [instructions, setInstructions] = useState(skill?.instructions ?? '')

  const save = useMutation({
    mutationFn: () => {
      const body = { name, description, instructions }
      return skill ? skillsApi.update(skill.id, body) : skillsApi.create(body)
    },
    onSuccess: () => {
      setName('')
      setDescription('')
      setInstructions('')
      onDone()
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <Card>
      <form
        className={shared.stack}
        onSubmit={submit}
        aria-label={skill ? t('skills.editLabel', { name: skill.name }) : t('skills.new')}
      >
        <h2>{skill ? t('skills.editLabel', { name: skill.name }) : t('skills.new')}</h2>
        <TextField
          label={t('common.name')}
          required
          value={name}
          placeholder="weekly-review"
          hint={t('skills.nameHint')}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label={t('skills.when')}
          required
          value={description}
          placeholder={t('skills.whenPlaceholder')}
          onChange={(e) => setDescription(e.target.value)}
        />
        <TextArea
          label={t('skills.steps')}
          required
          rows={8}
          value={instructions}
          placeholder={t('skills.stepsPlaceholder')}
          onChange={(e) => setInstructions(e.target.value)}
        />
        <ErrorNotice error={save.error} />
        <div className={shared.actions}>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {skill ? t('skills.save') : t('skills.add')}
          </Button>
          {skill && (
            <Button variant="ghost" onClick={onDone}>
              {t('common.cancel')}
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}
