// Admin API
// Reference: https://docs.claude.com/en/api/administration-api
// All endpoints below REQUIRE an admin key (sk-ant-admin…).

const ADMIN = { admin: true };

export const admin = {
  // ─── Organization ─────────────────────────────────────────────────────────
  me: (c) => c.request('GET', '/v1/organizations/me', ADMIN),

  // ─── Organization Members ────────────────────────────────────────────────
  members: {
    list:     (c, q)        => c.request('GET',    '/v1/organizations/users',              { ...ADMIN, query: q }),
    retrieve: (c, userId)   => c.request('GET',   `/v1/organizations/users/${userId}`,     ADMIN),
    update:   (c, userId, body) => c.request('POST', `/v1/organizations/users/${userId}`,  { ...ADMIN, body }),
    remove:   (c, userId)   => c.request('DELETE',`/v1/organizations/users/${userId}`,     ADMIN),
  },

  // ─── Organization Invites ────────────────────────────────────────────────
  invites: {
    create:   (c, body)     => c.request('POST',   '/v1/organizations/invites',            { ...ADMIN, body }),
    list:     (c, q)        => c.request('GET',    '/v1/organizations/invites',            { ...ADMIN, query: q }),
    retrieve: (c, id)       => c.request('GET',   `/v1/organizations/invites/${id}`,       ADMIN),
    delete:   (c, id)       => c.request('DELETE',`/v1/organizations/invites/${id}`,       ADMIN),
  },

  // ─── Workspaces ──────────────────────────────────────────────────────────
  workspaces: {
    create:   (c, body)     => c.request('POST',   '/v1/organizations/workspaces',         { ...ADMIN, body }),
    list:     (c, q)        => c.request('GET',    '/v1/organizations/workspaces',         { ...ADMIN, query: q }),
    retrieve: (c, id)       => c.request('GET',   `/v1/organizations/workspaces/${id}`,    ADMIN),
    update:   (c, id, body) => c.request('POST',  `/v1/organizations/workspaces/${id}`,    { ...ADMIN, body }),
    archive:  (c, id)       => c.request('POST',  `/v1/organizations/workspaces/${id}/archive`, ADMIN),
  },

  // ─── Workspace Members ───────────────────────────────────────────────────
  workspaceMembers: {
    list:     (c, wsId, q)                 => c.request('GET',    `/v1/organizations/workspaces/${wsId}/members`,              { ...ADMIN, query: q }),
    retrieve: (c, wsId, userId)            => c.request('GET',    `/v1/organizations/workspaces/${wsId}/members/${userId}`,    ADMIN),
    add:      (c, wsId, body)              => c.request('POST',   `/v1/organizations/workspaces/${wsId}/members`,              { ...ADMIN, body }),
    update:   (c, wsId, userId, body)      => c.request('POST',   `/v1/organizations/workspaces/${wsId}/members/${userId}`,    { ...ADMIN, body }),
    remove:   (c, wsId, userId)            => c.request('DELETE', `/v1/organizations/workspaces/${wsId}/members/${userId}`,    ADMIN),
  },

  // ─── API Keys ────────────────────────────────────────────────────────────
  apiKeys: {
    list:     (c, q)        => c.request('GET',    '/v1/organizations/api_keys',           { ...ADMIN, query: q }),
    retrieve: (c, id)       => c.request('GET',   `/v1/organizations/api_keys/${id}`,      ADMIN),
    update:   (c, id, body) => c.request('POST',  `/v1/organizations/api_keys/${id}`,      { ...ADMIN, body }),
  },

  // ─── Usage & Cost reports ───────────────────────────────────────────────
  usage: (c, q) => c.request('GET', '/v1/organizations/usage_report/messages',             { ...ADMIN, query: q }),
  cost:  (c, q) => c.request('GET', '/v1/organizations/cost_report',                       { ...ADMIN, query: q }),
};
