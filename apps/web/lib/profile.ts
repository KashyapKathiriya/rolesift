'use client';

import type { Role } from './api';

export interface ProfileForm {
  skills: string[]; roles: Role[]; countries: string[]; cities: string; remote: boolean;
  years: number; exclude: string; minScore: number; reachableOnly: boolean;
}

export const EMPTY_PROFILE: ProfileForm = { skills: [], roles: ['fullstack'], countries: ['IN'], cities: '', remote: true, years: 1, exclude: '', minScore: 45, reachableOnly: true };
const KEY = 'rolesift.profile';

export function readProfile(): ProfileForm {
  try {
    return { ...EMPTY_PROFILE, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return EMPTY_PROFILE; // storage blocked or corrupt
  }
}

export function writeProfile(profile: ProfileForm) {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* not essential */ }
}

export function clearProfile() {
  try { localStorage.removeItem(KEY); } catch { /* not essential */ }
}

const split = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
export const toBody = (f: ProfileForm) => ({
  skills: f.skills, roles: f.roles, countries: f.countries, cities: split(f.cities),
  remote: f.remote, years: f.years, exclude: split(f.exclude),
});
