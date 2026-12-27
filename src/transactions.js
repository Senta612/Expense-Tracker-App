export const homeFilters = ['All', 'Today', 'Yesterday', 'Week', 'Month', 'Year'];

export function yesterdayRange(now) {
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  return { start, end };
}

export function transactionMatcher(query) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return row => {
    if (!terms.length) return true;
    const fields = [row.name, row.amount, row.category, row.paymentMode, row.paymentApp, row.description]
      .filter(value => value != null)
      .map(value => String(value).toLowerCase());
    return terms.every(term => fields.some(field => field.includes(term)));
  };
}

export function previewExpense(balance, original, date, amounts, start, end) {
  const inPeriod = day => day >= start && day <= end;
  let result = balance;
  if (original && inPeriod(new Date(original.date))) {
    result += Number(original.amount);
  }
  amounts.forEach((amount, index) => {
    const day = new Date(date);
    day.setDate(day.getDate() + index);
    if (inPeriod(day)) result -= amount;
  });
  return Number(result.toFixed(2));
}
