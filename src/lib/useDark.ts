import { isNight } from './log';
import { useLog, useNow } from './store';

/** True at night and while asleep, when the screen must not light up the room. */
export const useDark = (): boolean => {
  const night = isNight(useNow());
  return !!useLog().activeSleep || night;
};
