import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FlagEditor } from '../../src/ui/components/FlagEditor';
import { HAPPY_PATH_FIXTURE } from '../../src/domain/fixtures';

describe('FlagEditor', () => {
  it('renders the kill switch checkbox checked for an enabled flag', () => {
    render(
      <FlagEditor envelopeText={JSON.stringify(HAPPY_PATH_FIXTURE, null, 2)} onChange={() => {}} />,
    );
    expect(screen.getByLabelText(/Flag activo/i)).toBeChecked();
  });

  it('unchecking the kill switch emits an updated envelope with enabled: false', async () => {
    const onChange = vi.fn();
    render(
      <FlagEditor envelopeText={JSON.stringify(HAPPY_PATH_FIXTURE, null, 2)} onChange={onChange} />,
    );
    await userEvent.click(screen.getByLabelText(/Flag activo/i));
    expect(onChange).toHaveBeenCalled();
    const nextText = onChange.mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(nextText) as { payload: { flag: { enabled: boolean } } };
    expect(parsed.payload.flag.enabled).toBe(false);
  });

  it('switching to JSON mode shows a textarea with the raw envelope', async () => {
    const text = JSON.stringify(HAPPY_PATH_FIXTURE, null, 2);
    render(<FlagEditor envelopeText={text} onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'JSON avanzado' }));
    expect(screen.getByLabelText(/Envoltura JSON/i)).toHaveValue(text);
  });
});
