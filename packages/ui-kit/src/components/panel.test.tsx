import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Panel } from './panel';

/** Panel is controlled, so tests drive `collapsed` via a stateful wrapper. */
function CollapsiblePanel(props: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <Panel title="Layers" collapsed={collapsed} onToggleCollapsed={() => setCollapsed((c) => !c)}>
      {props.children}
    </Panel>
  );
}

describe('Panel (design.md §11)', () => {
  it('renders title and children', () => {
    render(
      <Panel title="Layers">
        <p>layer tree</p>
      </Panel>,
    );
    expect(screen.getByText('Layers')).toBeInTheDocument();
    expect(screen.getByText('layer tree')).toBeInTheDocument();
  });

  it('collapse chevron toggles aria-expanded and hides children', async () => {
    const user = userEvent.setup();
    render(
      <CollapsiblePanel>
        <p>layer tree</p>
      </CollapsiblePanel>,
    );
    const toggle = screen.getByRole('button', { name: /Layers/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('layer tree')).not.toBeInTheDocument();
  });

  it('uses ariaLabel for the region when provided', () => {
    render(
      <Panel title="Inspector" ariaLabel="Properties inspector">
        <p>fields</p>
      </Panel>,
    );
    expect(screen.getByRole('region', { name: 'Properties inspector' })).toBeInTheDocument();
  });

  it('onToggleCollapsed is the same button handler', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<Panel title="Layers" onToggleCollapsed={onToggle} />);
    await user.click(screen.getByRole('button', { name: /Layers/ }));
    expect(onToggle).toHaveBeenCalledOnce();
  });
});
