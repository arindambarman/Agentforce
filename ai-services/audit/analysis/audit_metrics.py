"""SAMPLE AUDIT ON FICTIONAL DATA. Computes all audit metrics. Run: python3 -I audit_metrics.py"""
import csv, os
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', '..', 'data')
OUT = os.path.join(HERE, '..')
rd = lambda n: pd.read_csv(os.path.join(D, n + '.csv'))
rows = []
def add(sec, metric, val, label='COMPUTED FROM DATA', note=''):
    if isinstance(val, float): val = round(val, 4)
    rows.append([sec, metric, val, label, note]); print(f'{sec:10s} {metric}: {val}  {note}')
pct = lambda a, b: a / b if b else float('nan')

# ---------- 1 calls
c = rd('calls'); c['t'] = pd.to_datetime(c.call_start)
c['miss'] = c.status.isin(['missed', 'voicemail'])
c['hour'] = c.t.dt.hour; c['dow'] = c.t.dt.dayofweek; c['mon'] = c.t.dt.month
add('calls', 'total_calls', len(c)); add('calls', 'missed_incl_voicemail', int(c.miss.sum()))
add('calls', 'missed_rate', c.miss.mean())
for h, g in c.groupby('hour'): add('calls_hour', f'{h:02d}:00 missed_rate', g.miss.mean(), note=f'n={len(g)}')
for d, g in c.groupby('dow'): add('calls_dow', ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d], g.miss.mean(), note=f'n={len(g)}')
bh = (c.dow < 5) & c.hour.between(8, 16)
add('calls', 'missed_rate_weekday_8to17', c[bh].miss.mean()); add('calls', 'missed_rate_evening_wknd_other', c[~bh].miss.mean())
add('calls', 'share_of_missed_outside_weekday_8to17', (~bh & c.miss).sum() / c.miss.sum())
season = c.mon.map(lambda m: 'cooling_JunAug' if m in (6,7,8) else 'heating_DecFeb' if m in (12,1,2) else 'shoulder')
for s, g in c.groupby(season): add('calls_season', s, g.miss.mean(), note=f'n={len(g)}')
for m, g in c.groupby('mon'): add('calls_month', f'{m:02d}', g.miss.mean(), note=f'calls={len(g)}')
for t, g in c.groupby('caller_type'): add('calls_type', t, g.miss.mean(), note=f'n={len(g)}')
m = c[c.miss]
cb = m.callback_minutes
add('callbacks', 'missed_with_no_callback', cb.isna().mean())
add('callbacks', 'missed_callback_within_60min', (cb <= 60).sum() / len(m))
add('callbacks', 'median_callback_min_when_made', cb.median()); add('callbacks', 'mean_callback_min_when_made', cb.mean())
newm = m[m.caller_type == 'new']
add('callbacks', 'missed_calls_from_new_callers', len(newm))
add('callbacks', 'new_caller_missed_no_cb_or_over_60min', ((newm.callback_minutes.isna()) | (newm.callback_minutes > 60)).sum())

# ---------- leads
l = rd('leads')
add('leads', 'leads_total', len(l)); 
for s, g in l.groupby('status'): add('leads', f'status_{s}', len(g))
add('leads', 'median_first_response_min_all', l.first_response_minutes.median())
l['fast'] = l.first_response_minutes <= 60
ph = l[l.source == 'phone']
dec = l[l.status.isin(['booked', 'lost', 'no_response'])]
add('leads', 'booked_rate_resp_le60min', (dec[dec.fast].status == 'booked').mean())
add('leads', 'booked_rate_resp_gt60min_or_none', (dec[~dec.fast].status == 'booked').mean())
add('leads', 'leads_no_response_share', (l.status == 'no_response').mean())

# ---------- quotes
q = rd('quotes')
add('quotes', 'quotes_total', len(q)); add('quotes', 'never_followed_up_share', q.first_follow_up_hours.isna().mean())
d = q[q.outcome.isin(['won', 'lost'])].copy()
d['fu48'] = d.first_follow_up_hours <= 48
d['fu_any'] = d.first_follow_up_hours.notna()
add('quotes', 'win_rate_decided', (d.outcome == 'won').mean())
w48 = (d[d.fu48].outcome == 'won').mean(); wno = (d[~d.fu_any].outcome == 'won').mean()
wlate = (d[d.fu_any & ~d.fu48].outcome == 'won').mean()
add('quotes', 'win_rate_followup_within_48h', w48, note=f'n={d.fu48.sum()}')
add('quotes', 'win_rate_followup_after_48h', wlate, note=f'n={(d.fu_any & ~d.fu48).sum()}')
add('quotes', 'win_rate_never_followed_up', wno, note=f'n={(~d.fu_any).sum()}')
add('quotes', 'win_rate_ratio_48h_vs_none', w48 / wno)
add('quotes', 'avg_quote_amount', q.amount.mean()); add('quotes', 'won_revenue_total', q[q.outcome=='won'].amount.sum())
nf = d[~d.fu_any]
add('quotes', 'unfollowed_decided_quotes', len(nf)); add('quotes', 'unfollowed_quotes_value', nf.amount.sum())
add('quotes', 'unfollowed_lost_value', nf[nf.outcome == 'lost'].amount.sum())
# Revenue left on table scenarios: lift the win-rate of unfollowed quotes toward the 48h rate (low 25% / base 50% / high 100% of gap)
months = 23
for k, f in [('low', .25), ('base', .5), ('high', 1.0)]:
    extra_wins = len(nf) * (w48 - wno) * f
    rev = extra_wins * nf.amount.mean()
    add('quotes_roi', f'{k}_extra_revenue_23mo', rev, 'ESTIMATE', f'gap closed {int(f*100)}%; extra wins={extra_wins:.1f}')
    add('quotes_roi', f'{k}_extra_revenue_annual', rev / months * 12, 'ESTIMATE')
add('quotes', 'avg_unfollowed_quote_amount', nf.amount.mean())
for r, g in q[q.outcome == 'lost'].groupby('lost_reason'): add('quotes_lost', r, len(g))

# ---------- appointments
a = rd('appointments'); a2 = a[a.status != 'booked'].copy()
a2['bad'] = a2.status.isin(['no_show', 'late_cancel'])
add('appts', 'appointments_resolved', len(a2)); add('appts', 'no_show_or_late_cancel_rate', a2.bad.mean())
add('appts', 'no_show_rate', (a2.status == 'no_show').mean()); add('appts', 'late_cancel_rate', (a2.status == 'late_cancel').mean())
for r, g in a2.groupby('reminder_sent'): add('appts_reminder', r, g.bad.mean(), note=f'n={len(g)}')
for t, g in a2.groupby('appt_type'): add('appts_type', t, g.bad.mean(), note=f'n={len(g)}')
a2['lead_b'] = pd.cut(a2.lead_time_days, [-1, 1, 7, 14, 999], labels=['0-1d', '2-7d', '8-14d', '15d+'])
for t, g in a2.groupby('lead_b', observed=True): add('appts_leadtime', str(t), g.bad.mean(), note=f'n={len(g)}')
jobs = rd('jobs'); jobs['job_date'] = pd.to_datetime(jobs.job_date)
rep = jobs[jobs.job_type == 'repair'].revenue.mean()
add('appts', 'avg_repair_job_revenue', rep); add('appts', 'avg_job_revenue_all', jobs.revenue.mean())
r_n = a2[a2.reminder_sent == 'n']; r_y = a2[a2.reminder_sent == 'y']
add('appts', 'bad_visits_in_no_reminder_group', int(r_n.bad.sum()))

# ---------- AR
iv = rd('invoices')
add('ar', 'invoices_total', len(iv)); 
for s, g in iv.groupby('status'): add('ar', f'status_{s}', len(g))
for b, g in iv.groupby('aging_bucket_asof_2026_11_30'): add('ar_bucket', b, len(g), note=f'${g.amount.sum():,.0f}')
unp = iv[iv.paid_date.isna() & (iv.status != 'written_off')]
add('ar', 'unpaid_open_total_usd', unp.amount.sum())
add('ar', 'unpaid_over45_count', int((unp.days_outstanding > 45).sum()))
over45_all = (iv.days_outstanding > 45)
add('ar', 'share_invoices_over45_days_incl_paid_late_and_written_off', over45_all.mean(), note='days to pay or to 2026-11-30')
add('ar', 'share_over45_dollars', iv[over45_all].amount.sum() / iv.amount.sum())
add('ar', 'written_off_usd', iv[iv.status == 'written_off'].amount.sum())
add('ar', 'unpaid_over45_usd', unp[unp.days_outstanding > 45].amount.sum())
cu = rd('customers'); iv = iv.merge(cu[['customer_id', 'payer_profile', 'company', 'segment']], on='customer_id')
for p, g in iv.groupby('payer_profile'):
    add('ar_payer', p, (g.days_outstanding > 45).mean(), note=f'invoices={len(g)}, customers={g.customer_id.nunique()}, mean_days={g.days_outstanding.mean():.1f}')
iv['late45'] = iv.days_outstanding > 45
bc = iv.groupby('customer_id').agg(n=('late45', 'size'), late=('late45', 'sum'), usd=('amount', 'sum'))
rep_late = bc[(bc.late >= 2)]
add('ar', 'customers_with_2plus_invoices_over45', len(rep_late)); 
add('ar', 'repeat_late_share_of_over45_invoices', rep_late.late.sum() / iv.late45.sum())
add('ar', 'repeat_late_customers_profile_chronic_late_share', (cu.set_index('customer_id').loc[rep_late.index].payer_profile == 'chronic_late').mean())
add('ar', 'chronic_late_customers_total', int((cu.payer_profile == 'chronic_late').sum()))
add('ar', 'chronic_late_share_of_over45_invoices', iv[iv.late45 & (iv.payer_profile == 'chronic_late')].shape[0] / iv.late45.sum())
add('ar', 'segment_commercial_light_over45_rate', iv[iv.segment == 'commercial_light'].late45.mean())
add('ar', 'segment_residential_over45_rate', iv[iv.segment == 'residential'].late45.mean())

# ---------- plans
p = rd('maintenance_plans'); res = p[p.renewed.isin(['y', 'n'])].copy()
add('plans', 'plan_terms', len(p)); add('plans', 'resolved_terms', len(res)); add('plans', 'pending_terms', int((p.renewed == 'pending').sum()))
add('plans', 'lapse_rate_resolved', (res.renewed == 'n').mean())
for o, g in res.groupby('outreach', dropna=False): add('plans_outreach', f'outreach={o}', (g.renewed == 'n').mean(), note=f'n={len(g)}')
add('plans', 'resolved_terms_no_outreach_share', (res.outreach == 'n').mean())
add('plans', 'avg_annual_price', p.annual_price.mean())
lost_plans = res[res.renewed == 'n']
add('plans', 'lapsed_annual_value_usd', lost_plans.annual_price.sum())
nout = res[res.outreach == 'n']; yout = res[res.outreach == 'y']
lr_n = (nout.renewed == 'n').mean(); lr_y = (yout.renewed == 'n').mean()
span = (pd.to_datetime(res.renewal_due).max() - pd.to_datetime(res.renewal_due).min()).days / 365
add('plans', 'resolved_span_years', span)
for k, f in [('low', .25), ('base', .5), ('high', 1.0)]:
    saved = len(nout) * (lr_n - lr_y) * f / span
    add('plans_roi', f'{k}_plans_saved_per_year', saved, 'ESTIMATE', f'closing {int(f*100)}% of outreach gap')
    add('plans_roi', f'{k}_plan_revenue_per_year', saved * p.annual_price.mean(), 'ESTIMATE', 'plan fee only, excludes add-on repairs')

# ---------- reviews
rv = rd('reviews'); rq = rd('review_requests')
add('reviews', 'reviews', len(rv)); add('reviews', 'completed_jobs', len(jobs))
add('reviews', 'review_rate_per_job', len(rv) / len(jobs)); add('reviews', 'avg_rating', rv.rating.mean())
for r, g in rv.groupby('rating'): add('reviews_rating', str(r), len(g))
add('reviews', 'jobs_with_review_request', rq.job_id.nunique()); add('reviews', 'request_rate_per_job', rq.job_id.nunique() / len(jobs))
add('reviews', 'reviews_per_request', rq.review_id.notna().mean())
for ch, g in rq.groupby('channel'): add('reviews_channel', ch, g.review_id.notna().mean(), note=f'n={len(g)}')
add('reviews', 'unsolicited_reviews', int(rv.request_id.isna().sum()))
add('reviews', 'review_rate_on_jobs_never_asked', rv[~rv.job_id.isin(rq.job_id)].shape[0] / (len(jobs) - rq.job_id.nunique()))
for k, rate in [('low', .10), ('base', .15), ('high', .20)]:
    add('reviews_roi', f'{k}_reviews_per_year_at_{int(rate*100)}pct_rate', len(jobs) / months * 12 * rate, 'ESTIMATE', 'target review rate is an ASSUMPTION')
for pl, g in rv.groupby('platform'): add('reviews_platform', pl, len(g), note=f'avg={g.rating.mean():.2f}')

# ---------- time log
t = rd('time_log'); tc = rd('technicians')
t = t.merge(tc[['tech_id', 'hourly_cost']], on='tech_id')
add('time', 'tech_weeks', len(t)); add('time', 'avg_paperwork_hours_per_tech_week', t.paperwork_hours.mean())
add('time', 'median_paperwork_hours', t.paperwork_hours.median()); add('time', 'avg_parts_run_hours_per_tech_week', t.parts_run_hours.mean())
add('time', 'paperwork_share_of_total_hours', t.paperwork_hours.sum() / t.total_hours.sum())
add('time', 'avg_total_hours_per_week', t.total_hours.mean()); add('time', 'avg_overtime_hours', t.overtime_hours.mean())
add('time', 'avg_hourly_cost', tc.hourly_cost.mean())
t['pcost'] = t.paperwork_hours * t.hourly_cost; t['rcost'] = t.parts_run_hours * t.hourly_cost
yrs = len(t) / 6 / 52
add('time', 'paperwork_cost_per_year_6techs', t.pcost.sum() / yrs); add('time', 'parts_run_cost_per_year_6techs', t.rcost.sum() / yrs)
add('time', 'paperwork_hours_per_year_6techs', t.paperwork_hours.sum() / yrs)
for k, f in [('low', .15), ('base', .30), ('high', .45)]:
    hrs = t.paperwork_hours.sum() / yrs * f
    add('time_roi', f'{k}_hours_saved_per_year', hrs, 'ESTIMATE', f'{int(f*100)}% paperwork reduction (ASSUMPTION)')
    add('time_roi', f'{k}_cost_value_per_year', t.pcost.sum() / yrs * f, 'ESTIMATE', 'loaded hourly_cost basis')
for sw, g in t.groupby('stockout_week'): add('time_stockout_wk', sw, g.parts_run_hours.mean(), note=f'parts_run_hours n={len(g)}')

# ---------- inventory
inv = rd('inventory_events')
add('inventory', 'stockout_events', len(inv)); add('inventory', 'distinct_parts', inv.part_name.nunique())
add('inventory', 'avg_delay_days', inv.delay_days.mean()); add('inventory', 'jobs_delayed_total_events_field', int(inv.jobs_delayed.sum()))
g = inv.groupby('part_name').agg(events=('event_id', 'size'), avg_delay=('delay_days', 'mean'), jobs=('jobs_delayed', 'sum')).sort_values('events', ascending=False)
for pn, r in g.iterrows(): add('inventory_part', pn, int(r.events), note=f'avg_delay={r.avg_delay:.1f}d jobs_delayed={int(r.jobs)}')
dj = jobs[jobs.delay_days > 0]
add('inventory', 'jobs_with_delay', len(dj)); add('inventory', 'jobs_with_delay_share', len(dj) / len(jobs)); add('inventory', 'avg_job_delay_days', dj.delay_days.mean())
add('inventory', 'delayed_jobs_revenue_usd', dj.revenue.sum())
add('inventory', 'top3_parts_share_events', g.events.head(3).sum() / g.events.sum())

# ---------- seasonality
jobs['ym'] = jobs.job_date.dt.to_period('M')
cm = c.assign(ym=c.t.dt.to_period('M')).groupby('ym').size()
rm = jobs.groupby('ym').revenue.sum(); jm = jobs.groupby('ym').size()
for ym in cm.index: add('season_month', str(ym), int(cm[ym]), note=f'jobs={jm.get(ym,0)} revenue=${rm.get(ym,0):,.0f}')
mo = jobs.groupby(jobs.job_date.dt.month).revenue.sum() / jobs.groupby(jobs.job_date.dt.month).revenue.count()
c_by_mon = c.groupby('mon').size() / c.groupby('mon').size().mean()
add('season', 'peak_month_calls_vs_avg_month', c_by_mon.max()); add('season', 'trough_month_calls_vs_avg_month', c_by_mon.min())
add('season', 'peak_trough_ratio_calls', c_by_mon.max() / c_by_mon.min())
w = rd('weather_events'); w['s'] = pd.to_datetime(w.start_date); w['e'] = pd.to_datetime(w.end_date) + pd.Timedelta(days=1)
c['wx'] = False
for _, r in w.iterrows(): c.loc[(c.t >= r.s) & (c.t < r.e), 'wx'] = True
c['day'] = c.t.dt.normalize()
dd = c.groupby('day').agg(n=('miss', 'size'), miss=('miss', 'mean'), wx=('wx', 'max'))
add('weather', 'weather_events', len(w)); add('weather', 'weather_event_days', int(dd.wx.sum()))
add('weather', 'avg_calls_per_day_weather', dd[dd.wx].n.mean()); add('weather', 'avg_calls_per_day_other', dd[~dd.wx].n.mean())
add('weather', 'missed_rate_weather_days', c[c.wx].miss.mean()); add('weather', 'missed_rate_other_days', c[~c.wx].miss.mean())
# month-matched comparison
dd['mon'] = dd.index.month
mm = dd.groupby(['mon', 'wx']).n.mean().unstack().dropna()
add('weather', 'weather_day_lift_month_matched', (mm[True] / mm[False]).mean(), note='mean across months with both')

# ---------- email
em = rd('email_inbox_sample')
for k, g in em.category.value_counts().items(): add('email', k, int(g), note=f'{g/len(em):.1%}; needs_human={ (em[em.category==k].needs_human.astype(str).str.lower().isin(["y","yes","true"])).mean():.0%}')
add('email', 'needs_human_share', em.needs_human.astype(str).str.lower().isin(['y', 'yes', 'true']).mean())
add('email', 'after_hours_share', em.after_hours.astype(str).str.lower().isin(['y', 'yes', 'true']).mean())
add('email', 'routine_categories_share(service_request,quote_request,reschedule_cancel,billing_question,plan_renewal)', em.category.isin(['service_request','quote_request','reschedule_cancel','billing_question','plan_renewal']).mean())

# ---------- revenue / missed call value
add('rev', 'total_job_revenue_2025', jobs[jobs.job_date.dt.year == 2025].revenue.sum())
for jt, g in jobs[jobs.job_date.dt.year == 2025].groupby('job_type'): add('rev_mix2025', jt, g.revenue.sum() / jobs[jobs.job_date.dt.year == 2025].revenue.sum())
# missed-call opportunity: new + existing missed calls with no cb<=60 that are repair/service requests
mc = m.copy(); mc['slow'] = mc.callback_minutes.isna() | (mc.callback_minutes > 60)
add('mcalls', 'missed_slow_or_no_callback', int(mc.slow.sum()))
add('mcalls', 'missed_slow_new_callers', int((mc.slow & (mc.caller_type == 'new')).sum()))
conv = l[l.source == 'phone'].shape[0]
add('mcalls', 'phone_leads', conv)
booked_phone = (l[(l.source == 'phone')].status == 'booked').mean(); add('mcalls', 'phone_lead_booked_rate', booked_phone)
yrs_c = months / 12
for k, (rec, rate) in {'low': (.15, .30), 'base': (.25, .40), 'high': (.40, .50)}.items():
    # recovered slow-missed calls -> job conversions at rate*; value = avg job revenue * 35% margin assumption
    n = mc.slow.sum() / yrs_c * rec
    n_new = (mc.slow & (mc.caller_type == 'new')).sum() / yrs_c * rec
    rev = n * rate * rep
    add('mcalls_roi', f'{k}_recovered_revenue_per_year', rev, 'ESTIMATE', f'{int(rec*100)}% of slow-missed calls recovered, {int(rate*100)}% convert, avg repair job ${rep:,.0f}')


# ---------- extra: no-show confound check and ROI, margin-adjusted summary
x = a2.groupby(['appt_type', 'reminder_sent']).bad.agg(['mean', 'size'])
for (ty, rs), r in x.iterrows(): add('appts_type_x_reminder', f'{ty}/{rs}', r['mean'], note=f'n={int(r["size"])}')
gap = r_n.bad.mean() - r_y.bad.mean()
add('appts', 'reminder_gap_pp', gap)
MARGIN = 0.35
add('assump', 'contribution_margin_assumed', MARGIN, 'ASSUMPTION', 'share of job revenue kept after parts+labour; not in the data')
avg_job_gross = (jobs.revenue - jobs.parts_cost).sum() / jobs.revenue.sum()
add('assump', 'gross_margin_after_parts_computed', avg_job_gross)
for k, (f, lost) in {'low': (.25, .3), 'base': (.5, .5), 'high': (.8, .7)}.items():
    avoided = len(r_n) * gap * f / yrs_c
    rev = avoided * lost * rep
    add('appts_roi', f'{k}_visits_saved_per_year', avoided, 'ESTIMATE', f'{int(f*100)}% of reminder gap closed; {int(lost*100)}% of saved visits would otherwise be lost revenue')
    add('appts_roi', f'{k}_revenue_per_year', rev, 'ESTIMATE')

# ---------- extra: definitions used for cross-checks
lp = res[res.renewed == 'n']
add('plans', 'lapses_total', len(lp)); add('plans', 'lapses_with_no_outreach_share', (lp.outreach == 'n').mean())
bc2 = iv.groupby('customer_id').agg(n=('late45', 'size'), late=('late45', 'sum')); bc2['r'] = bc2.late / bc2.n
rl = bc2[(bc2.n >= 5) & (bc2.r >= .4)]
add('ar', 'repeat_late_payers_5inv_40pct', len(rl), note='>=5 invoices and >=40% over 45 days')
add('ar', 'repeat_late_payers_share_of_over45', rl.late.sum() / iv.late45.sum())
rl4 = rl[rl.late >= 4]
add('ar', 'repeat_late_payers_5inv_40pct_4late', len(rl4), note='same plus at least 4 late invoices')
add('ar', 'repeat_late_payers_4late_share_of_over45', rl4.late.sum() / iv.late45.sum())
add('ar', 'repeat_late_payers_4late_commercial_light', int((cu.set_index('customer_id').loc[rl4.index].segment == 'commercial_light').sum()))
add('reviews', 'request_rate_by_tech_min', rq.groupby('sent_by_tech_id').job_id.nunique().div(jobs.groupby('tech_id').size()).min())
add('reviews', 'request_rate_by_tech_max', rq.groupby('sent_by_tech_id').job_id.nunique().div(jobs.groupby('tech_id').size()).max())
rj = jobs[jobs.job_type == 'repair']
add('inventory', 'delayed_jobs_share_of_repair_jobs', (jobs.delay_days > 0).sum() / len(rj))
add('quotes', 'unfollowed_not_won_value_incl_open', q[q.first_follow_up_hours.isna() & (q.outcome != 'won')].amount.sum())
add('appts', 'leadtime_gt7_rate', a2[a2.lead_time_days > 7].bad.mean()); add('appts', 'leadtime_le7_rate', a2[a2.lead_time_days <= 7].bad.mean())
add('ar', 'written_off_annualised_usd', iv[iv.status == 'written_off'].amount.sum() / yrs_c)

wk_am = (c.dow < 5) & c.hour.between(8, 11); pk = c.mon.isin([12,1,2,6,7,8])
add('calls', 'weekday_8to12_missed_peak_months', c[wk_am & pk].miss.mean(), note=f'n={int((wk_am & pk).sum())}')
add('calls', 'weekday_8to12_missed_other_months', c[wk_am & ~pk].miss.mean(), note=f'n={int((wk_am & ~pk).sum())}')
add('rev', 'total_job_revenue_jan_nov_2026', jobs[jobs.job_date.dt.year == 2026].revenue.sum())
df = pd.DataFrame(rows, columns=['section', 'metric', 'value', 'label', 'note']); df['script'] = 'audit/analysis/audit_metrics.py'
with open(os.path.join(OUT, '03-findings-tables.csv'), 'w', newline='') as fh:
    fh.write('# SAMPLE AUDIT ON FICTIONAL DATA - Buckeye Comfort Heating & Cooling is hypothetical. Read with pandas read_csv(comment="#").\n')
    df.to_csv(fh, index=False)
print('wrote', len(rows))
