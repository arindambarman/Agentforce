@IsTest
private class HoldingsActionTest {
    static HoldingsAction.Request requestFor(Id householdId) {
        HoldingsAction.Request req = new HoldingsAction.Request();
        req.householdId = householdId;
        return req;
    }

    @IsTest
    static void ordersHoldingsByWeightAndSummarisesExposure() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Test Household');
            WealthTestDataFactory.createHoldings(household.Id);

            Test.startTest();
            List<HoldingsAction.Response> responses = HoldingsAction.getHoldings(
                new List<HoldingsAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

            List<String> lines = responses[0].topHoldings.split('\n');
            Assert.areEqual(4, lines.size());
            Assert.isTrue(lines[0].startsWith('AGG'), 'Heaviest holding should be listed first');
            Assert.isTrue(lines[1].startsWith('NVDA'));
            Assert.isTrue(lines[1].contains('-11.2%'));
            Assert.isTrue(responses[0].sectorExposure.startsWith('Fixed Income 18.0%'));
            Assert.isTrue(responses[0].sectorExposure.contains('Technology 14.3%'));
            Assert.isTrue(responses[0].assetClassExposure.startsWith('Equity 18.7%'));
        }
    }

    @IsTest
    static void capsTopHoldingsButCountsAllInExposure() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Test Household');
            List<Holding__c> holdings = new List<Holding__c>();
            for (Integer i = 1; i <= 20; i++) {
                holdings.add(WealthTestDataFactory.newHolding(household.Id, 'T' + i, 'Security ' + i, i, 0, 'Technology', 'Equity'));
            }
            insert holdings;

            List<HoldingsAction.Response> responses = HoldingsAction.getHoldings(
                new List<HoldingsAction.Request>{ requestFor(household.Id) }
            );

            Assert.areEqual(HoldingsAction.MAX_HOLDINGS, responses[0].topHoldings.split('\n').size());
            Assert.isTrue(responses[0].topHoldings.startsWith('T20'));
            Assert.isTrue(responses[0].sectorExposure.contains('Technology 210.0%'));
        }
    }

    @IsTest
    static void householdWithoutHoldingsReturnsEmptyStrings() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Empty Household');

            List<HoldingsAction.Response> responses = HoldingsAction.getHoldings(
                new List<HoldingsAction.Request>{ requestFor(household.Id) }
            );

            Assert.areEqual('', responses[0].topHoldings);
            Assert.areEqual('', responses[0].sectorExposure);
        }
    }

    @IsTest
    static void advisorCannotSeeAnotherAdvisorsHoldings() {
        User owner = WealthTestDataFactory.createAdvisor();
        Id householdId;
        System.runAs(owner) {
            Account household = WealthTestDataFactory.createHousehold('Owner Household');
            WealthTestDataFactory.createHoldings(household.Id);
            householdId = household.Id;
        }

        User otherAdvisor = WealthTestDataFactory.createAdvisor();
        System.runAs(otherAdvisor) {
            List<HoldingsAction.Response> responses = HoldingsAction.getHoldings(
                new List<HoldingsAction.Request>{ requestFor(householdId) }
            );

            Assert.areEqual('', responses[0].topHoldings, 'Private sharing must hide holdings owned by another advisor');
        }
    }
}
