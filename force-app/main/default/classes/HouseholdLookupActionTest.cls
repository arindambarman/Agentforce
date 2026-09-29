@IsTest
private class HouseholdLookupActionTest {
    static HouseholdLookupAction.Request requestFor(String name) {
        HouseholdLookupAction.Request req = new HouseholdLookupAction.Request();
        req.householdName = name;
        return req;
    }

    @IsTest
    static void singleMatchReturnsHouseholdId() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account chen = WealthTestDataFactory.createHousehold('Chen Household');
            WealthTestDataFactory.createHousehold('Patel Household');

            List<HouseholdLookupAction.Response> responses = HouseholdLookupAction.findHouseholds(
                new List<HouseholdLookupAction.Request>{ requestFor('chen') }
            );

            Assert.areEqual(1, responses[0].matchCount);
            Assert.areEqual(chen.Id, responses[0].householdId);
            Assert.areEqual('Chen Household', responses[0].matches);
        }
    }

    @IsTest
    static void multipleMatchesReturnNoIdAndListNames() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            WealthTestDataFactory.createHousehold('Chen Household');
            WealthTestDataFactory.createHousehold('Chen Family Trust');

            List<HouseholdLookupAction.Response> responses = HouseholdLookupAction.findHouseholds(
                new List<HouseholdLookupAction.Request>{ requestFor('Chen') }
            );

            Assert.areEqual(2, responses[0].matchCount);
            Assert.isNull(responses[0].householdId);
            Assert.isTrue(responses[0].matches.contains('Chen Family Trust'));
            Assert.isTrue(responses[0].matches.contains('Chen Household'));
        }
    }

    @IsTest
    static void noMatchAndBlankNameReturnZero() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            WealthTestDataFactory.createHousehold('Chen Household');

            List<HouseholdLookupAction.Response> responses = HouseholdLookupAction.findHouseholds(
                new List<HouseholdLookupAction.Request>{ requestFor('Nobody'), requestFor('  ') }
            );

            Assert.areEqual(2, responses.size());
            Assert.areEqual(0, responses[0].matchCount);
            Assert.isNull(responses[0].householdId);
            Assert.areEqual(0, responses[1].matchCount);
        }
    }

    @IsTest
    static void bulkRequestsMatchTheirOwnNames() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account chen = WealthTestDataFactory.createHousehold('Chen Household');
            Account patel = WealthTestDataFactory.createHousehold('Patel Household');

            List<HouseholdLookupAction.Response> responses = HouseholdLookupAction.findHouseholds(
                new List<HouseholdLookupAction.Request>{ requestFor('Patel'), requestFor('Chen') }
            );

            Assert.areEqual(patel.Id, responses[0].householdId);
            Assert.areEqual(chen.Id, responses[1].householdId);
        }
    }
}
