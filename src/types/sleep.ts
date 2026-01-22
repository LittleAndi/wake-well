export type SleepType = 'night' | 'nap';

export type ActivityCategory = 
  | 'deep_work'
  | 'admin'
  | 'meetings'
  | 'creative'
  | 'learning'
  | 'exercise'
  | 'social'
  | 'chores'
  | 'rest'
  | 'gaming'
  | 'other';

export type EnergyProfile = 'even' | 'spiky';

export interface SleepEpisode {
  id: string;
  dayEntryId: string;
  type: SleepType;
  startAt: string;
  endAt: string;
  timeInBedMinutes?: number;
  estimatedSleepMinutes?: number;
  awakeningsCount?: number;
  notes?: string;
}

export interface WakeBlock {
  id: string;
  dayEntryId: string;
  startAt: string;
  endAt: string;
  activityCategory: ActivityCategory;
  activityLabel?: string;
  alertness: number;
  mentalClarity: number;
  physicalEnergy?: number;
  mood?: number;
  notes?: string;
}

export interface PeakDip {
  startAt: string;
  endAt: string;
  note?: string;
}

export interface DayEntry {
  id: string;
  date: string;
  overallDayQuality?: number;
  energyProfile?: EnergyProfile;
  peak?: PeakDip;
  dip?: PeakDip;
  freeComment?: string;
  sleepEpisodes: SleepEpisode[];
  wakeBlocks: WakeBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  timezone: string;
}

export const ACTIVITY_CATEGORIES: { value: ActivityCategory; label: string; emoji: string }[] = [
  { value: 'deep_work', label: 'Deep Work', emoji: '🎯' },
  { value: 'admin', label: 'Admin', emoji: '📋' },
  { value: 'meetings', label: 'Meetings', emoji: '👥' },
  { value: 'creative', label: 'Creative', emoji: '🎨' },
  { value: 'learning', label: 'Learning', emoji: '📚' },
  { value: 'exercise', label: 'Exercise', emoji: '💪' },
  { value: 'social', label: 'Social', emoji: '🗣️' },
  { value: 'chores', label: 'Chores', emoji: '🏠' },
  { value: 'rest', label: 'Rest', emoji: '☕' },
  { value: 'gaming', label: 'Gaming', emoji: '🎮' },
  { value: 'other', label: 'Other', emoji: '📌' },
];
