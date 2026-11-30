import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePopover } from './usePopover'

function Menu() {
  const popover = usePopover()
  return (
    <div>
      <div ref={popover.ref}>
        <button type="button" aria-haspopup="menu" aria-expanded={popover.open} onClick={popover.toggle}>
          Options
        </button>
        {popover.open && (
          <div role="menu" aria-label="Options">
            <button type="button" role="menuitem" onClick={popover.close}>
              Rename
            </button>
            <button type="button" role="menuitem" disabled>
              Archive
            </button>
            <button type="button" role="menuitem" onClick={popover.close}>
              Delete
            </button>
          </div>
        )}
      </div>
      <button type="button">Elsewhere</button>
    </div>
  )
}

describe('usePopover', () => {
  it('moves focus into the menu and lets arrow keys walk the items', async () => {
    const user = userEvent.setup()
    render(<Menu />)

    await user.click(screen.getByRole('button', { name: 'Options' }))
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus()

    // Disabled items are skipped, and the list wraps around.
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus()
  })

  it('gives focus back to the trigger on Escape and after choosing an item', async () => {
    const user = userEvent.setup()
    render(<Menu />)
    const trigger = screen.getByRole('button', { name: 'Options' })

    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('leaves focus alone when people click somewhere else', async () => {
    const user = userEvent.setup()
    render(<Menu />)

    await user.click(screen.getByRole('button', { name: 'Options' }))
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })
})
