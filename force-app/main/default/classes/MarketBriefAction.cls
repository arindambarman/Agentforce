public with sharing class MarketBriefAction {
    @TestVisible static final String ENDPOINT = 'callout:Market_Research_Agent/market-brief.json';
    @TestVisible static final Integer TIMEOUT_MS = 10000;

    public class Request {
        @InvocableVariable(label='Household ID' required=true)
        public Id householdId;
    }

    public class Response {
        @InvocableVariable(label='Market Brief (JSON)')
        public String briefJson;
        @InvocableVariable(label='Coverage Gaps')
        public String coverageGaps;
    }

    // The only shape that may describe a client position outside Salesforce.
    @TestVisible
    public class Position {
        public String ticker;
        public Decimal weight;
    }

    @InvocableMethod(
        label='Get Market Brief'
        description='Looks up market moves, reasons and upcoming events for the securities a household holds. Only tickers and weights are used; no client identifiers leave Salesforce.'
    )
    public static List<Response> getMarketBrief(List<Request> requests) {
        Set<Id> householdIds = new Set<Id>();
        for (Request req : requests) {
            if (req != null && req.householdId != null) {
                householdIds.add(req.householdId);
            }
        }

        Map<Id, List<Position>> positionsByHousehold = buildAnonymousPositions(householdIds);

        Map<String, Object> feed;
        if (!positionsByHousehold.isEmpty()) {
            try {
                feed = fetchFeed();
            } catch (Exception e) {
                feed = null;
            }
        }

        List<Response> responses = new List<Response>();
        for (Request req : requests) {
            List<Position> positions = req == null ? null : positionsByHousehold.get(req.householdId);
            responses.add(buildResponse(positions, feed));
        }
        return responses;
    }

    @TestVisible
    static Map<Id, List<Position>> buildAnonymousPositions(Set<Id> householdIds) {
        Map<Id, List<Position>> positionsByHousehold = new Map<Id, List<Position>>();
        for (Holding__c h : [
            SELECT Household__c, Ticker__c, Weight__c
            FROM Holding__c
            WHERE Household__c IN :householdIds
            WITH USER_MODE
            ORDER BY Weight__c DESC
        ]) {
            List<Position> positions = positionsByHousehold.get(h.Household__c);
            if (positions == null) {
                positions = new List<Position>();
                positionsByHousehold.put(h.Household__c, positions);
            }
            Position p = new Position();
            p.ticker = h.Ticker__c.toUpperCase();
            p.weight = (h.Weight__c / 100).setScale(4);
            positions.add(p);
        }
        return positionsByHousehold;
    }

    static Map<String, Object> fetchFeed() {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(ENDPOINT);
        req.setMethod('GET');
        req.setTimeout(TIMEOUT_MS);
        HttpResponse res = new Http().send(req);
        if (res.getStatusCode() != 200) {
            return null;
        }
        return (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
    }

    static Response buildResponse(List<Position> positions, Map<String, Object> feed) {
        Response res = new Response();
        if (positions == null || positions.isEmpty()) {
            res.coverageGaps = 'No holdings found for this household.';
            return res;
        }
        if (feed == null) {
            res.coverageGaps = 'Market research feed unavailable; no market commentary provided.';
            return res;
        }

        Map<String, Decimal> weights = new Map<String, Decimal>();
        for (Position p : positions) {
            weights.put(p.ticker, p.weight);
        }

        List<Object> highlights = filterByTicker(feed.get('highlights'), weights, true);
        List<Object> upcoming = filterByTicker(feed.get('upcoming'), weights, false);

        List<String> gaps = new List<String>();
        Object feedGaps = feed.get('coverage_gaps');
        if (feedGaps != null) {
            for (Object gap : (List<Object>) feedGaps) {
                if (weights.containsKey(String.valueOf(gap).toUpperCase())) {
                    gaps.add(String.valueOf(gap));
                }
            }
        }

        res.briefJson = JSON.serialize(new Map<String, Object>{
            'as_of' => feed.get('as_of'),
            'window_days' => feed.get('window_days'),
            'highlights' => highlights,
            'upcoming' => upcoming
        });
        res.coverageGaps = String.join(gaps, ', ');
        return res;
    }

    // Keeps only items for held tickers. Highlights without a source are dropped.
    static List<Object> filterByTicker(Object rawItems, Map<String, Decimal> weights, Boolean requireSources) {
        List<Object> kept = new List<Object>();
        if (rawItems == null) {
            return kept;
        }
        for (Object rawItem : (List<Object>) rawItems) {
            Map<String, Object> item = (Map<String, Object>) rawItem;
            String ticker = String.valueOf(item.get('ticker')).toUpperCase();
            if (!weights.containsKey(ticker)) {
                continue;
            }
            if (requireSources) {
                Object sources = item.get('sources');
                if (sources == null || ((List<Object>) sources).isEmpty()) {
                    continue;
                }
                item.put('weight', weights.get(ticker));
            }
            kept.add(item);
        }
        return kept;
    }
}
