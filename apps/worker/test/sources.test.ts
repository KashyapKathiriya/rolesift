import { describe, expect, it } from 'vitest';
import { adapters } from '../src/sources/index.ts';
import { greenhouseBody } from './fixtures.ts';

describe('adapters', () => {
  it('greenhouse: decodes the double-encoded description', () => {
    const [job] = adapters.greenhouse.parse(greenhouseBody);
    expect(job!.descriptionText).toBe('We use TypeScript, React, Node.js and PostgreSQL. 1+ years of experience.');
  });
  it('lever: merges description sections', () => {
    const [job] = adapters.lever.parse([{
      id: 'a', text: 'Engineer', hostedUrl: 'https://jobs.lever.co/x/a', country: 'IN', workplaceType: 'on-site',
      categories: { allLocations: ['Bangalore'] }, descriptionPlain: 'Intro', lists: [{ text: 'You have', content: '<li>React</li>' }],
    }]);
    expect(job).toMatchObject({ workplaceHint: 'onsite', countryHints: ['IN'], applyUrl: 'https://jobs.lever.co/x/a' });
    expect(job!.descriptionText).toContain('You have\n- React');
  });
  it('ashby: drops unlisted jobs and reads salary', () => {
    const jobs = adapters.ashby.parse({ jobs: [
      { title: 'Hidden', jobUrl: 'https://jobs.ashbyhq.com/x/1', isListed: false },
      { title: 'Shown', jobUrl: 'https://jobs.ashbyhq.com/x/2', isRemote: true, location: 'India',
        compensation: { summaryComponents: [{ compensationType: 'Salary', minValue: 10, maxValue: 20, currencyCode: 'USD', interval: '1 YEAR' }] } },
    ] });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ externalId: '2', workplaceHint: 'remote', salary: { min: 10, max: 20 } });
  });
  it('rejects a changed upstream shape and non-http links', () => {
    expect(() => adapters.greenhouse.parse({ results: [] })).toThrow();
    expect(() => adapters.lever.parse([{ id: 'a', text: 'x', hostedUrl: 'javascript:alert(1)' }])).toThrow();
  });
});
