// "Today" as a calendar date where the collector lives.
export const todayIn = (timeZone) => () =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
