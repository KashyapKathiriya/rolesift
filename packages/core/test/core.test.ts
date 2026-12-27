import { describe, expect, it } from 'vitest';
import {
  baseTitle, canonicalSkills, classifyRole, excerpt, classifySeniority, eligibility, extractMinYears,
  extractSkills, htmlToText, parsePlace, scoreJob, type MatchInput, type Profile,
} from '../src/index.ts';

const me: Profile = { skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL'], roles: ['fullstack'], countries: ['IN'], cities: [], remote: true, years: 1, exclude: [] };

describe('text and skills', () => {
  it('decodes escaped HTML', () => {
    expect(htmlToText('<p>A &amp; B</p><ul><li>C&#39;s</li></ul>')).toBe("A & B\n\n- C's");
  });
  it('starts the excerpt at the role, not the company pitch', () => {
    const body = `About us\nWe are great.\nWhat you'll do\n${'Build things. '.repeat(40)}`;
    expect(excerpt(body).startsWith("What you'll do")).toBe(true);
    expect(excerpt('No headings here.')).toBe('No headings here.');
    const prose = `We are a great company.\nAs a Backend Engineer at Acme you will ship.\n${'Detail. '.repeat(60)}`;
    expect(excerpt(prose).startsWith('As a Backend Engineer')).toBe(true);
  });
  it('finds skills without false positives from English words', () => {
    expect(extractSkills('We go to market fast and react to feedback. Join the rest of us.')).toEqual([]);
    expect(extractSkills('TypeScript, React, Node.js, Go, and Postgres')).toEqual(['TypeScript', 'Go', 'React', 'Node.js', 'PostgreSQL']);
  });
  it('does not read React Native as React or JavaScript as Java', () => {
    expect(extractSkills('React Native and JavaScript')).toEqual(['JavaScript', 'React Native']);
  });
  it('canonicalises user input', () => {
    expect(canonicalSkills(['nodejs', 'postgres', 'next', 'typescript', 'nonsense'])).toEqual(['Node.js', 'PostgreSQL', 'Next.js', 'TypeScript']);
  });
});

describe('location', () => {
  it('reads cities and countries', () => {
    expect(parsePlace(['Bangalore, IN'], 'unknown')).toMatchObject({ workplace: 'onsite', countries: ['IN'], cities: ['bengaluru'] });
    expect(parsePlace(['Indianapolis, IN'], 'unknown').countries).toEqual(['US']);
  });
  it('knows US states and treats "Distributed" as remote', () => {
    expect(parsePlace(['Bellevue, Washington'], 'unknown').countries).toEqual(['US']);
    expect(parsePlace(['Distributed'], 'unknown').workplace).toBe('remote');
    expect(parsePlace(['Remote - AZ'], 'unknown').countries).toEqual(['US']);
  });
  it.each([
    ['Remote - India', 'yes'], ['Remote, APAC', 'yes'], ['Remote - Anywhere', 'yes'],
    ['Remote - US', 'no'], ['Remote (EMEA)', 'no'], ['Remote', 'unclear'],
    ['San Francisco, CA', 'no'], ['Hybrid - Pune', 'yes'],
  ])('%s is %s for someone in India', (location, expected) => {
    expect(eligibility(parsePlace([location], 'unknown'), me)).toBe(expected);
  });
});

describe('classification', () => {
  it('classifies titles', () => {
    expect(classifyRole('Senior Full-Stack Engineer')).toBe('fullstack');
    expect(classifyRole('Solutions Engineer')).toBe('other');
    expect(classifySeniority('Member of Technical Staff')).toBe('mid');
    expect(classifySeniority('Software Engineer I')).toBe('junior');
    expect(classifyRole('Senior Java Engineer - Distributed Systems')).toBe('software');
    expect(classifyRole('Events Manager, Developer Platform')).toBe('other');
  });
  it('takes the gating experience figure', () => {
    expect(extractMinYears('5+ years of professional experience. 2+ years experience with React.')).toBe(5);
    expect(extractMinYears('We have been around for 12 years.')).toBeNull();
    expect(extractMinYears('1-3 years of experience')).toBe(1);
  });
  it('reads requirements however they are written', () => {
    expect(extractMinYears('3–6 years in backend engineering')).toBe(3);
    expect(extractMinYears('At least five years developing web apps.')).toBe(5);
    expect(extractMinYears('Experience: 3-15yrs')).toBe(3);
    expect(extractMinYears('Over the last 17 years we have grown.')).toBeNull();
  });
  it('keeps engineers on teams named after other departments', () => {
    expect(classifyRole('Full Stack Software Engineer - Codex for Finance')).toBe('fullstack');
    expect(classifyRole('Recruiter, Software Engineering')).toBe('other');
    expect(classifyRole('Area Collection Manager - Lending Collections (Frontend)')).toBe('other');
    expect(classifySeniority('Software Development Engineer 3')).toBe('senior');
  });
  it('strips city suffixes so reposts group together', () => {
    expect(baseTitle('Backend Engineer - Bengaluru')).toBe(baseTitle('Backend Engineer (Remote, India)'));
    expect(baseTitle('Software Engineer - Payments')).toBe('software engineer - payments');
  });
});

describe('scoring', () => {
  const job: MatchInput = {
    title: 'Full Stack Engineer', workplace: 'remote', countries: ['IN'], regions: [], cities: [],
    skills: ['TypeScript', 'React', 'Node.js', 'AWS'], role: 'fullstack', seniority: 'mid', minYears: 1, postedAt: new Date(),
  };
  it('rewards a close fit and explains it', () => {
    const m = scoreJob(job, me)!;
    expect(m.score).toBe(90);
    expect(m.missing).toEqual(['AWS']);
  });
  it('ranks a senior role well below', () => {
    expect(scoreJob({ ...job, seniority: 'senior', minYears: 6 }, me)!.score).toBeLessThanOrEqual(50);
  });
  it('shows parts that add up to the score', () => {
    for (const j of [job, { ...job, minYears: 8 }, { ...job, role: 'data' as const }, { ...job, postedAt: new Date(0) }]) {
      const m = scoreJob(j, me)!;
      expect(Object.values(m.breakdown).reduce((a, b) => a + b, 0)).toBe(m.score);
    }
  });
  it('hides ineligible and excluded jobs', () => {
    expect(scoreJob({ ...job, countries: ['US'] }, me)).toBeNull();
    expect(scoreJob(job, { ...me, exclude: ['stack'] })).toBeNull();
  });
});
