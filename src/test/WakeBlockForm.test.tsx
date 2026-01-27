import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WakeBlockForm } from '@/components/WakeBlockForm';
import * as storage from '@/lib/storage';

// Mock the storage module
vi.mock('@/lib/storage', () => ({
  generateId: vi.fn(() => 'test-block-id-123'),
}));

describe('WakeBlockForm - Wake Block Calculations', () => {
  const testDate = '2026-01-27';
  const dayEntryId = 'day-entry-123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Same-day wake blocks', () => {
    it('should calculate 3 hours for 09:00 → 12:00', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      // 3 hours = 180 minutes
      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      expect(durationMinutes).toBe(180);
    });

    it('should calculate 1 hour 45 min for 14:00 → 15:45', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '14:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '15:45' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      // 1 hour 45 minutes = 105 minutes
      expect(durationMinutes).toBe(105);
    });

    it('should keep both on same date when times are on same day', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '10:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '11:30' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startLocalDate = new Date(block.startAt.split('T')[0] + 'T00:00:00');
      const endLocalDate = new Date(block.endAt.split('T')[0] + 'T00:00:00');

      expect(startLocalDate.getDate()).toBe(27);
      expect(endLocalDate.getDate()).toBe(27);
    });
  });

  describe('Wake blocks crossing midnight', () => {
    it('should calculate 2 hours for 23:00 → 01:00 next day', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '23:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '01:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      // 2 hours = 120 minutes
      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      expect(durationMinutes).toBe(120);
    });

    it('should calculate 4 hours 30 min for 22:30 → 03:00 next day', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '22:30' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '03:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      // 4 hours 30 minutes = 270 minutes
      expect(durationMinutes).toBe(270);
    });

    it('should set endAt to next day when crossing midnight', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '23:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '01:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startLocalDate = new Date(block.startAt.split('T')[0] + 'T00:00:00');
      const endLocalDate = new Date(block.endAt.split('T')[0] + 'T00:00:00');

      // startAt should be on current date (2026-01-27)
      expect(startLocalDate.getDate()).toBe(27);

      // endAt should be on next date (2026-01-28)
      expect(endLocalDate.getDate()).toBe(28);
    });

    it('should calculate 6 hours for 20:00 → 02:00 next day', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '20:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '02:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      // 6 hours = 360 minutes
      expect(durationMinutes).toBe(360);
    });
  });

  describe('Activity category and ratings', () => {
    it('should set activity category', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      // Click on 'meetings' category button
      const buttons = screen.getAllByRole('button');
      const meetingsButton = buttons.find((btn) => btn.textContent.includes('👥'));
      if (meetingsButton) {
        fireEvent.click(meetingsButton);
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      expect(block.activityCategory).toBe('meetings');
    });

    it('should set alertness and mental clarity ratings', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      // Default values should be 5
      expect(block.alertness).toBe(5);
      expect(block.mentalClarity).toBe(5);
    });

    it('should include activity label when provided', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      const labelInput = container.querySelector('input[id="activity-label"]') as HTMLInputElement;
      if (labelInput) {
        fireEvent.change(labelInput, { target: { value: 'Deep work session' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      expect(block.activityLabel).toBe('Deep work session');
    });
  });

  describe('Metadata and edge cases', () => {
    it('should use provided dayEntryId', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId="custom-day-id"
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      expect(block.dayEntryId).toBe('custom-day-id');
    });

    it('should use mocked generateId for new blocks', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '09:00' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '12:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      expect(block.id).toBe('test-block-id-123');
    });

    it('should preserve existing id when editing', () => {
      const onSave = vi.fn();
      const existingId = 'existing-block-id';

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{
            id: existingId,
            startAt: '2026-01-27T09:00:00Z',
            endAt: '2026-01-27T12:00:00Z',
            activityCategory: 'deep_work',
            alertness: 8,
            mentalClarity: 7,
          }}
        />
      );

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      expect(block.id).toBe(existingId);
    });

    it('should calculate 23 hours 30 min for 00:30 → 00:00 next day', () => {
      const onSave = vi.fn();

      const { container } = render(
        <WakeBlockForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const startInput = container.querySelector('input[id="block-start"]') as HTMLInputElement;
      if (startInput) {
        fireEvent.change(startInput, { target: { value: '00:30' } });
      }

      const endInput = container.querySelector('input[id="block-end"]') as HTMLInputElement;
      if (endInput) {
        fireEvent.change(endInput, { target: { value: '00:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const block = onSave.mock.calls[0][0];

      const startDate = new Date(block.startAt);
      const endDate = new Date(block.endAt);
      const durationMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      // 23 hours 30 minutes = 1410 minutes
      expect(durationMinutes).toBe(1410);
    });
  });
});
