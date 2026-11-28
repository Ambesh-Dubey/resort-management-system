// Small helpers used by all pages
export async function api(path, method = 'GET', body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('token') || '') },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export function Badge({ text }) {
  const cls = { confirmed: 'ok', paid: 'ok', cancelled: 'bad', pending: 'wait', unpaid: 'wait' }[text] || '';
  return <span className={'badge ' + cls}>{text}</span>;
}

export const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
