// Messages API
// Reference: https://docs.claude.com/en/api/messages

export const messages = {
  /** POST /v1/messages */
  create: (c, body, signal) => c.request('POST', '/v1/messages', { body,signal }),
  /** POST /v1/messages (SSE) */
  stream: (c, body, signal) => c.stream ('POST', '/v1/messages', { signal, body: { ...body, stream: true } }),
  /** POST /v1/messages/count_tokens */
  countTokens: (c, body)  => c.request('POST', '/v1/messages/count_tokens', { body }),
};
