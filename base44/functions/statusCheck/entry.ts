import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public status endpoint. Deliberately unauthenticated and read-only: it
// returns only derived component states, never record ids, authors, emails or
// incident text. Maintenance takes priority, then open incidents, then
// operational — and anything it could not read is reported as "unknown"
// rather than as a false all-clear.
// Keep in step with STATUS_COMPONENTS in src/lib/statusPage.js.
const COMPONENTS = [
  'Web app and navigation',
  'Decks and cards',
  'Study modes',
  'Smart review',
  'Live games',
  'Exam practice',
  'Classrooms and groups',
  'Sign in and accounts',
  'Email delivery',
];

// Components as they were named before the list was split out, so an update
// posted against an older name still marks the right components.
const LEGACY_COMPONENTS = {
  'Web app': ['Web app and navigation'],
  'Study and review': ['Study modes', 'Smart review'],
  'Classrooms and groups': ['Classrooms and groups'],
  'Sign in': ['Sign in and accounts'],
  Email: ['Email delivery'],
};

const OPEN_STATUSES = ['investigating', 'identified', 'monitoring'];
const TIMEOUT_MS = 4000;

// An update with no component applies to every component.
function affects(component, name) {
  if (!component) return true;
  if (component === name) return true;
  const mapped = LEGACY_COMPONENTS[component];
  return Array.isArray(mapped) && mapped.includes(name);
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

function asRows(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.items)) return result.items;
  return [];
}

function allUnknown(checkedAt, maintenance) {
  return Response.json({
    ok: false,
    checked_at: checkedAt,
    maintenance,
    overall: 'unknown',
    components: COMPONENTS.map((name) => ({ name, state: 'unknown' })),
  });
}

export default async function (req) {
  const checkedAt = new Date().toISOString();
  try {
    const base44 = createClientFromRequest(req);

    const [maintenanceRes, openRes] = await withTimeout(
      Promise.allSettled([
        base44.asServiceRole.entities.MaintenanceMode.list(undefined, 1),
        base44.asServiceRole.entities.StatusUpdate.filter(
          { published: true, status: { $in: OPEN_STATUSES } },
          '-created_date',
          50,
        ),
      ]),
      TIMEOUT_MS,
    ).catch(() => []);

    const maintenanceOk = maintenanceRes?.status === 'fulfilled';
    const openOk = openRes?.status === 'fulfilled';
    const maintenance = maintenanceOk ? asRows(maintenanceRes.value)[0]?.enabled === true : null;

    // A component's state cannot be determined without both reads.
    if (!maintenanceOk || !openOk) {
      return allUnknown(checkedAt, maintenance);
    }

    const openUpdates = asRows(openRes.value).filter((u) => u.status !== 'resolved');

    const components = COMPONENTS.map((name) => {
      if (maintenance) return { name, state: 'maintenance' };
      const hits = openUpdates.filter((u) => affects(u.component, name));
      if (hits.length) {
        const severe = hits.some((u) => u.severity === 'critical' || u.severity === 'major');
        return { name, state: severe ? 'major' : 'partial' };
      }
      return { name, state: 'operational' };
    });

    let overall = 'operational';
    if (maintenance) overall = 'maintenance';
    else if (components.some((c) => c.state === 'major')) overall = 'major';
    else if (components.some((c) => c.state === 'partial')) overall = 'partial';

    return Response.json({
      ok: true,
      checked_at: checkedAt,
      maintenance,
      overall,
      components,
    });
  } catch (error) {
    console.error('statusCheck: failed —', error?.message || error);
    // Never claim operational when the check itself did not run.
    return allUnknown(checkedAt, null);
  }
}