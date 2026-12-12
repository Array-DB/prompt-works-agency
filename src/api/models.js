// Models API
// Reference: https://docs.claude.com/en/api/models-list

export const models = {
  /** GET /v1/models */
  list:     (c, query) => c.request('GET', '/v1/models', { query }),
  /** GET /v1/models/{id} */
  retrieve: (c, id)    => c.request('GET', `/v1/models/${id}`),
};
