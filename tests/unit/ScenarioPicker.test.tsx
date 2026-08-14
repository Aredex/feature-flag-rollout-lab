import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScenarioPicker } from '../../src/ui/components/ScenarioPicker';

describe('ScenarioPicker', () => {
  it('renders one button per fixture and marks the selected one as pressed', () => {
    render(<ScenarioPicker selected="happy-path" onSelect={() => {}} />);
    const happyPath = screen.getByRole('button', { name: 'Caso feliz' });
    expect(happyPath).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Adversarial' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('calls onSelect with the fixture id when clicked', async () => {
    const onSelect = vi.fn();
    render(<ScenarioPicker selected="happy-path" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Límite' }));
    expect(onSelect).toHaveBeenCalledWith('boundary');
  });
});
