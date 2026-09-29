@IsTest
private class MarketBriefActionTest {
    static final String HOUSEHOLD_NAME = 'Test Chen Household';

    // What the Market Research Agent returns. It contains NVDA, XLE and TSLA highlights and MSFT and TSLA events.
    static final String AGENT_JSON =
        '{"request_id":"AMB-TEST","highlights":[' +
        '{"ticker":"NVDA","move_30d":-0.112,"why":"Sector sell-off after export rule update",' +
        '"sources":[{"title":"Newswire item","url":"https://feed.example/n/123","ts":"2026-09-19T14:05Z"}]},' +
        '{"ticker":"TSLA","move_30d":0.05,"why":"Not held by the household",' +
        '"sources":[{"title":"Newswire item","url":"https://feed.example/n/999","ts":"2026-09-20T10:00Z"}]},' +
        '{"ticker":"XLE","move_30d":0.064,"why":"Claim with no source","sources":[]}' +
        '],' +
        '"upcoming":[{"ticker":"MSFT","event":"Earnings","date":"2026-10-22"},' +
        '{"ticker":"TSLA","event":"Earnings","date":"2026-10-20"}],' +
        '"coverage_gaps":["AGG","TSLA"]}';

    class AgentMock implements HttpCalloutMock {
        Integer statusCode;
        String body;
        Boolean throwOnSend = false;
        List<HttpRequest> requests = new List<HttpRequest>();

        AgentMock(Integer statusCode, String body) {
            this.statusCode = statusCode;
            this.body = body;
        }

        public HttpResponse respond(HttpRequest req) {
            requests.add(req);
            if (throwOnSend) {
                throw new CalloutException('Agent unreachable');
            }
            HttpResponse res = new HttpResponse();
            res.setStatusCode(statusCode);
            res.setBody(body);
            return res;
        }
    }

    static MarketBriefAction.Request requestFor(Id householdId) {
        MarketBriefAction.Request req = new MarketBriefAction.Request();
        req.householdId = householdId;
        return req;
    }

    static List<MarketBriefAction.Response> run(List<Id> householdIds) {
        List<MarketBriefAction.Request> requests = new List<MarketBriefAction.Request>();
        for (Id householdId : householdIds) {
            requests.add(requestFor(householdId));
        }
        Test.startTest();
        List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(requests);
        Test.stopTest();
        return responses;
    }

    @IsTest
    static void filtersAgentAnswerToHeldTickersWithSourcesOnly() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            Test.setMock(HttpCalloutMock.class, new AgentMock(200, AGENT_JSON));

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Map<String, Object> brief = (Map<String, Object>) JSON.deserializeUntyped(responses[0].briefJson);
            List<Object> highlights = (List<Object>) brief.get('highlights');
            List<Object> upcoming = (List<Object>) brief.get('upcoming');

            Assert.areEqual(1, highlights.size(), 'Only NVDA is held and sourced');
            Map<String, Object> nvda = (Map<String, Object>) highlights[0];
            Assert.areEqual('NVDA', nvda.get('ticker'));
            Assert.areEqual(0.082, (Decimal) nvda.get('weight'));
            Assert.areEqual(1, upcoming.size());
            Assert.areEqual('MSFT', ((Map<String, Object>) upcoming[0]).get('ticker'));
            Assert.areEqual('AGG', responses[0].coverageGaps, 'TSLA is not held so its gap is not reported');
            Assert.areEqual(false, brief.get('partial'));
        }
    }

    @IsTest
    static void onlyTickersAndWeightsLeaveSalesforce() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            AgentMock mock = new AgentMock(200, AGENT_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Assert.areEqual(1, mock.requests.size());
            HttpRequest sent = mock.requests[0];
            Assert.areEqual('POST', sent.getMethod());
            Assert.areEqual(MarketBriefAction.ENDPOINT, sent.getEndpoint());
            Assert.isFalse(sent.getEndpoint().contains(household.Id));

            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(sent.getBody());
            Assert.areEqual(
                new Set<String>{ 'request_id', 'skill', 'as_of', 'window_days', 'positions', 'max_items' },
                body.keySet(),
                'Request may carry no field beyond the agreed ones'
            );

            Set<String> tickers = new Set<String>();
            for (Object rawPosition : (List<Object>) body.get('positions')) {
                Map<String, Object> position = (Map<String, Object>) rawPosition;
                Assert.areEqual(new Set<String>{ 'ticker', 'weight' }, position.keySet());
                tickers.add((String) position.get('ticker'));
            }
            Assert.areEqual(new Set<String>{ 'NVDA', 'MSFT', 'XLE', 'AGG' }, tickers);

            Assert.isFalse(sent.getBody().contains(HOUSEHOLD_NAME));
            Assert.isFalse(sent.getBody().contains(household.Id));
            Assert.isFalse(responses[0].briefJson.contains(HOUSEHOLD_NAME));
            Assert.isFalse(responses[0].briefJson.contains(household.Id));
        }
    }

    @IsTest
    static void weightsAreSentAsFractions() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            AgentMock mock = new AgentMock(200, AGENT_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            run(new List<Id>{ household.Id });

            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(mock.requests[0].getBody());
            Map<String, Object> first = (Map<String, Object>) ((List<Object>) body.get('positions'))[0];
            Assert.areEqual('AGG', first.get('ticker'), 'Heaviest position first');
            Assert.areEqual(0.18, (Decimal) first.get('weight'));
        }
    }

    @IsTest
    static void partialAnswerIsPassedOn() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            String partialAnswer = '{"highlights":[],"upcoming":[],"coverage_gaps":["XLE"],"partial":true}';
            Test.setMock(HttpCalloutMock.class, new AgentMock(200, partialAnswer));

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Map<String, Object> brief = (Map<String, Object>) JSON.deserializeUntyped(responses[0].briefJson);
            Assert.areEqual(true, brief.get('partial'));
            Assert.areEqual('XLE', responses[0].coverageGaps);
        }
    }

    @IsTest
    static void agentErrorReturnsCoverageGapInsteadOfGuessing() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            AgentMock mock = new AgentMock(401, '{"error":"unauthorized"}');
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Assert.areEqual(1, mock.requests.size(), 'The agent must actually be called');
            Assert.isNull(responses[0].briefJson);
            Assert.isTrue(responses[0].coverageGaps.contains('unavailable'));
        }
    }

    @IsTest
    static void unreachableAgentReturnsCoverageGap() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            AgentMock mock = new AgentMock(200, AGENT_JSON);
            mock.throwOnSend = true;
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Assert.areEqual(1, mock.requests.size());
            Assert.isNull(responses[0].briefJson);
            Assert.isTrue(responses[0].coverageGaps.contains('unavailable'));
        }
    }

    @IsTest
    static void malformedAnswerReturnsCoverageGap() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            AgentMock mock = new AgentMock(200, 'not json');
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Assert.areEqual(1, mock.requests.size());
            Assert.isNull(responses[0].briefJson);
            Assert.isTrue(responses[0].coverageGaps.contains('unavailable'));
        }
    }

    @IsTest
    static void householdWithoutHoldingsMakesNoCallout() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Empty Household');
            AgentMock mock = new AgentMock(200, AGENT_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ household.Id });

            Assert.areEqual(0, mock.requests.size());
            Assert.isNull(responses[0].briefJson);
            Assert.areEqual('No holdings found for this household.', responses[0].coverageGaps);
        }
    }

    @IsTest
    static void eachHouseholdGetsItsOwnCalloutAndAnswer() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account first = WealthTestDataFactory.createHousehold('First Household');
            Account second = WealthTestDataFactory.createHousehold('Second Household');
            WealthTestDataFactory.createHoldings(first.Id);
            insert WealthTestDataFactory.newHolding(second.Id, 'XLE', 'Energy Select Sector SPDR', 4.4, 6.4, 'Energy', 'Equity');
            AgentMock mock = new AgentMock(200, AGENT_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = run(new List<Id>{ first.Id, second.Id });

            Assert.areEqual(2, mock.requests.size());
            Assert.areEqual(2, responses.size());
            Assert.isTrue(responses[0].briefJson.contains('NVDA'));
            Assert.isFalse(responses[1].briefJson.contains('NVDA'), 'Second household does not hold NVDA');
            Integer sentToSecond = 0;
            for (HttpRequest sent : mock.requests) {
                if (!sent.getBody().contains('NVDA')) {
                    sentToSecond++;
                }
            }
            Assert.areEqual(1, sentToSecond, 'The second household call must carry only its own position');
        }
    }
}
