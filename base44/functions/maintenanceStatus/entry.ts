import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// Public status endpoint for external uptime monitors.
// Deliberately unauthenticated: it only republishes the maintenance banner text
// that the maintenance page already shows every visitor, and exposes nothing
// else from the record (no id, no created_by, no other fields).
function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const found = await base44.asServiceRole.entities.MaintenanceMode.list(undefined, 1);
    const rows = Array.isArray(found) ? found : (found?.items || []);
    const record = rows[0] || null;

    return Response.json({
      enabled: record?.enabled === true,
      message: text(record?.message, 500),
      estimated_return: text(record?.estimated_return, 200),
      updated_date: typeof record?.updated_date === 'string' && record.updated_date ? record.updated_date : null,
    });
  } catch (error) {
    console.error('maintenanceStatus: read failed —', error?.message || error);
    // A monitoring call must never alert on a backend hiccup.
    return Response.json({ enabled: false, error: 'unavailable' });
  }
}