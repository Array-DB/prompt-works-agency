// Reject DNS-rebinding hosts and cross-origin browser requests before routing.
export function localHttpAllowed(req, port) {
  const host = `127.0.0.1:${port}`;
  return req.socket.remoteAddress === '127.0.0.1' &&
    req.headers.host === host &&
    (req.headers.origin === undefined || req.headers.origin === `http://${host}`) &&
    !['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
}
