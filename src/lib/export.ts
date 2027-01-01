import { DayEntry, Trial, ACTIVITY_CATEGORIES } from '@/types/sleep';
import { formatDuration, calculateDuration } from './storage';
import { toTimeInput as formatTime } from './time';

export const exportToJSON = (entries: DayEntry[], trials: Trial[] = []): string => {
  const exportData = {
    version: '1.1',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    exportedAt: new Date().toISOString(),
    days: entries,
    ...(trials.length ? { trials } : {}),
  };
  return JSON.stringify(exportData, null, 2);
};

export const exportToMarkdown = (entries: DayEntry[]): string => {
  let md = `# Sleep & Alertness Log\n\nExported: ${new Date().toLocaleDateString()}\n\n---\n\n`;

  for (const entry of entries) {
    md += `## ${entry.date}\n\n`;

    if (entry.sleepEpisodes.length > 0) {
      md += `### Sleep\n\n`;
      for (const sleep of entry.sleepEpisodes) {
        const duration = calculateDuration(sleep.startAt, sleep.endAt);
        md += `- **${sleep.type === 'night' ? 'Night sleep' : 'Nap'}**: ${formatTime(sleep.startAt)} - ${formatTime(sleep.endAt)} (${formatDuration(duration)})\n`;
        if (sleep.estimatedSleepMinutes) {
          md += `  - Estimated sleep: ${formatDuration(sleep.estimatedSleepMinutes)}\n`;
        }
        if (sleep.awakeningsCount) {
          md += `  - Awakenings: ${sleep.awakeningsCount}\n`;
        }
        if (sleep.notes) {
          md += `  - Notes: ${sleep.notes}\n`;
        }
      }
      md += '\n';
    }

    if (entry.wakeBlocks.length > 0) {
      md += `### Wake Blocks\n\n`;
      for (const block of entry.wakeBlocks) {
        const duration = calculateDuration(block.startAt, block.endAt);
        const category = ACTIVITY_CATEGORIES.find(c => c.value === block.activityCategory);
        md += `- **${formatTime(block.startAt)} - ${formatTime(block.endAt)}** (${formatDuration(duration)})\n`;
        md += `  - Activity: ${category?.label || block.activityCategory}${block.activityLabel ? ` - ${block.activityLabel}` : ''}\n`;
        md += `  - Alertness: ${block.alertness}/10 | Mental Clarity: ${block.mentalClarity}/10\n`;
        if (block.notes) {
          md += `  - Notes: ${block.notes}\n`;
        }
      }
      md += '\n';
    }

    if (entry.checkIns?.length) {
      md += `### Check-ins\n\n`;
      for (const c of [...entry.checkIns].sort((a, b) => a.at.localeCompare(b.at))) {
        const activity = [ACTIVITY_CATEGORIES.find(a => a.value === c.activityCategory)?.label, c.activityLabel].filter(Boolean).join(' - ');
        md += `- **${formatTime(c.at)}**: Alertness ${c.alertness}/10${c.mentalClarity ? `, mental clarity ${c.mentalClarity}/10` : ''}${activity ? `, ${activity}` : ''}\n`;
        if (c.notes) {
          md += `  - Notes: ${c.notes}\n`;
        }
      }
      md += '\n';
    }

    if (entry.overallDayQuality || entry.energyProfile || entry.peak || entry.dip || entry.freeComment) {
      md += `### Summary\n\n`;
      if (entry.overallDayQuality) {
        md += `- **Day Quality**: ${entry.overallDayQuality}/10\n`;
      }
      if (entry.energyProfile) {
        md += `- **Energy Profile**: ${entry.energyProfile}\n`;
      }
      if (entry.peak) {
        md += `- **Peak**: ${formatTime(entry.peak.startAt)} - ${formatTime(entry.peak.endAt)}${entry.peak.note ? ` (${entry.peak.note})` : ''}\n`;
      }
      if (entry.dip) {
        md += `- **Dip**: ${formatTime(entry.dip.startAt)} - ${formatTime(entry.dip.endAt)}${entry.dip.note ? ` (${entry.dip.note})` : ''}\n`;
      }
      if (entry.freeComment) {
        md += `- **Notes**: ${entry.freeComment}\n`;
      }
    }

    md += '\n---\n\n';
  }

  return md;
};

export const exportToCSV = (entries: DayEntry[]): string => {
  const rows: string[][] = [];
  
  // Header
  rows.push([
    'Date',
    'Type',
    'Start',
    'End',
    'Duration (min)',
    'Activity',
    'Alertness',
    'Mental Clarity',
    'Notes',
  ]);

  for (const entry of entries) {
    for (const sleep of entry.sleepEpisodes) {
      rows.push([
        entry.date,
        sleep.type,
        formatTime(sleep.startAt),
        formatTime(sleep.endAt),
        calculateDuration(sleep.startAt, sleep.endAt).toString(),
        '',
        '',
        '',
        sleep.notes || '',
      ]);
    }

    for (const block of entry.wakeBlocks) {
      rows.push([
        entry.date,
        'wake',
        formatTime(block.startAt),
        formatTime(block.endAt),
        calculateDuration(block.startAt, block.endAt).toString(),
        block.activityCategory,
        block.alertness.toString(),
        block.mentalClarity.toString(),
        block.notes || '',
      ]);
    }

    for (const c of entry.checkIns ?? []) {
      rows.push([
        entry.date, 'check-in', formatTime(c.at), '', '', c.activityCategory ?? '', c.alertness.toString(), c.mentalClarity?.toString() ?? '', c.notes || '',
      ]);
    }
  }

  return rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
};

export const downloadFile = (content: string, filename: string, type: string): void => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
