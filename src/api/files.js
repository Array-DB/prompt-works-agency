// Files API
// Reference: https://docs.claude.com/en/api/files-create
// Note: the Files API requires the beta header `anthropic-beta: files-api-2025-04-14`
// at time of writing. We inject it automatically via `headers`.

const BETA = { 'anthropic-beta': 'files-api-2025-04-14' };

export const files = {
  /** POST /v1/files (multipart) */
  upload:   (c, { file, filename, mime }) =>
    c.upload('/v1/files', { file, filename, mime }),

  /** GET /v1/files */
  list:     (c, query) => c.request('GET', '/v1/files', { query, headers: BETA }),

  /** GET /v1/files/{id} — metadata */
  retrieve: (c, id)    => c.request('GET', `/v1/files/${id}`, { headers: BETA }),

  /** GET /v1/files/{id}/content — raw bytes */
  content:  (c, id)    => c.request('GET', `/v1/files/${id}/content`, { headers: BETA }),

  /** DELETE /v1/files/{id} */
  delete:   (c, id)    => c.request('DELETE', `/v1/files/${id}`, { headers: BETA }),
};
