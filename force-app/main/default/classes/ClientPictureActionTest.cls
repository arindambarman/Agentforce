@IsTest
private class ClientPictureActionTest {
    static ClientPictureAction.Request requestFor(Id householdId) {
        ClientPictureAction.Request req = new ClientPictureAction.Request();
        req.householdId = householdId;
        return req;
    }

    @IsTest
    static void returnsGoalsRiskProfileAndInteractions() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Test Chen Household');
            insert new Task(WhatId = household.Id, Subject = 'Annual review', Status = 'Completed');

            Test.startTest();
            List<ClientPictureAction.Response> responses = ClientPictureAction.getClientPicture(
                new List<ClientPictureAction.Request>{ requestFor(household.Id) }
            );
            Test.stopTest();

            Assert.areEqual(1, responses.size());
            Assert.areEqual('Test Chen Household', responses[0].householdName);
            Assert.areEqual('Growth', responses[0].riskProfile);
            Assert.isTrue(responses[0].goals.contains('Retire at 62'));
            Assert.isTrue(responses[0].recentInteractions.contains('Annual review'));
        }
    }

    @IsTest
    static void capsRecentInteractions() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account household = WealthTestDataFactory.createHousehold('Test Household');
            List<Task> tasks = new List<Task>();
            for (Integer i = 0; i < 5; i++) {
                tasks.add(new Task(WhatId = household.Id, Subject = 'Call ' + i, Status = 'Completed'));
            }
            insert tasks;

            List<ClientPictureAction.Response> responses = ClientPictureAction.getClientPicture(
                new List<ClientPictureAction.Request>{ requestFor(household.Id) }
            );

            Assert.areEqual(ClientPictureAction.MAX_INTERACTIONS, responses[0].recentInteractions.split('; ').size());
        }
    }

    @IsTest
    static void unknownHouseholdReturnsEmptyResponseInOrder() {
        User advisor = WealthTestDataFactory.createAdvisor();
        System.runAs(advisor) {
            Account first = WealthTestDataFactory.createHousehold('First Household');
            Id unknownId = '001000000000000AAA';

            List<ClientPictureAction.Response> responses = ClientPictureAction.getClientPicture(
                new List<ClientPictureAction.Request>{ requestFor(unknownId), requestFor(first.Id) }
            );

            Assert.areEqual(2, responses.size());
            Assert.isNull(responses[0].householdName);
            Assert.areEqual('First Household', responses[1].householdName);
        }
    }
}
