const studio = (() => {
  const initial = Object.freeze({ width: 0, size: 0, tone: 'native', ocean: false, paused: false, compact: false });
  function clean(data) {
    const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max ? n : 0;
    return {
      width: integer(data?.width, 600, 1440),
      size: integer(data?.size, 13, 24),
      tone: ['paper','night','mint'].includes(data?.tone) ? data.tone : 'native',
      ocean: data?.ocean === true,
      paused: data?.paused === true,
      compact: data?.compact === true
    };
  }
  return {initial, clean};
})();
