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

/** How alert someone was at one moment. It has no length, unlike a wake block. */
export interface CheckIn {
  id: string;
  dayEntryId: string;
  at: string;
  alertness: number;
  mentalClarity?: number;
  activityCategory?: ActivityCategory;
  activityLabel?: string;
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
  /** Missing in days saved before version 1.1 */
  checkIns?: CheckIn[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  timezone: string;
}

export const ACTIVITY_CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: 'deep_work', label: 'Deep work' },
  { value: 'admin', label: 'Admin' },
  { value: 'meetings', label: 'Meetings' },
  { value: 'creative', label: 'Creative' },
  { value: 'learning', label: 'Learning' },
  { value: 'exercise', label: 'Exercise' },
  { value: 'social', label: 'Social' },
  { value: 'chores', label: 'Chores' },
  { value: 'rest', label: 'Rest' },
  { value: 'gaming', label: 'Gaming' },
  { value: 'other', label: 'Other' },
];

export type TrialKind = 'bedtime' | 'wake' | 'nap';

/** One change, tried for seven nights. */
export interface Trial {
  id: string;
  kind: TrialKind;
  /** The goal as HH:MM. Not used for naps. */
  time?: string;
  /** The day after the first night */
  startsOn: string;
  /** Set when it was ended, by hand or after the seven nights */
  ended?: { on: string; kept: boolean };
}
