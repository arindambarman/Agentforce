"""SAMPLE AUDIT ON FICTIONAL DATA. Hand-made SVG charts (matplotlib not installed). Run: python3 -I make_charts.py"""
import os
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', '..', 'data'); OUT = os.path.join(HERE, '..', 'charts')
rd = lambda n: pd.read_csv(os.path.join(D, n + '.csv'))
BAN = 'SAMPLE AUDIT ON FICTIONAL DATA (Buckeye Comfort Heating & Cooling, hypothetical)'
BLUE, ORG, GREY = '#2a6fb0', '#d9792b', '#8a8f98'
def wrap(title, sub, body, w=760, h=420):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" font-family="Arial,Helvetica,sans-serif">'
            f'<rect width="{w}" height="{h}" fill="white"/><text x="20" y="24" font-size="11" fill="#b00020" font-weight="bold">{BAN}</text>'
            f'<text x="20" y="50" font-size="17" font-weight="bold" fill="#222">{title}</text><text x="20" y="68" font-size="12" fill="#555">{sub}</text>{body}</svg>')
def bars(labels, vals, colors, fmt, x0=60, y0=100, W=680, H=250, ymax=None, rot=False):
    ymax = ymax or max(vals) * 1.15; n = len(vals); bw = W / n; s = ''
    for i in range(5):
        v = ymax * i / 4; y = y0 + H - H * i / 4
        s += f'<line x1="{x0}" y1="{y}" x2="{x0+W}" y2="{y}" stroke="#e3e3e3"/><text x="{x0-6}" y="{y+4}" font-size="10" text-anchor="end" fill="#555">{fmt(v)}</text>'
    for i, (l, v, c) in enumerate(zip(labels, vals, colors)):
        bh = H * v / ymax; x = x0 + i * bw + bw * .15
        s += f'<rect x="{x}" y="{y0+H-bh}" width="{bw*.7}" height="{bh}" fill="{c}"/>'
        if n <= 12: s += f'<text x="{x+bw*.35}" y="{y0+H-bh-4}" font-size="11" text-anchor="middle" fill="#222">{fmt(v)}</text>'
        s += f'<text x="{x+bw*.35}" y="{y0+H+15}" font-size="10" text-anchor="middle" fill="#333">{l}</text>'
    return s
def save(name, svg): open(os.path.join(OUT, name), 'w').write(svg); print('wrote', name)
P = lambda v: f'{v*100:.0f}%'

# 1 missed-call rate by hour
c = rd('calls'); c['t'] = pd.to_datetime(c.call_start); c['miss'] = c.status.isin(['missed', 'voicemail'])
c['h'] = c.t.dt.hour; g = c.groupby('h').miss.mean()
cols = [BLUE if 8 <= h <= 16 else ORG for h in g.index]
b = bars([f'{h}' for h in g.index], list(g.values), cols, P, ymax=max(.6, g.max() * 1.1))
b += '<text x="400" y="385" font-size="11" text-anchor="middle" fill="#333">Hour of day (24h). Blue = 8am-5pm, orange = outside; overall 22.0%</text>'
save('01-missed-call-rate-by-hour.svg', wrap('Missed-call rate by hour of day', f'Computed from calls.csv, n={len(c):,}; missed + voicemail counted as missed', b))

# 2 quote win rate by follow-up
q = rd('quotes'); d = q[q.outcome.isin(['won', 'lost'])].copy()
grp = pd.Series('Never followed up', index=d.index); grp[d.first_follow_up_hours.notna()] = 'Follow-up after 48h'; grp[d.first_follow_up_hours <= 48] = 'Follow-up within 48h'
o = ['Never followed up', 'Follow-up after 48h', 'Follow-up within 48h']
r = [(d[grp == k].outcome == 'won').mean() for k in o]; n = [(grp == k).sum() for k in o]
b = bars([f'{k} (n={m})' for k, m in zip(o, n)], r, [ORG, GREY, BLUE], P, ymax=.6, x0=60, W=600)
save('02-quote-win-rate-by-followup.svg', wrap('Replacement-quote win rate by follow-up speed', 'Computed from quotes.csv, decided quotes only (won or lost)', b + '<text x="360" y="385" font-size="11" text-anchor="middle" fill="#333">Association, not proof of cause (see report)</text>'))

# 3 no-show by reminder
a = rd('appointments'); a = a[a.status != 'booked']; a['bad'] = a.status.isin(['no_show', 'late_cancel'])
o = [('n', 'No reminder'), ('y', 'Reminder sent')]
r = [a[a.reminder_sent == k].bad.mean() for k, _ in o]; n = [(a.reminder_sent == k).sum() for k, _ in o]
b = bars([f'{l} (n={m:,})' for (_, l), m in zip(o, n)], r, [ORG, BLUE], P, ymax=.3, W=500)
save('03-no-show-rate-by-reminder.svg', wrap('No-show + late-cancel rate by reminder status', 'Computed from appointments.csv (same-day "na" emergencies excluded here); overall 9.0%', b + '<text x="310" y="385" font-size="11" text-anchor="middle" fill="#333">Gap holds within repair, estimate and maintenance visit types</text>'))

# 4 seasonality
c['ym'] = c.t.dt.to_period('M').astype(str); cm = c.groupby('ym').size()
b = bars([k[2:] for k in cm.index], list(cm.values), [ORG if int(k[5:]) in (6, 7, 8, 12, 1, 2) else BLUE for k in cm.index], lambda v: f'{v:,.0f}', W=690, ymax=cm.max() * 1.1)
b += '<text x="400" y="385" font-size="11" text-anchor="middle" fill="#333">Month (YY-MM). Orange = peak seasons (Jun-Aug, Dec-Feb)</text>'
save('04-monthly-call-volume.svg', wrap('Inbound calls per month', 'Computed from calls.csv; peak month is about 3.4x the quietest month', b))

# 5 AR aging
iv = rd('invoices'); o = ['0-30', '31-45', '46-60', '61-90', '90+']; ag = iv.groupby('aging_bucket_asof_2026_11_30').amount.sum()
b = bars(o, [ag.get(k, 0) for k in o], [BLUE, BLUE, ORG, ORG, ORG], lambda v: f'${v/1000:,.0f}k', W=520)
b += '<text x="320" y="385" font-size="11" text-anchor="middle" fill="#333">Unpaid dollars by age bucket as of 2026-11-30 (paid invoices excluded)</text>'
save('05-ar-aging-unpaid.svg', wrap('Open receivables by age bucket', 'Computed from invoices.csv; written-off invoices are bucketed as shown in the source data', b))

# 6 scorecard
sc = [('Workflow', 2), ('Data', 4), ('Tools', 3), ('People', 3), ('Risk', 3), ('Value', 5)]
b = bars([k for k, _ in sc], [v for _, v in sc], [BLUE] * 6, lambda v: f'{v:.0f}', ymax=5, W=560)
save('06-readiness-scorecard.svg', wrap('AI readiness scorecard (1-5 per dimension)', 'Judgement-based scores; weighted total 66/100 (see report for evidence)', b))
