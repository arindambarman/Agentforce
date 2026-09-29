public with sharing class HoldingsAction {
    @TestVisible static final Integer MAX_HOLDINGS = 15;

    public class Request {
        @InvocableVariable(label='Household ID' required=true)
        public Id householdId;
    }

    public class Response {
        @InvocableVariable(label='Top Holdings')
        public String topHoldings;
        @InvocableVariable(label='Sector Exposure')
        public String sectorExposure;
        @InvocableVariable(label='Asset Class Exposure')
        public String assetClassExposure;
    }

    class Exposure implements Comparable {
        String label;
        Decimal weight;

        Exposure(String label, Decimal weight) {
            this.label = label;
            this.weight = weight;
        }

        public Integer compareTo(Object other) {
            Decimal otherWeight = ((Exposure) other).weight;
            return weight == otherWeight ? 0 : (weight > otherWeight ? -1 : 1);
        }
    }

    @InvocableMethod(
        label='Get Holdings'
        description='Returns the top holdings by weight, plus sector and asset class exposure, for a household the advisor can access.'
    )
    public static List<Response> getHoldings(List<Request> requests) {
        Set<Id> householdIds = new Set<Id>();
        for (Request req : requests) {
            if (req != null && req.householdId != null) {
                householdIds.add(req.householdId);
            }
        }

        Map<Id, List<Holding__c>> holdingsByHousehold = new Map<Id, List<Holding__c>>();
        for (Holding__c h : [
            SELECT Household__c, Ticker__c, Security_Name__c, Weight__c, Change_30d__c, Sector__c, Asset_Class__c
            FROM Holding__c
            WHERE Household__c IN :householdIds
            WITH USER_MODE
            ORDER BY Weight__c DESC
        ]) {
            List<Holding__c> holdings = holdingsByHousehold.get(h.Household__c);
            if (holdings == null) {
                holdings = new List<Holding__c>();
                holdingsByHousehold.put(h.Household__c, holdings);
            }
            holdings.add(h);
        }

        List<Response> responses = new List<Response>();
        for (Request req : requests) {
            Response res = new Response();
            List<Holding__c> holdings = req == null ? null : holdingsByHousehold.get(req.householdId);
            if (holdings == null) {
                res.topHoldings = '';
                res.sectorExposure = '';
                res.assetClassExposure = '';
            } else {
                res.topHoldings = formatTopHoldings(holdings);
                res.sectorExposure = formatExposure(holdings, true);
                res.assetClassExposure = formatExposure(holdings, false);
            }
            responses.add(res);
        }
        return responses;
    }

    static String formatTopHoldings(List<Holding__c> holdings) {
        List<String> lines = new List<String>();
        for (Integer i = 0; i < Math.min(holdings.size(), MAX_HOLDINGS); i++) {
            Holding__c h = holdings[i];
            String change = h.Change_30d__c == null ? 'n/a' : h.Change_30d__c.setScale(1) + '%';
            lines.add(h.Ticker__c + ' (' + h.Security_Name__c + '): weight ' + h.Weight__c.setScale(1) + '%, 30-day change ' + change);
        }
        return String.join(lines, '\n');
    }

    static String formatExposure(List<Holding__c> holdings, Boolean bySector) {
        Map<String, Decimal> totals = new Map<String, Decimal>();
        for (Holding__c h : holdings) {
            String label = bySector ? h.Sector__c : h.Asset_Class__c;
            label = label == null ? 'Unclassified' : label;
            totals.put(label, (totals.containsKey(label) ? totals.get(label) : 0) + h.Weight__c);
        }

        List<Exposure> exposures = new List<Exposure>();
        for (String label : totals.keySet()) {
            exposures.add(new Exposure(label, totals.get(label)));
        }
        exposures.sort();

        List<String> parts = new List<String>();
        for (Exposure e : exposures) {
            parts.add(e.label + ' ' + e.weight.setScale(1) + '%');
        }
        return String.join(parts, ', ');
    }
}
