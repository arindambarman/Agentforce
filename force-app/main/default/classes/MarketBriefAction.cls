public with sharing class MarketBriefAction {
    @TestVisible static final String ENDPOINT = 'callout:Market_Research_Tunnel/brief';
    // The research agent itself stops waiting after 10 seconds and returns a partial result.
    @TestVisible static final Integer TIMEOUT_MS = 12000;
    @TestVisible static final Integer WINDOW_DAYS = 30;
    @TestVisible static final Integer MAX_ITEMS = 5;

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
        description='Asks the Market Research Agent what moved in the securities a household holds and why. Only tickers and weights are sent; no client identifiers leave Salesforce.'
    )
    public static List<Response> getMarketBrief(List<Request> requests) {
        Set<Id> householdIds = new Set<Id>();
        for (Request req : requests) {
            if (req != null && req.householdId != null) {
                householdIds.add(req.householdId);
            }
        }

        Map<Id, List<Position>> positionsByHousehold = buildAnonymousPositions(householdIds);

        // One callout per household: each household has its own positions to send.
        Map<Id, Map<String, Object>> briefsByHousehold = new Map<Id, Map<String, Object>>();
        for (Id householdId : positionsByHousehold.keySet()) {
            try {
                briefsByHousehold.put(householdId, fetchBrief(positionsByHousehold.get(householdId)));
            } catch (Exception e) {
                briefsByHousehold.put(householdId, null);
            }
        }

        List<Response> responses = new List<Response>();
        for (Request req : requests) {
            Id householdId = req == null ? null : req.householdId;
            responses.add(buildResponse(positionsByHousehold.get(householdId), briefsByHousehold.get(householdId)));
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

    // Sends tickers and weights only. Returns null if the agent does not answer with a usable brief.
    static Map<String, Object> fetchBrief(List<Position> positions) {
        Map<String, Object> payload = new Map<String, Object>{
            'request_id' => 'AMB-SF-' + EncodingUtil.convertToHex(Crypto.generateAesKey(128)).substring(0, 12).toUpperCase(),
            'skill' => 'portfolio_market_brief',
            'as_of' => String.valueOf(Date.today()),
            'window_days' => WINDOW_DAYS,
            'positions' => positions,
            'max_items' => MAX_ITEMS
        };

        HttpRequest req = new HttpRequest();
        req.setEndpoint(ENDPOINT);
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(TIMEOUT_MS);
        req.setBody(JSON.serialize(payload));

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
            res.coverageGaps = 'Market research agent unavailable; no market commentary provided.';
            return res;
        }

        Map<String, Decimal> weights = new Map<String, Decimal>();
        for (Position p : positions) {
            weights.put(p.ticker, p.weight);
        }

        // Defence in depth: keep only held tickers and sourced highlights even though the agent already does.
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
            'as_of' => String.valueOf(Date.today()),
            'window_days' => WINDOW_DAYS,
            'partial' => feed.get('partial') == true,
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
