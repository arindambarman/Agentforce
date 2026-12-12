# After-event field report: Google Form build (DRAFT)

Purpose: vendors report how an event went. Data is shown only in aggregate, and only once an event has at least 3 reports. Arindam creates the form from his own Google account; nothing here has been created.

## Form settings
- Title: `Ohio vendor after-event report (anonymous, 2 minutes)`
- Collect email addresses: **Off**
- Limit to 1 response / require sign-in: **Off** (sign-in would identify people)
- Allow response editing: Off
- Do not add a "name" or "business" question.

## Anonymity and consent text (put in the form description)
> This form is anonymous. It does not ask for your name, business name or email, and Google is set not to collect email addresses. Please do not put identifying details in free-text answers.
>
> By submitting, you agree that your answers may be used to create summaries of vendor experience at Ohio events. Results are only shown in aggregate, and only for an event with at least 3 reports. A single vendor's answers are never published or shared individually. Reports are used for information only and are not a guarantee of results at any event.

The consent checkbox is the 7th form item but not a 6th-question answer; it is required.

## Questions (exact wording)
1. **Which event did you vend at, and in what month and year?** Type: Short answer, required. Help text: "Example: Event name, June 2027. Use the event's own name."
2. **What type of vendor were you?** Type: Multiple choice, required. Options: Handmade craft / art; Packaged food or baked goods; Prepared food (cooked on site); Direct sales / resale; Other.
3. **What were your total gross sales at this event?** Type: Multiple choice, required. Options: Under $100; $100 - $299; $300 - $599; $600 - $999; $1,000 - $1,999; $2,000 or more; Prefer not to say.
4. **How much did you pay in booth fees (plus any required extras)?** Type: Multiple choice, required. Options: $0; $1 - $49; $50 - $99; $100 - $199; $200 - $349; $350 or more; Prefer not to say.
5. **How would you rate this event for vendors overall (crowd, organisation, load-in)?** Type: Linear scale 1 to 5, labels 1 = "Poor", 5 = "Excellent". Required.
6. **Would you apply to this event again?** Type: Multiple choice, required. Options: Yes; Maybe; No. Then a required consent checkbox item: `I agree that my answers may be used in aggregate summaries as described above.` with a single option.

Optional: a final short free-text "Anything other vendors should know? (no names)". If added, it is not one of the six and must not be shown without removing identifying details.

## Google Apps Script (paste into script.google.com while signed in as Arindam, run once)
```javascript
function buildForm() {
  var f = FormApp.create('Ohio vendor after-event report (anonymous, 2 minutes)');
  f.setCollectEmail(false);
  f.setLimitOneResponsePerUser(false);
  f.setAllowResponseEdits(false);
  f.setDescription('This form is anonymous. It does not ask for your name, business name or email, and Google is set not to collect email addresses. Please do not put identifying details in free-text answers.\n\nBy submitting, you agree that your answers may be used to create summaries of vendor experience at Ohio events. Results are only shown in aggregate, and only for an event with at least 3 reports. A single vendor\'s answers are never published or shared individually. Reports are used for information only and are not a guarantee of results at any event.');

  f.addTextItem().setTitle('Which event did you vend at, and in what month and year?')
    .setHelpText('Example: Event name, June 2027. Use the event\'s own name.').setRequired(true);
  f.addMultipleChoiceItem().setTitle('What type of vendor were you?')
    .setChoiceValues(['Handmade craft / art','Packaged food or baked goods','Prepared food (cooked on site)','Direct sales / resale','Other']).setRequired(true);
  f.addMultipleChoiceItem().setTitle('What were your total gross sales at this event?')
    .setChoiceValues(['Under $100','$100 - $299','$300 - $599','$600 - $999','$1,000 - $1,999','$2,000 or more','Prefer not to say']).setRequired(true);
  f.addMultipleChoiceItem().setTitle('How much did you pay in booth fees (plus any required extras)?')
    .setChoiceValues(['$0','$1 - $49','$50 - $99','$100 - $199','$200 - $349','$350 or more','Prefer not to say']).setRequired(true);
  f.addScaleItem().setTitle('How would you rate this event for vendors overall (crowd, organisation, load-in)?')
    .setBounds(1,5).setLabels('Poor','Excellent').setRequired(true);
  f.addMultipleChoiceItem().setTitle('Would you apply to this event again?')
    .setChoiceValues(['Yes','Maybe','No']).setRequired(true);
  f.addCheckboxItem().setTitle('Consent')
    .setChoiceValues(['I agree that my answers may be used in aggregate summaries as described above.']).setRequired(true);
  Logger.log(f.getEditUrl());
}
```
Check the form after creation: open it in preview, confirm no email/sign-in prompt, and confirm the responses sheet has no identity column.

## Scorecard template (built from responses; one row per event)
Publish a row only when `reports >= 3`. Otherwise show "Not enough reports yet".

| event | month/year | reports (n) | sales range most common | median booth-fee range | avg rating (1-5) | would reapply (% yes/maybe/no) | last report date |
|---|---|---|---|---|---|---|---|
| [EVENT] | [MM/YYYY] | [n, must be >= 3] | [range] | [range] | [x.x] | [y / m / n %] | [date] |

Rules:
- Use range bands only; do not compute exact dollar averages from bands.
- Exclude "Prefer not to say" from sales/fee stats, but count it in n.
- Group event-name variants before counting. Do not mix different years.
- Do not publish free-text answers.
- State on the scorecard: "Self-reported by vendors, unverified, not a prediction."
- If a single vendor could be identified from a small category (e.g. only one food vendor), merge categories or suppress.

## Open placeholders
- Form link (after Arindam creates it)
- Decision on the optional free-text question
- Where scorecards will be published
