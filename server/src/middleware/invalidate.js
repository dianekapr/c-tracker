// Clears the user's cache after any request that may have changed data. The
// response is held until then, so the next read cannot see the old figures.
export function invalidateOnWrite(cache) {
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const end = res.end.bind(res);
      res.end = (...args) => {
        cache.invalidate(req.user.id).finally(() => end(...args));
        return res;
      };
    }
    next();
  };
}
