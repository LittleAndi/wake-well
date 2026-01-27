import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SleepForm } from '@/components/SleepForm';
import * as storage from '@/lib/storage';

// Mock the storage module
vi.mock('@/lib/storage', () => ({
  generateId: vi.fn(() => 'test-id-123'),
}));

// Helper to get the timezone offset string
const getTimezoneOffset = (): string => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const sign = offset > 0 ? '-' : '+';
  const hours = String(Math.abs(Math.floor(offset / 60))).padStart(2, '0');
  const minutes = String(Math.abs(offset % 60)).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
};

describe('SleepForm - Sleep Episode Calculations', () => {
  const testDate = '2026-01-27';
  const dayEntryId = 'day-entry-123';
  
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Night sleep crossing midnight', () => {
    it('should calculate 8 hours for bedtime 23:00 → wake 07:00 next day', () => {
      const onSave = vi.fn();
      
      // Render the form
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      // Set bedtime to 23:00
      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      // Set wake time to 07:00
      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      // Click save
      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      // Verify the calculation
      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // 8 hours = 480 minutes
      expect(episode.timeInBedMinutes).toBe(480);
      expect(episode.type).toBe('night');
    });

    it('should calculate 8h 15m for bedtime 22:30 → wake 06:45 next day', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '22:30' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '06:45' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // 8 hours 15 minutes = 495 minutes
      expect(episode.timeInBedMinutes).toBe(495);
    });

    it('should set startAt to previous day for night sleep', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // startAt should be on previous day (2026-01-26) at 23:00
      const startDate = new Date(episode.startAt);
      // Parse local date from ISO string
      const startLocalDate = new Date(episode.startAt.split('T')[0] + 'T00:00:00');
      expect(startLocalDate.getDate()).toBe(26);
      expect(startDate.getHours()).toBe(23);
      expect(startDate.getMinutes()).toBe(0);
      
      // endAt should be on current day (2026-01-27) at 07:00
      const endDate = new Date(episode.endAt);
      const endLocalDate = new Date(episode.endAt.split('T')[0] + 'T00:00:00');
      expect(endLocalDate.getDate()).toBe(27);
      expect(endDate.getHours()).toBe(7);
      expect(endDate.getMinutes()).toBe(0);
    });
  });

  describe('Nap on same day', () => {
    it('should calculate 45 minutes for nap 14:00 → 14:45', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'nap' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '14:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '14:45' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // 45 minutes
      expect(episode.timeInBedMinutes).toBe(45);
      expect(episode.type).toBe('nap');
    });

    it('should keep nap on same day for both startAt and endAt', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'nap' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '14:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '14:45' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // Both should be on the same date
      const startDate = new Date(episode.startAt);
      const endDate = new Date(episode.endAt);
      
      const startLocalDate = new Date(episode.startAt.split('T')[0] + 'T00:00:00');
      const endLocalDate = new Date(episode.endAt.split('T')[0] + 'T00:00:00');
      
      expect(startLocalDate.getDate()).toBe(27);
      expect(startDate.getHours()).toBe(14);
      expect(startDate.getMinutes()).toBe(0);
      
      expect(endLocalDate.getDate()).toBe(27);
      expect(endDate.getHours()).toBe(14);
      expect(endDate.getMinutes()).toBe(45);
    });
  });

  describe('Short night sleep', () => {
    it('should calculate 6 hours for bedtime 01:00 → wake 07:00 same day', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '01:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // 6 hours = 360 minutes
      expect(episode.timeInBedMinutes).toBe(360);
      
      // When bedtime is before wake time (01:00 < 07:00), they're on the same day
      const startDate = new Date(episode.startAt);
      const endDate = new Date(episode.endAt);
      
      const startLocalDate = new Date(episode.startAt.split('T')[0] + 'T00:00:00');
      const endLocalDate = new Date(episode.endAt.split('T')[0] + 'T00:00:00');
      
      expect(startLocalDate.getDate()).toBe(27);
      expect(startDate.getHours()).toBe(1);
      expect(startDate.getMinutes()).toBe(0);
      
      expect(endLocalDate.getDate()).toBe(27);
      expect(endDate.getHours()).toBe(7);
      expect(endDate.getMinutes()).toBe(0);
    });
  });

  describe('Optional fields', () => {
    it('should include estimatedSleepMinutes when provided', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const estimatedInput = container.querySelector('input[id="estimated"]') as HTMLInputElement;
      if (estimatedInput) {
        fireEvent.change(estimatedInput, { target: { value: '7' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      // 7 hours = 420 minutes
      expect(episode.estimatedSleepMinutes).toBe(420);
    });

    it('should include awakeningsCount when provided', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const awakeningsInput = container.querySelector('input[id="awakenings"]') as HTMLInputElement;
      if (awakeningsInput) {
        fireEvent.change(awakeningsInput, { target: { value: '2' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      expect(episode.awakeningsCount).toBe(2);
    });
  });

  describe('Metadata validation', () => {
    it('should use provided dayEntryId', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId="custom-day-entry-id"
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ type: 'night' }}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      expect(episode.dayEntryId).toBe('custom-day-entry-id');
    });

    it('should use mocked generateId for new episodes', () => {
      const onSave = vi.fn();
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
        />
      );

      const bedtimeInput = container.querySelector('input[id="bedtime"]') as HTMLInputElement;
      if (bedtimeInput) {
        fireEvent.change(bedtimeInput, { target: { value: '23:00' } });
      }

      const waketimeInput = container.querySelector('input[id="waketime"]') as HTMLInputElement;
      if (waketimeInput) {
        fireEvent.change(waketimeInput, { target: { value: '07:00' } });
      }

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      expect(episode.id).toBe('test-id-123');
    });

    it('should preserve existing id when editing', () => {
      const onSave = vi.fn();
      const existingId = 'existing-episode-id';
      
      const { container } = render(
        <SleepForm
          dayEntryId={dayEntryId}
          date={testDate}
          onSave={onSave}
          onCancel={() => {}}
          initialData={{ 
            id: existingId,
            type: 'night',
            startAt: '2026-01-26T23:00:00Z',
            endAt: '2026-01-27T07:00:00Z'
          }}
        />
      );

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      expect(onSave).toHaveBeenCalledOnce();
      const episode = onSave.mock.calls[0][0];
      
      expect(episode.id).toBe(existingId);
    });
  });
});
