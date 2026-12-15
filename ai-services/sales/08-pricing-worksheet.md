# Pricing and Engagement Worksheet

Internal tool for quoting. All rates and ranges are the seller's ESTIMATES, not market data. Copy per prospect. If the prospect is the Buckeye Comfort example, mark it HYPOTHETICAL.

## 1. Prospect snapshot
| Field | Value |
|---|---|
| Business / contact | |
| Industry, staff count, locations | |
| Tools in use | |
| Sensitive data? (health, payments, minors) | Y / N |
| Customer-facing channels (call, SMS, chat, email) | |
| Named owner and approver | |
| Counsel available for consent/privacy review? | Y / N |
| Source of leads / urgency | |

## 2. Hours-based estimate
Assumed effective rate: USD [75] per hour (ESTIMATE; range 60-90). Retainer rate: USD [105] (range 90-120).

| Task | Hours low | Hours base | Hours high |
|---|---|---|---|
| Kickoff, discovery, data pull | | | |
| Design (rules, prompts, flows) | | | |
| Build / configure | | | |
| Test (eval set, UAT, shadow) | | | |
| Training and documentation | | | |
| Project management and meetings | | | |
| Contingency (10-25%) | | | |
| **Total hours** | | | |
| **Fee = hours x rate** | | | |

Formula: Fee_base = Hours_base x Rate. Compare to catalog range; if outside, explain why.

## 3. Complexity multipliers (apply to base hours, ESTIMATES)
| Factor | Multiplier |
|---|---|
| Messy or missing data | x1.15 to x1.4 |
| More than 2 systems to integrate | x1.15 per extra system |
| Voice or SMS channel (consent, carrier registration) | x1.2 |
| Regulated data (health/financial) | x1.3 plus counsel time on client side |
| Multiple locations | x1.1 per extra location, max 1.4 |
| Rush timeline (under half the standard duration) | x1.25 |
| Multi-language | x1.2 per language |

## 4. Recurring and pass-through costs (estimate monthly)
| Item | Monthly | Who pays |
|---|---|---|
| Run fee / retainer | | Client |
| LLM/API usage | | Client at cost |
| SMS/voice (carrier fees) | | Client at cost |
| SaaS seats (CRM, scheduling, helpdesk) | | Client |
| Hosting/automation platform | | Client |
| Client staff approval time (hours x loaded rate) | | Client (internal) |

## 5. Packaging
- Offers selected: ______
- Bundle discount (assumption: 10-20% if two or more agent packages; do not discount without removing scope): ____%
- Audit credit applied: Y / N, amount: ____ (only if signed within 30 days)
- Payment schedule: [e.g., 50/50 or milestone-based]
- Final fixed fee: ______ (inside or outside catalog range? reason)

## 6. Margin and sanity check
- Total hours expected vs. total fee: effective rate = Fee / Hours. If below USD 55, re-scope or raise the price.
- Capacity check: concurrent engagements this month ____ (cap suggestion: 2-3 for a solo consultant; assumption).
- Cash check: deposit covers third-party commitments? Y / N

## 7. Risk and conditions checklist
- [ ] Consent records exist or will be built (TCPA; VERIFY WITH COUNSEL)
- [ ] Call recording rules reviewed (VERIFY WITH COUNSEL)
- [ ] Privacy/vendor terms reviewed; BAA if health data (VERIFY WITH COUNSEL)
- [ ] HITL level at launch decided: ___
- [ ] Kill switch owner and backup named
- [ ] SOW reviewed by counsel on both sides (HAVE COUNSEL REVIEW)
- [ ] ROI cases (low/base/high) computed with the formulas in `07-roi-calculator.md` and shared as ESTIMATES
- [ ] No promises of results in the proposal

## 8. Decision log
| Date | Decision | Reason |
|---|---|---|
| | Quote / pass / re-scope | |
