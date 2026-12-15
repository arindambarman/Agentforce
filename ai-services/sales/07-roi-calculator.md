# ROI Calculator Method

Principles
- Always three cases: LOW, BASE, HIGH. Use the client's data where possible; otherwise mark as ASSUMPTION.
- Count margin, not revenue, for revenue recovery. Count only time that is actually redeployed or avoided, with a realism factor.
- Show cost honestly: build fee, monthly run fee, plus usage/software fees, plus client staff time for approvals.
- Never present output as a promise. Label: ESTIMATE / ASSUMPTION / COMPUTED FROM DATA.
- All numbers in the worked example are ILLUSTRATIVE and use the HYPOTHETICAL (fictional) Buckeye Comfort Heating & Cooling. They are not results from any client.

## Variables
- M = missed or unanswered enquiries per month
- L = share of M that are genuine new-business leads
- R = share of those leads the agent recovers (reaches and keeps) that would otherwise be lost
- C = close rate (recovered lead to paid job)
- V = average revenue per job
- G = gross margin on that revenue
- H = hours saved per week, W = loaded hourly cost of that staff time, F = realism factor (share of saved time actually used productively, usually 0.5 to 0.8, an assumption)
- B = one-time build fee; P = monthly run/retainer fee; U = monthly usage and software fees; A = monthly cost of approver time = approver hours x loaded rate

## Formulas

1. **Revenue recovery benefit (monthly, margin):**
   Benefit_rev = M x L x R x C x V x G

2. **Quote follow-up uplift (monthly, margin):**
   Q = quotes sent per month; N = share with no follow-up today; ΔC = increase in close rate on those quotes
   Benefit_quote = Q x N x ΔC x V x G

3. **No-show reduction (monthly, margin):**
   S = booked appointments per month; n0 = current no-show rate; n1 = expected rate after change
   Benefit_noshow = S x (n0 - n1) x refill_rate x V x G
   (refill_rate = share of freed slots re-booked; V = revenue per slot)
   If slots are unrecoverable and staff cost is fixed, use revenue x G only for slots actually refilled.

4. **Receivables improvement (cash-flow value, not profit):**
   Cash released = (Average daily sales) x (DSO_before - DSO_after)
   Financing value per month = Cash released x monthly cost of capital (use client's credit line rate / 12)
   Also: bad-debt reduction = invoices written off x expected reduction share.

5. **Renewal uplift (monthly equivalent):**
   Plans up for renewal per month = Z; Δr = increase in renewal rate; Y = annual plan revenue; G = margin
   Benefit_renew (margin booked in the month of renewal) = Z x Δr x Y x G
   (Plan revenue is received over the year; for cash-basis smoothing, average this over 12 months. Pick one method and state it.)

6. **Time saved (monthly):**
   Benefit_time = H x 4.33 x W x F
   (4.33 = average weeks per month)

7. **Total monthly benefit:**
   Benefit = sum of applicable benefits above

8. **Total monthly cost:**
   Cost_monthly = P + U + A

9. **Net monthly benefit:**
   Net = Benefit - Cost_monthly

10. **Payback period (months):**
    Payback = B / Net   (only if Net > 0; otherwise "no payback in this case")

11. **12-month ROI:**
    ROI_12 = (12 x Net - B) / B

12. **Break-even check (useful in a pitch):**
    Required recovered jobs per month for break-even = Cost_monthly / (V x G) (for the revenue-recovery case)

## Worked example (ILLUSTRATIVE; HYPOTHETICAL client; invented numbers)

Front-Desk / Lead Response Agent for a fictional HVAC company:
- M = 88 (assume 400 inbound calls per month x 22% missed)
- L = 0.60 (ASSUMPTION)
- C = 0.50 (ASSUMPTION)
- V = USD 450 average repair job (ASSUMPTION), G = 0.40 (ASSUMPTION)
- B = USD 5,500; P = USD 550; U = USD 100; A = USD 0 for this simple case (approver time ignored; in real quotes include it)

| Case | R | Benefit_rev per month | Cost per month | Net per month | Payback |
|---|---|---|---|---|---|
| LOW | 0.10 | 88 x 0.6 x 0.10 x 0.5 x 450 x 0.4 = USD 475 | 650 | -175 | None |
| BASE | 0.20 | USD 950 | 650 | 300 | 5,500 / 300 = 18.3 months |
| HIGH | 0.30 | USD 1,426 | 650 | 776 | 5,500 / 776 = 7.1 months |

Reading: on missed calls alone this example is marginal; the low case loses money. That is the honest picture, and it is why the audit looks at several opportunities (quote follow-up, no-shows, renewals) and why a cheaper scope may be better. Adding quote follow-up (fictional: Q = 40, N = 0.40, ΔC = 0.15, V = 6,000 replacement job at G = 0.30) gives Benefit_quote = 40 x 0.4 x 0.15 x 6000 x 0.30 = USD 4,320 per month, which would change the picture dramatically; but those inputs are guesses until measured, so the audit tests them with real data before anyone relies on them.

## Sensitivity and sanity checks
- Change R, C and V by plus/minus 30% and show the range.
- Compare against the cost of simply hiring part-time help or buying a standard answering service; present it if cheaper.
- Check seasonality: use 12-month averages, not peak months.
- Double-count test: do not claim the same job in both the lead-response and quote-follow-up benefit.
- Reality check: if benefits exceed 10% of annual revenue for a small project, re-check assumptions.

## After launch
Measure actuals against baseline for at least 60-90 days; report actual vs. low/base/high; update assumptions; stop or change what does not pay.
