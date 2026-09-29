public with sharing class ClientPictureAction {
    @TestVisible static final Integer MAX_INTERACTIONS = 3;

    public class Request {
        @InvocableVariable(label='Household ID' required=true)
        public Id householdId;
    }

    public class Response {
        @InvocableVariable(label='Household Name')
        public String householdName;
        @InvocableVariable(label='Client Goals')
        public String goals;
        @InvocableVariable(label='Risk Profile')
        public String riskProfile;
        @InvocableVariable(label='Recent Interactions')
        public String recentInteractions;
    }

    @InvocableMethod(
        label='Get Client Picture'
        description='Returns the household name, goals, risk profile and most recent interactions for a household the advisor can access.'
    )
    public static List<Response> getClientPicture(List<Request> requests) {
        Set<Id> householdIds = new Set<Id>();
        for (Request req : requests) {
            if (req != null && req.householdId != null) {
                householdIds.add(req.householdId);
            }
        }

        Map<Id, Account> households = new Map<Id, Account>([
            SELECT Id, Name, Client_Goals__c, Risk_Profile__c
            FROM Account
            WHERE Id IN :householdIds
            WITH USER_MODE
        ]);

        Map<Id, List<String>> interactions = new Map<Id, List<String>>();
        for (Task t : [
            SELECT WhatId, Subject
            FROM Task
            WHERE WhatId IN :householdIds
            WITH USER_MODE
            ORDER BY CreatedDate DESC
            LIMIT 200
        ]) {
            List<String> subjects = interactions.get(t.WhatId);
            if (subjects == null) {
                subjects = new List<String>();
                interactions.put(t.WhatId, subjects);
            }
            if (subjects.size() < MAX_INTERACTIONS) {
                subjects.add(t.Subject);
            }
        }

        List<Response> responses = new List<Response>();
        for (Request req : requests) {
            Response res = new Response();
            Account household = req == null ? null : households.get(req.householdId);
            if (household != null) {
                res.householdName = household.Name;
                res.goals = household.Client_Goals__c;
                res.riskProfile = household.Risk_Profile__c;
                List<String> subjects = interactions.get(household.Id);
                res.recentInteractions = subjects == null ? '' : String.join(subjects, '; ');
            }
            responses.add(res);
        }
        return responses;
    }
}
