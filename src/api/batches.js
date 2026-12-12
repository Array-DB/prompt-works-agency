// Message Batches API
// Reference: https://docs.claude.com/en/api/creating-message-batches

export const batches = {
  /** POST /v1/messages/batches */
  create:   (c, body)        => c.request('POST',   '/v1/messages/batches', { body }),
  /** GET  /v1/messages/batches/{id} */
  retrieve: (c, id)          => c.request('GET',    `/v1/messages/batches/${id}`),
  /** GET  /v1/messages/batches */
  list:     (c, query)       => c.request('GET',    '/v1/messages/batches', { query }),
  /** GET  /v1/messages/batches/{id}/results  (JSONL) */
  results:  (c, id)          => c.request('GET',    `/v1/messages/batches/${id}/results`),
  /** POST /v1/messages/batches/{id}/cancel */
  cancel:   (c, id)          => c.request('POST',   `/v1/messages/batches/${id}/cancel`),
  /** DELETE /v1/messages/batches/{id} */
  delete:   (c, id)          => c.request('DELETE', `/v1/messages/batches/${id}`),
};
