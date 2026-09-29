@IsTest
private class MarketBriefActionTest {
    static final String HOUSEHOLD_NAME = 'Test Chen Household';

    static final String FEED_JSON =
        '{"as_of":"2026-09-24","window_days":30,' +
        '"highlights":[' +
        '{"ticker":"NVDA","move_30d":-0.112,"why":"Sector sell-off after export rule update",' +
        '"sources":[{"title":"Newswire item","url":"https://feed.example/n/123","ts":"2026-09-19T14:05Z"}]},' +
        '{"ticker":"TSLA","move_30d":0.05,"why":"Not held by the household",' +
        '"sources":[{"title":"Newswire item","url":"https://feed.example/n/999","ts":"2026-09-20T10:00Z"}]},' +
        '{"ticker":"XLE","move_30d":0.064,"why":"Claim with no source","sources":[]}' +
        '],' +
        '"upcoming":[{"ticker":"MSFT","event":"Earnings","date":"2026-10-22"},' +
        '{"ticker":"TSLA","event":"Earnings","date":"2026-10-20"}],' +
        '"coverage_gaps":["AGG","TSLA"]}';

    class FeedMock implements HttpCalloutMock {
        Integer statusCode;
        String body;
        Integer callCount = 0;
        HttpRequest lastRequest;

        FeedMock(Integer statusCode, String body) {
            this.statusCode = statusCode;
            this.body = body;
        }

        public HttpResponse respond(HttpRequest req) {
            callCount++;
            lastRequest = req;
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

    @IsTest
    static void filtersFeedToHeldTickersWithSourcesOnly() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            Test.setMock(HttpCalloutMock.class, new FeedMock(200, FEED_JSON));

            Test.startTest();
            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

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
        }
    }

    @IsTest
    static void noClientIdentifiersLeaveSalesforce() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            FeedMock mock = new FeedMock(200, FEED_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            Test.startTest();
            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

            Assert.areEqual('GET', mock.lastRequest.getMethod());
            Assert.areEqual(MarketBriefAction.ENDPOINT, mock.lastRequest.getEndpoint());
            Assert.isTrue(String.isBlank(mock.lastRequest.getBody()), 'Request must carry no payload');
            Assert.isFalse(mock.lastRequest.getEndpoint().contains(household.Id));
            Assert.isFalse(responses[0].briefJson.contains(HOUSEHOLD_NAME));
            Assert.isFalse(responses[0].briefJson.contains(household.Id));

            // The position shape is the only thing that may describe a client outside Salesforce.
            List<MarketBriefAction.Position> positions =
                MarketBriefAction.buildAnonymousPositions(new Set<Id>{ household.Id }).get(household.Id);
            Assert.areEqual(4, positions.size());
            Map<String, Object> firstPosition = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(positions[0]));
            Assert.areEqual(new Set<String>{ 'ticker', 'weight' }, firstPosition.keySet());
            Assert.isFalse(JSON.serialize(positions).contains(HOUSEHOLD_NAME));
            Assert.isFalse(JSON.serialize(positions).contains(household.Id));
        }
    }

    @IsTest
    static void feedFailureReturnsCoverageGapInsteadOfGuessing() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            FeedMock mock = new FeedMock(500, 'error');
            Test.setMock(HttpCalloutMock.class, mock);

            Test.startTest();
            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

            Assert.areEqual(1, mock.callCount, 'The feed must actually be called');
            Assert.isNull(responses[0].briefJson);
            Assert.isTrue(responses[0].coverageGaps.contains('unavailable'));
        }
    }

    @IsTest
    static void malformedFeedReturnsCoverageGap() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold(HOUSEHOLD_NAME);
            WealthTestDataFactory.createHoldings(household.Id);
            FeedMock mock = new FeedMock(200, 'not json');
            Test.setMock(HttpCalloutMock.class, mock);

            Test.startTest();
            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

            Assert.areEqual(1, mock.callCount, 'The feed must actually be called');
            Assert.isNull(responses[0].briefJson);
            Assert.isTrue(responses[0].coverageGaps.contains('unavailable'));
        }
    }

    @IsTest
    static void householdWithoutHoldingsMakesNoCallout() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Empty Household');
            FeedMock mock = new FeedMock(200, FEED_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(household.Id) }
            );

            Assert.areEqual(0, mock.callCount);
            Assert.isNull(responses[0].briefJson);
            Assert.areEqual('No holdings found for this household.', responses[0].coverageGaps);
        }
    }

    @IsTest
    static void bulkRequestsShareOneCallout() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account first = WealthTestDataFactory.createHousehold('First Household');
            Account second = WealthTestDataFactory.createHousehold('Second Household');
            WealthTestDataFactory.createHoldings(first.Id);
            insert WealthTestDataFactory.newHolding(second.Id, 'XLE', 'Energy Select Sector SPDR', 4.4, 6.4, 'Energy', 'Equity');
            FeedMock mock = new FeedMock(200, FEED_JSON);
            Test.setMock(HttpCalloutMock.class, mock);

            Test.startTest();
            List<MarketBriefAction.Response> responses = MarketBriefAction.getMarketBrief(
                new List<MarketBriefAction.Request>{ requestFor(first.Id), requestFor(second.Id) }
            );
            Test.stopTest();

            Assert.areEqual(1, mock.callCount);
            Assert.areEqual(2, responses.size());
            Assert.isTrue(responses[0].briefJson.contains('NVDA'));
            Assert.isFalse(responses[1].briefJson.contains('NVDA'), 'Second household does not hold NVDA');
        }
    }
}
