import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MousePointer2 } from 'lucide-react';
import { IconButton } from './icon-button';

describe('IconButton (design.md §6 states, §9 a11y)', () => {
  it('renders with mandatory aria-label', () => {
    render(<IconButton icon={MousePointer2} label="Select tool" />);
    expect(screen.getByRole('button', { name: 'Select tool' })).toBeInTheDocument();
  });

  it('fires onClick when enabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton icon={MousePointer2} label="Select tool" onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: 'Select tool' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not fire onClick when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton icon={MousePointer2} label="Select tool" onClick={onClick} disabled />);
    const btn = screen.getByRole('button', { name: 'Select tool' });
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('exposes aria-pressed for toggles', () => {
    render(<IconButton icon={MousePointer2} label="Grid" pressed />);
    expect(screen.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies active-state accent classes when active', () => {
    render(<IconButton icon={MousePointer2} label="Select tool" active />);
    const btn = screen.getByRole('button', { name: 'Select tool' });
    expect(btn.className).toContain('accent-subtle');
    expect(btn.className).toContain('accent-primary');
  });
});
