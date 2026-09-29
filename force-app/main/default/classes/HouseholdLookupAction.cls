public with sharing class HouseholdLookupAction {
    @TestVisible static final Integer MAX_LISTED_MATCHES = 5;
    @TestVisible static final Integer MAX_ROWS = 200;

    public class Request {
        @InvocableVariable(label='Household Name' required=true)
        public String householdName;
    }

    public class Response {
        @InvocableVariable(label='Match Count')
        public Integer matchCount;
        @InvocableVariable(label='Household ID (only when exactly one match)')
        public Id householdId;
        @InvocableVariable(label='Matches')
        public String matches;
    }

    @InvocableMethod(
        label='Find Household'
        description='Finds households the advisor can access by name and returns the household ID when exactly one matches.'
    )
    public static List<Response> findHouseholds(List<Request> requests) {
        List<String> conditions = new List<String>();
        Map<String, Object> binds = new Map<String, Object>();
        for (Integer i = 0; i < requests.size(); i++) {
            String name = requests[i] == null ? null : requests[i].householdName;
            if (String.isNotBlank(name)) {
                conditions.add('Name LIKE :p' + i);
                binds.put('p' + i, '%' + name.trim() + '%');
            }
        }

        List<Account> candidates = new List<Account>();
        if (!conditions.isEmpty()) {
            candidates = Database.queryWithBinds(
                'SELECT Id, Name FROM Account WHERE ' + String.join(conditions, ' OR ') + ' ORDER BY Name LIMIT ' + MAX_ROWS,
                binds,
                AccessLevel.USER_MODE
            );
        }

        List<Response> responses = new List<Response>();
        for (Request req : requests) {
            Response res = new Response();
            List<String> labels = new List<String>();
            Id onlyMatchId;
            Integer count = 0;
            if (req != null && String.isNotBlank(req.householdName)) {
                for (Account candidate : candidates) {
                    if (candidate.Name.containsIgnoreCase(req.householdName.trim())) {
                        count++;
                        onlyMatchId = candidate.Id;
                        if (labels.size() < MAX_LISTED_MATCHES) {
                            labels.add(candidate.Name);
                        }
                    }
                }
            }
            res.matchCount = count;
            res.householdId = count == 1 ? onlyMatchId : null;
            res.matches = String.join(labels, '; ');
            responses.add(res);
        }
        return responses;
    }
}
